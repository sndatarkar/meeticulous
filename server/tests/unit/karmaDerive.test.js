// Karma rules (spec 2026-12-11, Appendix A). Values asserted via RULES so a
// tuned number never needs a fixture edit; the BEHAVIOUR is what's pinned here.
jest.mock('../../config/supabase', () => ({ supabaseAdmin: {} }));
const { deriveEvents } = require('../../services/karma/karmaDerive');
const { diff } = require('../../services/karma/karmaReconcile');
const { RULES, levelFor, guestStanding } = require('../../config/karmaRules');

const HOST = { id: 'h1', email: 'host@x.com', phone: '9999900000', created_at: '2026-01-01T00:00:00Z' };
const G1 = 'g1';
const day = (d, h = 10) => `2026-11-${String(d).padStart(2, '0')}T${String(h).padStart(2, '0')}:00:00Z`;
const booking = (o) => ({
  id: `b${Math.random().toString(36).slice(2, 8)}`, host_id: 'h1', guest_id: G1, guest_name: 'Priya',
  status: 'completed', payment_status: 'paid', customer_total: 500, scheduled_at: day(1), completed_at: day(1), ...o,
});
const run = (src) => deriveEvents({ hosts: [HOST], profiles: [{ id: G1, role: 'guest', created_at: '2025-01-01T00:00:00Z' }], guests: [{ id: G1 }], ...src });
const of = (events, rule, who = 'h1') => events.filter((e) => e.rule === rule && e.profile_id === who);
const sum = (events, who) => events.filter((e) => e.profile_id === who).reduce((s, e) => s + e.points, 0);

describe('host bookings', () => {
  test('paid vs free completion, first-ever guest bonus, active month', () => {
    const e = run({ bookings: [booking({ id: 'p1' }), booking({ id: 'f1', guest_id: null, guest_phone: '8888800000', payment_status: 'unpaid', customer_total: 0, completed_at: day(2) })] });
    expect(of(e, 'H1')).toHaveLength(1);
    expect(of(e, 'H2')).toHaveLength(1);
    expect(of(e, 'H4')).toHaveLength(2); // two different guests, both first-ever
    expect(of(e, 'H5').map((x) => x.ref)).toEqual(['month:2026-11']);
    expect(of(e, 'H1')[0].points).toBe(RULES.H1.points);
  });

  test('self-booking earns nothing (id, email or phone match)', () => {
    const e = run({ bookings: [
      booking({ guest_id: 'h1' }),
      booking({ guest_id: null, guest_email: 'HOST@x.com' }),
      booking({ guest_id: null, guest_phone: '+91 99999 00000' }),
    ] });
    expect(e.filter((x) => x.profile_id === 'h1')).toEqual([]);
  });

  test('repeat guest bonus at most once per 7 days', () => {
    const e = run({ bookings: [
      booking({ completed_at: day(1) }), booking({ completed_at: day(3) }),
      booking({ completed_at: day(5) }), booking({ completed_at: day(12) }),
    ] });
    expect(of(e, 'H3')).toHaveLength(2); // day 3 (first repeat) and day 12 (≥7 days later)
  });

  test('paid completions cap at 20/day; extra rows kept at 0 points', () => {
    const many = Array.from({ length: 22 }, (_, i) => booking({ guest_id: `g${i}`, completed_at: day(4, 3) }));
    const h1 = of(run({ bookings: many }), 'H1');
    expect(h1).toHaveLength(22);
    expect(h1.filter((x) => x.capped)).toHaveLength(2);
    expect(h1.filter((x) => x.capped).every((x) => x.points === 0)).toBe(true);
  });

  test('4 consecutive booked weeks earn one streak award', () => {
    const e = run({ bookings: [2, 9, 16, 23].map((d) => booking({ completed_at: day(d) })) });
    expect(of(e, 'H6')).toHaveLength(1);
  });
});

describe('host reviews and reliability', () => {
  const review = (o) => ({ id: `r${Math.random()}`, host_id: 'h1', reviewer_id: G1, direction: 'guest_to_host', status: 'visible', rating: 5, comment: '', created_at: day(2), ...o });

  test('star rating maps to points; 3★ writes nothing; hidden reviews never count', () => {
    const e = run({ reviews: [review({ rating: 5 }), review({ rating: 3 }), review({ rating: 1 }), review({ rating: 5, status: 'hidden' })] });
    expect(of(e, 'H7')).toHaveLength(1);
    expect(of(e, 'H9')).toHaveLength(0);
    expect(of(e, 'H11')).toHaveLength(1);
  });

  test('5★ with 50+ chars of text adds the written-feedback bonus', () => {
    const e = run({ reviews: [review({ comment: 'x'.repeat(50) })] });
    expect(of(e, 'H12')).toHaveLength(1);
  });

  test('host cancel: late (≤24h) replaces the normal penalty', () => {
    const e = run({ bookings: [
      booking({ id: 'c1', status: 'cancelled', cancelled_by: 'host', scheduled_at: day(10, 12), cancelled_at: day(10, 2) }),
      booking({ id: 'c2', status: 'cancelled', cancelled_by: 'host', scheduled_at: day(20, 12), cancelled_at: day(10, 2) }),
      booking({ id: 'c3', status: 'cancelled', cancelled_by: 'guest', scheduled_at: day(10, 12), cancelled_at: day(10, 2) }),
    ] });
    expect(of(e, 'H16').map((x) => x.ref)).toEqual(['booking:c1']);
    expect(of(e, 'H15').map((x) => x.ref)).toEqual(['booking:c2']);
  });

  test('dispute: payout reversed = against host; otherwise against a guest who raised it', () => {
    const b1 = booking({ id: 'd1' });
    const b2 = booking({ id: 'd2' });
    const e = run({ bookings: [b1, b2], disputes: [
      { id: 'x1', booking_id: 'd1', raised_by: 'guest', status: 'resolved', payout_action: 'reversed', resolved_at: day(5) },
      { id: 'x2', booking_id: 'd2', raised_by: 'guest', status: 'resolved', payout_action: 'none', resolved_at: day(5) },
      { id: 'x3', booking_id: 'd2', raised_by: 'guest', status: 'open', payout_action: 'none' },
    ] });
    expect(of(e, 'H18')).toHaveLength(1);
    expect(of(e, 'G9', G1)).toHaveLength(1);
  });
});

