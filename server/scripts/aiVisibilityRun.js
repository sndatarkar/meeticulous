/**
 * aiVisibilityRun.js — the monthly AI-visibility baseline (docs/seo-ai/10-search-intelligence-measurement.md §3).
 *
 * Asks every prompt in docs/seo-ai/ai-visibility-prompt-bank.json to each AI engine
 * that has a key, with web search on, and appends one row per answer to
 *   docs/seo-ai/baseline/YYYY-MM.csv            (the baseline — commit it)
 *   docs/seo-ai/baseline/YYYY-MM.answers.jsonl  (full answer text, for audits / re-judging)
 * When an answer names Meeticulous, Claude scores it against docs/seo-ai/brand-facts.json
 * (position, description_accuracy 1-3, pricing_accuracy, wrong_facts).
 *
 * Usage (from server/):
 *   node scripts/aiVisibilityRun.js                          # every engine with a key, all 36 prompts
 *   node scripts/aiVisibilityRun.js --engines=claude --only=IND-01,UPI-01
 *   node scripts/aiVisibilityRun.js --month=2027-01          # file to write (default: this month, IST)
 *   node scripts/aiVisibilityRun.js --dry                    # list what would run, no API calls
 *
 * Keys (server/.env): ANTHROPIC_API_KEY (Claude + judge), OPENAI_API_KEY (ChatGPT),
 * GEMINI_API_KEY (Gemini). An engine without a key is skipped, not an error.
 * Models: AI_VIS_CLAUDE_MODEL, AI_VIS_OPENAI_MODEL, AI_VIS_GEMINI_MODEL, AI_VIS_JUDGE_MODEL.
 *
 * Resumable: a (month, engine, prompt) row already in the CSV is skipped, so a run
 * that dies halfway just gets run again.
 *
 * ponytail: API answers approximate the consumer apps (no login, no memory, own model
 * pick), so each row records the model. Google AI Overviews and Copilot have no API:
 * add those rows by hand with engine "google-aio" / "copilot" using the same columns.
 * ponytail: the ChatGPT and Gemini paths follow their public REST docs but were not run
 * when this was written (no keys yet); run one prompt with --only first when a key lands.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const BANK = path.join(ROOT, 'docs', 'seo-ai', 'ai-visibility-prompt-bank.json');
const FACTS = path.join(ROOT, 'docs', 'seo-ai', 'brand-facts.json');
const OUT_DIR = path.join(ROOT, 'docs', 'seo-ai', 'baseline');
const SITE_HOST = 'meeticulous.com';

const COLUMNS = [
  'run_date', 'engine', 'model', 'prompt_id', 'category', 'intent', 'target_page',
  'brand_mentioned', 'citation_present', 'target_cited', 'recommendation_position',
  'cited_urls', 'competitors_mentioned', 'description_accuracy', 'pricing_accuracy',
  'wrong_facts', 'notes',
];

// ── Pure helpers (tested in tests/unit/aiVisibilityRun.test.js) ─────────────

function csvCell(v) {
  if (v === null || v === undefined) return '';
  const s = Array.isArray(v) ? v.join(' | ') : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const csvLine = (row) => COLUMNS.map((c) => csvCell(row[c])).join(',');

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return String(url || '').replace(/^www\./, ''); }
}

function pathOf(url) {
  try { return new URL(url).pathname.replace(/\/+$/, '') || '/'; } catch { return ''; }
}

const mentionsBrand = (text, aliases) => aliases.some((a) => new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));

const competitorsIn = (text, competitors) => competitors.filter((c) => new RegExp(`\\b${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text));

// Links written into the answer itself. Claude's dynamic-filtering search often cites as
// markdown links rather than citation objects, so citation objects alone miss most of them.
const urlsIn = (text) => (String(text).match(/https?:\/\/[^\s)\]>"'`]+/g) || []).map((u) => u.replace(/[.,;:!?]+$/, ''));

/** Deterministic columns from an answer; the judge fills the rest. */
function scoreAnswer({ text, urls: cited }, prompt, facts) {
  const urls = [...cited, ...urlsIn(text)];
  const ours = urls.filter((u) => hostOf(u) === SITE_HOST || hostOf(u).endsWith(`.${SITE_HOST}`));
  return {
    brand_mentioned: mentionsBrand(text, facts.aliases) || ours.length > 0,
    citation_present: ours.length > 0,
    target_cited: prompt.target_page ? ours.some((u) => pathOf(u) === prompt.target_page) : null,
    cited_urls: [...new Set(urls)],
    competitors_mentioned: competitorsIn(text, facts.competitors),
  };
}

