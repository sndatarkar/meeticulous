/**
 * tests/unit/badgeEngine.test.js
 * Badge engine tests — pure rule evaluation + mocked-DB evaluate() pass.
 */

const mockDb = {
  vendor_metrics: [],
  badges: [],
  badge_rules: [],
  vendor_badges: [],
  inserted: [],
  revokedIds: [],
};

jest.mock('../../config/supabase', () => {
  const filterRows = (rows, filters) =>
    rows.filter((r) => filters.every((f) => {
      if (f.op === 'eq') return r[f.col] === f.val;
      if (f.op === 'is') return r[f.col] === f.val;
      if (f.op === 'in') return f.val.includes(r[f.col]);
      if (f.op === 'gte') return r[f.col] >= f.val;
      return true;
    }));

  const admin = {
    from(table) {
      const filters = [];
      const builder = {
        select() { return builder; },
        eq(col, val) { filters.push({ op: 'eq', col, val }); return builder; },
        is(col, val) { filters.push({ op: 'is', col, val }); return builder; },
        in(col, val) { filters.push({ op: 'in', col, val }); return builder; },
        gte(col, val) { filters.push({ op: 'gte', col, val }); return builder; },
        insert(rows) {
          mockDb.inserted.push(...[].concat(rows));
          return Promise.resolve({ error: null });
        },
        update(_changes) {
          return {
            in(_col, ids) {
              mockDb.revokedIds.push(...ids);
              return Promise.resolve({ error: null });
            },
          };
        },
        then(resolve) {
          resolve({ data: filterRows(mockDb[table] || [], filters), error: null });
        },
      };
      return builder;
    },
  };
  return { supabaseAdmin: admin, supabase: admin };
});

const {
  evaluateRule, evaluateBadge, evaluate, METRIC_FIELDS, isCustomDomainEmail, loadSnapshots,
} = require('../../services/badgeEngine');

const SNAP = {
  vendor_id: 'v1', completed_bookings: 120, revenue: 50000, avg_rating: 4.9,
  review_count: 30, five_star_reviews: 25, one_star_reviews: 0,
  avg_response_time_minutes: 0, active_days: 80, login_streak: 0,
  repeat_customers: 12, customer_count: 90, cancellation_count: 2,
  inactive_days: 3, account_age_days: 400,
  // Attribute metrics (0/1) — see v3.173 (Google/LinkedIn verification badges).
  has_google_identity: 1, linkedin_verified: 0, is_founding_member: 0,
  has_custom_domain_email: 0, featured_testimonial: 0, host_cancellations_90d: 0,
  guest_review_count: 0, guest_avg_rating: 0, guest_five_star_reviews: 0,
  recent_review_count: 0, recent_avg_rating: 0,
};

describe('badgeEngine — rule evaluation', () => {
  test('all metric fields (14 PRD + 2 attribute) are supported', () => {
    expect(METRIC_FIELDS).toHaveLength(23);
    expect(METRIC_FIELDS).not.toContain('login_streak');
    expect(METRIC_FIELDS).toEqual(expect.arrayContaining(['has_google_identity', 'linkedin_verified', 'is_founding_member']));
    METRIC_FIELDS.forEach((f) => expect(SNAP).toHaveProperty(f));
  });

  test('operators behave correctly', () => {
    expect(evaluateRule(SNAP, { field: 'completed_bookings', operator: '>=', value: 100 })).toBe(true);
    expect(evaluateRule(SNAP, { field: 'completed_bookings', operator: '<', value: 100 })).toBe(false);
    expect(evaluateRule(SNAP, { field: 'cancellation_count', operator: '=', value: 2 })).toBe(true);
    expect(evaluateRule(SNAP, { field: 'avg_rating', operator: '>', value: 4.8 })).toBe(true);
    expect(evaluateRule(SNAP, { field: 'inactive_days', operator: '<=', value: 3 })).toBe(true);
  });

  test('unknown field or operator fails closed', () => {
    expect(evaluateRule(SNAP, { field: 'made_up_field', operator: '>=', value: 1 })).toBe(false);
    expect(evaluateRule(SNAP, { field: 'revenue', operator: '!=', value: 1 })).toBe(false);
  });

  test('AND logic: all rules must pass', () => {
    const badge = { rule_logic: 'AND' };
    const rules = [
      { field: 'avg_rating', operator: '>=', value: 4.8, group_id: 0 },
      { field: 'review_count', operator: '>=', value: 25, group_id: 0 },
    ];
    expect(evaluateBadge(SNAP, badge, rules)).toBe(true);
    expect(evaluateBadge({ ...SNAP, review_count: 10 }, badge, rules)).toBe(false);
  });

  test('OR logic across groups: any group passing is enough', () => {
    const badge = { rule_logic: 'OR' };
    const rules = [
      { field: 'completed_bookings', operator: '>=', value: 1000, group_id: 0 }, // fails
      { field: 'avg_rating', operator: '>=', value: 4.8, group_id: 1 },          // passes
    ];
    expect(evaluateBadge(SNAP, badge, rules)).toBe(true);
  });

  test('badge with zero rules never awards', () => {
    expect(evaluateBadge(SNAP, { rule_logic: 'AND' }, [])).toBe(false);
  });
});

