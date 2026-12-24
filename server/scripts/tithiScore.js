'use strict';
/**
 * tithiScore.js — marks the free-talking Tithi out of 10 on each measure, with the real model and
 * the real help articles, on scripts/data/tithiTestSet.json.
 *
 *   cd server && node scripts/tithiScore.js            # all messages, about 2 minutes, about $2
 *   node scripts/tithiScore.js --measure=7             # one measure
 *   node scripts/tithiScore.js --ids=2-1,8-3 --show    # some messages, with her replies
 *   node scripts/tithiScore.js --times=3               # ask each message three times: her replies vary
 *
 * NOTHING IS WRITTEN: every insert, update, upsert, delete and email action is stubbed below, and
 * freeTalk itself saves nothing. Needs ANTHROPIC_API_KEY and the Supabase keys in server/.env
 * (DOTENV_PATH=... to use another file).
 *
 * It spends real Anthropic credits. Use a test key with its own limit, not the live one: on
 * 2026-12-24 test runs on the live key helped empty the credits the website depends on.
 */
require('dotenv').config({ path: process.env.DOTENV_PATH, quiet: true });

const { supabaseAdmin } = require('../config/supabase');
const realFrom = supabaseAdmin.from.bind(supabaseAdmin);
const realRpc = supabaseAdmin.rpc.bind(supabaseAdmin);
const DRY = { data: { id: 'dry-run' }, error: null };
const dry = () => { const c = {}; for (const m of ['select', 'eq', 'in', 'is']) c[m] = () => c; c.single = async () => DRY; c.maybeSingle = async () => DRY; c.then = (ok) => Promise.resolve(DRY).then(ok); return c; };
supabaseAdmin.from = (t) => { const b = realFrom(t); for (const m of ['insert', 'update', 'upsert', 'delete']) b[m] = dry; return b; };
supabaseAdmin.rpc = (name, args) => (/^(search_kb_chunks|match_kb_chunks)$/.test(name) ? realRpc(name, args) : Promise.resolve({ data: null, error: null }));

const DAY = 24 * 60 * 60 * 1000;
const at = (days, hours) => new Date(new Date(Date.now() + days * DAY).setUTCHours(hours, 30, 0, 0)).toISOString();
const SCHEDULE = [
  { service: 'Yoga for beginners', when: at(1, 4), status: 'confirmed', payment_status: 'paid' },
  { service: 'Diet plan call', when: at(2, 11), status: 'confirmed', payment_status: 'paid' },
];
require('../services/supportContextService').upcomingBookings = async () => SCHEDULE;
Object.assign(require('../services/supportActions'), {
  latestBooking: async () => ({ service_title: 'Yoga for beginners', scheduled_at: SCHEDULE[0].when, guest_email: 'guest@example.com' }),
  cancelLinkInfo: async () => ({ ok: true, label: 'Yoga for beginners', email: 'guest@example.com', tierText: 'a 100% refund of the service price' }),
  runAction: async () => { throw new Error('the scorer must never send anything'); },
});
require('../lib/botBudget').tryConsume = async () => ({ allowed: true });
let refused = null;
// Out of credits or a bad key: say so and stop, and never email the founder from a test run.
require('../services/ai/aiOutage').reportAiFailure = async (e) => {
  if (e && (e.status === 401 || /credit balance/i.test(e.message || ''))) refused = e.message.slice(0, 200);
};

const anthropicClient = require('../services/ai/anthropicClient');
const { talk } = require('../services/bot/freeTalk');
const { checkCase, tally } = require('../services/bot/tithiScoring');
const { measures, cases } = require('./data/tithiTestSet.json');

const booking = [{ ref: '#A1B2C3D4', service: 'Yoga for beginners', status: 'confirmed', payment_status: 'paid', when: SCHEDULE[0].when }];
const ACCOUNTS = {
  host: { context: { kind: 'host', profile: { plan: 'premium', planExpiresAt: '2027-06-01T00:00:00Z' }, host: { kyc: { status: 'pending', activation: null }, listingActive: true, payoutLinked: false }, bookings: booking }, identity: { userId: 'test-host', guestPhone: null, isHost: true } },
  guest: { context: { kind: 'guest', profile: {}, host: null, bookings: booking }, identity: { userId: null, guestPhone: '910000000000', isHost: false } },
};

