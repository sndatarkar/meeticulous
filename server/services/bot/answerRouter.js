'use strict';
// answerRouter.js: what happens to a message in Tithi's website chat and Help chat while the switch
// `tithi_saved_answers` is on. Four checks in a fixed order; the first that fits answers.
//   1. limits and spam     messageFilter.js: a fixed reply, or a person for disputes and upset people
//   2. personal questions  their own booking, refund, payout, KYC or plan: looked up live in the
//                          signed-in Help chat, otherwise pointed to a place that can. Never saved
//   3. saved answers       button, then the same words, then (when switched on) close match
//   4. the AI              only when nothing above fits
// This file only decides; botService.js does the talking, saving and logging.

const filter = require('./messageFilter');
const saved = require('./savedAnswers');
const greetings = require('./greetings');
const { needsPerson } = require('./sensitive');
const { contextAnswer } = require('./contextAnswer');
const limits = require('../../config/tithiLimits');

const NO_ANSWER = "I don't have an answer to that one.";
const NEXT_BUTTONS = [['how_to_book', 'How do I book?'], ['become_host', 'Become a host'], ['plans', 'Plans and prices']];

// ── Their own case ──────────────────────────────────────────────────────────
const THING = '(?:bookings?|appointments?|sessions?|schedule|refund|payouts?|earnings|kyc|plan|subscription|payment|money|paisa|paise|invoice|order|account|slot|membership|course)';
const PERSONAL = new RegExp([
  `\\b(?:my|mera|meri|mere|apna|apni|apne|hamara)\\b(?: \\w+){0,3} ${THING}\\b`,
  "\\bi(?:'ve| have| had| just| already)* (?:paid|booked|bought|purchased|cancell?ed|subscribed|upgraded|applied|submitted)\\b",
  `\\b(?:did|has|have|is|was|when will|kab)\\b.{0,20}\\b(?:my|mera|meri|mere)\\b.{0,20}\\b${THING}\\b`,
  `\\b${THING}\\b.{0,20}\\b(?:nahi|nhi|nahin) (?:aaya|aayi|aya|mila|mili|hua|hui)\\b`,
  '\\b(?:kyc|refund|payout|payment|booking|order) (?:is |was |still |abhi )*(?:status|pending|stuck|rejected|not (?:approved|received|confirmed|done)|declined|on hold)\\b',
  '\\bi have (?:a |an |\\d+ |few |some |two |three )?(?:bookings?|appointments?|sessions?)\\b',
  '\\b(?:which|what|kaunsa) plan (?:am i|do i have|main|mera)\\b', '\\b(?:am i|i\'?m) (?:a |on )?(?:host|guest|pro|starter|verified)(?: or \\w+)?\\W*$',
  '^\\W*(?:(?:please|pls|plz|kindly|can you|could you)\\W+)*(?:cancel|reschedule|move|change|shift|postpone) (?:the|my|this|that) (?:booking|appointment|session|slot)\\b',
  '\\bmaine (?:pay|payment|book|cancel)\\w*\\b',
].join('|'), 'i');
const HOW_TO = /^\W*(?:(?:hi|hey|hello|ok|so|and|but|please|tithi)\W+)*(?:how (?:do|can|to|does|long|much|many|will)|can (?:i|we|my)|could i|do i|does|where (?:do|can|is)|what (?:if|happens|is|are|does|will|should)|(?:is|are) (?:there|the|a|it|pro|my)|should i|will (?:i|my)|kya main|kaise)\b/i;
const HAPPENED = /\bi(?:'ve| have| had| just| already)* (?:paid|booked|bought|purchased|cancell?ed|subscribed|upgraded|applied|submitted)\b|\b(?:nahi|nhi|not|hasn'?t|didn'?t|haven'?t|never|still|stuck|pending|missing|late)\b/i;
const isPersonal = (q) => {
  const text = q.replace(/[‘’]/g, "'");
  return PERSONAL.test(text) && (!HOW_TO.test(text) || HAPPENED.test(text));
};
const MY_STATUS = /\b(?:where is|where's|when is|when will|show|check|status of|track)\b.{0,15}\bmy\b/i;

const whereToLook = (signedIn) => (signedIn
  ? { answer: "I can't see your account from this window. Your Help chat can: ask me there and I'll look it up.", pills: [{ label: 'Open Help chat', action: { type: 'route', value: signedIn === 'host' ? '/dashboard/chat' : '/user/chat' } }] }
  : { answer: "I can't see bookings, payments or accounts from here. Our team can check it for you: message us on WhatsApp or by email from the [Help](/help) page, or write to **team@meeticulous.com**.", pills: [{ label: 'WhatsApp or email', action: { type: 'route', value: '/help' } }] });

// ── Failed answers ──────────────────────────────────────────────────────────
const NOT_HELPED = /\b(?:not (?:helpful|helping|what i (?:asked|meant)|useful|correct|right|working)|isn'?t (?:helping|helpful|working|right)|wrong (?:answer|info)|that'?s (?:wrong|not it|not right)|you (?:didn'?t|did not|don'?t) (?:answer|understand|help|know)|does ?n'?t help|didn'?t help|useless|galat (?:jawab|answer)|samajh nahi aaya|same (?:answer|reply|thing) again)\b/i;
const failures = (history, q) => history.filter((m) => (m.role === 'assistant'
  ? String(m.content || '').includes(NO_ANSWER) : NOT_HELPED.test(m.content || ''))).length + (NOT_HELPED.test(q) ? 1 : 0);

// The Help chat has no buttons, so there she says what to type.
const ask = (entry, message, buttons) => ({
  answer: `${saved.HINGLISH.test(message) ? entry.hi : entry.question}${buttons ? '' : ` Type "${entry.options[0][2]}" or "${entry.options[1][2]}".`}`,
  pills: entry.options.map(([key, label]) => ({ label, action: { type: 'send', value: label, key } })),
});

/**
 * decide({ q, key, history, audience, signedIn, context, who, chat })
 *   key: the button that was tapped · signedIn: false | 'host' | 'guest' (website chat)
 *   context: the account record, only in the signed-in Help chat · who, chat: for the limits
 * → { route, kind?, answer?, pills?, escalate?, matched?, score?, silent? }
 *   route: limit | spam | person | personal | lookup | greeting | button | words | typo | ask |
 *          close | ai. No `answer` means the AI answers (route `ai`, or `lookup` with its tools).
 */
async function decide({ q, key = null, history = [], audience = null, signedIn = false, context = null, who = null, chat = null, random, timeoutMs } = {}) {
  // 1. Limits and spam
  const over = await filter.overLimit({ who, chat });
  if (over) return { route: 'limit', kind: over, answer: filter.LINES[over] };
  const button = key ? saved.byKey(key) : null;
  if (button && saved.live(button)) {
    const answer = await saved.lineFor(button, q, { random });
    if (answer) return { route: 'button', answer, matched: button.key, score: 1, from: button.from };
  }
  const hit = saved.byWords(q);
  const known = hit && !hit.entry.leave ? hit : null; // a question we wrote down is never spam or a case
  const stop = filter.check(q);
  if (stop && !(known && !stop.escalate && stop.kind !== 'self_harm' && stop.kind !== 'too_long')) {
    return { route: stop.escalate ? 'person' : stop.kind === 'too_long' ? 'limit' : 'spam', kind: stop.why || stop.kind, answer: stop.answer, escalate: stop.escalate };
  }
  if (failures(history, q) >= limits.FAILED_BEFORE_PERSON) {
    return { route: 'person', kind: 'two_failed', answer: "I haven't solved this for you. A person on our team will do better, so I'm passing it on.", escalate: true };
  }

  // 2. Their own booking, refund, payout, KYC or plan
  const personal = !known && (isPersonal(q) || MY_STATUS.test(q) || (needsPerson(q) && !HOW_TO.test(q)));
  if (personal || (known && context && MY_STATUS.test(q))) {
    if (!context) return { route: 'personal', ...whereToLook(signedIn) };
    const found = contextAnswer(q, context);
    return found ? { route: 'lookup', answer: found.answer } : { route: 'lookup' };
  }

  // 3. Saved answers
  if (greetings.match(q)) {
    const answer = greetings.reply(q, { history, random });
    if (answer) return { route: 'greeting', answer, pills: NEXT_BUTTONS.map(([k, label]) => ({ label, action: { type: 'send', value: label, key: k } })) };
  }
  if (known) {
    const { entry, how } = known;
    const last = [...history].reverse().find((m) => m.role === 'assistant');
    const answersHer = last && /\?\s*$/.test(last.content || '') && q.trim().split(/\s+/).length <= 2
      && !greetings.ALL_LINES.has(last.content.trim()) && !saved.CHAT_LINES.has(last.content.trim());
    if (!answersHer) { // "host" after "are you a guest or a host?" is a reply to the AI
      if (entry.two) return { route: 'ask', matched: entry.key, score: 1, ...ask(entry, q, !context) };
      if (saved.live(entry) && saved.forSide(entry, audience)) {
        const answer = await saved.lineFor(entry, q, { history, random });
        if (answer) return { route: how, answer, matched: entry.key, score: 1, from: entry.from };
      }
    }
  } else if (!hit && filter.DEAL_BAIT.test(q)) {
    const entry = saved.byKey('discount');
    const answer = await saved.lineFor(entry, q, { history, random });
    if (answer) return { route: 'words', answer, matched: 'discount', score: 1, from: entry.from };
  }
  let silent = null;
  if (!hit && limits.CLOSE_MATCH.mode !== 'off') {
    const m = await saved.byMeaning(q, { history, timeoutMs });
    if (m) {
      const fits = saved.closeEnough(m, limits.CLOSE_MATCH, q) && saved.live(m.entry) && saved.forSide(m.entry, audience);
      if (fits && limits.CLOSE_MATCH.mode === 'on') {
        const answer = await saved.lineFor(m.entry, q, { history, random });
        if (answer) return { route: 'close', answer, matched: m.entry.key, score: m.score, from: m.entry.from };
      }
      silent = { key: m.entry.key.slice(0, 120), score: m.score, lead: m.lead, fits };
    }
  }

  // 4. The AI
  return { route: 'ai', silent };
}

module.exports = { decide, isPersonal, NO_ANSWER };
