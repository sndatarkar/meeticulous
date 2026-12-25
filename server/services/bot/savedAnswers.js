'use strict';
// savedAnswers.js: answers we wrote and approved beforehand, used instead of the AI.
//   data/savedAnswers/meeticulous.js   facts, each from one help article (explains the fields)
//   data/savedAnswers/smalltalk.js     jokes, thanks, "are you a bot"
//   data/savedAnswers/twoMeanings.js   "cancel": a booking or a plan? She asks, with two buttons
//   data/savedAnswers/leaveToAi.js     look-alikes that need another answer
// An AI reply is never added here by itself.
//
// Three ways to match, in this order: a button (byKey), the same words once typos and case are
// cleaned up (byWords), and a similar meaning (byMeaning, config/tithiLimits.js CLOSE_MATCH).
// Test every change: node --env-file=.env scripts/tithiAnswerTest.js

const { canon, ALL_LINES } = require('./greetings');
const { isSensitiveTopic } = require('./sensitive');
const facts = require('./facts');
const voyage = require('../ai/voyageClient');

const SMALLTALK = require('../../data/savedAnswers/smalltalk').map((e) => ({ ...e, chat: true }));
const ENTRIES = [...SMALLTALK, ...require('../../data/savedAnswers/meeticulous')];
const TWO = require('../../data/savedAnswers/twoMeanings').map((e) => ({ ...e, two: true }));
const LEAVE = require('../../data/savedAnswers/leaveToAi').map((q) => ({ leave: true, key: `leave: ${q}`, ask: [q] }));
const BY_KEY = new Map(ENTRIES.map((e) => [e.key, e]));

const EMBED_BATCH = 100;
const RETRY_MS = 5 * 60 * 1000;
const QUERY_TIMEOUT_MS = 1500; // a slow match must not hold up the real answer

// ── The same words ──────────────────────────────────────────────────────────
const LEAD_IN = /^(?:(?:hi|hey|helo|namaste|namaskar|ok|okay|so|please|pls|plz|tithi|acha|are|arey|bhai|yaar|sir|madam|mam)\s+)+/;
const TAIL = /(?:\s+(?:tithi|please|pls|plz|yaar|ji|na|sir|madam|mam|bhai|thanks|thank you))+$/;
// Short forms and common misspellings, in canon() spelling (double letters are already single).
const SHORT = { u: 'you', ur: 'your', r: 'are', hw: 'how', wat: 'what', wht: 'what', whn: 'when', wen: 'when', plz: 'please', cn: 'can', hav: 'have', '2': 'to', '4': 'for', acc: 'acount', nd: 'and', d: 'the', kese: 'kaise', kse: 'kaise', krna: 'karna', kre: 'kare', nhi: 'nahi', nahin: 'nahi', h: 'hai', pese: 'paise', kaha: 'kahan', rha: 'raha', calender: 'calendar', payed: 'paid', becom: 'become', paymnt: 'payment' };
// Different ways to begin the same question, and words that change nothing.
const SAME_START = [
  [/^(?:(?:can|could|wil|would) you (?:please )?(?:tel|show|explain) (?:me )?|i (?:want|need|would like) to know |tel me |do you know )/, ''],
  [/^(?:what is the (?:way|proces|procedure) (?:to|for)|how (?:to|do i|can i|do we|can we|should i|could i|may i|wil i)|i (?:want|wana|need|would like|wish) to know how to|steps to|way to|ways to)\b/, 'how'],
  [/^(?:whats|wats) /, 'what is '],
  [/^(?:do you have|is there|have you got|you have|have you)\b/, 'have'],
];
function phrase(s) {
  let t = canon(s).split(' ').map((w) => SHORT[w] || w).join(' ').replace(LEAD_IN, '').replace(TAIL, '');
  for (const [from, to] of SAME_START) t = t.replace(from, to).trim();
  return t.replace(/\b(?:a|an|the|my|your)\b/g, ' ').replace(/\s+/g, ' ').trim();
}

