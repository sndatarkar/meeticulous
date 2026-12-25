// server/services/seo/scoring/answerCoverage.js
// "Does this page answer what people ask?" for the GEO score. Pure. Real searches decide
// once there are enough of them; until then we look for the answers themselves, so a page
// is never held below 100 by missing Search Console data. Rules: docs/seo-scoring-framework.md.
const { HOST_DATA_TYPES } = require('../pageClassify');

// Below this, one stray search could swing the whole dimension from 0 to 100.
const MIN_QUERIES = 3;
const MIN_IMPRESSIONS = 10;
const FULL_FAQ = 3; // answered questions a website page or article needs for full marks

const words = (t) => String(t || '').split(/\s+/).filter(Boolean).length;
const norm = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();

// A price or a stated "free". "Price on request" is not an answer. The free forms are the
// ones pageContentModel and the page builder print, so a stray "free" in a bio does not count.
const COST = /₹\s?\d|\(free\)|· free\b|\b(?:is|are) free\b|\bfree to book\b|\bfree, (?:instant|lifetime)\b|\bprice: ?free\b/i;
const SELLS = /\b\d+ bookable services?\b/i;
const cost = { ok: (p) => COST.test(p.text), fix: 'say what it costs' };
const access = { ok: (p) => /how you get it|how (?:access|membership|buying) works|how do i get/i.test(p.text), fix: 'say how people get it after paying' };
const included = { ok: (p) => /what's included|what you'll learn/i.test(p.text), fix: 'say what is included' };

// The questions each kind of page must answer.
const QUESTIONS = {
  host: [
    { ok: (p) => /\bwhat does .+ do\?/i.test(p.text), fix: 'add a profession, so the page says what this person does' },
    { ok: (p) => SELLS.test(p.text), fix: 'add a service people can book' },
    { ok: (p) => SELLS.test(p.text) && COST.test(p.text), fix: 'say what a session costs' },
    { ok: (p) => SELLS.test(p.text) && /how do i book/i.test(p.text), fix: 'say how to book' },
  ],
  service: [
    { ok: (p) => p.ownWords >= 25, fix: 'describe what the session covers' },
    { ok: (p) => COST.test(p.text), fix: 'say what the session costs' },
    { ok: (p) => /\b\d+ min/i.test(p.text), fix: 'say how long the session is' },
    { ok: (p) => /how (?:do|can) i book|how to book/i.test(p.text), fix: 'add an FAQ on how to book' },
  ],
  product: [included, cost, access],
  course: [included, cost, access],
  product_list: [{ ok: (p) => /what digital products does/i.test(p.text), fix: 'list the products' }, cost, access],
  course_list: [{ ok: (p) => /what courses does/i.test(p.text), fix: 'list the courses' }, cost, access],
  membership: [
    { ok: (p) => /what do .*members get/i.test(p.text), fix: 'say what members get' }, cost, access,
    { when: (p) => /₹\s?\d/.test(p.text), ok: (p) => /\bcancel/i.test(p.text), fix: 'say how to cancel' },
  ],
};

function hostDataAnswers(s) {
  if (s.bodySource === 'meta-only') return { score: 0.35, reason: 'The page text could not be read, so its answers were not checked.', fix: 'Ensure key content is server-rendered as text.' };
  const body = s.bodyText || '';
  const faqWords = (s.faqs || []).reduce((n, f) => n + words(f.q) + words(f.a), 0);
  const page = { text: [...(s.headings || []).map((h) => h.text), body].join('\n'), ownWords: words(body) - faqWords };
  const asked = QUESTIONS[s.type].filter((q) => !q.when || q.when(page));
  const missing = asked.filter((q) => !q.ok(page)).map((q) => q.fix);
  const reason = `Answers ${asked.length - missing.length} of the ${asked.length} main questions for this kind of page.`;
  const fix = missing.length ? `${missing.join('; ')}.`.replace(/^./, (c) => c.toUpperCase()) : null;
  return { score: (asked.length - missing.length) / asked.length, reason, fix };
}

// Website pages and articles: questions with an answer in the FAQ data, plus headings
// written as questions. One question in both places counts once.
function faqAnswers(s) {
  const nodes = (s.jsonLd || []).flatMap((n) => [n, ...[].concat(n?.mainEntity || [])]);
  const answered = new Set([
    ...nodes.filter((n) => n?.['@type'] === 'Question' && norm(n.acceptedAnswer?.text)).map((n) => norm(n.name)),
    ...(s.headings || []).map((h) => norm(h.text)).filter((t) => t.endsWith('?')),
  ]);
  const base = s.headingCount >= 3 && s.wordCount >= 150 ? 0.6 : 0.35;
  const share = Math.min(1, answered.size / FULL_FAQ);
  return {
    score: base + (1 - base) * share,
    reason: answered.size ? `Answers ${answered.size} reader question${answered.size === 1 ? '' : 's'}.` : 'No reader questions are answered directly.',
    fix: share < 1 ? 'Answer 3 or more questions a reader would ask, each with a short, direct answer.' : null,
  };
}

function answerCoverage(s) {
  if (s.intentCoverage != null && s.queryCount >= MIN_QUERIES && s.queryImpressions >= MIN_IMPRESSIONS) {
    const fix = s.intentCoverage < 0.7 ? 'Add sections that directly answer the queries this page ranks for.' : null;
    return { score: s.intentCoverage, reason: `Directly addresses ${Math.round(s.intentCoverage * 100)}% of its top ranking queries.`, fix };
  }
  const r = HOST_DATA_TYPES.has(s.type) ? hostDataAnswers(s) : faqAnswers(s);
  return { ...r, reason: `${r.reason} Not enough search data yet to check real searches.` };
}

module.exports = { answerCoverage };
