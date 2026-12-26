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
import { resolvePrices } from './helpers/priceText';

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
  { why: 'imprecise: Pro is 0% on appointments, 6% on goods', re: /0% commission on paid plans/i },
  { why: 'stale price (Pro is ₹199/mo, ₹1,199/yr incl. GST)', re: /₹\s?399\s?(\/|a |per )\s?(month|mo\b)|₹\s?3,599\b/i },
  { why: 'stale Starter rate (Starter is 9%)', re: /5% commission per paid booking|Half of Topmate/i },
  { why: 'no region claim: DB is eu-west-2, API Singapore', re: /servers in Mumbai|hosted in (India )?\(?Mumbai|Mumbai hosting/i },
  { why: 'not built: Zoom links', re: /Google Meet or Zoom links|Zoom links? automatically/i },
  // Google is the only calendar with a sync backend. Copy that says so ("coming soon", "on our roadmap") passes.
  { why: 'not built: Outlook calendar sync', re: /^(?!.*(coming soon|coming later|on the way|roadmap|planned)).*(name: ['"](Microsoft )?Outlook|\b(sync|connect|integrat|works? with)[^.?'"]*\bOutlook\b|\bOutlook\b[^.?'"]{0,40}\b(sync|integration))/i },
  { why: 'not built: public API, Zapier app, or a big tool catalogue', re: /\b(through|via|using|with) our (REST )?API\b|\bAPI and Zapier\b|[\d,]{3,}\+ more (tools|apps|integrations)\b/i },
  { why: 'not an integration: we send email, we do not connect to Gmail', re: /name: ['"]Gmail['"]/ },
  { why: 'not built: SMS reminders', re: /\b(SMS (and|\+) (email|WhatsApp)|(email|WhatsApp),? (and|\+) SMS) reminders|automatic SMS/i },
  { why: 'only invoice to a guest is for the ₹10 Platform Fee', re: /GST invoice (generated |is generated )?(automatically|for every (payment|booking|appointment))|(handles|generates) GST invoic|Automatic GST invoices|keep what (they|you) earn/i },
  { why: 'only invoice to a guest is for the Platform Fee (website facts 2026-12-23)', re: /invoices raised automatically|auto(matic)?,? (GST )?(tax )?invoices|invoice on every paid booking|every paid booking gets an invoice/i },
  { why: 'both plans send the 24-hour and the 1-hour reminder', re: /1 hour before on Pro|Pro adds (a |an )?(second |extra )?(reminder 1 hour|1-hour)|extra 1-hour reminder on Pro|PREMIUM_PLAN\.name\} adds (a reminder 1 hour|1-hour|the last-call)|1-hour reminders on (Pro|\$\{PREMIUM_PLAN)/i },
  { why: 'WhatsApp reminders on Starter are free for 14 days (services/proTaste.js)', re: /WhatsApp.*(first|for) (two|2) months/i },
  { why: 'Meeticulous is built in Nagpur', re: /built in Odisha/i },
  { why: 'not built: deposits / partial payment', re: /pay a deposit|deposits? (paid|collected) upfront|or a deposit|deposit-based/i },
  // Search readiness P0 (2026-12-10): one bookable calendar per account; no staff assignment, routing or class capacity.
  { why: 'not built: multi-staff calendars / team routing (one calendar per account)', re: /(multiple|several) (doctors|stylists|therapists|trainers|surgeons|dentists|team members|staff)[^']*',\s*a:\s*'Yes|routes? each (lead|client|booking) to the right person|whole team shares one booking page|give every trainer their own/i },
];

// Plan-qualified claims (SEO audit M-4, PR #562 follow-ups): only Pro is 0% —
// Starter pays 9% — and payouts release ~24h after the session (PaymentsFeature).
// These two also scan the blog seed, the Topmate compare page and the host-lab
// mocks, which the rules above skip: those files make OUR claims too. A line that
// names Pro (or the PREMIUM_PLAN constant) qualifies itself; competitor lines
// (Topmate / tm: column) describe their product, not ours.
const QUALIFIED_RULES = [
  { why: '"0% commission" must say "on Pro"', re: /\b0%\s+(\w+\s+){0,3}commission|\b0%\s+on\s+commission/i, ok: /\bPro\b|PREMIUM_PLAN|premium:|zero-commission-bet|The 0% commission bet/ },
  // Pro is 0% on appointments and 6% on goods, so naming Pro is not enough (2026-12-22).
  // The Pro card lists both rates under its tagline; links to the "0% commission bet" post name an article.
  { why: 'Pro\'s 0% is on appointments only: say so', re: /\b0%\s+(\w+\s+){0,3}commission|commission on Pro\b/i, ok: /appointments?\b|\bbookings?\b|\bsessions\b|Pro card only|zero-commission-bet|The 0% commission bet/i, skip: ['src/pages/hostlab/'] },
  // Search readiness P0 (2026-12-10): 4 blog posts said Starter takes 9% on digital products.
  { why: 'Starter is 9% on appointments only; products, courses & memberships are 12%', re: /\b9%[^"`]{0,200}\b(products?|courses|memberships)\b|\b(products?|courses|memberships)\b[^"`]{0,200}\b9%/i, ok: /12%|PRODUCT_COMMISSION/ },
  // All-in goods commission (founder 2026-12-11): Pro is 6% on products, courses & memberships (was 4%).
  { why: 'stale Pro goods rate: Pro is 6% (everything included) on products, courses & memberships', re: /(?<![\d.])4%[^"`]{0,120}\b(products?|courses|memberships)\b|\b(products?|courses|memberships)\b[^"`]{0,120}(?<![\d.])4%/i },
  { why: 'payouts are not instant: "Paid out after each session"', re: /paid (out )?instantly|instant payouts?|instant payment on purchase/i, ok: /Topmate|\btm:|advertises|lists instant payouts|If we paid out instantly/ },
];
const QUALIFIED_ALSO = ['src/data/blogPosts.js', 'src/pages/compare/TopmateVsMeeticulous.jsx', 'src/pages/hostlab/'];

const walk = (p) => {
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isFile()) return [p];
  return fs.readdirSync(p).flatMap((n) => walk(path.join(p, n)));
};

const files = SCAN.flatMap((s) => walk(path.join(ROOT, s)))
  .map((f) => path.relative(ROOT, f).split(path.sep).join('/'))
  .filter((f) => /\.(jsx?|txt)$/.test(f) && !SKIP.some((s) => f.includes(s)));

const qualifiedFiles = SCAN.flatMap((s) => walk(path.join(ROOT, s)))
  .map((f) => path.relative(ROOT, f).split(path.sep).join('/'))
  .filter((f) => /\.(jsx?|txt)$/.test(f) && !/__tests__|\.test\./.test(f)
    && (!SKIP.some((s) => f.includes(s)) || QUALIFIED_ALSO.some((s) => f.includes(s)))
    // Real, consented host stories in the host's approved words (file header) — not ours to reword.
    && f !== 'src/data/wallOfLove.js');

describe('public claims guard', () => {
  it('scans a real file set', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain('public/llms.txt');
  });

  it.each(RULES.map((r) => [r.why, r]))('no copy says: %s', (_why, rule) => {
    const hits = [];
    for (const f of files) {
      resolvePrices(fs.readFileSync(path.join(ROOT, f), 'utf8')).split('\n').forEach((line, i) => {
        // Code comments may quote the banned phrase to explain why it is banned;
        // testimonial quotes are the customer's own words (founder ruling).
        if (/^\s*(\/\/|\*|\/\*)/.test(line) || /\bquote:/.test(line)) return;
        if (rule.re.test(line)) hits.push(`${f}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });

  // Search readiness P0 (2026-12-10): ~170 invented testimonials, a "5/5" with no
  // reviews behind it and an "Apple, Google…" logo wall were removed. Quotes on
  // public pages come from data/testimonials.js (real, consented hosts) only.
  it('no invented testimonials or unsourced ratings', () => {
    const allowQuotes = ['src/data/testimonials.js', 'src/data/wallOfLove.js', 'src/components/lp/lpData.js', 'src/components/about/aboutContent.js', 'src/pages/hostlab/', 'src/dev/', 'src/data/moments.js' /* festival lines, not endorsements */];
    const hits = [];
    for (const f of files.concat(['src/data/testimonials.js'])) {
      const quotesOk = allowQuotes.some((a) => f.includes(a));
      resolvePrices(fs.readFileSync(path.join(ROOT, f), 'utf8')).split('\n').forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
        if (/>\s*5\/5\s*</.test(line) || /Used by people who work with/i.test(line)) hits.push(`${f}:${i + 1}`);
        if (!quotesOk && /^\s*\{\s*quote:\s*['"]/.test(line)) hits.push(`${f}:${i + 1} (quote: use pickTestimonials)`);
      });
    }
    expect(hits).toEqual([]);
  });

  it.each(QUALIFIED_RULES.map((r) => [r.why, r]))('every claim is qualified: %s', (_why, rule) => {
    expect(qualifiedFiles).toContain('src/data/blogPosts.js');
    const hits = [];
    for (const f of qualifiedFiles) {
      if (rule.skip?.some((x) => f.includes(x))) continue;
      resolvePrices(fs.readFileSync(path.join(ROOT, f), 'utf8')).split('\n').forEach((line, i) => {
        if (/^\s*(\/\/|\*|\/\*)/.test(line) || /\bquote:/.test(line)) return;
        if (rule.re.test(line) && !rule.ok.test(line)) hits.push(`${f}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
