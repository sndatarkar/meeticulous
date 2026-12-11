/**
 * karmaDerive.js — PURE: source rows in, the karma rows that SHOULD exist out.
 *
 * No DB access here, so every rule is unit-testable (tests/unit/karmaDerive.test.js).
 * karmaReconcile.js loads the sources, calls deriveEvents(), and diffs the result
 * against the live ledger: missing rows are inserted, rows whose source no longer
 * justifies them get a reversal. That makes undo (refund, hidden review, revoked
 * badge, disconnected calendar) work with no rule-specific reversal code.
 *
 * Rule ids and values: config/karmaRules.js (Appendix A of the karma spec).
 * Not derivable yet (no source data) — awarded only via admin adjust for now:
 *   H14 (host has no review-reply feature), H19 (every host-fault refund already
 *   carries the larger H15/H16/H18 penalty — the spec says take the larger, never
 *   stack), H21 (no "fake" reason on hidden reviews), H41/G5 (no guest referral
 *   tracking), G15 (no host-reports-guest feature).
 */
const { RULES, BADGE_RARITY_RULE, CONDUCT_RULE } = require('../../config/karmaRules');

const DAY = 24 * 60 * 60 * 1000;
const IST_OFFSET = 330 * 60 * 1000;

const ts = (v) => (v ? new Date(v).getTime() : NaN);
const iso = (v) => new Date(v).toISOString();
const istDay = (v) => new Date(ts(v) + IST_OFFSET).toISOString().slice(0, 10);
const istMonth = (v) => istDay(v).slice(0, 7);
// ISO week index (Monday-based) of an IST timestamp, as a plain integer.
const istWeek = (v) => Math.floor((ts(v) + IST_OFFSET + 3 * DAY) / (7 * DAY));
const norm = (s) => String(s || '').trim().toLowerCase();
const phone10 = (s) => String(s || '').replace(/\D/g, '').slice(-10);

// Guest identity for counting repeats: account id, else phone, else email.
const guestKey = (b) => (b.guest_id ? `id:${b.guest_id}` : phone10(b.guest_phone) ? `p:${phone10(b.guest_phone)}` : norm(b.guest_email) ? `e:${norm(b.guest_email)}` : null);

// A host booking themselves earns nothing (anti-gaming §4.9).
const isSelfBooking = (b, host) => {
  if (!host) return false;
  if (b.guest_id && b.guest_id === host.id) return true;
  if (host.email && norm(b.guest_email) && norm(b.guest_email) === norm(host.email)) return true;
  if (host.phone && phone10(b.guest_phone) && phone10(b.guest_phone) === phone10(host.phone)) return true;
  return false;
};

const ev = (out, profileId, rule, ref, occurredAt, reason) => {
  if (!profileId || !occurredAt || Number.isNaN(ts(occurredAt))) return;
  const r = RULES[rule];
  out.push({
    profile_id: profileId,
    subject: r.subject,
    rule,
    points: r.points,
    capped: false,
    ref,
    reason: reason || r.label,
    occurred_at: iso(occurredAt),
  });
};

function deriveHostBookings(out, { bookings, hostsById }) {
  const completed = bookings
    .filter((b) => b.status === 'completed' && hostsById.has(b.host_id) && !isSelfBooking(b, hostsById.get(b.host_id)))
    .map((b) => ({ ...b, at: b.completed_at || b.scheduled_at }))
    .filter((b) => b.at)
    .sort((a, b) => ts(a.at) - ts(b.at));

  const seenGuestHost = new Map();   // `${host}|${guest}` → last repeat-bonus time
  const seenGuestAnyHost = new Set(); // guests with a completed booking anywhere
  const monthsByHost = new Map();
  const weeksByHost = new Map();

  for (const b of completed) {
    const name = b.guest_name ? ` with ${b.guest_name}` : '';
    const paid = b.payment_status === 'paid' || Number(b.customer_total) > 0;
    ev(out, b.host_id, paid ? 'H1' : 'H2', `booking:${b.id}`, b.at, `${paid ? 'Paid' : 'Free'} session${name} completed`);

    const g = guestKey(b);
    if (g) {
      const k = `${b.host_id}|${g}`;
      if (seenGuestHost.has(k)) {
        const last = seenGuestHost.get(k);
        if (last === null || ts(b.at) - last >= 7 * DAY) {
          ev(out, b.host_id, 'H3', `booking:${b.id}`, b.at, `Repeat guest${name}`);
          seenGuestHost.set(k, ts(b.at));
        }
      } else {
        seenGuestHost.set(k, null);
      }
      if (!seenGuestAnyHost.has(g)) {
        seenGuestAnyHost.add(g);
        ev(out, b.host_id, 'H4', `booking:${b.id}`, b.at, `First-ever Meeticulous booking${name}`);
      }
    }

    const m = istMonth(b.at);
    if (!monthsByHost.has(b.host_id)) monthsByHost.set(b.host_id, new Map());
    if (!monthsByHost.get(b.host_id).has(m)) monthsByHost.get(b.host_id).set(m, b.at);
    if (!weeksByHost.has(b.host_id)) weeksByHost.set(b.host_id, new Map());
    const w = istWeek(b.at);
    if (!weeksByHost.get(b.host_id).has(w)) weeksByHost.get(b.host_id).set(w, b.at);
  }

  for (const [hostId, months] of monthsByHost) {
    for (const [m, firstAt] of months) ev(out, hostId, 'H5', `month:${m}`, firstAt, `Active in ${m}`);
  }
  // Streak: every 4th consecutive booked week earns H6, keyed by that week.
  for (const [hostId, weeks] of weeksByHost) {
    const sorted = [...weeks.keys()].sort((a, b) => a - b);
    let run = 0;
    let prev = null;
    for (const w of sorted) {
      run = prev !== null && w === prev + 1 ? run + 1 : 1;
      prev = w;
      if (run % 4 === 0) ev(out, hostId, 'H6', `streak:${w}`, weeks.get(w), `${run}-week booking streak`);
    }
  }
}

