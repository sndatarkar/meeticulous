'use strict';
// replyGate.js — decides whether Tithi should first-respond to a community post,
// and how, cheapest-first. Free heuristics shed the feed noise; a tiny budget-gated
// Haiku triage routes the survivors. The expensive grounded answer (botService.askBot)
// then runs ONLY on a confirmed question — that is the whole token story.
//
// Fail-safe: any doubt, missing key, spent budget, or error => { act:false } and Tithi
// stays silent. Silence is always the cheap, safe default here (unlike the widget, where
// the user asked directly and expects a reply).

const anthropicClient = require('../ai/anthropicClient');
const botBudget = require('../../lib/botBudget');

const MIN_LEN = 12;     // below this it is a reaction, not a question
const MAX_BODY = 1500;  // truncate before the classifier (token bound)

// ── Tier 0 — free. Does the post even read like a question or a problem? Announcements,
// showcases and chit-chat fall out here for ZERO tokens. Deliberately loose — the
// classifier is the real judge — so we only drop the obvious non-questions.
const QUESTION_RE = /\?|\b(how|what|why|can|could|would|does|do|is|are|where|when|which|should|able to|any way|possible|anyone know)\b/i;
const PROBLEM_RE = /\b(not working|doesn'?t|does not|isn'?t|is not|can'?t|cannot|won'?t|unable|issue|errors?|stuck|help|fails?|failing|failed|broken|bug|problem|wrong|missing)\b/i;

function looksLikeQuestion(text) {
  const s = String(text || '').trim();
  if (s.length < MIN_LEN) return false;
  return QUESTION_RE.test(s) || PROBLEM_RE.test(s);
}

// For someone who tagged Tithi while the model is off: are they asking for anything? Words
// only. A missed question is worse than an extra request, so it also counts short asks
// ("refund?"), money and account words, and common Hindi ones. Greetings, thanks and
// plain statements fall out.
const ASK_RE = /\?|^\W*(is|are|am|do|does|did|will|has|have)\b|\b(how|what|why|who|when|where|which|can|could|would|should|able to|any way|possible|anyone know|please|pls|plz|need|want|refund\w*|cancel\w*|delete\w*|charged|deducted|money|paid|pay|payments?|payouts?|otp|log ?in|kyc|invoices?|kaise|kya|kyu|kyun|nahi|chahiye|madad)\b/i;
const asksSomething = (text) => ASK_RE.test(String(text || '')) || PROBLEM_RE.test(String(text || ''));

// ── Tier 1 — tiny Haiku triage. Returns { answerable, route } or null (→ caller stays
// silent). Budget-gated; a handful of output tokens via a forced tool.
const CLASSIFY_SYSTEM = [
  'You triage one community post for Meeticulous, a booking platform where creators ("hosts") sell services and guests book them.',
  'Decide if the post is a QUESTION or PROBLEM that the company (support or sales) should answer, and classify it.',
  'answerable = true ONLY for a genuine question or problem: how-to, troubleshooting, onboarding, pricing, whether a feature exists, or comparing Meeticulous to another tool.',
  'route: "support" = how-to / troubleshooting / onboarding / pricing; "comparison" = evaluating Meeticulous vs another product, or "can you do X like <tool>"; "feature" = asking whether a capability exists; "out_of_scope" = asks the company to do something Meeticulous does not do (book a hotel or flight, unrelated errands or tasks); "not_for_us" = showing off work, opinions, chit-chat, member-to-member talk, off-topic, or anything that is not a question for the company.',
  'When in doubt, answerable = false and route = "not_for_us". Reply only by calling the tool.',
].join(' ');

const CLASSIFY_TOOL = {
  name: 'triage',
  description: 'Triage the community post.',
  input_schema: {
    type: 'object',
    properties: {
      answerable: { type: 'boolean', description: 'true only for a genuine question/problem for the company to answer.' },
      route: { type: 'string', enum: ['support', 'comparison', 'feature', 'out_of_scope', 'not_for_us'] },
    },
    required: ['answerable', 'route'],
  },
};

const ROUTES = ['support', 'comparison', 'feature', 'out_of_scope', 'not_for_us'];

async function classify(body) {
  if (!anthropicClient.isConfigured()) return null;
  const budget = await botBudget.tryConsume();
  if (!budget.allowed) return null;
  try {
    const client = anthropicClient.getClient();
    if (!client) return null;
    const resp = await client.messages.create({
      model: anthropicClient.MODELS.generate, // Haiku — cheap triage
      max_tokens: 40,
      system: CLASSIFY_SYSTEM,
      tools: [CLASSIFY_TOOL],
      tool_choice: { type: 'tool', name: 'triage' },
      messages: [{ role: 'user', content: String(body || '').slice(0, MAX_BODY) }],
    });
    const out = (resp.content || []).find((b) => b.type === 'tool_use' && b.name === 'triage')?.input;
    if (!out || typeof out.answerable !== 'boolean') return null;
    return { answerable: out.answerable, route: ROUTES.includes(out.route) ? out.route : 'not_for_us' };
  } catch (_) {
    return null;
  }
}

// Bodies already judged "not for us". The sweep re-offers an unanswered post every 3 min
// for 12h, and staying silent leaves no reply to dedup on, so without this each one costs
// a Haiku call per sweep. ponytail: in-memory; a restart costs one extra call per post.
const silenced = new Set();
const SILENCED_MAX = 1000;

// decide({ body }) → { act, route, reason }. act=false means Tithi stays silent.
async function decide({ body } = {}) {
  if (!looksLikeQuestion(body)) return { act: false, route: 'not_for_us', reason: 'not_a_question' };
  if (silenced.has(body)) return { act: false, route: 'not_for_us', reason: 'not_for_us' };
  const cls = await classify(body);
  if (!cls) return { act: false, route: 'not_for_us', reason: 'classify_unavailable' };
  // out_of_scope is a mention-only route (tithi.replyToMention hands it to the team); the
  // unprompted first-responder stays silent on it, exactly as it did on not_for_us.
  if (!cls.answerable || cls.route === 'not_for_us' || cls.route === 'out_of_scope') {
    if (silenced.size >= SILENCED_MAX) silenced.clear();
    silenced.add(body);
    return { act: false, route: 'not_for_us', reason: 'not_for_us' };
  }
  return { act: true, route: cls.route, reason: cls.route };
}

// ── Pitch: append ONE plain-text CTA so a product answer never dead-ends. Community
// renders raw text, so these are bare meeticulous.com URLs (auto-linked + always-allowed),
// NOT markdown links. The grounded answer is unchanged — the CTA is additive. Routes:
//   comparison — "can you do X like <tool>" → point at plans/pricing to close the eval.
//   feature    — "does X exist" → point at the product so the answer has a next step.
//   support / not_for_us — no CTA (a how-to or troubleshooting reply shouldn't be a pitch).
// No double-link if the answer already points at meeticulous.com.
const CTA = {
  comparison: 'See how the plans stack up: meeticulous.com/pricing',
  feature: 'Have a look at everything you can do: meeticulous.com',
};
function appendCta(answer, route) {
  const base = String(answer || '').trim();
  const cta = CTA[route];
  if (!cta || !base) return base;
  if (/meeticulous\.com/i.test(base)) return base; // answer already links out
  return `${base}\n\n${cta}`;
}

module.exports = {
  looksLikeQuestion, asksSomething, classify, decide, appendCta,
  _resetSilenced: () => silenced.clear(), // test-only
};
