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
    await notifyOnce({
      event: 'MEMBERSHIP_PAYMENT_FAILED', recipientUserId: memberId, audience: 'customer',
      key: row && `${rzpSub.id}:${String(row.current_period_end).slice(0, 10)}:${willRetry ? 'retrying' : 'stopped'}`,
      inApp: { title: 'Membership payment failed', body: 'Update your payment method to keep your access.', link: '/user/memberships' },
      build: async () => {
        const [member, host, tier] = await Promise.all([loadPerson(memberId), loadPerson(row.host_id), loadTier(row.tier_id)]);
        const price = tierPriceFor(tier, row.billing_cadence);
        if (!host || !tier || !price) return null;
        const until = Date.parse(row.current_period_end) + MEMBERSHIP_GRACE_DAYS * 24 * 3600 * 1000;
        return {
          to: member,
          emailData: {
            host_name: displayName(host), tier_name: tier.name, amount_due: formatInr(price),
            will_retry: willRetry ? '1' : '',
            access_until: until > Date.now() ? day(until) : '',
            action_url: willRetry || !host.username ? `${BASE()}/user/memberships` : `${BASE()}/${host.username}/membership`,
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

module.exports = { newMember, paymentFailed, renewed, newPost };
