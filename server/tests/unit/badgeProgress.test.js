const { buildHostBadges, describeRule, clearSteps } = require('../../services/badgeProgress');

const B = (o) => ({ badge_type: 'automatic', is_negative: false, rule_logic: 'AND', description: '', image_url: '', ...o });
const rule = (badge_id, field, operator, value, group_id = 0) => ({ badge_id, field, operator, value, group_id });

describe('badgeProgress', () => {
  test('count rule → progress step with current/target', () => {
    expect(describeRule(rule('b', 'completed_bookings', '>=', 100), { completed_bookings: 62 }))
      .toMatchObject({ label: 'completed bookings', current: 62, target: 100, met: false, kind: 'count' });
  });

  test('upper-bound hand-over rule is hidden; flag reads as one step; =0 reads as "No …"', () => {
    expect(describeRule(rule('b', 'account_age_days', '<', 730), { account_age_days: 400 })).toBeNull();
    expect(describeRule(rule('b', 'has_custom_domain_email', '=', 1), { has_custom_domain_email: 0 }))
      .toMatchObject({ kind: 'flag', met: false });
    expect(describeRule(rule('b', 'host_cancellations_90d', '=', 0), { host_cancellations_90d: 0 }))
      .toMatchObject({ kind: 'zero', met: true, label: expect.stringMatching(/^No /) });
  });

  test('missing metric (field not computed yet) is never "met"', () => {
    expect(describeRule(rule('b', 'host_cancellations_90d', '=', 0), {}).met).toBe(false);
  });

  test('list: negative hidden, Needs Improvement only when held, warning first', () => {
    const badges = [
      B({ id: 'a', slug: 'hundred-bookings-club', name: '100 Bookings Club' }),
      B({ id: 'n', slug: 'needs-improvement', name: 'Needs Improvement', rule_logic: 'OR' }),
      B({ id: 'x', slug: 'secret', name: 'Admin only', is_negative: true }),
      B({ id: 't', slug: 'top-pick', name: 'Top Pick', badge_type: 'manual' }),
    ];
    const rulesByBadge = new Map([['a', [rule('a', 'completed_bookings', '>=', 100)]]]);
    const snap = { completed_bookings: 5, recent_review_count: 6, recent_avg_rating: 2.4, host_cancellations_90d: 4 };

    const without = buildHostBadges({ badges, rulesByBadge, held: new Map(), snap });
    expect(without.map((b) => b.slug)).toEqual(['hundred-bookings-club', 'top-pick']);

    const withNI = buildHostBadges({ badges, rulesByBadge, held: new Map([['n', { assigned_at: 'x' }]]), snap });
    expect(withNI[0]).toMatchObject({ slug: 'needs-improvement', warning: true, earned: true });
    expect(withNI[0].clear).toHaveLength(2);
    expect(withNI.find((b) => b.slug === 'top-pick')).toMatchObject({ manual: true, steps: [] });
  });

  test('clearSteps names only what triggered it', () => {
    expect(clearSteps({ recent_review_count: 8, recent_avg_rating: 2.5, host_cancellations_90d: 1 })).toHaveLength(1);
    expect(clearSteps({ recent_review_count: 2, recent_avg_rating: 1, host_cancellations_90d: 3 })[0]).toMatch(/cancelled 3 bookings/);
  });
});
