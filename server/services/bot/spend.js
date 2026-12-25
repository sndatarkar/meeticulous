'use strict';
// spend.js: what Tithi's AI replies cost today, and the daily cap (config/tithiLimits.js).
// Counts the website chat and the Help chat, not the community. The total lives in memory and
// starts from bot_messages.cost_usd after a restart (migration v3.281; without it, from zero).

const { supabaseAdmin } = require('../../config/supabase');
const limits = require('../../config/tithiLimits');

// USD per million tokens: platform.claude.com/docs/en/about-claude/pricing, read 2026-12-25.
const PRICES = {
  'claude-sonnet-5-6': { in: 2, out: 10, read: 0.1, write: 2.5 },
  'claude-sonnet-5-5': { in: 2, out: 10, read: 0.1, write: 2.5 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, read: 0.01, write: 0.125 },
  'claude-haiku-4-5': { in: 1, out: 5, read: 0.1, write: 1.25 },
};
const DEAREST = { in: 10, out: 50, read: 1, write: 12.5 }; // a model we have no price for: never undercount
const HOLD_USD = 0.03; // set aside for a reply still being written

const priceOf = (model) => PRICES[Object.keys(PRICES).find((k) => String(model || '').startsWith(k))] || DEAREST;

/** The cost in USD of one AI call, from the usage the API returns. */
function costOf(model, usage = {}) {
  const p = priceOf(model);
  return ((usage.input_tokens || 0) * p.in + (usage.output_tokens || 0) * p.out
    + (usage.cache_read_input_tokens || 0) * p.read + (usage.cache_creation_input_tokens || 0) * p.write) / 1e6;
}

const dayStart = (now = Date.now()) => { // midnight in India
  const IST = 5.5 * 3600e3;
  return Math.floor((now + IST) / 864e5) * 864e5 - IST;
};

let day = null; // { start, spent, open }
let seeding = null;

async function today() {
  const start = dayStart();
  if (day && day.start === start) return day;
  if (!seeding) {
    seeding = (async () => {
      let spent = 0;
      try {
        const { data, error } = await supabaseAdmin.from('bot_messages').select('cost_usd')
          .gt('cost_usd', 0).gte('created_at', new Date(start).toISOString()).limit(5000);
        if (error) throw error;
        spent = (data || []).reduce((n, r) => n + Number(r.cost_usd || 0), 0);
      } catch (e) { console.warn('[tithi] spend: starting today from zero:', e.message); }
      day = { start, spent, open: 0 };
      return day;
    })().finally(() => { seeding = null; });
  }
  return seeding;
}

/** Room for one more AI reply today? Call done() with its cost afterwards, also when it failed. */
async function reserve() {
  const d = await today();
  if (limits.DAILY_AI_USD <= 0 || d.spent + (d.open + 1) * HOLD_USD > limits.DAILY_AI_USD) {
    return { allowed: false, done: () => {} };
  }
  d.open += 1;
  let closed = false;
  return { allowed: true, done: (cost = 0) => { if (!closed) { closed = true; d.open -= 1; d.spent += cost; } } };
}

module.exports = { reserve, costOf, dayStart, _reset: () => { day = null; seeding = null; } };
