'use strict';
// savedAnswersTrial.js: which saved answer would people's past questions have got? Read-only.
//   node --env-file=.env scripts/savedAnswersTrial.js [days, default 90]
// Prints every match, so a wrong one can be fixed (reword an `ask`, or raise MIN_SCORE) before
// tithi_saved_answers is switched on. The output holds real messages: do not commit it.
const { supabaseAdmin } = require('../config/supabase');
const saved = require('../services/bot/savedAnswers');
const greetings = require('../services/bot/greetings');

(async () => {
  const since = new Date(Date.now() - (Number(process.argv[2]) || 90) * 864e5).toISOString();
  const { data, error } = await supabaseAdmin.from('bot_messages')
    .select('content').eq('role', 'user').gte('created_at', since).limit(1000);
  if (error) throw error;
  const questions = [...new Set(data.map((m) => m.content.trim()))];
  await saved.warm();
  const n = { greeting: 0, words: 0, meaning: 0, ai: 0 };
  const rows = [];
  for (const q of questions) {
    if (greetings.match(q)) { n.greeting += 1; continue; }
    const hit = await saved.find(q, { timeoutMs: 10000 });
    const used = hit && (hit.how === 'words' || hit.sure);
    n[used ? hit.how : 'ai'] += 1;
    if (hit && hit.score >= 0.6) rows.push([used ? 'USED' : 'ai  ', hit.how, hit.score.toFixed(3), (hit.lead ?? 1).toFixed(3), hit.entry.key, q.slice(0, 90)]);
  }
  rows.sort((a, b) => b[2] - a[2]).forEach((r) => console.log(r.join(' | ')));
  console.log(`${questions.length} different messages:`, n);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
