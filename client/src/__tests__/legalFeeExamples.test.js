// The legal pages type their figures, so a price change cannot reword them by itself.
// This fails when a worked example or rate there stops matching what the site quotes
// (lib/morPricing.js, data/plans.js), or when payouts are described as something a host requests.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CALC_PLANS, computeMorBreakdown, EXAMPLE_PAYOUTS } from '../lib/morPricing';
import { PRICES } from '../data/plans';

const page = (f) => fs.readFileSync(path.resolve(__dirname, '..', 'pages', f), 'utf8');

describe('legal pages match the product', () => {
  const fees = page('HostFees.jsx');

  it('the ₹1,000 worked examples use today\'s gateway charge and payouts', () => {
    const gateway = computeMorBreakdown({ targetEarning: 1000, ...CALC_PLANS[1].charge }).pgCharge; // Pro: Starter's commission includes it
    for (const figure of [EXAMPLE_PAYOUTS.pro, EXAMPLE_PAYOUTS.starter, `₹${gateway}`, PRICES.gateway]) expect(fees).toContain(figure);
    expect(fees).not.toMatch(/~2%|₹20\.20|₹978\.80|₹888\.80|₹885\.16/);
  });

  it('states the outcome of the Starter commission, not who funds it, and promises nothing new', () => {
    const words = (f) => page(f).replace(/^\s*\/\/.*$/gm, '').replace(/<[^>]+>|\{' '\}/g, ' ').replace(/\s+/g, ' ');
    for (const f of ['HostFees.jsx', 'HostAgreement.jsx', 'Terms.jsx']) {
      expect(words(f), f).toMatch(/inclusive of applicable payment charges and of taxes at standard rates/);
      expect(words(f), f).not.toMatch(/\bwe (absorb|bear|pay your TDS)|guaranteed|no matter what|out of our margin/i);
    }
    expect(words('HostFees.jsx')).toMatch(/Without a valid PAN on file, a higher deduction can apply/);
  });

  it('states the current commission, Platform Fee and withholding rates', () => {
    for (const k of ['starterCut', 'proCut', 'starterGoods', 'proGoods', 'platformFee', 'feeFloor', 'tds', 'tdsNoPan', 'tcs']) expect(fees, k).toContain(PRICES[k]);
  });

  it.each(['HostFees.jsx', 'HostAgreement.jsx', 'Terms.jsx'])('%s never says a host can request a payout', (f) => {
    expect(page(f)).not.toMatch(/payout you request|request a payout from|Minimum ₹100<\/strong> for a payout/i);
  });
});
