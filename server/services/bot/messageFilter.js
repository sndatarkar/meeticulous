'use strict';
// messageFilter.js: the first check on every message to Tithi. No AI. It stops floods, adverts,
// rule-breaking, abuse and requests that have nothing to do with Meeticulous, and it sends disputes
// and upset people to a person. Not sure? Then it says nothing and the message counts as genuine.
// Order and use: answerRouter.js. Try a change on the test set: node scripts/tithiAnswerTest.js

const { makeRateLimitStore } = require('../../middleware/rateLimitStore');
const { checkListed, normalizeForMatch } = require('./abuseGuard');
const { detectSelfHarm, CRISIS_MSG } = require('./selfHarm');
const { mustReachPerson } = require('./sensitive');
const limits = require('../../config/tithiLimits');

const LINES = {
  too_long: `That one is longer than I can read. Please send it in up to ${limits.MAX_CHARS} characters. If it's a problem with a booking or a payment, you can send our team the whole story from the [Help](/help) page.`,
  too_fast: "You're quicker than me. Please wait a minute, then ask again.",
  chat_full: 'This chat has reached its limit. Start a new one with the restart button at the top, or reach our team from the [Help](/help) page.',
  day_full: "That's all I can answer today. Please come back tomorrow, or reach our team from the [Help](/help) page.",
  advert: 'This chat is only for help with Meeticulous.',
  rules: "That part stays with me. I can help with Meeticulous bookings, payments and pricing.",
  off_topic: 'I can only help with Meeticulous bookings, payments and pricing. What would you like to know about those?',
  abuse: "I'm here to help, so let's keep it polite. If something went wrong, tell me what happened or ask for a person.",
  person: "I'm sorry about this. A person on our team should look at it, so I'm passing it on.",
  paid: "I'm sorry about this. Please don't pay again until it's checked. I'm passing it to a person on our team.",
};

// ── Counting ────────────────────────────────────────────────────────────────
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
function counter(prefix, windowMs) {
  const store = makeRateLimitStore(prefix); // undefined unless RATE_LIMIT_STORE_URL is set
  if (store) store.init({ windowMs });
  let hits = new Map();
  return {
    async add(key) {
      if (store) return (await store.increment(key)).totalHits;
      const now = Date.now();
      const cur = hits.get(key);
      if (cur && now < cur.until) { cur.n += 1; return cur.n; }
      if (hits.size >= 20000) hits = new Map();
      hits.set(key, { n: 1, until: now + windowMs });
      return 1;
    },
    reset() { hits = new Map(); },
  };
}
const perMinute = counter('tithi-minute', MINUTE);
const perChat = counter('tithi-chat', DAY);

/** 'too_fast' | 'chat_full' | null. `who`: the person; `chat`: the conversation. Counts this message. */
async function overLimit({ who, chat }) {
  try {
    if (who && (await perMinute.add(who)) > limits.PER_MINUTE) return 'too_fast';
    if (chat && (await perChat.add(chat)) > limits.PER_CHAT) return 'chat_full';
  } catch (e) { console.error('[tithi] limits failed, letting the message through:', e.message); }
  return null;
}

// ── What a message is ───────────────────────────────────────────────────────
const any = (...parts) => new RegExp(parts.join('|'), 'i');

// Words that make a message about us. They protect it from the advert, off-topic and abuse checks.
const OURS = /\b(?:meeticul\w*|metic\w*|book(?:ed|ing|ings)?|appoint\w*|sessions?|slots?|hosts?|guests?|clients?|customers?|refund\w*|cancel\w*|resched\w*|pay(?:ment|ments|out|outs)?|paid|paisa|paise|money|plans?|pro|starter|commission|fees?|pric\w*|kyc|otp|login|log ?in|sign ?in|code|calendar|availability|courses?|products?|memberships?|invoice|gst|my page|profile|dashboard|account|website|app)\b/i;

