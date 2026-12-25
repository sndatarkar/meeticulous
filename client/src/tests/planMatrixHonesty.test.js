// /pricing lists only what the product does (host plans audit, 2026-12-18).
// Peer benchmarks are not built; social links are free on every plan, so neither
// may appear as a Pro benefit or a plan difference.
import { describe, expect, it } from 'vitest';
import { CARD_FEATURES, FREE_PLAN, PLAN_MATRIX, PREMIUM_PLAN } from '../data/plans';
import { BENEFITS } from '../pages/upgrade/offerModel';

const cells = (r) => [r.label, r.free, r.premium].map((c) => (typeof c === 'object' && c ? `${c.v} ${c.tip}` : String(c)));
const strings = [
  ...PLAN_MATRIX.flatMap((g) => g.rows.flatMap(cells)),
  ...PREMIUM_PLAN.features,
  ...FREE_PLAN.features,
  ...Object.values(CARD_FEATURES).flat(),
  ...Object.values(BENEFITS),
];

describe('plan copy honesty', () => {
  it('never promises benchmarks', () => {
    expect(strings.filter((s) => /benchmark/i.test(s))).toEqual([]);
  });

  it('never sells a social-link count or a social-links row', () => {
    expect(strings.filter((s) => /social/i.test(s))).toEqual([]);
    expect(strings.filter((s) => /\b\d+\s+(social|links?)\b|all 15/i.test(s))).toEqual([]);
  });

  it('testimonials are unlimited on both plans', () => {
    const row = PLAN_MATRIX.flatMap((g) => g.rows).find((r) => /testimonial/i.test(r.label));
    expect(row).toMatchObject({ free: 'Unlimited', premium: 'Unlimited' });
  });
});