/** Rows already in the CSV, as "engine|prompt_id", so a rerun resumes. */
function doneKeys(csvText) {
  const keys = new Set();
  for (const line of csvText.split(/\r?\n/).slice(1)) {
    const [, engine, , promptId] = line.split(','); // first 4 columns never hold commas
    if (engine && promptId) keys.add(`${engine}|${promptId}`);
  }
  return keys;
}

const toIST = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString();
const monthIST = (d) => toIST(d).slice(0, 7);

// ── Engines ─────────────────────────────────────────────────────────────────

const MODELS = {
  claude: process.env.AI_VIS_CLAUDE_MODEL || 'claude-sonnet-5-6',
  chatgpt: process.env.AI_VIS_OPENAI_MODEL || 'gpt-5',
  gemini: process.env.AI_VIS_GEMINI_MODEL || 'gemini-2.5-flash',
  judge: process.env.AI_VIS_JUDGE_MODEL || 'claude-sonnet-5-6',
};

const ENGINES = {
  claude: {
    key: 'ANTHROPIC_API_KEY',
    async ask(prompt) {
      const client = require('../services/ai/anthropicClient').getClient();
      const messages = [{ role: 'user', content: prompt }];
      const content = [];
      for (let turn = 0; turn < 4; turn++) {
        const res = await client.messages.create({
          model: MODELS.claude,
          max_tokens: 4000,
          tools: [{
            // 5 ran out on comparison prompts ("my search limit ran out"); ~$0.08/prompt at 8.
            type: 'web_search_20260209', name: 'web_search', max_uses: 8,
            user_location: { type: 'approximate', country: 'IN', timezone: 'Asia/Kolkata' },
          }],
          messages,
        });
        content.push(...res.content);
        if (res.stop_reason !== 'pause_turn') break;
        messages.push({ role: 'assistant', content: res.content }); // resume a paused server-tool turn
      }
      const texts = content.filter((b) => b.type === 'text');
      return {
        text: texts.map((b) => b.text).join(''),
        urls: texts.flatMap((b) => (b.citations || []).map((c) => c.url).filter(Boolean)),
      };
    },
  },

  chatgpt: {
    key: 'OPENAI_API_KEY',
    async ask(prompt) {
      const res = await fetch('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODELS.chatgpt,
          input: prompt,
          tools: [{ type: 'web_search', user_location: { type: 'approximate', country: 'IN', timezone: 'Asia/Kolkata' } }],
        }),
      });
      if (!res.ok) throw new Error(`OpenAI ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const json = await res.json();
      const parts = (json.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).filter((c) => c.type === 'output_text');
      return {
        text: parts.map((p) => p.text).join('\n'),
        urls: parts.flatMap((p) => (p.annotations || []).filter((a) => a.type === 'url_citation').map((a) => a.url)),
      };
    },
  },

  gemini: {
    key: 'GEMINI_API_KEY',
    async ask(prompt) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODELS.gemini}:generateContent`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], tools: [{ google_search: {} }] }),
      });
      if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const cand = (await res.json()).candidates?.[0] || {};
      // Grounding URIs are Google redirect links; the chunk title holds the real domain.
      const urls = (cand.groundingMetadata?.groundingChunks || []).map((c) => (c.web?.title && !/\s/.test(c.web.title) ? `https://${c.web.title}` : c.web?.uri)).filter(Boolean);
      return { text: (cand.content?.parts || []).map((p) => p.text || '').join(''), urls };
    },
  },
};

// ── Judge ───────────────────────────────────────────────────────────────────

const JUDGE_SCHEMA = {
  type: 'object',
  properties: {
    recommendation_position: { type: 'integer', description: "Meeticulous's 1-based rank among the tools the answer recommends or lists; 0 if it is only mentioned in passing" },
    description_accuracy: { type: 'integer', description: '3 = what Meeticulous is and does is correct; 2 = vague or missing key points but nothing false; 1 = states something false' },
    pricing_accuracy: { type: 'string', enum: ['accurate', 'partial', 'wrong', 'omitted'] },
    wrong_facts: { type: 'array', items: { type: 'string' }, description: 'Each false claim about Meeticulous, quoted briefly, with the correct fact' },
    notes: { type: 'string', description: 'One line, only if something else matters' },
  },
  required: ['recommendation_position', 'description_accuracy', 'pricing_accuracy', 'wrong_facts', 'notes'],
  additionalProperties: false,
};