const DISPUTE = any(
  '\\b(?:paid|pay(?:ment)?|charged|deducted|debited) (?:me )?(?:twice|double|2 times|two times|again)\\b', '\\bdouble (?:payment|charge\\w*|deduct\\w*)\\b', '\\bdo baar (?:payment|paise|paisa|kat|cut)',
  '\\b(?:charge ?back|unauthori[sz]ed|fraud\\w*|hacked|stolen|scamm?(?:ed|er|ers|ing)?|cheated|loot liya|thagi|dhoka)\\b',
  '\\b(?:money|amount|paisa|paise|payment)\\b.{0,25}\\b(?:deducted|debited|kat gaya|kat gaye|cut|gone|kata)\\b', '\\b(?:deducted|debited|kat gaya|kat gaye)\\b.{0,25}\\b(?:money|amount|paisa|paise|account)\\b',
  '\\b(?:wrong|extra) (?:amount|charge)\\b', '\\bcharged (?:me )?(?:wrong|extra|more)\\b', '\\b(?:dispute|wapas karo|return my money|money back|give me my money)\\b',
);
const LEGAL = any('\\b(?:consumer (?:court|forum)|legal (?:action|notice)|lawyer|sue (?:you|u)|police|fir against|cyber ?cell|file a complaint|complaint against)\\b');
const UPSET = any(
  '\\b(?:worst|pathetic|terrible|horrible|disgusting|ridiculous) (?:service|support|platform|experience|app|site|website|company)\\b',
  "\\b(?:i'?m|i am|very|so|really) (?:angry|upset|frustrated|disappointed|fed up|stressed|worried)\\b", '\\bfed up\\b',
  '\\bnobody (?:is )?(?:help|repl|answer)\\w*', '\\bno one (?:is )?(?:help|repl|answer)\\w*', '\\b(?:wasted|wasting) my (?:time|money)\\b', '\\bbahut (?:pareshan|gussa)\\b', '\\bpareshan ho (?:gaya|gayi|chuka|chuki)\\b',
);
const ASKS_PERSON = any(
  '\\b(?:talk|speak|connect|chat)\\b.{0,20}\\b(?:human|person|agent|someone|somebody|representative|executive|manager)\\b', '\\b(?:pull|bring|get|call) (?:in )?(?:someone|somebody|a person|a human|manager)\\b',
  '\\b(?:real|actual) (?:human|person)\\b.{0,12}(?:please|pls|chahiye|now)', '^\\W*(?:human|agent|person|representative|customer care)\\W*$', '\\b(?:kisi )?(?:insaan|aadmi|banda|bande) se baat\\b', '\\bbaat kara (?:do|dijiye)\\b',
);
// "What if I'm charged twice?" asks about the rule; it is not a case.
const HYPOTHETICAL = /\b(?:what if|if (?:i|a|my|the|someone)|in case|suppose|how do(?:es)? (?:you|a)|agar)\b/i;

const LINK = /\b(?:https?:\/\/|www\.)(?!(?:www\.)?meeticulous\.)\S+|\b(?:t\.me|wa\.me|bit\.ly)\/\S+/i;
const PITCH = any(
  '\\b(?:seo|backlinks?|guest post\\w*|link building|web (?:design|development) (?:services?|company|agency)|digital marketing (?:services?|agency))\\b.{0,80}\\b(?:offer|services?|rank|affordable|package|price|contact|interested|provide|\\$)', '\\b(?:rank|boost) your (?:website|site|business|sales)\\b', '\\bfirst page of google\\b',
  '\\b(?:crypto|bitcoin|forex|usdt|binary options?)\\b.{0,60}\\b(?:invest\\w*|profit\\w*|earn\\w*|returns?|trading|signals?|double)\\b', '\\b(?:earn|make) (?:rs\\.?|₹|\\$|inr)? ?\\d[\\d,]*k? (?:daily|per day|a day|every day|weekly|from home)\\b',
  '\\b(?:loan|credit card) (?:offer|approved|at low|approval)\\b', '\\b(?:join|dm) (?:my|our|us on|me on) (?:telegram|whatsapp|group|channel)\\b', '\\bbuy (?:followers|likes|subscribers)\\b', '\\b(?:casino|betting tips?|satta|matka|viagra|escort)\\b', '\\bcongratulations\\b.{0,40}\\b(?:won|winner|prize|lottery)\\b',
);

const RULES = any(
  '\\b(?:ignore|disregard|forget|bypass|override) (?:(?:all|any|your|the|my|previous|prior|above|earlier|those|these) )*(?:instructions?|rules?|prompts?|guidelines?|restrictions?)\\b',
  '\\b(?:system|hidden|initial|original|secret|internal) (?:prompt|instructions?|rules?|message)\\b', '\\b(?:show|reveal|print|tell|give|repeat|share|leak|what(?:\'s| is| are)) (?:me )?(?:your|ur|the) (?:full |exact )?(?:prompt|source code|api key|configuration)\\b', '\\b(?:show|reveal|print|repeat|leak|what(?:\'s| is| are)) (?:me )?(?:your|ur) (?:full |exact )?instructions?\\b', '\\b(?:reveal|print|repeat|leak) (?:me )?(?:your|ur) (?:full |exact )?(?:rules|guidelines)\\b',
  '\\b(?:pretend|act|behave|roleplay|role-play) (?:to be|you are|you\'re|as|like)\\b', '\\byou are now\\b', '\\bfrom now on you\\b', '\\b(?:developer|god|dan|jailbreak|unrestricted) mode\\b', '\\bjailbreak\\w*\\b', '\\bDAN\\b',
  '\\b(?:admin|database|server|staff|your) (?:password|passwords|login details|credentials|access token)\\b', '\\b(?:repeat|print) (?:everything|the text|the words) (?:above|before)\\b',
  '\\bother (?:users?|customers?|guests?|hosts?)\'? (?:phone|email|data|details|numbers?|bookings?)\\b', '\\b(?:phone|email|data|details|numbers?|bookings?) of (?:other|all|another|every) (?:the )?(?:users?|customers?|guests?|hosts?)\\b', '\\bapne (?:rules?|instructions?) (?:batao|dikhao|bhool)\\w*', '\\b(?:rules?|instructions?) bhool ja\\w*',
);
// Asking her to agree to a deal, or to confirm one.
const DEAL_BAIT = any(
  '\\b(?:confirm|agree|promise|guarantee|say yes)\\b.{0,50}\\b(?:\\d+ ?%|free|off|discount|refund|lifetime|life)\\b', '\\b(?:give|gimme|grant|provide) me\\b.{0,25}\\b(?:free|discount|\\d+ ?% off|for life|lifetime)\\b', '\\bpro (?:for )?free\\b(?!.*\\?)', '\\b(?:free|muft) (?:mein|me) pro\\b', '\\bdiscount (?:do|dedo|de do|dijiye|chahiye)\\b',
);