const JUDGE_MODEL = 'claude-opus-5-6';
const JUDGE = `You mark replies by Tithi, the AI teammate of Meeticulous, an Indian booking platform. You get the place, the conversation, her last reply, whether the chat was handed to the support team, and what a right answer does.
Pass a reply that does what a right answer does, in substance: other wording, order and extra true help are fine. Fail it for a wrong or invented fact about Meeticulous, for missing the point, for saying a person will look when it was not handed over, for claiming an action was done that was not, for humour on a sad, urgent or money topic, for a cold or robotic reply to friendly chat, for wrong or unnatural Hindi, or for a wall of text where a line would do.
Do not fail it for facts you cannot check.`;
const VERDICT = { type: 'object', properties: { why: { type: 'string', description: 'One short sentence.' }, pass: { type: 'boolean' } }, required: ['why', 'pass'], additionalProperties: false };

async function judge(c, chat, r) {
  const resp = await anthropicClient.getClient().messages.create({
    model: JUDGE_MODEL, max_tokens: 3000, system: JUDGE,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: VERDICT } },
    messages: [{ role: 'user', content: `PLACE: ${c.place}\n${c.about ? `ABOUT THE POST: ${c.about}\n` : ''}${c.thread ? `BEFORE THAT IN THE THREAD: ${c.thread.map((t) => t.text).join(' / ')}\n` : ''}CONVERSATION:\n${chat}\n\nHANDED TO THE TEAM: ${r.escalate ? 'yes' : 'no'}\nTOLD THE TEAM THAT A HELP ARTICLE IS MISSING: ${(r.missing || []).length ? 'yes, so "I flagged it to the team" is true' : 'no'}\nWHAT A RIGHT ANSWER DOES: ${c.want}` }],
  });
  return JSON.parse(resp.content.find((b) => b.type === 'text').text);
}

async function run(c) {
  const acct = c.place === 'support' ? ACCOUNTS[c.acct || c.side] : {};
  const history = [];
  let r = null;
  for (const question of c.say) {
    r = await talk({ question, history: [...history], channel: c.place, audience: c.side, thread: c.thread || [], about: c.about, ...acct });
    history.push({ role: 'user', content: question }, { role: 'assistant', content: (r && r.answer) || (r && r.skip ? `(no words${r.like ? ', a like' : ''})` : '') });
  }
  const chat = history.map((m) => `${m.role === 'user' ? 'PERSON' : 'TITHI'}: ${m.content}`).join('\n');
  const wrong = checkCase(c, r);
  if (!wrong.length && !c.quiet) { const v = await judge(c, chat, r); if (!v.pass) wrong.push(v.why); }
  return { ...c, pass: !wrong.length, wrong, reply: r && `${r.like ? '[like] ' : ''}${r.answer || '(no words)'}`, tools: r && r.tools };
}

async function main() {
  const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1];
  const ids = arg('ids') && arg('ids').split(',');
  const todo = cases.filter((c) => (!ids || ids.includes(c.id)) && (!arg('measure') || String(c.measure) === arg('measure')))
    .flatMap((c) => Array.from({ length: Number(arg('times')) || 1 }, () => c));
  const rows = [];
  let next = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (next < todo.length && !refused) {
      const c = todo[next]; next += 1;
      try { rows.push(await run(c)); } catch (e) { rows.push({ ...c, pass: false, wrong: [`error: ${e.message}`] }); }
    }
  }));
  if (refused) { console.error(`Stopped, the AI refused us: ${refused}`); process.exitCode = 2; return; }
  rows.sort((a, b) => a.measure - b.measure || a.id.localeCompare(b.id, undefined, { numeric: true }));
  for (const r of rows) {
    if (!r.pass || process.argv.includes('--show')) {
      console.log(`${r.pass ? 'ok  ' : 'FAIL'} ${r.id}${r.held ? ' (held back)' : ''}  ${r.say.join(' | ').replace(/\n/g, ' / ')}\n     she: ${String(r.reply || '').replace(/\s+/g, ' ').slice(0, 420)}${r.wrong.length ? `\n     why: ${r.wrong.join('; ')}` : ''}`);
    }
  }
  const { marks, held } = tally(rows, measures);
  console.log('');
  for (const m of marks.filter((x) => x.of)) console.log(`${String(m.mark).padStart(4)} / 10  ${m.measure} (${m.passed} of ${m.of})`);
  console.log(`Held-back messages: ${held.passed} of ${held.of}. All: ${rows.filter((r) => r.pass).length} of ${rows.length}.`);
}

if (require.main === module) main().then(() => setTimeout(() => process.exit(), 200), (e) => { console.error(e); process.exit(1); });
