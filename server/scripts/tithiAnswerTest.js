'use strict';
// tithiAnswerTest.js: runs tests/fixtures/tithiAnswerSet.js through the answer router. No AI reply is
// made and nothing is saved; Voyage compares meanings (a fraction of a cent).
//   node --env-file=.env scripts/tithiAnswerTest.js            results, and every miss
//   node --env-file=.env scripts/tithiAnswerTest.js --scores   also tries close-match scores
// The rule (founder, 2026-12-25): at most 2% of saved replies wrong and none on prices, refunds or
// payouts. The score is picked on one half and judged on the other.
// The third set was written after the last change, so it is the fairest number. If you tune on it, add a fourth.
const limits = require('../config/tithiLimits');
const saved = require('../services/bot/savedAnswers');
const { decide } = require('../services/bot/answerRouter');
const SET = require('../tests/fixtures/tithiAnswerSet');

const SAVED = new Set(['words', 'typo', 'close', 'button']);
const outcome = (d) => (d.route === 'ask' ? `ask:${d.matched}` : SAVED.has(d.route) ? d.matched : d.route === 'lookup' ? 'personal' : d.route);
const isKey = (x) => !!saved.byKey(x) || x.startsWith('ask:');
const pct = (n, of) => (of ? `${((n / of) * 100).toFixed(1)}%` : '-');

function judge(rows) {
  const s = { messages: rows.length, noAi: 0, savedReplies: 0, wrongSaved: [], wrongMoney: [], genuineStopped: [], spamMissed: [], toAiInstead: [] };
  for (const r of rows) {
    const right = r.got === r.want;
    if (r.got !== 'ai') s.noAi += 1;
    if (isKey(r.got)) {
      s.savedReplies += 1;
      if (!right) { s.wrongSaved.push(r); if (saved.byKey(r.got)?.money || saved.byKey(r.want)?.money) s.wrongMoney.push(r); }
    } else if (!right && (r.got === 'spam' || r.got === 'limit')) s.genuineStopped.push(r);
    else if (!right && r.want === 'spam') s.spamMissed.push(r);
    else if (!right) s.toAiInstead.push(r);
  }
  return s;
}
const show = (title, rows) => { if (rows.length) { console.log(`\n${title}`); rows.forEach((r) => console.log(`  ${r.got.padEnd(18)} wanted ${r.want.padEnd(18)} | ${r.q.slice(0, 90)}`)); } };

(async () => {
  await saved.warm();
  limits.CLOSE_MATCH.mode = limits.CLOSE_MATCH.mode === 'on' ? 'on' : 'silent';
  const rows = await Promise.all(SET.map(async ([q, want, o = {}], i) => {
    const d = await decide({ q, history: o.history, audience: o.audience, timeoutMs: 20000 });
    return { i, q, want, real: !!o.real, second: !!o.second, third: !!o.third, side: o.audience, got: outcome(d), silent: d.silent };
  }));
  const s = judge(rows);
  console.log(`${s.messages} messages (${rows.filter((r) => r.real).length} real)\n  no AI needed         ${s.noAi} (${pct(s.noAi, s.messages)})\n  saved replies        ${s.savedReplies}, wrong ${s.wrongSaved.length} (${pct(s.wrongSaved.length, s.savedReplies)}), on money ${s.wrongMoney.length}\n  genuine but stopped  ${s.genuineStopped.length}\n  spam that got through ${s.spamMissed.length}\n  other route than expected ${s.toAiInstead.length} (costs an AI reply or asks for a person)`);
  for (const name of ['second', 'third']) {
    const x = judge(rows.filter((r) => r[name]));
    console.log(`  ${name} set only: ${x.messages} messages, ${pct(x.noAi, x.messages)} without AI, ${x.savedReplies} saved replies, ${x.wrongSaved.length} wrong, ${x.genuineStopped.length} genuine but stopped`);
  }
  const real = judge(rows.filter((r) => r.real));
  console.log(`  real messages only: ${pct(real.noAi, real.messages)} without AI, ${real.wrongSaved.length} wrong`);
  show('WRONG saved replies', s.wrongSaved); show('Genuine, but stopped', s.genuineStopped); show('Spam that got through', s.spamMissed); show('Other route', s.toAiInstead);

  if (process.argv.includes('--scores')) {
    const open = rows.filter((r) => r.got === 'ai' && r.silent);
    const at = (part, min, lead) => {
      const hits = part.filter((r) => r.silent.score >= min && r.silent.lead >= lead && saved.byKey(r.silent.key) && !saved.byKey(r.silent.key).money && saved.forSide(saved.byKey(r.silent.key), r.side));
      return { n: hits.length, wrong: hits.filter((r) => r.silent.key !== r.want) };
    };
    const pick = open.filter((r) => r.i % 2); const check = open.filter((r) => !(r.i % 2));
    console.log('\nClose match, only what words did not answer (never money)\n  score lead | picking half: answered wrong | checking half: answered wrong');
    for (const lead of [0.04, 0.08, 0.12]) for (const min of [0.7, 0.75, 0.78, 0.8, 0.82, 0.85, 0.88, 0.9]) {
      const a = at(pick, min, lead); const b = at(check, min, lead);
      console.log(`  ${min.toFixed(2)}  ${lead.toFixed(2)} | ${String(a.n).padStart(3)} ${String(a.wrong.length).padStart(3)} | ${String(b.n).padStart(3)} ${String(b.wrong.length).padStart(3)}  ${[...a.wrong, ...b.wrong].map((r) => `${r.silent.key}<${r.q.slice(0, 32)}>`).join('; ').slice(0, 170)}`);
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
