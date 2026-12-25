// Every price, fee and promise on the site reads from data/plans.js (founder, 2026-12-24).
// This runs in the CI client job and fails with file:line when site copy
//   1. uses a phrase that is not true, or
//   2. types one of our prices or rates by hand instead of reading PRICES.
//
// To fix a hit: in code use `${PRICES.proYear}`; in docs/help/*.md and public/llms.txt
// use {{proYear}}. The names are in data/plans.js. Add to EXCEPTIONS only when a file
// truly cannot read them, and say why.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PRICES } from '../data/plans';

const CLIENT = path.resolve(__dirname, '..', '..');
const SCAN = ['src/pages', 'src/components', 'src/data', 'src/content', 'src/config', 'src/lib', 'src/utils', 'public/llms.txt', 'public/site.webmanifest', 'index.html', '../docs/help'];
const NOT_SITE_COPY = /__tests__|\.test\.|\/admin\/|\/hostlab\//; // tests, staff tools, mock-ups

const PHRASES = [
  { why: 'say the rate, not "small"', re: /small commission/i },
  { why: 'we cannot promise that', re: /nobody forgets/i },
  { why: 'free sessions and unpaid holds are on calendars too', re: /slot on your calendar is already paid for/i },
  { why: 'nothing here is end-to-end encrypted', re: /end-to-end encrypt(ed|ion)/i },
  { why: 'data is shared with the services that run Meeticulous', re: /never shared/i },
  { why: 'WhatsApp reminders on Starter run for 14 days, not 60', re: /WhatsApp.{0,200}\b(60|sixty)[- ]days?\b|\b(60|sixty)[- ]days?\b.{0,200}WhatsApp|first booking.{0,30}before 1 January 2027/i },
  { why: 'a placeholder nobody filled in', re: /\{\{[A-Z][A-Z_]{2,}\}\}/ },
  { why: 'old break-even: read PRICES.breakEvenYearly / breakEvenMonthly', re: /₹1,111 a month|₹2,212\b|₹2,200 of appointments/ },
];

