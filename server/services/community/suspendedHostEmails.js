'use strict';
/**
 * A suspended host's paying members are asked to cancel the payment in their own payment app.
 * We never cancel or change it for them: this file only reads memberships.
 *
 * The same email up to four times per suspension: at once, then 7, 3 and 1 days before the next
 * payment (Indian days). A step already past when the host is suspended is skipped, and later
 * payments get nothing. hostPage.suspensionChanged runs it for one host, server.js every hour.
 *
 * What was sent is read from notification_logs, by "<membership>:<suspension>:<step>". If that,
 * or anything else, cannot be read, nothing goes out and the next hour tries again. If a row for a
 * sent email cannot be written, the run stops until the log takes rows again.
 * If the admin log lost the record of a lift, members get fewer emails, never more.
 */
const { supabaseAdmin } = require('../../config/supabase');
const NotificationEngine = require('../notificationEngine');
const razorpay = require('../razorpaySubscriptions'); // mandateAmount only: a cached read
const { claimOnce } = require('../../utils/notificationDedupe');
const { normCadence } = require('../../lib/membershipCadence');
const { formatInr } = require('../../utils/bookingEmailExtras');
const { hasAccessNow } = require('./entitlement');
const { displayName, initials, firstName } = require('./notify');
const { isHost } = require('../hostPage');

const EVENT = 'MEMBERSHIP_HOST_SUSPENDED';
const PAGE = 200;
const DAY_MS = 864e5;
const IST_MS = 330 * 60000;
const REMIND_DAYS = [7, 3, 1];
const RECOVER_DAYS = 7; // how long a missed first email may still go out

const BASE = () => process.env.CLIENT_URL || 'https://meeticulous.com';
const dayNo = (t) => Math.floor((Date.parse(t) + IST_MS) / DAY_MS); // Indian calendar day
const dayText = (t) => new Date(t).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
const iso = (ms) => new Date(ms).toISOString();

// Read or throw: a failed read must never look like "nothing there".
async function read(query) {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
}

// What this process sent, by key, for when the log loses a row. The engine hides a failed log write.
const accepted = new Map(); // key -> times
let logLostAt = null; // when a row went missing; nothing more goes out until a newer row shows up
class LogLost extends Error {}
const emailRows = (rowId) => read(supabaseAdmin.from('notification_logs').select('status, created_at, payload')
  .eq('event_key', EVENT).eq('channel', 'email').like('payload->>dedupe_key', `${rowId}:%`));
const withKey = (rows, key) => rows.filter((e) => e.payload.dedupe_key === key);

async function logWorks() {
  if (!logLostAt) return true;
  const newer = await read(supabaseAdmin.from('notification_logs').select('id').gt('created_at', logLostAt).limit(1));
  if (newer.length) logLostAt = null;
  return !logLostAt;
}

// Rows a page at a time, by id, so a row that drops out half-way never hides another.
async function* pages(build) {
  for (let last = null; ;) {
    const q = build();
    const rows = await read((last === null ? q : q.gt('id', last)).order('id').limit(PAGE)) || [];
    yield* rows;
    if (rows.length < PAGE) return;
    last = rows[rows.length - 1].id;
  }
}

// When the paid period that ends at `end` began, on the Indian calendar.
function periodStart(end, cadence) {
  const d = new Date(Date.parse(end) + IST_MS);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() - (normCadence(cadence) === 'annual' ? 12 : 1));
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime() - IST_MS;
}

/**
 * The step due today for one member: 'now', '7', '3', '1' or null.
 * `sent` = the steps this member already had for this suspension.
 */
function stepDue({ now, suspendedAt, nextPayment, cadence, sent = [] }) {
  if (periodStart(nextPayment, cadence) > Date.parse(suspendedAt)) return null; // they have paid since
  const since = dayNo(iso(now)) - dayNo(suspendedAt);
  const left = dayNo(nextPayment) - dayNo(iso(now));
  const step = since > 0 && REMIND_DAYS.includes(left) ? String(left) : 'now';
  if (step !== 'now') return sent.includes(step) ? null : step;
  return since >= 0 && since < RECOVER_DAYS && !sent.length ? 'now' : null;
}

/**
 * Which suspension this is, and when it began. profiles.sessions_valid_after is set by every
 * suspend, but a suspended host who signs in, or a changed email, moves it on. The admin log
 * does not move: a suspension is named after the last time one was lifted.
 */
async function currentSuspension(host) {
  const log = () => supabaseAdmin.from('admin_audit_logs').select('id, created_at, after').order('created_at', { ascending: false });
  const rows = (await Promise.all([
    read(log().in('action', ['user.update', 'user.suspend']).eq('resource_id', host.id)),
    read(log().eq('action', 'guest.suspend').contains('after', { profile_ids: [host.id] })), // a host who also books
  ])).flat().filter((r) => typeof r.after?.is_banned === 'boolean')
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const lifted = rows.filter((r) => !r.after.is_banned).pop();
  const began = rows.find((r) => r.after.is_banned && !(lifted && Date.parse(r.created_at) <= Date.parse(lifted.created_at)));
  // On the first run the log row may not be there yet; the profile's own mark is right then.
  const marks = [began?.created_at, host.sessions_valid_after].filter(Boolean).map((t) => Date.parse(t));
  return marks.length ? { id: lifted?.id || 'first', at: iso(Math.min(...marks)) } : null;
}

const running = (row, now) => !!row && ['active', 'past_due'].includes(row.status) && !!row.razorpay_subscription_id
  && !row.cancel_at_period_end && !!row.current_period_end && hasAccessNow(row, now);

