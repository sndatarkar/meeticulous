// Starter's 9% on appointments covers the payment charge, GST, TDS and TCS (founder, 25 December 2026).
// This fails with file:line when any public text still says those come on top, or promises the same on Pro.
// Words to use: data/allIn.js. Dated articles and the changelog keep their history where marked below.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import * as words from '../data/allIn';
import { resolvePrices } from './helpers/priceText';

const CLIENT = path.resolve(__dirname, '..', '..');
const SCAN = ['src/pages', 'src/components', 'src/data', 'src/content', 'src/config', 'src/lib', 'src/utils',
  'public/llms.txt', 'public/ai-catalog.json', 'public/.well-known/ard.json', 'public/site.webmanifest', 'index.html', 'scripts/llmsTxt.mjs', '../docs/help'];
const SKIP = /__tests__|\.test\.|\/admin\/|\/hostlab\/|src\/data\/changelog\.js/; // tests, staff tools, mock-ups, history

// Someone else's fees, or our Pro plan, where the charge really is separate.
const NOT_STARTER = /\bPro\b|PREM\b|PREMIUM_PLAN|Topmate|SuperProfile|Calendly|Cal\.com|TidyCal|Setmore|Acuity|SimplyBook|Zoho|Stripe|PayPal|Instamojo|Exly|Graphy|Sloth|Gumroad|Etsy|MintLink|[Ss]ome platforms|your own Razorpay|MDR|A payment gateway adds|these plans/;
// The contracts list what may be deducted on any plan; legalFeeExamples.test.js guards those.
const LEGAL = /src\/pages\/(?:HostFees|HostAgreement|Terms)\.jsx/;
const CHARGE = '(?:gateway|payment|processing|transaction)[^.?!`"]{0,30}(?:charge|fee|cost)s?';
const APART = '(?:separate(?:ly)?|extra|on top|not included|appl(?:y|ies) on both|passed through|come[s]? (?:off|out of)|deducted)';

export const RULES = [
  { why: 'Starter\'s 9% covers the payment charge, GST, TDS and TCS: say it is Pro that pays them', ok: NOT_STARTER, skip: LEGAL,
    re: new RegExp(`${CHARGE}[^.?!]{0,90}\\b${APART}\\b|\\b${APART}\\b[^.?!]{0,60}${CHARGE}`, 'i') },
  { why: 'the payment charge does not apply on both plans',
    re: new RegExp(`${CHARGE}[^.?!]{0,60}(?:on|to) (?:both|every|all) plans?|both plans[^.?!]{0,60}\\b(?:pay|less|plus|minus)\\b[^.?!]{0,30}${CHARGE}`, 'i') },
  { why: 'old payout or break-even figure', re: /₹\s?(?:888\.80|885(?:\.16)?|978\.80|1,11[01]|2,21[0-2]|2,200 (?:a month|of appointments))(?![\d,])/ },
  { why: '9% has nothing added to it', re: /\b9%(?: commission)?\s?(?:\+|plus|and then)\s?(?:18% )?(?:GST|gateway|payment|tax|TDS)/i },
  { why: 'Pro appointments are 0% commission, not all-in', ok: /product|course|membership|goods|Starter|12% minus|MintLink/i,
    re: /\bPro\b[^.?!]{0,80}(?:all-in\b|everything included|whole bill)|(?:all-in\b|everything included|whole bill)[^.?!]{0,60}\bon Pro\b/i },
];
// Hand-typed payouts: read PRICES.starterOn1000. Articles and legal pages type them on purpose.
const TYPED_PAYOUT = /₹\s?(?:910|861)\b(?![,.]\d)/;
const MAY_TYPE = /src\/data\/blogPosts\.js|src\/pages\/(?:HostFees|HostAgreement|Terms)\.jsx/;

const walk = (p) => (fs.statSync(path.join(CLIENT, p)).isFile() ? [p] : fs.readdirSync(path.join(CLIENT, p)).flatMap((f) => walk(`${p}/${f}`)));
const files = SCAN.flatMap(walk).filter((f) => /\.(jsx?|mjs|txt|md|html|json|webmanifest)$/.test(f) && !SKIP.test(f));

/** Comments are not copy; line numbers stay. */
const uncomment = (f, text) => (!/\.m?jsx?$/.test(f) ? text : text
  .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
  .replace(/(^|[\s;,{}()\]])\/\/(?!\S*\.(?:com|in|io|org)).*$/gm, '$1'));
const sentences = (line) => line.split(/(?<=[.?!])\s+/);

export const hitsIn = (f, text) => uncomment(f, text).split('\n').flatMap((raw, i) => {
  if (/\bquote:/.test(raw)) return []; // a customer's own words
  const line = resolvePrices(raw);
  const found = sentences(line).flatMap((s) => RULES.filter((r) => !r.skip?.test(f) && r.re.test(s) && !r.ok?.test(s)).map((r) => `${f}:${i + 1} "${s.trim().slice(0, 140)}" (${r.why})`));
  if (TYPED_PAYOUT.test(raw) && !MAY_TYPE.test(f)) found.push(`${f}:${i + 1} (typed payout: read PRICES.starterOn1000)`);
  return found;
});

describe('9% is the whole bill', () => {
  it('scans the whole site', () => {
    expect(files.length).toBeGreaterThan(300);
    for (const f of ['src/data/blogPosts.js', 'src/pages/HostFees.jsx', 'public/llms.txt', '../docs/help/pricing-and-commission.md']) expect(files).toContain(f);
  });

  it('the words come out as the founder approved them', () => {
    expect(words.ALL_IN_LINE).toBe("9%. That's the whole bill.");
    expect(words.ALL_IN_EXAMPLE_LINE).toBe('You charge ₹1,000. You get ₹910.');
    expect(words.ALL_IN_SHORT).toBe('9% covers the payment charge, GST, TDS and TCS.');
    expect(words.ALL_IN_VS_TOPMATE).toBe("Topmate says 10%. Then adds GST and the payment charge. On ₹1,000, you'd get about ₹858 there and ₹910 here.");
    expect(words.PRO_LINE).toBe('0% commission. You pay only the payment charge and tax.');
  });

  it('no public text still charges Starter extra, or calls Pro appointments all-in', () => {
    expect(files.flatMap((f) => hitsIn(f, fs.readFileSync(path.join(CLIENT, f), 'utf8')))).toEqual([]);
  });

  it('catches the old wording, and lets the new wording through', () => {
    const bad = ['Payment gateway charges are separate on both plans.', 'Starter takes 9% plus GST.', 'You keep ₹885.16 of ₹1,000.', 'Pro is 0% on appointments, everything included.',
      'You pay 9%. Gateway charges are extra.'];
    for (const s of bad) expect(hitsIn('x.md', s), s).not.toEqual([]);
    const good = [words.ALL_IN_NOTE, words.ALL_IN_NO_PAN, words.PRO_LINE, words.ALL_IN_VS_TOPMATE, 'On Pro, the payment charge and tax come off your payout.', 'Pro takes 6% on products, everything included.'];
    for (const s of good) expect(hitsIn('x.md', s).filter((h) => !/typed payout/.test(h)), s).toEqual([]);
  });
});
