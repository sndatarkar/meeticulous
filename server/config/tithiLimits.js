'use strict';
// tithiLimits.js: every limit for Tithi's website chat and Help chat, in one place.
// They count only while the switch `tithi_saved_answers` is on. Change a number, ship, done.
// The daily AI cap can also be changed without a release: set TITHI_DAILY_AI_USD on Render.

const usd = Number(process.env.TITHI_DAILY_AI_USD);

module.exports = {
  MAX_CHARS: 500, // one message
  PER_MINUTE: 10, // messages from one person
  PER_CHAT: 30, // messages in one chat (Help chat: in one day)
  DAILY_AI_USD: Number.isFinite(usd) && usd >= 0 ? usd : 1, // founder, 2026-12-25. 0 = no AI at all

  // What the AI gets and may write.
  HISTORY_TURNS: 6, // earlier messages sent along
  HISTORY_CHARS: 500, // of each
  AI_MAX_TOKENS: 2500, // includes her thinking
  AI_LOOKUPS: 3, // rounds of searches or account lookups for one answer
  AI_ARTICLES: 5, // article parts sent back by one search

  FAILED_BEFORE_PERSON: 2, // failed answers in one chat before a person is offered

  // Close match: finds a saved question with a similar meaning.
  //   off     never runs
  //   silent  runs and is logged (silent_key, silent_score), but the AI still answers
  //   on      answers people
  // Prices, refunds and payouts are never answered by close match, whatever this says.
  // The scores come from scripts/tithiAnswerTest.js, for Voyage voyage-3.5-lite only.
  CLOSE_MATCH: { mode: 'silent', minScore: 0.88, minLead: 0.08 },
};