describe('host trust, badges, community', () => {
  test('badge bonus follows rarity; Needs Improvement is a penalty', () => {
    const e = run({ badgeAwards: [
      { id: 'a1', vendor_id: 'h1', assigned_at: day(3), badge: { slug: 'five-star-host', rarity: 'rare' } },
      { id: 'a2', vendor_id: 'h1', assigned_at: day(3), badge: { slug: 'needs-improvement', rarity: 'common' } },
    ] });
    expect(of(e, 'H31')).toHaveLength(1);
    expect(of(e, 'H20')).toHaveLength(1);
    expect(of(e, 'H29')).toHaveLength(0);
  });

  test('seeded community posts never earn; likes from new accounts and self-likes do not count', () => {
    const e = deriveEvents({
      hosts: [HOST],
      profiles: [{ id: 'old', created_at: '2025-01-01T00:00:00Z' }, { id: 'new', created_at: day(9) }, { id: 'h1', created_at: '2025-01-01T00:00:00Z' }],
      posts: [
        { id: 'p1', author_id: 'h1', status: 'visible', created_at: day(10) },
        { id: 'p2', author_id: 'h1', status: 'visible', admin_note: 'qa-seed', created_at: day(10) },
      ],
      reactions: [
        { user_id: 'old', target_type: 'post', target_id: 'p1', kind: 'like', created_at: day(11) },
        { user_id: 'new', target_type: 'post', target_id: 'p1', kind: 'like', created_at: day(11) },
        { user_id: 'h1', target_type: 'post', target_id: 'p1', kind: 'like', created_at: day(11) },
      ],
    });
    expect(of(e, 'H34')).toHaveLength(1);
    expect(of(e, 'H36')).toHaveLength(1);
  });
});

describe('guest karma', () => {
  test('a support thread alone costs nothing; only the admin conduct tag does', () => {
    const e = run({ supportThreads: [
      { id: 's1', user_id: G1, participant_type: 'guest', conduct: null, created_at: day(2) },
      { id: 's2', user_id: G1, participant_type: 'guest', conduct: 'abusive', created_at: day(2) },
    ] });
    expect(e.filter((x) => x.profile_id === G1).map((x) => x.rule)).toEqual(['G11']);
  });

  test('no-show, late cancel, 3rd+ reschedule, repeat booking', () => {
    const e = run({ bookings: [
      booking({ id: 'n1', status: 'no_show' }),
      booking({ id: 'n2', status: 'cancelled', cancelled_by: 'guest', scheduled_at: day(10, 12), cancelled_at: day(10, 1) }),
      booking({ id: 'n3', status: 'confirmed', reschedule_count: 4 }),
      booking({ id: 'n4', completed_at: day(2) }), booking({ id: 'n5', completed_at: day(3) }),
    ] });
    expect(of(e, 'G6', G1)).toHaveLength(1);
    expect(of(e, 'G7', G1)).toHaveLength(1);
    expect(of(e, 'G8', G1)).toHaveLength(2); // reschedules 3 and 4
    expect(of(e, 'G4', G1)).toHaveLength(1);
    expect(guestStanding(sum(e, G1)).score).toBe(100 + sum(e, G1));
  });
});

describe('levels and diff', () => {
  test('levelFor thresholds and next-level distance', () => {
    expect(levelFor(0)).toMatchObject({ name: 'Newcomer', next: { name: 'Rising', needed: 100 } });
    expect(levelFor(1500).name).toBe('Trusted');
    expect(levelFor(-40).name).toBe('Newcomer');
    expect(levelFor(30000).next).toBeNull();
  });

  test('diff inserts the missing, reverses the unjustified, never touches manual rows', () => {
    const desired = [{ profile_id: 'h1', subject: 'host', rule: 'H1', ref: 'booking:a', points: 10 }];
    const live = [
      { id: 'L1', profile_id: 'h1', subject: 'host', rule: 'H7', ref: 'review:gone', points: 15 },
      { id: 'L2', profile_id: 'h1', subject: 'host', rule: 'H42', ref: 'admin:1', points: 50 },
    ];
    const { toInsert, toReverse } = diff(desired, live);
    expect(toInsert.map((x) => x.ref)).toEqual(['booking:a']);
    expect(toReverse.map((x) => x.id)).toEqual(['L1']);
  });
});
