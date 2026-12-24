'use strict';
// Membership notifications (M8): bell always, email when the person has an address and has
// not had this one already. All fire-and-forget: NotificationEngine.send never throws, and a
// failed lookup here costs the email, never the bell or the caller.
const { supabaseAdmin } = require('../../config/supabase');
const NotificationEngine = require('../notificationEngine');
const { tierRank, requiredRank, hasAccessNow, MEMBERSHIP_GRACE_DAYS } = require('./entitlement');
const { displayName, initials, firstName, snippet } = require('./notify');
const { alreadyNotified, claimOnce } = require('../../utils/notificationDedupe');
const { tierPriceFor, normCadence } = require('../../lib/membershipCadence');
const { formatInr } = require('../../utils/bookingEmailExtras');
const { isHostPageClosed, closedCode, SUSPENDED } = require('../hostPage');

const NEW_POST_PAGE = 500; // ponytail: one process walks the pages; move to a queue if a programme reaches many thousands.

const BASE = () => process.env.CLIENT_URL || 'https://meeticulous.com';
const safe = (p) => Promise.resolve(p).catch(() => {});
const one = async (q) => (await q.maybeSingle()).data || null;
const loadPerson = (id) => (id ? one(supabaseAdmin.from('profiles').select('id, name, first_name, username, email, is_host').eq('id', id)) : null);
const loadTier = (id) => (id ? one(supabaseAdmin.from('community_membership_tiers').select('*').eq('id', id)) : null);
const day = (d) => new Date(d).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
const periodWord = (cadence) => (normCadence(cadence) === 'annual' ? 'year' : 'month');

// Send the bell, plus the email unless it already went out under this key.
// `build` returns { to, emailData }, or null for "bell only".
async function notifyOnce({ event, recipientUserId, inApp, key, audience, build }) {
  let email = {};
  try {
    const built = key ? await build() : null;
    if (built?.to?.email && claimOnce(`${event}:${key}`)
      && !(await alreadyNotified({ event, destination: built.to.email, dedupeKey: key }))) {
      email = {
        email: built.to.email, name: firstName(built.to), audience, dedupeKey: key,
        emailData: { first_name: firstName(built.to), ...built.emailData },
      };
    }
  } catch (e) { console.error('[membership-notify]', e.message); }
  await NotificationEngine.send({ event, data: { recipientUserId, inApp, ...email } });
}

// New member joined (free or paid), or moved up a tier → host. joinKey = one per joining.
function newMember({ hostId, memberId, tierId, tierName, cadence = 'monthly', joinKey }) {
  if (!hostId) return;
  safe(notifyOnce({
    event: 'MEMBERSHIP_NEW_MEMBER', recipientUserId: hostId, key: joinKey, audience: 'vendor',
    inApp: { title: 'New member joined', body: tierName ? `Someone joined your ${tierName} tier.` : 'Someone joined your membership.', link: '/dashboard/memberships' },
    build: async () => {
      const [host, member, tier, { count }] = await Promise.all([
        loadPerson(hostId), loadPerson(memberId), loadTier(tierId),
        supabaseAdmin.from('community_membership_subscriptions').select('id', { count: 'exact', head: true })
          .eq('host_id', hostId).in('status', ['active', 'past_due']),
      ]);
      if (!host || !member || !tier) return null;
      const price = tierPriceFor(tier, cadence);
      return {
        to: host,
        emailData: {
          host_name: displayName(host), host_initials: initials(displayName(host)),
          member_name: displayName(member), tier_name: tier.name,
          member_line: count > 1 ? `You now have ${count} members.` : 'This is your first member.',
          price_label: price ? `${formatInr(price)}/${periodWord(cadence)}` : 'Free',
          community_url: `${BASE()}/community`,
        },
      };
    },
  }));
}

// Renewal charge failed → member. Razorpay reports it while it retries ('pending', often
// several times) and again when it gives up ('halted'): one email for each, per paid period.
function paymentFailed({ memberId, rzpSub }) {
  if (!memberId) return;
  const willRetry = rzpSub?.status !== 'halted';
  safe((async () => {
    const row = rzpSub?.id ? await one(supabaseAdmin.from('community_membership_subscriptions')
      .select('*').eq('razorpay_subscription_id', rzpSub.id)).catch(() => null) : null;
    // A suspended host's members are asked to cancel the payment, not to fix it (suspendedHostEmails.js).
    const hostId = row?.host_id || rzpSub?.notes?.host_id;
    if (hostId && await closedCode({ id: hostId }) === SUSPENDED) return;
    await notifyOnce({
      event: 'MEMBERSHIP_PAYMENT_FAILED', recipientUserId: memberId, audience: 'customer',
      key: row && `${rzpSub.id}:${String(row.current_period_end).slice(0, 10)}:${willRetry ? 'retrying' : 'stopped'}`,
      inApp: { title: 'Membership payment failed', body: 'Update your payment method to keep your access.', link: '/user/memberships' },
      build: async () => {
        const [member, host, tier] = await Promise.all([loadPerson(memberId), loadPerson(row.host_id), loadTier(row.tier_id)]);
        const price = tierPriceFor(tier, row.billing_cadence);
        if (!host || !tier || !price) return null;
        const until = Date.parse(row.current_period_end) + MEMBERSHIP_GRACE_DAYS * 24 * 3600 * 1000;
        // Closed page: nothing to join there, so the member pays from their own page of it.
        const closed = await isHostPageClosed({ id: row.host_id });
        const hostsPage = closed ? `/user/memberships/${host.username}` : `/${host.username}/membership`;
        return {
          to: member,
          emailData: {
            host_name: displayName(host), tier_name: tier.name, amount_due: formatInr(price),
            will_retry: willRetry ? '1' : '',
            access_until: until > Date.now() ? day(until) : '',
            page_closed: closed ? '1' : '',
            action_url: `${BASE()}${willRetry || !host.username ? '/user/memberships' : hostsPage}`,
          },
        };
      },
    });
  })());
}