describe('badgeEngine — evaluate() pass', () => {
  const HUNDRED_CLUB = {
    id: 'b1', name: 'Hundred Club', badge_type: 'automatic', status: 'active', rule_logic: 'AND',
  };
  const RULE = { id: 'r1', badge_id: 'b1', field: 'completed_bookings', operator: '>=', value: 100, group_id: 0 };

  beforeEach(() => {
    mockDb.badges = [HUNDRED_CLUB];
    mockDb.badge_rules = [RULE];
    mockDb.vendor_metrics = [SNAP, { ...SNAP, vendor_id: 'v2', completed_bookings: 5 }];
    mockDb.vendor_badges = [];
    mockDb.inserted = [];
    mockDb.revokedIds = [];
  });

  test('awards qualifying vendor, skips non-qualifying', async () => {
    const result = await evaluate();
    expect(result.awarded).toBe(1);
    expect(mockDb.inserted[0]).toMatchObject({ vendor_id: 'v1', badge_id: 'b1', assigned_by: null });
  });

  test('does not duplicate an existing award', async () => {
    mockDb.vendor_badges = [{ id: 'vb1', vendor_id: 'v1', badge_id: 'b1', assigned_by: null, revoked_at: null }];
    const result = await evaluate();
    expect(result.awarded).toBe(0);
  });

  test('revokes engine-awarded badge when rules no longer pass', async () => {
    mockDb.vendor_metrics = [{ ...SNAP, completed_bookings: 50 }];
    mockDb.vendor_badges = [{ id: 'vb1', vendor_id: 'v1', badge_id: 'b1', assigned_by: null, revoked_at: null }];
    const result = await evaluate();
    expect(result.revoked).toBe(1);
    expect(mockDb.revokedIds).toContain('vb1');
  });

  test('NEVER auto-revokes a manually-assigned badge', async () => {
    mockDb.vendor_metrics = [{ ...SNAP, completed_bookings: 50 }];
    mockDb.vendor_badges = [{ id: 'vb1', vendor_id: 'v1', badge_id: 'b1', assigned_by: 'admin-1', revoked_at: null }];
    const result = await evaluate();
    expect(result.revoked).toBe(0);
  });

  test('no active automatic badges → no-op', async () => {
    mockDb.badges = [];
    const result = await evaluate();
    expect(result).toEqual({ evaluated: 0, awarded: 0, revoked: 0 });
  });
});

describe('badgeEngine — computed attribute metrics', () => {
  test('custom-domain email: own domain yes, consumer mail no', () => {
    expect(isCustomDomainEmail('a@clinic.in')).toBe(true);
    expect(isCustomDomainEmail('A@Gmail.com')).toBe(false);
    expect(isCustomDomainEmail('a@rediffmail.com')).toBe(false);
    expect(isCustomDomainEmail('a@ymail.com')).toBe(false);
    expect(isCustomDomainEmail('')).toBe(false);
    expect(isCustomDomainEmail(null)).toBe(false);
  });

  test('loadSnapshots adds has_custom_domain_email + featured_testimonial', async () => {
    mockDb.vendor_metrics = [SNAP, { ...SNAP, vendor_id: 'v2' }];
    mockDb.profiles = [{ id: 'v1', email: 'dr@clinic.in' }, { id: 'v2', email: 'x@gmail.com' }];
    mockDb.platform_reviews = [
      { user_id: 'v1', status: 'approved', consent_public: true },
      { user_id: 'v2', status: 'pending', consent_public: true },
    ];
    const recent = new Date().toISOString();
    mockDb.bookings = [
      { host_id: 'v1', cancelled_by: 'host', cancelled_at: recent },
      { host_id: 'v1', cancelled_by: 'host', cancelled_at: '2020-01-01T00:00:00Z' }, // outside 90d
      { host_id: 'v1', cancelled_by: 'guest', cancelled_at: recent },               // guest: never counts
    ];
    const [a, b] = await loadSnapshots();
    expect(a.host_cancellations_90d).toBe(1);
    expect(b.host_cancellations_90d).toBe(0);
    expect(a).toMatchObject({ has_custom_domain_email: 1, featured_testimonial: 1 });
    expect(b).toMatchObject({ has_custom_domain_email: 0, featured_testimonial: 0 });
    expect(METRIC_FIELDS).toEqual(expect.arrayContaining(['has_custom_domain_email', 'featured_testimonial']));
  });
});

describe('badgeEngine — guest rating metrics', () => {
  test('only guest_to_host visible reviews count; recent = latest 10', async () => {
    mockDb.vendor_metrics = [SNAP];
    mockDb.profiles = [{ id: 'v1', email: 'x@gmail.com' }];
    mockDb.platform_reviews = [];
    mockDb.bookings = [];
    const day = (n) => new Date(Date.UTC(2026, 0, n)).toISOString();
    mockDb.reviews = [
      // 5 old one-star reviews, then 10 newer five-star ones
      ...[1, 2, 3, 4, 5].map((n) => ({ host_id: 'v1', rating: 1, created_at: day(n), direction: 'guest_to_host', status: 'visible' })),
      ...[6, 7, 8, 9, 10, 11, 12, 13, 14, 15].map((n) => ({ host_id: 'v1', rating: 5, created_at: day(n), direction: 'guest_to_host', status: 'visible' })),
      { host_id: 'v1', rating: 1, created_at: day(20), direction: 'host_to_guest', status: 'visible' }, // host rating a guest
      { host_id: 'v1', rating: 1, created_at: day(21), direction: 'guest_to_host', status: 'hidden' },  // moderated out
    ];
    const [a] = await loadSnapshots();
    expect(a).toMatchObject({
      guest_review_count: 15, guest_five_star_reviews: 10, guest_avg_rating: 3.67,
      recent_review_count: 10, recent_avg_rating: 5,
    });
  });
});
