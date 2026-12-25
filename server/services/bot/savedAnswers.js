'use strict';
// savedAnswers.js: the layer between a person and the AI. Common questions get an answer we wrote
// and read beforehand: free, instant, and still there when the AI credit runs out.
// Switch: `tithi_saved_answers` (ships OFF). Website chat and Help chat only.
//
// How a message is matched:
//   1. by wording: the whole message is one of the saved questions (case, punctuation, repeated
//      letters and a leading "hi tithi" do not matter);
//   2. by meaning: Voyage compares it with every saved question, and with the look-alikes in
//      leaveToAi.js. It must be close, and clearly closer to one entry than to any other. Without Voyage only step 1 works.
// Anything else goes to the AI. These never get a saved answer by meaning: a message about the
// person's own booking, money or account, a follow-up ("what about that one?"), a long message,
// and anything that must reach a person.
//
// Try it on real past questions before switching it on: node scripts/savedAnswersTrial.js
// The questions and answers live in data/savedAnswers/ (smalltalk.js, meeticulous.js). Entry:
//   key   unique name            ask   ways to ask it, English and Hinglish together
//   say   answers in English     hi    answers in Hinglish (left out = the AI answers Hinglish)
//   ack   a short "ok"/"thanks": wording only, and never right after she asked something
//   chat  true = small talk: after two saved lines in a row the AI takes over

const { canon, ALL_LINES } = require('./greetings');
const { isSensitiveTopic, mustReachPerson } = require('./sensitive');
const voyage = require('../ai/voyageClient');
const planService = require('../planService');

const ENTRIES = [
  ...require('../../data/savedAnswers/smalltalk').map((e) => ({ ...e, chat: true })),
  ...require('../../data/savedAnswers/meeticulous'),
];

const MIN_SCORE = { chat: 0.8, fact: 0.85 }; // how close a question must be; set with scripts/savedAnswersTrial.js
const MIN_LEAD = 0.04; // and how much closer than the next entry
const MAX_CHARS = 120;
const EMBED_BATCH = 100;
const RETRY_MS = 5 * 60 * 1000;
const QUERY_TIMEOUT_MS = 1500; // a slow match must not hold up the real answer

const LEAD_IN = /^(?:(?:hi|hey|hello|ok|okay|so|please|pls|plz|tithi|achha|acha|are|arre|bhai|yaar)\s+)+/;
const TAIL = /(?:\s+(?:tithi|please|pls|plz|yaar|ji|na))+$/;
const phrase = (s) => canon(s).replace(LEAD_IN, '').replace(TAIL, '');

// Each one stands alone: being close to any of them counts against every saved answer.
const LEAVE = require('../../data/savedAnswers/leaveToAi').map((q) => ({ leave: true, key: `leave: ${q}`, ask: [q] }));

const BY_WORDS = new Map();
ENTRIES.forEach((e) => e.ask.forEach((q) => { [canon(q), phrase(q)].forEach((k) => { if (k && !BY_WORDS.has(k)) BY_WORDS.set(k, e); }); }));
const ANSWERS = new Set(ENTRIES.flatMap((e) => [...e.say, ...(e.hi || [])]));

const OWN_CASE = /\b(?:my|mine|mera|meri|mere|mujhe|hamara|i (?:paid|booked|bought|cancell?ed|tried|have|had|did|am|was|got|need|want)|i'?m|i'?ve)\b/i;
// "How do I cancel my booking?" asks for the way to do it, not about one booking.
const HOW_TO = /^(?:how (?:do|can|to|does)|can i|where (?:do|can) i)\b/i;
const DONE = /\bi(?:'ve| have| already| just)? (?:paid|booked|bought|cancell?ed|tried)\b/i;
const FOLLOW_UP = /^(?:and|but|then|or|what about|how about|aur|phir|fir|lekin|matlab)\b|\b(?:that|this|those|these|them|its?|same|usse|uska|iska|woh|wo|ye|yeh)\b/i;
const HINGLISH = /\b(?:kya|kyu|kyun|kaise|kaisi|kab|kaha|kahan|kaun|kon|kitna|kitne|kitni|hai|hain|ho|hoon|hu|nahi|nahin|nhi|mat|mujhe|tum|tumhara|tumhari|tu|aap|aapka|aapki|karo|karte|karti|kar|sunao|batao|bolo|sakte|sakti|kuch|ek|acha|accha|theek|thik|shukriya|dhanyavad|yaar|bhai|se|ka|ki|ke|mein)\b/i;

let vectors = null; // [{ entry, v }]
let warming = null;
let retryAt = 0;

const unit = (v) => { const n = Math.hypot(...v) || 1; return Float32Array.from(v, (x) => x / n); };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 1) s += a[i] * b[i]; return s; };