async function tellMember({ row, host, suspension, now }) {
  if (row.member_id === host.id || !running(row, now)) return false;
  const when = { now, suspendedAt: suspension.at, nextPayment: row.current_period_end, cadence: row.billing_cadence };
  if (!stepDue(when)) return false; // most days: nothing more to read

  const emails = await emailRows(row.id);
  const today = dayNo(iso(now));
  if (emails.some((e) => dayNo(e.created_at) === today)) return false; // one a day, whatever became of it
  const mine = `${row.id}:${suspension.id}:`;
  // Sent = the log says so, or we sent it and the log does not say that it failed.
  const sent = ['now', ...REMIND_DAYS.map(String)].filter((s) => {
    const logged = withKey(emails, mine + s);
    const failed = logged.filter((e) => e.status === 'failed').length;
    return logged.length > failed || (accepted.get(mine + s) || 0) > failed;
  });
  const step = stepDue({ ...when, sent });
  if (!step) return false;

  // An approved plan change takes over at the next payment, so that is what will be charged.
  const waiting = !!row.pending_approved_at;
  const one = (t, cols, id) => read(supabaseAdmin.from(t).select(cols).eq('id', id).maybeSingle());
  const [charge, member, tier] = await Promise.all([
    read(supabaseAdmin.from('membership_charges').select('customer_total, paid_at').eq('kind', 'subscription')
      .eq('razorpay_subscription_id', row.razorpay_subscription_id).order('paid_at', { ascending: false }).limit(1).maybeSingle()),
    one('profiles', 'id, name, first_name, username, email, is_host', row.member_id),
    one('community_membership_tiers', '*', (waiting && row.pending_tier_id) || row.tier_id),
  ]);
  if (!member || !tier) return false;
  if (charge && Date.parse(charge.paid_at) > Date.parse(suspension.at)) return false; // they have paid since
  // What the payment will really take. Never today's tier price: the host may have changed it.
  const amount = await razorpay.mandateAmount((waiting && row.pending_subscription_id) || row.razorpay_subscription_id)
    || (!waiting && Number(charge?.customer_total)) || null;

  // Last look: they may have cancelled, or the suspension been lifted, while we were reading.
  const [fresh, hostNow] = await Promise.all([
    one('community_membership_subscriptions', '*', row.id), one('profiles', 'is_banned', host.id),
  ]);
  if (!hostNow?.is_banned || !running(fresh, now) || fresh.current_period_end !== row.current_period_end) return false;
  if (logLostAt) throw new LogLost('the other run lost a log row');
  if (!claimOnce(`${EVENT}:${row.id}:${today}`)) return false; // the other run got here first

  const name = displayName(host);
  const key = mine + step;
  // Empty while a failed payment is being retried: its date has passed.
  const renewsOn = dayNo(row.current_period_end) >= today ? dayText(row.current_period_end) : '';
  const link = `/user/memberships${host.username ? `/${host.username}` : ''}`;
  accepted.set(key, (accepted.get(key) || 0) + 1);
  const result = await NotificationEngine.send({
    event: EVENT,
    data: {
      recipientUserId: member.id, audience: 'customer',
      inApp: {
        title: `Please cancel your ${tier.name} payment`,
        body: `${name}'s account is suspended. ${renewsOn ? `Your next payment is on ${renewsOn}.` : 'Your next payment is due now.'}`,
        link, dedupeKey: `${EVENT}:${key}`,
      },
      ...(member.email && {
        email: member.email, name: firstName(member), dedupeKey: key,
        emailData: {
          first_name: firstName(member), host_name: name, host_initials: initials(name), tier_name: tier.name,
          renews_on: renewsOn, amount_due: amount ? formatInr(amount) : '', action_url: `${BASE()}${link}`,
        },
      }),
    },
  });
  if (result?.email?.attempted) {
    const rows = await emailRows(row.id).catch(() => []);
    if (withKey(rows, key).length <= withKey(emails, key).length) {
      logLostAt = iso(Date.now()); // not `now`: that is when the run began
      throw new LogLost(`sent ${key}, but its row is not in the notification log`);
    }
  }
  return true;
}

/** Tell every member who is due today: of these hosts, or of every suspended host. One bad row never stops the rest. */
async function run({ hostIds, now = Date.now() } = {}) {
  let told = 0;
  const attempt = async (what, fn) => {
    try { await fn(); } catch (e) {
      if (e instanceof LogLost) throw e; // stops the whole run
      console.error(`[suspended-host-emails] ${what}:`, e.message);
    }
  };
  const suspended = () => {
    const q = supabaseAdmin.from('profiles').select('id, name, first_name, username, role, is_host, sessions_valid_after').eq('is_banned', true);
    return hostIds ? q.in('id', hostIds) : q;
  };
  try {
    if (!(await logWorks())) throw new LogLost('waiting for the notification log to take rows again');
    for await (const host of pages(suspended)) {
      if (!isHost(host)) continue;
      await attempt(`host ${host.id}`, async () => {
        const suspension = await currentSuspension(host);
        if (!suspension) return;
        const members = () => supabaseAdmin.from('community_membership_subscriptions').select('*').eq('host_id', host.id)
          .in('status', ['active', 'past_due']).not('razorpay_subscription_id', 'is', null);
        for await (const row of pages(members)) {
          await attempt(`membership ${row.id}`, async () => { if (await tellMember({ row, host, suspension, now })) told += 1; });
        }
      });
    }
  } catch (e) {
    if (!(e instanceof LogLost)) throw e; // the hosts could not be read: the job records it
    console.error('[suspended-host-emails] stopped:', e.message);
  }
  return { told };
}

module.exports = { run, stepDue };