function deriveHostReliability(out, { bookings, disputes, hostsById, bookingsById }) {
  for (const b of bookings) {
    if (!hostsById.has(b.host_id)) continue;
    if (b.status === 'cancelled' && b.cancelled_by === 'host' && b.cancelled_at) {
      const late = b.scheduled_at && ts(b.scheduled_at) - ts(b.cancelled_at) <= DAY;
      ev(out, b.host_id, late ? 'H16' : 'H15', `booking:${b.id}`, b.cancelled_at);
    }
    if (b.reschedule_status && b.reschedule_status !== 'none') {
      ev(out, b.host_id, 'H17', `booking:${b.id}`, b.updated_at || b.created_at || b.scheduled_at);
    }
  }
  // payout_action 'reversed' = the host's payout was clawed back = decided against the host.
  for (const d of disputes) {
    if (d.status !== 'resolved' || d.payout_action !== 'reversed') continue;
    const b = bookingsById.get(d.booking_id);
    if (b && hostsById.has(b.host_id)) ev(out, b.host_id, 'H18', `dispute:${d.id}`, d.resolved_at || d.updated_at);
  }
}

function deriveHostReviews(out, { reviews, hostsById }) {
  for (const r of reviews) {
    if (r.direction !== 'guest_to_host' || r.status !== 'visible' || !hostsById.has(r.host_id)) continue;
    const rule = { 5: 'H7', 4: 'H8', 3: 'H9', 2: 'H10', 1: 'H11' }[Number(r.rating)];
    if (!rule || RULES[rule].points === 0) continue;
    ev(out, r.host_id, rule, `review:${r.id}`, r.created_at);
    if (Number(r.rating) === 5 && String(r.comment || '').trim().length >= 50) {
      ev(out, r.host_id, 'H12', `review:${r.id}`, r.created_at);
    }
  }
}

function deriveHostTrust(out, { hosts, services, kyc, platformReviews, badgeAwards }) {
  const firstService = new Map();
  for (const s of services) {
    if (!s.is_active) continue;
    const cur = firstService.get(s.host_id);
    if (!cur || ts(s.created_at) < ts(cur)) firstService.set(s.host_id, s.created_at);
  }
  const kycAt = new Map(kyc.filter((k) => k.status === 'approved').map((k) => [k.user_id, k.reviewed_at || k.updated_at]));
  const featuredAt = new Map(platformReviews.map((p) => [p.user_id, p.moderated_at || p.updated_at || p.created_at]));

  for (const h of hosts) {
    const since = h.created_at;
    if (h.profile_image && String(h.bio || '').trim() && h.primary_category && String(h.location || '').trim()) {
      ev(out, h.id, 'H22', 'profile', since);
    }
    if (firstService.has(h.id)) ev(out, h.id, 'H23', 'first_service', firstService.get(h.id));
    if (kycAt.has(h.id)) ev(out, h.id, 'H24', 'kyc', kycAt.get(h.id) || since);
    if (h.google_id) ev(out, h.id, 'H25', 'google', since);
    if (h.linkedin_verified_at) ev(out, h.id, 'H26', 'linkedin', h.linkedin_verified_at);
    if (h.business_email_verified_at) ev(out, h.id, 'H27', 'business_email', h.business_email_verified_at);
    if (h.google_calendar_connected || h.calendar_connected) ev(out, h.id, 'H28', 'calendar', since);
    if (featuredAt.has(h.id)) ev(out, h.id, 'H13', 'featured_testimonial', featuredAt.get(h.id));
  }

  for (const a of badgeAwards) {
    const slug = a.badge?.slug;
    if (slug === 'needs-improvement') {
      ev(out, a.vendor_id, 'H20', `badge:${a.id}`, a.assigned_at);
      continue;
    }
    if (a.badge?.is_negative) continue;
    const rule = BADGE_RARITY_RULE[a.badge?.rarity || 'common'] || 'H29';
    ev(out, a.vendor_id, rule, `badge:${a.id}`, a.assigned_at, `Badge earned: ${a.badge?.name || slug}`);
  }
}