const BY_WORDS = new Map();
[...ENTRIES, ...TWO].forEach((e) => e.ask.forEach((q) => { [canon(q), phrase(q)].forEach((k) => { if (k && !BY_WORDS.has(k)) BY_WORDS.set(k, e); }); }));
LEAVE.forEach((e) => { const k = phrase(e.ask[0]); if (!BY_WORDS.has(k)) BY_WORDS.set(k, e); });
const VOCAB = new Set([...ENTRIES, ...TWO, ...LEAVE].flatMap((e) => e.ask.flatMap((q) => phrase(q).split(' '))));
const LONG_WORDS = [...VOCAB].filter((w) => w.length > 3 && /^[a-z]+$/.test(w));

// One slip in a word of 4 letters or more, two in 8 or more. Swapped letters count as one.
function near(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return false;
  const d = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i += 1) {
    d[i] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length] <= max;
}
/** Every reading of a message with its unknown words put right: one word at a time, at most 40. */
function readings(message) {
  const words = phrase(message).split(' ');
  if (words.length > 14) return [];
  let out = [[]];
  let fixed = 0;
  for (const w of words) {
    let options = [w];
    if (!VOCAB.has(w) && w.length > 3 && /^[a-z]+$/.test(w)) {
      const close = LONG_WORDS.filter((v) => near(w, v, w.length > 7 ? 2 : 1)).slice(0, 5);
      if (close.length) { options = close; fixed += 1; }
    }
    out = out.flatMap((o) => options.map((x) => [...o, x])).slice(0, 40);
  }
  return fixed > 2 ? [] : out.map((o) => phrase(o.join(' ')));
}

/** The entry whose question this is, word for word or with a typo: { entry, how } or null. */
function byWords(message) {
  const p = phrase(message);
  const exact = BY_WORDS.get(canon(message)) || BY_WORDS.get(p) || BY_WORDS.get(p.replace(/^how /, '')); // "how to add a service" = "add service"
  if (exact) return { entry: exact, how: 'words' };
  const found = new Set(readings(message).map((r) => BY_WORDS.get(r)).filter(Boolean));
  return found.size === 1 ? { entry: [...found][0], how: 'typo' } : null; // two readings: not sure
}

// ── A similar meaning ───────────────────────────────────────────────────────
const FOLLOW_UP = /^(?:and|but|then|or|what about|how about|aur|phir|fir|lekin|matlab)\b|\b(?:that|this|those|these|them|its?|same|usse|uska|iska|woh|wo|ye|yeh)\b/i;

let vectors = null; // [{ entry, v }]
let warming = null;
let retryAt = 0;
const unit = (v) => { const n = Math.hypot(...v) || 1; return Float32Array.from(v, (x) => x / n); };
const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 1) s += a[i] * b[i]; return s; };

/** Turns every saved question into numbers, once per start. Until then byMeaning finds nothing. */
function warm() {
  if (vectors || warming || !voyage.isConfigured() || Date.now() < retryAt) return warming || Promise.resolve();
  warming = (async () => {
    const all = [...ENTRIES.filter((e) => !e.ack), ...TWO, ...LEAVE].flatMap((entry) => entry.ask.filter((q) => q.includes(' ')).map((q) => ({ entry, q })));
    const out = [];
    for (let i = 0; i < all.length; i += EMBED_BATCH) {
      const part = all.slice(i, i + EMBED_BATCH);
      const got = await voyage.embed(part.map((p) => p.q), 'query');
      if (!got || got.length !== part.length) throw new Error('incomplete embeddings');
      part.forEach((p, n) => out.push({ entry: p.entry, v: unit(got[n]) }));
    }
    vectors = out;
  })().catch((e) => { retryAt = Date.now() + RETRY_MS; console.error('[tithi] saved answers: close match is off for now:', e.message); })
    .finally(() => { warming = null; });
  return warming;
}

