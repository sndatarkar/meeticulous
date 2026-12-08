// Stale-claim guard (brand audit 2026-12-08, Phase A).
//
// The audit found the pricing core correct and the edges wrong: old prices,
// banned phrasing and features that were never built, copied into dozens of
// landing pages, llms.txt and FAQ data. Each one was fixed by hand. This test
// stops them coming back: it scans public copy for phrases that are false
// today and fails with file:line for every hit.
//
// When a phrase becomes TRUE (say Zoom links ship), delete its rule here in
// the same PR. Do not add files to SKIP to silence a hit; fix the copy.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '..', '..');

const SCAN = ['src/pages', 'src/components', 'src/data', 'public/llms.txt'];

// Historical or out-of-scope by founder ruling.
const SKIP = [
  'src/data/blogPosts.js',          // dated articles, edited through the blog pipeline
  'src/data/changelog.js',          // history
  'src/pages/enterprise-v2/',       // founder: keep as is
  'src/pages/compare/',             // describes competitors' features (SMS, Zoom, ...)
  'src/data/competitors.js',        // competitors' own prices
  'src/pages/admin/',
  'src/pages/hostlab/',
  '__tests__',
  '.test.',
];

const RULES = [
  { why: 'banned: use "0% Meeticulous platform commission"', re: /every rupee (you earn )?(stays|is) (yours|with)|keep every rupee|keep 100%|100%['"]?,\s*l:\s*['"]Kept on Pro/i },
  { why: 'imprecise: Pro is 0% on appointments, 4% on goods', re: /0% commission on paid plans/i },
  { why: 'stale price (Pro is ₹199/mo, ₹1,199/yr incl. GST)', re: /₹\s?399\s?(\/|a |per )\s?(month|mo\b)|₹\s?3,599\b/i },
  { why: 'stale Starter rate (Starter is 9%)', re: /5% commission per paid booking|Half of Topmate/i },
  { why: 'no region claim: DB is eu-west-2, API Singapore', re: /servers in Mumbai|hosted in (India )?\(?Mumbai|Mumbai hosting/i },
  { why: 'not built: Zoom links', re: /Google Meet or Zoom links|Zoom links? automatically/i },
  { why: 'not built: SMS reminders', re: /\b(SMS (and|\+) (email|WhatsApp)|(email|WhatsApp),? (and|\+) SMS) reminders|automatic SMS/i },
  { why: 'only invoice to a guest is for the ₹10 Platform Fee', re: /GST invoice (generated |is generated )?(automatically|for every (payment|booking|appointment))|(handles|generates) GST invoic|Automatic GST invoices|keep what (they|you) earn/i },
  { why: 'not built: deposits / partial payment', re: /pay a deposit|deposits? (paid|collected) upfront|or a deposit|deposit-based/i },
];

const walk = (p) => {
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isFile()) return [p];
  return fs.readdirSync(p).flatMap((n) => walk(path.join(p, n)));
};

const files = SCAN.flatMap((s) => walk(path.join(ROOT, s)))
  .map((f) => path.relative(ROOT, f).split(path.sep).join('/'))
  .filter((f) => /\.(jsx?|txt)$/.test(f) && !SKIP.some((s) => f.includes(s)));

describe('public claims guard', () => {
  it('scans a real file set', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain('public/llms.txt');
  });

  it.each(RULES.map((r) => [r.why, r]))('no copy says: %s', (_why, rule) => {
    const hits = [];
    for (const f of files) {
      fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((line, i) => {
        // Code comments may quote the banned phrase to explain why it is banned;
        // testimonial quotes are the customer's own words (founder ruling).
        if (/^\s*(\/\/|\*|\/\*)/.test(line) || /\bquote:/.test(line)) return;
        if (rule.re.test(line)) hits.push(`${f}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