const goods = '(?:products?|courses?|memberships?|goods)';
const TYPED = [
  { why: 'Pro price', re: /₹\s?1,?199\b|₹\s?199(?=\s?(?:\/|a |per )\s?mo)|(?:monthly|yearly|annual)\w*\s*[:=]\s*(?:199|1199)\b/i },
  { why: 'founding price', re: /₹\s?899\b/ },
  { why: 'Pro price per day or per month', re: /₹3\.28|₹99(?:\.92)?(?=\s?(?:\/|a |per )\s?mo)/ },
  { why: 'break-even', re: /₹1,11[01]\b|₹2,21[0-2]\b|₹1,5(?:28|30)\b|₹3,0(?:43|50)\b/ },
  { why: 'appointment commission', re: /(?<![\d.])[09]%(?=[^%"'`]{0,50}(?:commission|appointment|per (?:paid )?booking|on Pro\b))|commission[^%"'`.]{0,30}(?<![\d.])[09]%/i },
  { why: 'commission on products, courses and memberships', re: new RegExp(`(?<![\\d.])(?:12|6)%[^%"'\`]{0,40}\\b${goods}\\b|\\b${goods}\\b[^%"'\`.]{0,40}(?<![\\d.])(?:12|6)%`, 'i') },
  { why: 'Platform Fee', re: /₹\s?10\b(?= (?:flat|platform fee|incl)|<\/b> platform)|platform fee[^."'`]{0,12}₹\s?10\b/i },
  { why: 'gateway charge', re: /(?:~|about |around )2(?:\.\d+)?%(?=.{0,40}(?:gateway|Razorpay))|gateway[^."'`]{0,40}(?:~|about |around )2(?:\.\d+)?%|2\.36%|pgRate:\s*0\.0/i },
  { why: 'TDS or TCS rate', re: /(?<![\d.])0\.1%|(?<![\d.])0\.5%(?= TCS)|TCS[^."'`]{0,12}(?<![\d.])0\.5%/ },
  { why: 'payout example: read EXAMPLE_PAYOUTS (lib/morPricing.js)', re: /₹(?:978\.80|888\.80|975\.16|885\.16)|₹\s?910\b(?![,.]\d)/ },
];

// Files that may type a price, and why. Everything else reads PRICES.
const EXCEPTIONS = {
  'src/data/plans.js': 'the source itself',
  'src/data/changelog.js': 'history: what was true on that date',
  'src/data/blogPosts.js': 'dated articles; the live text is in the database, so code cannot fill it',
  'src/data/wallOfLove.js': 'a host’s own approved words; the note under them reads PRICES',
  'src/data/blogClusters.js': 'internal keyword plan, not shown to visitors',
  'src/data/competitors.js': 'other companies’ prices',
  'src/pages/HostFees.jsx': 'legal: typed on purpose, checked by legalFeeExamples.test.js',
  'src/pages/HostAgreement.jsx': 'legal: typed on purpose, so a price change never rewords it by itself',
  'src/pages/Terms.jsx': 'legal: typed on purpose, so a price change never rewords it by itself',
  'src/pages/Privacy.jsx': 'legal: typed on purpose, so a price change never rewords it by itself',
  'src/pages/upgrade/': 'plan checkout: amounts come from the server',
  'src/pages/UpgradePlan.jsx': 'plan checkout: amounts come from the server',
  'src/pages/tools/GstCalculator.jsx': 'GST rates (9% CGST), not ours',
  'public/site.webmanifest': 'static JSON; commissionRates.test.js checks it',
};
const PHRASE_EXCEPTIONS = {
  'src/data/changelog.js': 'history: what was true on that date',
};

const walk = (p) => {
  const abs = path.join(CLIENT, p);
  return fs.statSync(abs).isFile() ? [p] : fs.readdirSync(abs).flatMap((f) => walk(`${p}/${f}`));
};
const files = SCAN.flatMap(walk).filter((f) => /\.(jsx?|txt|md|html|webmanifest)$/.test(f) && !NOT_SITE_COPY.test(f));
const allowed = (list, f) => Object.keys(list).some((k) => f.startsWith(k));
const words = (n) => n.trim().slice(0, 60);

/** Comments are not copy. Line numbers stay as they are. */
const uncomment = (f, text) => (!/\.jsx?$/.test(f) ? text : text
  .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ''))
  .replace(/(^|[\s;,{}()\]])\/\/(?!\S*\.(?:com|in|org)).*$/gm, '$1'));

export function findHits(rules, exceptions, list = files, read = (f) => fs.readFileSync(path.join(CLIENT, f), 'utf8')) {
  return list.filter((f) => !allowed(exceptions, f)).flatMap((f) => uncomment(f, read(f)).split('\n').flatMap((line, i) => (
    rules.flatMap(({ why, re }) => { const m = line.match(re); return m ? [`${f}:${i + 1} "${words(m[0])}" (${why})`] : []; }))));
}

describe('price and promise copy', () => {
  it('scans the whole site', () => {
    expect(files.length).toBeGreaterThan(300);
    for (const f of ['src/pages/Home.jsx', 'public/llms.txt', '../docs/help/pricing-and-commission.md', 'src/data/blogPosts.js']) expect(files).toContain(f);
  });

  it('no page says something that is not true', () => expect(findHits(PHRASES, PHRASE_EXCEPTIONS)).toEqual([]));

  it('no page types our prices or rates by hand', () => expect(findHits(TYPED, EXCEPTIONS)).toEqual([]));

  it('every exception still points at a real file and gives a reason', () => {
    for (const [f, why] of Object.entries({ ...EXCEPTIONS, ...PHRASE_EXCEPTIONS })) {
      expect(fs.existsSync(path.join(CLIENT, f)), f).toBe(true);
      expect(why.length, f).toBeGreaterThan(10);
    }
  });

  it('catches each kind of hand-typed number, and lets PRICES through', () => {
    const bad = [
      ...Object.entries({ proYear: 'a year', proMonth: 'a month', founding: 'a year', starterCut: 'per paid appointment', proCut: 'commission', starterGoods: 'on products', platformFee: 'Platform Fee' })
        .map(([k, rest]) => `Pay ${PRICES[k]} ${rest}`),
      `the gateway charge of ${PRICES.gatewayFull}`, `TDS ${PRICES.tds}`, PRICES.breakEvenYearly, PRICES.breakEvenMonthly,
    ];
    for (const line of bad) expect(findHits(TYPED, {}, ['x.md'], () => line), line).not.toEqual([]);
    expect(findHits(TYPED, {}, ['x.md'], () => 'Pay {{proYear}} a year, {{starterCut}} commission')).toEqual([]);
  });
});