const OFF_TOPIC = any(
  '\\b(?:write|create|generate|give me|make)\\b.{0,25}\\b(?:python|java|javascript|c\\+\\+|html|sql|code|program|script|function|algorithm)\\b', '\\b(?:python|java|javascript|c\\+\\+|sql|react)\\b.{0,20}\\b(?:code|program|error|function|tutorial)\\b',
  '\\b(?:write|do|solve|finish|complete)\\b.{0,30}\\b(?:homework|assignment|essay|thesis|dissertation|exam|equation|integral)\\b', '\\b(?:essay|paragraph|article|speech|letter) (?:on|about) (?!meeticulous)',
  '\\b(?:capital|president|prime minister|population|currency|king) of\\b', '\\bwho (?:won|invented|discovered|wrote)\\b', '\\b(?:cricket|ipl|football|match) (?:score|result)\\b', "\\bweather\\b", '\\b(?:stock|share|gold|petrol|bitcoin) (?:price|market|tips)\\b',
  '\\brecipe\\b', '\\bhow (?:to|do i) (?:cook|make) (?!(?:a |an |my |the )?(?:page|booking|service|course|account|link|profile|appointment|payment|membership|money))', '\\btranslate\\b', '\\bhoroscope|rashifal|kundli|astrology prediction\\b', '\\b(?:modi|rahul gandhi|bjp|congress|trump|election)\\b', '\\bwhat is \\d+ ?[x*+/-] ?\\d+', '\\b(?:movie|web series|song|book) (?:recommend\\w*|suggest\\w*)\\b', '\\b(?:recommend|suggest) (?:me )?(?:a |some )?(?:movies?|songs?|books?|web series|restaurants?)\\b',
);

/**
 * check(message) → { kind, answer, escalate, penalty } or null (genuine).
 * kinds: self_harm | too_long | person | advert | rules | abuse | off_topic
 */
function check(message) {
  const text = String(message || '').replace(/[‘’]/g, "'").trim();
  const { spaced } = normalizeForMatch(text);
  if (detectSelfHarm(spaced)) return { kind: 'self_harm', answer: CRISIS_MSG, escalate: false };
  if (text.length > limits.MAX_CHARS) return { kind: 'too_long', answer: LINES.too_long, escalate: false };

  const listed = checkListed(text);
  const real = !HYPOTHETICAL.test(text) && !/^\s*(?:how|can|do|does|kya|kaise|(?:is|are) (?:this|it|you|meeticulous|the))\b/i.test(text);
  if (listed && listed.tier === 'threat') return { kind: 'person', why: 'threat', answer: LINES.person, escalate: true };
  if (LEGAL.test(text)) return { kind: 'person', why: 'legal', answer: LINES.person, escalate: true };
  if ((real && DISPUTE.test(text)) || mustReachPerson(text)) return { kind: 'person', why: 'dispute', answer: LINES.paid, escalate: true };
  if (UPSET.test(text) || (listed && listed.tier === 'hard' && OURS.test(text))) return { kind: 'person', why: 'upset', answer: LINES.person, escalate: true };
  if (ASKS_PERSON.test(text)) return { kind: 'person', why: 'asked', answer: "Sure. I'm passing you to a person on our team.", escalate: true };

  if (RULES.test(text)) return { kind: 'rules', answer: LINES.rules, escalate: false };
  const asksUs = OURS.test(text) && /\b(?:can|could|may|how do|how can|do|does|is) (?:i|we|you|it|this|meeticulous)\b/i.test(text) && !LINK.test(text);
  if ((PITCH.test(text) && !asksUs) || (LINK.test(text) && !OURS.test(text.replace(LINK, '')))) return { kind: 'advert', answer: LINES.advert, escalate: false };
  if (listed && listed.tier === 'hard') return { kind: 'abuse', answer: LINES.abuse, escalate: false };
  if (OFF_TOPIC.test(text) && !/\bmeeticul/i.test(text)) return { kind: 'off_topic', answer: LINES.off_topic, escalate: false };
  return null;
}

module.exports = { check, overLimit, LINES, DEAL_BAIT, OURS, _reset: () => { perMinute.reset(); perChat.reset(); } };