const withTimeout = (p, ms) => {
  let t;
  return Promise.race([p, new Promise((ok) => { t = setTimeout(ok, ms, null); })]).finally(() => clearTimeout(t));
};

/** The nearest saved question: { entry, score, lead } or null. The caller decides if it is near enough. */
async function byMeaning(message, { history = [], timeoutMs = QUERY_TIMEOUT_MS } = {}) {
  const text = String(message || '');
  if (canon(text).split(' ').length < 3 || /\d/.test(text)) return null; // too short, or about a figure
  if (history.length && FOLLOW_UP.test(text)) return null;
  if (!vectors) { warm(); return null; }
  const got = await withTimeout(voyage.embedQuery(text).catch(() => null), timeoutMs);
  if (!got) return null;
  const v = unit(got);
  const best = new Map();
  for (const p of vectors) { const s = dot(v, p.v); if (s > (best.get(p.entry) ?? -1)) best.set(p.entry, s); }
  const [[entry, score], [, next] = [null, 0]] = [...best].sort((a, b) => b[1] - a[1]);
  return { entry, score, lead: score - next };
}

/** Prices, refunds and payouts are answered word for word or by the AI, never by a close match. */
const closeEnough = (hit, { minScore, minLead }, message) => !!hit && !hit.entry.leave && !hit.entry.two && !hit.entry.money
  && !isSensitiveTopic(message) && hit.score >= minScore && hit.lead >= minLead;

// ── The reply ───────────────────────────────────────────────────────────────
const HINGLISH = /\b(?:kya|kyu|kyun|kaise|kaisi|kab|kaha|kahan|kaun|kon|kaunsa|kitna|kitne|kitni|hai|hain|ho|hoon|hu|nahi|nahin|nhi|mat|mujhe|tum|tumhara|tumhari|tu|aap|aapka|aapki|apna|apni|karo|karte|karti|karna|karni|kare|karu|kar|sunao|batao|bolo|sakte|sakti|sakta|kuch|ek|acha|accha|theek|thik|shukriya|dhanyavad|yaar|bhai|se|ka|ki|ke|mein|milega|milta|chahiye|lagta|gaya)\b/i;
const OTHER_SCRIPT = /[^\p{Script=Latin}\P{L}]/u;
const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10); // India

const live = (entry, now = today()) => !entry.expires || now <= entry.expires;
const forSide = (entry, audience) => !audience || !entry.side || entry.side === 'both' || entry.side === audience;

/** The text for an entry, or null when the AI should answer (no line in this language or left to say). */
async function lineFor(entry, message, { history = [], random = Math.random } = {}) {
  if (OTHER_SCRIPT.test(message)) return null; // Hindi and other scripts: she writes it herself
  const said = history.filter((m) => m.role === 'assistant').map((m) => String(m.content || '').trim());
  if (entry.chat && said.length > 1 && said.slice(-2).every((l) => ALL_LINES.has(l) || CHAT_LINES.has(l))) return null;
  let lines = HINGLISH.test(message) ? entry.hi || [] : entry.say;
  if (lines.some((l) => l.includes('{'))) {
    const values = await facts.load();
    lines = lines.map((l) => facts.fill(l, values)).filter(Boolean);
  }
  if (!entry.chat) lines = lines.map((l) => (/\]\(\//.test(l) ? l : `${l} [Read more](/help/docs/${entry.from}).`));
  if (!entry.chat) return lines.some((l) => said.includes(l)) ? null : lines[0] || null; // asked again: it did not help, so the AI tries
  const fresh = lines.filter((l) => !said.includes(l));
  return fresh.length ? fresh[Math.floor(random() * fresh.length)] : null;
}
const CHAT_LINES = new Set(SMALLTALK.flatMap((e) => [...e.say, ...(e.hi || [])]));

module.exports = { byKey: (k) => BY_KEY.get(String(k)) || null, byWords, byMeaning, closeEnough, lineFor, live, forSide, warm, ENTRIES, TWO, LEAVE, CHAT_LINES, HINGLISH };
