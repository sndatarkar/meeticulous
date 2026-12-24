'use strict';
// Owns the Anthropic SDK instance + model ids. Key-optional: returns null when
// ANTHROPIC_API_KEY is unset so the feature degrades gracefully (no import crash).

// generate/regenerate = the shared workhorse model, used by the Bolt support bot,
// abuseGuard, pills, and escalationService as well as listing generation. Keep it
// on Haiku (cheap, high volume) — do NOT bump it to move one feature, or every
// bot call moves with it. `listing` is set separately so the bot's cost/behaviour
// stays put if you ever move listing to a different model.
const MODELS = {
  generate: 'claude-haiku-4-5-20251001',
  regenerate: 'claude-haiku-4-5-20251001',
  // Sonnet 5 for listing quality (per #589). NOTE: the real cause of the
  // 2026-07→08 "AI writing failed" outage was an INVALID prod ANTHROPIC_API_KEY
  // (Anthropic returned 401 "API key is invalid") — NOT the model. Every AI call
  // (bot included) failed until the key was rotated; the model id was a red
  // herring across #589/#634/#636/#637. BOLT_LISTING_MODEL overrides this without
  // a redeploy — e.g. set it to `claude-haiku-4-5-20251001` if the key lacks
  // Sonnet access. generateListing.thinkingParamFor() adapts the thinking param
  // to whichever model this resolves to. ponytail: one string + escape hatch.
  listing: process.env.BOLT_LISTING_MODEL || 'claude-sonnet-5',
  // The free-talking Tithi (services/bot/freeTalk.js). Founder chose Sonnet over Haiku 5.5 on
  // 2026-12-24: warmer. It always thinks, so never send `thinking: disabled` or force a tool.
  chat: process.env.TITHI_CHAT_MODEL || 'claude-sonnet-5-6',
};

let _client;

const { reportAiFailure } = require('./aiOutage');

const isConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

const getClient = () => {
  if (!isConfigured()) return null;
  if (!_client) {
    const Anthropic = require('@anthropic-ai/sdk');
    _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    // Every caller handles its own failure; this only watches for ones we must be told about.
    const create = _client.messages.create.bind(_client.messages);
    _client.messages.create = (...args) => {
      const from = callerOf(new Error().stack);
      const reply = create(...args);
      reply?.then?.((m) => logUsage(from, m), (e) => { reportAiFailure(e); });
      return reply;
    };
    const stream = _client.messages.stream.bind(_client.messages);
    _client.messages.stream = (...args) => {
      const from = callerOf(new Error().stack);
      const s = stream(...args);
      s?.finalMessage?.().then((m) => logUsage(from, m), () => {}); // errors reach the caller's own handler
      return s;
    };
  }
  return _client;
};

// The call site ("tithi.js:214") names the feature, so no caller has to pass a tag.
// ponytail: Render log lines only (kept ~a week); add a daily-totals table if we need history.
function callerOf(stack) {
  const m = String(stack || '').split('\n')[2]?.match(/([\w.-]+\.js):(\d+)/);
  return m ? `${m[1]}:${m[2]}` : 'unknown';
}

// One searchable line per Claude call: filter Render logs on "[ai-usage]".
function logUsage(from, msg) {
  const u = msg?.usage;
  if (!u) return;
  console.info('[ai-usage]', JSON.stringify({
    from, model: msg.model, in: u.input_tokens || 0, out: u.output_tokens || 0,
    cache_read: u.cache_read_input_tokens || 0, cache_write: u.cache_creation_input_tokens || 0,
  }));
}

module.exports = { MODELS, isConfigured, getClient, _callerOf: callerOf };