// Renewal charged → member. amountInr = what was really charged (the tier price may have changed).
function renewed({ memberId, hostId, tierId, cadence = 'monthly', periodEnd, startedAt, amountInr, renewalKey }) {
  if (!memberId) return;
  const period = periodWord(cadence);
  safe(notifyOnce({
    event: 'MEMBERSHIP_RENEWED', recipientUserId: memberId, key: renewalKey, audience: 'customer',
    inApp: { title: 'Membership renewed', body: `Your membership renewed for another ${period}.`, link: '/user/memberships' },
    build: async () => {
      const [member, host, tier] = await Promise.all([loadPerson(memberId), loadPerson(hostId), loadTier(tierId)]);
      const amount = amountInr || tierPriceFor(tier, cadence);
      if (!host || !tier || !amount) return null;
      return {
        to: member,
        emailData: {
          host_name: displayName(host), host_initials: initials(displayName(host)), tier_name: tier.name,
          amount_charged: formatInr(amount), price_label: `${formatInr(amount)}/${period}`, period_word: period,
          renews_on: day(periodEnd),
          member_since: startedAt ? `Member since ${new Date(startedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', month: 'short', year: 'numeric' })}` : '',
        },
      };
    },
  }));
}

// New members-only post → the tier's entitled members. A bell for every post; an email at
// most once a day per host (founder, 2026-12-16), so a busy host does not flood anyone.
// `post` = { id, audience, audience_tier_id, author_id, kind, slug, title, body }.
async function newPost(post) {
  if (!post || !post.audience || post.audience === 'public') return;
  try {
    if (await closedCode({ id: post.author_id }) === SUSPENDED) return; // members cannot open it
    const tier = await loadTier(post.audience_tier_id); // for requiredRank and the tier's name
    const req = requiredRank({ audience: post.audience, audience_tier_id: post.audience_tier_id }, tier ? { [tier.id]: tier } : {});

    const page = async (from) => (await supabaseAdmin
      .from('community_membership_subscriptions')
      .select('member_id, current_period_end, cancel_at_period_end, tier:community_membership_tiers!community_membership_subscriptions_tier_id_fkey(type, price_inr)')
      .eq('host_id', post.author_id).in('status', ['active', 'past_due'])
      .order('id').range(from, from + NEW_POST_PAGE - 1)).data || [];
    const subs = [];
    for (let from = 0, rows; ; from += NEW_POST_PAGE) {
      rows = await page(from);
      subs.push(...rows);
      if (rows.length < NEW_POST_PAGE) break;
    }

    const host = await loadPerson(post.author_id).catch(() => null);
    const link = `/community/${post.kind === 'thread' ? 't' : 'p'}/${post.slug}`;
    const istDay = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
    for (const s of subs) {
      if (tierRank(s.tier) < req || !hasAccessNow(s)) continue; // only entitled members
      await notifyOnce({
        event: 'MEMBERSHIP_NEW_POST', recipientUserId: s.member_id, audience: 'customer',
        key: host && `${post.author_id}:${s.member_id}:${istDay}`,
        inApp: { title: 'New members-only post', body: 'A new post is waiting for members.', link },
        build: async () => ({
          to: await loadPerson(s.member_id),
          emailData: {
            host_name: displayName(host), host_initials: initials(displayName(host)), tier_name: tier?.name || '',
            thread_title: snippet(post.title), excerpt: snippet(post.body || post.title, 220),
            community_url: `${BASE()}${link}`,
          },
        }),
      });
    }
  } catch (_) { /* never block a post on notifications */ }
}

