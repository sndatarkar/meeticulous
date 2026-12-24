'use strict';
// sensitive.js — which money and account messages must reach a person?
//
// Founder decision 2026-12-23: Tithi answers questions about the RULE ("if the host cancels,
// do I get a refund?") from the help articles, and hands over the person's own CASE ("refund
// me", "my refund hasn't arrived", "delete my account"). Before this, the bare word "refund"
// sent everything to a person, even questions our own article answers.
//
// The default is a person: a message is answered only when it clearly asks about the rule AND
// carries no sign of a real case. A wrong handoff costs a minute, a wrong answer costs money.

// Money REVERSALS and account COMPROMISE. Ordinary login trouble is not here on purpose: the
// sign-in and OTP articles answer it. "how do payouts work" is not here either.
const SENSITIVE_RE = /\b(refunds?|charge ?backs?|disputes?|charged (?:me )?(?:twice|again|wrong|extra)|double ?charged?|fraud|hacked|stolen|compromis|locked out|account access|access my account|(?:delete|close) (?:\w+ ){0,2}account|unauthor)/i;

// Always a person, however the sentence is phrased.
const DISPUTE_OR_BREACH_RE = /\b(charge ?backs?|disputes?|charged (?:me )?(?:twice|again|wrong|extra)|double ?charged?|fraud|hacked|stolen|compromis|locked out|account access|access my account|unauthor)/i;

// Asking about the rule.
const RULE_RE = new RegExp([
  '\\bhow (?:do|does|can|to|long|much|many|are|is|will|would|refunds?)\\b',
  '\\bwhat (?:is|are|if|happens?|about|will)\\b',
  '\\bwhen (?:do|does|will|can|is|are)\\b',
  '\\b(?:if|does|policy|policies|rules?|eligible)\\b',
  '\\b(?:do|will|would|can|could|should|am) (?:i|we|they|the|a|an|guests?|hosts?|customers?|buyers?|clients?)\\b',
  '\\bdo you (?:give|offer|have|allow)\\b',
  '\\b(?:kya|kaise|kab|kitna|kitne|milega|milta|milti|hoga|hota)\\b', // Hinglish
  '^\\W*(?:payments? (?:&|and) )?refunds?(?: policy)?\\W*$', // the widget's "Payments & refunds" button
].join('|'), 'i');

// Signs that it is about their own money or account, right now.
const CASE_RE = new RegExp([
  '\\brefund (?:me|us|my)\\b',
  '\\b(?:my|mera|meri|mere) refund\\b',
  "\\b(?:i|we) (?:want|need|demand|request)\\b(?! to (?:know|understand|ask))",
  '\\b(?:please|pls|plz|kindly|just) (?:refund|delete|close)\\b',
  '\\b(?:can|could|will|would) you (?:please |pls |plz )?(?:refund|delete|close)\\b',
  '^\\W*(?:delete|close)\\b',
  "\\brefunds? (?:(?:has|have|is|was|did|still|abhi|tak) )*(?:hasn't|haven't|isn't|wasn't|didn't|not|never|nahi|nahin|nhi|pending|stuck|missing|late|delayed)\\b",
  "\\b(?:didn't|haven't|hasn't|not|never) (?:yet )?(?:get|got|gotten|receive|received)\\b.{0,20}\\brefund",
  '\\bi (?:already |just )?(?:paid|booked|bought|cancell?ed)\\b',
  '\\b(?:host|they|he|she) (?:didn\'t|did not|never) (?:show|come|came|join|turn|attend)',
].join('|'), 'i');

const STATUS_RE = /\b(?:where|status|track|did|has|when)\b/i;

const clean = (q) => String(q ?? '').replace(/[‘’]/g, "'").trim();
const isSensitiveTopic = (q) => SENSITIVE_RE.test(clean(q));

// true → a person takes it, the model never answers.
function needsPerson(q) {
  const s = clean(q);
  if (!SENSITIVE_RE.test(s)) return false;
  return DISPUTE_OR_BREACH_RE.test(s) || CASE_RE.test(s) || !RULE_RE.test(s);
}

// A plain "give me my money back" / "delete my account" from a signed-in person. The account
// tools cannot do either, so it skips them. Refund STATUS and "cancel it and refund me" are
// not demands: the tools have a status lookup and a secure cancel link for those.
function isDemand(q) {
  const s = clean(q);
  return needsPerson(s) && !DISPUTE_OR_BREACH_RE.test(s) && !/\bcancel/i.test(s) && !STATUS_RE.test(s);
}

// The net under the free-talking Tithi: she decides handovers herself, and these go to a person
// even if she forgot. Only the writer's OWN trouble or demand counts, so "write a message to a
// client who wants a refund" is still a writing job.
const OWN_TROUBLE_RE = new RegExp([
  "\\b(?:i|i'm|i've|we|we've|my|me)\\b.{0,40}\\b(?:charged (?:twice|again|wrong|extra)|double ?charged|hacked|compromised|stolen|locked out)\\b",
  '\\bpaid (?:twice|two times|2 times|2x)\\b',
  '\\bunauthori[sz]ed (?:payment|charge|transaction|login)\\b.{0,40}\\bmy\\b|\\bmy\\b.{0,40}\\bunauthori[sz]ed\\b',
  '\\brefund (?:me|us|my)\\b',
  "\\bmy refund (?:hasn't|has not|didn't|did not|is (?:late|pending|stuck|missing)|never|nahi)\\b",
  '\\b(?:i|we) (?:want|need|demand) (?:a |my |the |full )*(?:refund|money back)\\b',
  '\\b(?:please|pls|plz|kindly|(?:can|could|will) you|i (?:want|need) to) (?:please )?(?:delete|close) (?:\\w+ ){0,2}account\\b',
  '^\\W*(?:delete|close) (?:\\w+ ){0,2}account\\b',
].join('|'), 'i');
const HYPOTHETICAL_RE = /\b(?:what if|if|in case|how (?:do|can|to)|avoid|prevent|stop)\b/i;
function mustReachPerson(q) {
  const s = clean(q);
  return OWN_TROUBLE_RE.test(s) && !HYPOTHETICAL_RE.test(s);
}

// Goes with a rule question to the model. Bookings, courses, products, memberships and Pro
// each have their own refund rule, and mixing them up is the likely mistake.
const RULE_NOTE = '[This is a question about a refund or account-deletion rule. '
  + 'Appointments, courses, digital products, memberships and the Pro plan each have a DIFFERENT rule: use only the Source about the one they ask about, and name it. '
  + 'If they do not say which, answer for appointments and say so. If no Source covers it, hand over. '
  + 'Be calm and exact, no jokes, and never promise that a refund will be paid.]';

module.exports = { SENSITIVE_RE, isSensitiveTopic, needsPerson, isDemand, mustReachPerson, RULE_NOTE };
