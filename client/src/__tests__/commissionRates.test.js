// One set of commission rates. The server charges subscription_plans.commission_rates
// (planService.getRate); data/plans.js is the website's copy. This fails when the two
// differ, and when any public text states a Meeticulous rate that is neither.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT,
  PLAN_MATRIX, commissionLines, GATEWAY_RATE, TDS_RATE, PRO_SAVING_RATE, PRO_ANNUAL_BREAKEVEN, PRO_MONTHLY_BREAKEVEN,
  PRO_YEARLY_INR, PRO_MONTHLY_INR,
} from '../data/plans';
import { CALC_PLANS } from '../lib/morPricing';
import { resolvePrices } from './helpers/priceText';

const CLIENT = path.resolve(__dirname, '..', '..');
const read = (p) => fs.readFileSync(path.join(CLIENT, p), 'utf8');
const walk = (p) => {
  const abs = path.join(CLIENT, p);
  if (fs.statSync(abs).isFile()) return [p];
  return fs.readdirSync(abs).flatMap((f) => walk(`${p}/${f}`));
};

describe('commission rates', () => {
  it.each([
    ['STARTER_RATES', STARTER_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT],
    ['PRO_RATES', PRO_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT],
  ])('match the server %s', (name, appointments, goods) => {
    const row = read('../server/services/planService.js').match(new RegExp(`const ${name} = \\{([^}]*)\\}`))[1];
    const rate = (k) => Number(row.match(new RegExp(`\\b${k}: ([\\d.]+)`))[1]);
    expect(rate('appointments')).toBe(appointments);
    expect([rate('products'), rate('courses'), rate('memberships')]).toEqual([goods, goods, goods]);
  });

  it('what Pro saves matches the server (server/lib/proSaving.js), so site and emails quote one break-even', () => {
    const server = read('../server/lib/proSaving.js');
    expect(Number(server.match(/GATEWAY_RATE = ([\d.]+)/)[1])).toBe(GATEWAY_RATE);
    const tds = Number(read('../server/lib/pricingEngine.js').match(/WITHHOLDING_DEFAULTS\s*=[\s\S]*?tdsRate:\s*([\d.]+)/)[1]);
    expect(tds).toBe(TDS_RATE);
    const rate = STARTER_COMMISSION_PCT / 100 - GATEWAY_RATE - tds;
    expect(PRO_SAVING_RATE).toBeCloseTo(rate, 10);
    expect([PRO_ANNUAL_BREAKEVEN, PRO_MONTHLY_BREAKEVEN]).toEqual([Math.ceil(PRO_YEARLY_INR / 12 / rate), Math.ceil(PRO_MONTHLY_INR / rate)]);
    expect([PRO_ANNUAL_BREAKEVEN, PRO_MONTHLY_BREAKEVEN]).toEqual([1528, 3043]);
  });

  it('drive the pricing table and the calculator', () => {
    const rows = PLAN_MATRIX.flatMap((g) => g.rows).filter((r) => /^Commission on/.test(r.label));
    expect(rows.map((r) => [parseFloat(r.free), parseFloat(r.premium)])).toEqual([
      [STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT], [STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT],
    ]);
    expect(CALC_PLANS.map((p) => [p.charge.commissionRate, p.goodsRate])).toEqual([[0.09, 0.12], [0, 0.06]]);
  });

  it('a plan card reads the row checkout charges from', () => {
    expect(commissionLines({ commission_percentage: 9, commission_rates: { appointments: 8, products: 11, courses: 11, memberships: 11 } }))
      .toEqual(['8% commission on appointments', '11% on products, courses & memberships']);
    expect(commissionLines({ commission_rates: { appointments: 0, products: 6, courses: 7, memberships: 6 } }))
      .toEqual(['0% commission on appointments', '6% on products', '7% on courses', '6% on memberships']);
    expect(commissionLines({ commission_percentage: 9 })).toEqual(['9% commission on appointments']);
  });

  it('no public text states another rate as ours', () => {
    const ours = [STARTER_COMMISSION_PCT, PRO_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT];
    const files = ['src/pages', 'src/components', 'src/data', 'src/content', 'src/lib', 'public/llms.txt', 'public/site.webmanifest', 'index.html', '../docs/help']
      .flatMap(walk)
      .filter((f) => /\.(jsx?|txt|md|html|webmanifest)$/.test(f) && !/__tests__|\.test\./.test(f));
    expect(files.length).toBeGreaterThan(200);
    // "N% platform commission", "N% commission per/on paid booking", "Starter takes N%".
    const claim = /(\d+(?:\.\d+)?)% (?:Meeticulous )?platform commission|(\d+(?:\.\d+)?)% commission (?:per|on|applies)\b|\b(?:Starter|Pro)\b (?:plan )?(?:takes|charges|is) (?:a )?(\d+(?:\.\d+)?)%/g;
    const hits = files.flatMap((f) => resolvePrices(read(f)).split('\n').flatMap((line, i) => {
      if (/Topmate/.test(line)) return []; // their rates
      return [...line.matchAll(claim)].filter((m) => !ours.includes(Number(m[1] ?? m[2] ?? m[3]))).map((m) => `${f}:${i + 1} "${m[0]}"`);
    }));
    expect(hits).toEqual([]);
  });

  it('a bare "0% commission" never ships outside the app bundle either', () => {
    for (const f of ['public/site.webmanifest', 'index.html', 'scripts/prerender.mjs']) {
      for (const line of read(f).split('\n')) if (/\b0% (\w+ ){0,3}commission/i.test(line)) expect(line).toMatch(/\bPro\b/);
    }
  });
});