function deriveHostCommunity(out, { posts, comments, reactions, hostsById, profilesById }) {
  const isHost = (id) => hostsById.has(id);
  const realPost = (p) => !p.deleted_at && p.admin_note !== 'qa-seed' && p.admin_note !== 'demo-seed';
  const ownerOf = new Map();
  for (const p of posts) {
    if (!realPost(p)) continue;
    ownerOf.set(`post:${p.id}`, p.author_id);
    if (!isHost(p.author_id)) continue;
    if (p.status === 'visible') ev(out, p.author_id, 'H34', `post:${p.id}`, p.created_at);
    if (p.status === 'visible' && p.is_pinned) ev(out, p.author_id, 'H38', `post:${p.id}`, p.created_at);
    if (p.status === 'removed') ev(out, p.author_id, 'H39', `post:${p.id}`, p.moderated_at || p.created_at);
  }
  const commentById = new Map(comments.map((c) => [c.id, c]));
  for (const c of comments) {
    if (c.deleted_at) continue;
    ownerOf.set(`comment:${c.id}`, c.author_id);
    if (!isHost(c.author_id)) continue;
    if (c.status === 'visible') ev(out, c.author_id, 'H35', `comment:${c.id}`, c.created_at);
    if (c.status === 'removed') ev(out, c.author_id, 'H39', `comment:${c.id}`, c.moderated_at || c.created_at);
  }
  for (const p of posts) {
    if (!realPost(p) || !p.accepted_comment_id) continue;
    const c = commentById.get(p.accepted_comment_id);
    if (c && c.status === 'visible' && isHost(c.author_id) && c.author_id !== p.author_id) {
      ev(out, c.author_id, 'H37', `comment:${c.id}`, c.created_at);
    }
  }
  // Likes received. Sock-puppet guard: a liker account younger than 7 days at the
  // time of the like, or a self-like, doesn't count.
  for (const r of reactions) {
    if (r.kind !== 'like') continue;
    const owner = ownerOf.get(`${r.target_type}:${r.target_id}`);
    if (!owner || !isHost(owner) || owner === r.user_id) continue;
    const liker = profilesById.get(r.user_id);
    if (!liker || ts(r.created_at) - ts(liker.created_at) < 7 * DAY) continue;
    ev(out, owner, 'H36', `like:${r.target_type}:${r.target_id}:${r.user_id}`, r.created_at);
  }
}

function deriveHostReferrals(out, { referrals, hostsById }) {
  for (const r of referrals) {
    if (!['qualified', 'rewarded'].includes(r.status) || !hostsById.has(r.referrer_id)) continue;
    ev(out, r.referrer_id, 'H40', `referral:${r.id}`, r.qualified_at || r.updated_at);
  }
}