// ── To the member, once each ──────────────────────────────────
// `key` names the one thing being told. The first caller in this process wins; after a restart
// the notification log (email) and the bell's own dedupe key stop a repeat.
function tellMember({ event, memberId, hostId, tierId, key, link = '/user/memberships', bell, fields }) {
  if (!memberId || !key || !claimOnce(`member:${event}:${key}`)) return;
  safe((async () => {
    const [member, host, tier] = await Promise.all([loadPerson(memberId), loadPerson(hostId), loadTier(tierId)]);
    if (!member || !host || !tier) return;
    const page = host.username ? `${BASE()}/user/memberships/${host.username}` : `${BASE()}/user/memberships`;
    const names = { host: displayName(host), tier: tier.name };
    const extra = await fields({ host, tier, names, page });
    if (!extra) return;
    await notifyOnce({
      event, recipientUserId: memberId, key, audience: 'customer',
      inApp: { ...bell({ ...names, ...extra }), link: host.username ? `/user/memberships/${host.username}` : link, dedupeKey: `${event}:${key}` },
      build: async () => ({ to: member, emailData: { host_name: names.host, host_initials: initials(names.host), tier_name: names.tier, action_url: page, ...extra } }),
    });
  })());
}
const priceWords = (tier, cadence) => { const p = tierPriceFor(tier, cadence); return p ? `${formatInr(p)}/${periodWord(cadence)}` : 'Free'; };
const receiptUrl = (id) => (id ? `${BASE()}/user/memberships/receipts/${id}` : '');

const welcome = ({ joinKey, ...who }) => tellMember({
  event: 'MEMBERSHIP_WELCOME', key: joinKey, ...who,
  bell: ({ host, tier }) => ({ title: `Welcome to ${tier}`, body: `You are now a member of ${host}.` }),
  fields: () => ({}),
});

const confirmed = ({ joinKey, cadence, periodEnd, amountInr, chargeId, ...who }) => tellMember({
  event: 'MEMBERSHIP_CONFIRMED', key: joinKey, ...who,
  bell: ({ host, tier }) => ({ title: 'Membership confirmed', body: `Your ${tier} membership with ${host} is active.` }),
  fields: ({ tier }) => ({
    amount_charged: formatInr(amountInr || tierPriceFor(tier, cadence)), price_label: priceWords(tier, cadence),
    renews_on: day(periodEnd), receipt_url: receiptUrl(chargeId),
  }),
});

// Applied now (an upgrade: paidInr is the difference) or booked for the end of the period.
const planChanged = ({ key, fromTierId, cadence, paidInr, chargeId, startsOn, ...who }) => tellMember({
  event: 'MEMBERSHIP_PLAN_CHANGED', key, ...who,
  bell: ({ tier, starts_on: on }) => (paidInr
    ? { title: `You are on ${tier}`, body: 'Your new tier is open now.' }
    : { title: 'Plan change booked', body: `${tier} starts on ${on}.` }),
  fields: async ({ tier }) => ({
    from_tier: (await loadTier(fromTierId))?.name || '', starts_on: day(startsOn), price_label: priceWords(tier, cadence),
    amount_charged: paidInr ? formatInr(paidInr) : '', receipt_url: paidInr ? receiptUrl(chargeId) : '',
  }),
});

const cancelled = ({ key, endsOn, ...who }) => tellMember({
  event: 'MEMBERSHIP_CANCELLED', key, ...who,
  bell: ({ tier, ends_on: on }) => ({ title: 'Membership cancelled', body: `You keep ${tier} until ${on}.` }),
  fields: () => ({ ends_on: day(endsOn) }),
});

const ended = ({ key, freeTierName, ...who }) => tellMember({
  event: 'MEMBERSHIP_ENDED', key, ...who,
  bell: ({ host, tier }) => ({ title: 'Membership ended', body: `Your ${tier} membership with ${host} has ended.` }),
  fields: async ({ host }) => {
    const closed = await isHostPageClosed({ id: host.id }); // nowhere to join again: their own list instead
    const joinUrl = closed ? `${BASE()}/user/memberships` : `${BASE()}/${host.username ? `${host.username}/membership` : 'explore'}`;
    return { free_tier: freeTierName || '', page_closed: closed ? '1' : '', join_url: joinUrl };
  },
});

// `row` = a subscription row. With an approved change waiting, remind about what will really
// be charged, not about the plan that is ending.
const renewalReminder = (row, amountInr) => {
  const waiting = !!row.pending_approved_at;
  const cadence = (waiting && row.pending_cadence) || row.billing_cadence || 'monthly';
  return tellMember({
    event: 'MEMBERSHIP_RENEWAL_REMINDER', key: `${row.id}:${String(row.current_period_end).slice(0, 10)}`,
    memberId: row.member_id, hostId: row.host_id, tierId: (waiting && row.pending_tier_id) || row.tier_id,
    bell: ({ tier, price_label: price, renews_on: on }) => ({ title: `${tier} renews on ${on}`, body: `${price}. Nothing to do if you want to stay.` }),
    fields: () => ({ price_label: `${formatInr(amountInr)}/${periodWord(cadence)}`, amount_due: formatInr(amountInr), renews_on: day(row.current_period_end) }),
  });
};

module.exports = { newMember, paymentFailed, renewed, newPost, welcome, confirmed, planChanged, cancelled, ended, renewalReminder };