/** Turns every saved question into numbers, once per start. Until then only wording matches. */
function warm() {
  if (vectors || warming || !voyage.isConfigured() || Date.now() < retryAt) return warming || Promise.resolve();
  warming = (async () => {
    const all = [...ENTRIES.filter((e) => !e.ack), ...LEAVE].flatMap((entry) => entry.ask.map((q) => ({ entry, q })));
    const out = [];
    for (let i = 0; i < all.length; i += EMBED_BATCH) {
      const part = all.slice(i, i + EMBED_BATCH);
      const got = await voyage.embed(part.map((p) => p.q), 'query');
      if (!got || got.length !== part.length) throw new Error('incomplete embeddings');
      part.forEach((p, n) => out.push({ entry: p.entry, v: unit(got[n]) }));
    }
    vectors = out;
  })().catch((e) => { retryAt = Date.now() + RETRY_MS; console.error('[tithi] saved answers: matching by meaning is off for now:', e.message); })
    .finally(() => { warming = null; });
  return warming;
}

const withTimeout = (p, ms) => {
  let t;
  return Promise.race([p, new Promise((ok) => { t = setTimeout(ok, ms, null); })]).finally(() => clearTimeout(t));
};

/** Which saved question a message is: { entry, how: 'words' | 'meaning', score } or null. */
async function find(message, { history = [], audience = null, signedIn = false, timeoutMs = QUERY_TIMEOUT_MS } = {}) {
  const text = String(message || '').replace(/[‘’]/g, "'").trim();
  if (!text || text.length > MAX_CHARS || mustReachPerson(text)) return null;
  const last = [...history].reverse().find((m) => m.role === 'assistant');
  const exact = BY_WORDS.get(canon(text)) || BY_WORDS.get(phrase(text));
  const otherSide = (e) => !!(audience && e.side && e.side !== audience);
  // Signed in, "my booking" can be looked up: that beats a general answer.
  if (signedIn && OWN_CASE.test(text) && !(exact && exact.chat)) return null;
  if (exact) return otherSide(exact) || (exact.ack && last && /\?/.test(last.content)) ? null : { entry: exact, how: 'words', score: 1 };

  if (/\d/.test(text) || isSensitiveTopic(text) || (last && FOLLOW_UP.test(text))) return null;
  if (HOW_TO.test(text) ? DONE.test(text) : OWN_CASE.test(text)) return null;
  if (canon(text).split(' ').length < 3) return null; // too short to be sure of its meaning
  if (!vectors) { warm(); return null; }
  const got = await withTimeout(voyage.embedQuery(text).catch(() => null), timeoutMs);
  if (!got) return null;
  const v = unit(got);
  const best = new Map();
  for (const p of vectors) { const s = dot(v, p.v); if (s > (best.get(p.entry) ?? -1)) best.set(p.entry, s); }
  const [[entry, score], [, next] = [null, 0]] = [...best].sort((a, b) => b[1] - a[1]);
  return { entry, how: 'meaning', score, lead: score - next, sure: !entry.leave && score >= MIN_SCORE[entry.chat ? 'chat' : 'fact'] && score - next >= MIN_LEAD && !otherSide(entry) };
}

// The live values an answer may name. GST is added the way client/src/data/plans.js shows prices.
async function liveValues() {
  const [pro, starter] = await Promise.all([planService.getPlan('premium'), planService.getPlan('free')]);
  const withGst = (n) => Math.round(Number(n) * 1.18).toLocaleString('en-IN');
  return {
    proMonth: withGst(pro.monthly_price), proYear: withGst(pro.annual_price),
    starterCut: starter.commission_rates?.appointments, starterGoods: starter.commission_rates?.products,
    proGoods: pro.commission_rates?.products,
    // What a Starter host gets from a ₹1,000 appointment, PAN on file: say that with it.
    starterKeeps: String(1000 - 10 * Number(starter.commission_rates?.appointments)),
  };
}
const HAS_VALUE = /\{(\w+)\}/g;

/** A line for this entry that was not said in this chat yet, in the person's language, or null. */
async function pick(entry, message, { history = [], random = Math.random } = {}) {
  if (/[^\p{Script=Latin}\P{L}]/u.test(message)) return null; // another script: she writes it herself
  const said = history.filter((m) => m.role === 'assistant').map((m) => String(m.content || '').trim());
  if (entry.chat && said.length > 1 && said.slice(-2).every((l) => ANSWERS.has(l) || ALL_LINES.has(l))) return null;
  let lines = HINGLISH.test(message) ? entry.hi || [] : entry.say;
  if (lines.some((l) => l.includes('{'))) {
    const v = await liveValues();
    lines = lines.map((l) => l.replace(HAS_VALUE, (all, k) => (v[k] == null || v[k] === 'NaN' ? all : v[k]))).filter((l) => !l.includes('{'));
  }
  lines = lines.filter((l) => !said.includes(l));
  return lines.length ? lines[Math.floor(random() * lines.length)] : null;
}

/** → { answer, key, chat } or null when the AI should answer. */
async function answer(message, opts = {}) {
  const hit = await find(message, opts);
  if (!hit || (hit.how === 'meaning' && !hit.sure)) return null;
  const line = await pick(hit.entry, message, opts);
  return line ? { answer: line, key: hit.entry.key, chat: !!hit.entry.chat } : null;
}

module.exports = { answer, find, pick, warm, ENTRIES, ANSWERS, MIN_SCORE, MIN_LEAD };