function deriveGuest(out, { bookings, reviews, disputes, supportThreads, guestIds, bookingsById }) {
  const isGuest = (id) => id && guestIds.has(id);
  const completed = bookings
    .filter((b) => b.status === 'completed' && isGuest(b.guest_id))
    .map((b) => ({ ...b, at: b.completed_at || b.scheduled_at }))
    .filter((b) => b.at)
    .sort((a, b) => ts(a.at) - ts(b.at));
  const seen = new Set();
  for (const b of completed) {
    ev(out, b.guest_id, 'G1', `booking:${b.id}`, b.at);
    const k = `${b.guest_id}|${b.host_id}`;
    if (seen.has(k)) ev(out, b.guest_id, 'G4', `booking:${b.id}`, b.at);
    seen.add(k);
  }
  for (const b of bookings) {
    if (!isGuest(b.guest_id)) continue;
    if (b.status === 'no_show') ev(out, b.guest_id, 'G6', `booking:${b.id}`, b.scheduled_at || b.updated_at);
    if (b.status === 'cancelled' && b.cancelled_by === 'guest' && b.cancelled_at && b.scheduled_at
        && ts(b.scheduled_at) - ts(b.cancelled_at) <= DAY) {
      ev(out, b.guest_id, 'G7', `booking:${b.id}`, b.cancelled_at);
    }
    for (let n = 3; n <= (Number(b.reschedule_count) || 0); n += 1) {
      ev(out, b.guest_id, 'G8', `booking:${b.id}:reschedule:${n}`, b.updated_at || b.created_at || b.scheduled_at);
    }
  }
  for (const r of reviews) {
    if (r.direction !== 'guest_to_host' || !isGuest(r.reviewer_id)) continue;
    if (r.status === 'visible') {
      ev(out, r.reviewer_id, 'G2', `review:${r.id}`, r.created_at);
      if (String(r.comment || '').trim().length >= 50) ev(out, r.reviewer_id, 'G3', `review:${r.id}`, r.created_at);
    }
    if (r.status === 'hidden' && r.moderated_by) ev(out, r.reviewer_id, 'G10', `review:${r.id}`, r.moderated_at || r.created_at);
  }
  // A guest-raised (or chargeback) dispute the admin closed WITHOUT reversing the
  // host's payout = decided against the guest.
  for (const d of disputes) {
    if (d.status !== 'resolved' || d.payout_action === 'reversed' || !['guest', 'razorpay'].includes(d.raised_by)) continue;
    const b = bookingsById.get(d.booking_id);
    if (b && isGuest(b.guest_id)) ev(out, b.guest_id, 'G9', `dispute:${d.id}`, d.resolved_at || d.updated_at);
  }
  for (const t of supportThreads) {
    if (t.participant_type !== 'guest' || !isGuest(t.user_id)) continue;
    if (t.conduct && CONDUCT_RULE[t.conduct]) {
      ev(out, t.user_id, CONDUCT_RULE[t.conduct], `support:${t.id}`, t.updated_at || t.created_at);
    }
    for (let n = 3; n <= (Number(t.reopen_count) || 0); n += 1) {
      ev(out, t.user_id, 'G14', `support:${t.id}:reopen:${n}`, t.reopened_at || t.updated_at);
    }
  }
}

// Daily caps: walk each (person, rule) in time order and zero the rows past the cap.
function applyCaps(events) {
  const sorted = [...events].sort((a, b) => ts(a.occurred_at) - ts(b.occurred_at));
  const counts = new Map();
  for (const e of sorted) {
    const cap = RULES[e.rule].cap;
    if (!cap) continue;
    const k = `${e.profile_id}|${e.rule}|${istDay(e.occurred_at)}`;
    const n = (counts.get(k) || 0) + 1;
    counts.set(k, n);
    if (n > cap.n) { e.points = 0; e.capped = true; }
  }
  return sorted;
}

/**
 * @param {object} src  rows from karmaReconcile.loadSources()
 * @returns {Array} desired karma rows (no ids)
 */
function deriveEvents(src) {
  const hosts = src.hosts || [];
  const hostsById = new Map(hosts.map((h) => [h.id, h]));
  const bookings = src.bookings || [];
  const bookingsById = new Map(bookings.map((b) => [b.id, b]));
  const profilesById = new Map((src.profiles || []).map((p) => [p.id, p]));
  const guestIds = new Set((src.guests || []).map((g) => g.id));
  const ctx = {
    hosts, hostsById, bookings, bookingsById, profilesById, guestIds,
    reviews: src.reviews || [], disputes: src.disputes || [], services: src.services || [],
    kyc: src.kyc || [], platformReviews: src.platformReviews || [], badgeAwards: src.badgeAwards || [],
    posts: src.posts || [], comments: src.comments || [], reactions: src.reactions || [],
    referrals: src.referrals || [], supportThreads: src.supportThreads || [],
  };
  const out = [];
  deriveHostBookings(out, ctx);
  deriveHostReliability(out, ctx);
  deriveHostReviews(out, ctx);
  deriveHostTrust(out, ctx);
  deriveHostCommunity(out, ctx);
  deriveHostReferrals(out, ctx);
  deriveGuest(out, ctx);
  return applyCaps(out);
}

const eventKey = (e) => `${e.profile_id}|${e.subject}|${e.rule}|${e.ref}`;

module.exports = { deriveEvents, eventKey, istDay, istWeek, isSelfBooking };