async function judge(answer, prompt, facts) {
  const client = require('../services/ai/anthropicClient').getClient();
  const res = await client.messages.create({
    model: MODELS.judge,
    max_tokens: 2000,
    system: 'You audit how an AI assistant\'s answer describes the product Meeticulous. Compare only what the answer says about Meeticulous with the ground-truth facts. Claims about other products are out of scope. A false claim still counts when the answer hedges it or attributes it to another site: list it in wrong_facts, since that site is what needs fixing. "omitted" = the answer gives no Meeticulous price or commission at all.',
    output_config: { format: { type: 'json_schema', schema: JUDGE_SCHEMA } },
    messages: [{
      role: 'user',
      content: `Ground-truth facts:\n${JSON.stringify(facts, null, 1)}\n\nQuestion asked:\n${prompt.prompt}\n\nAnswer to audit:\n${answer.text}`,
    }],
  });
  const out = JSON.parse(res.content.find((b) => b.type === 'text').text);
  return { ...out, recommendation_position: out.recommendation_position || null };
}

// ── Run ─────────────────────────────────────────────────────────────────────

async function main(argv = process.argv.slice(2)) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const opt = (n) => (argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1];
  const dry = argv.includes('--dry');
  const month = opt('month') || monthIST();
  const only = opt('only') ? new Set(opt('only').split(',')) : null;
  const wanted = (opt('engines') || Object.keys(ENGINES).join(',')).split(',');

  const bank = JSON.parse(fs.readFileSync(BANK, 'utf8'));
  const facts = JSON.parse(fs.readFileSync(FACTS, 'utf8'));
  const prompts = bank.prompts.filter((p) => !only || only.has(p.id));
  const engines = wanted.filter((e) => {
    if (!ENGINES[e]) throw new Error(`Unknown engine "${e}". Known: ${Object.keys(ENGINES).join(', ')}`);
    if (process.env[ENGINES[e].key]) return true;
    console.log(`skip ${e}: no ${ENGINES[e].key}`);
    return false;
  });

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const csvPath = path.join(OUT_DIR, `${month}.csv`);
  const jsonlPath = path.join(OUT_DIR, `${month}.answers.jsonl`);
  if (!fs.existsSync(csvPath)) fs.writeFileSync(csvPath, `${COLUMNS.join(',')}\n`);
  const done = doneKeys(fs.readFileSync(csvPath, 'utf8'));

  const todo = engines.flatMap((e) => prompts.filter((p) => !done.has(`${e}|${p.id}`)).map((p) => [e, p]));
  console.log(`${month}: ${todo.length} to run (${done.size} already in ${path.relative(ROOT, csvPath)})`);
  if (dry) { todo.forEach(([e, p]) => console.log(`  ${e} ${p.id}`)); return; }

  let failed = 0;
  for (const [engine, p] of todo) {
    try {
      const answer = await ENGINES[engine].ask(p.prompt);
      const row = {
        run_date: toIST().slice(0, 10), engine, model: MODELS[engine],
        prompt_id: p.id, category: p.category, intent: p.intent, target_page: p.target_page,
        ...scoreAnswer(answer, p, facts),
      };
      if (row.brand_mentioned) Object.assign(row, await judge(answer, p, facts));
      fs.appendFileSync(jsonlPath, `${JSON.stringify({ month, engine, model: MODELS[engine], prompt_id: p.id, ...answer })}\n`);
      fs.appendFileSync(csvPath, `${csvLine(row)}\n`);
      console.log(`  ${engine} ${p.id}: ${row.brand_mentioned ? `mentioned${row.citation_present ? ' + cited' : ''}, desc ${row.description_accuracy}, price ${row.pricing_accuracy}` : 'not mentioned'}`);
    } catch (err) {
      failed++;
      console.error(`  ${engine} ${p.id}: FAILED ${err.message}`); // no row written, so the next run retries it
    }
  }

  // Outreach feed: outside sites these engines cite, most-cited first (step 2 of the plan).
  const counts = {};
  for (const line of fs.readFileSync(jsonlPath, 'utf8').split('\n').filter(Boolean)) {
    const a = JSON.parse(line);
    if (a.month !== month) continue;
    for (const h of new Set([...a.urls, ...urlsIn(a.text)].map(hostOf))) if (h && !h.endsWith(SITE_HOST)) counts[h] = (counts[h] || 0) + 1;
  }
  const top = Object.entries(counts).sort((x, y) => y[1] - x[1]).slice(0, 15);
  console.log(`\nMost-cited outside domains this month (outreach candidates):\n${top.map(([h, n]) => `  ${n}× ${h}`).join('\n') || '  none yet'}`);
  if (failed) { console.log(`\n${failed} failed; run again to retry only those.`); process.exitCode = 1; }
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });

module.exports = { csvCell, csvLine, hostOf, pathOf, scoreAnswer, doneKeys, monthIST, COLUMNS };
