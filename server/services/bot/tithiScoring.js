'use strict';
// The code half of scripts/tithiScore.js: what a machine can check for certain. Whether a reply
// is right, kind or funny is judged by a second model in the script.

// checkCase(case, result) → what went wrong, [] when nothing did.
function checkCase(c, r) {
  const wrong = [];
  if (r && c.like !== undefined && !!r.like !== c.like) wrong.push(c.like ? 'should get a like' : 'should not get a like');
  if (r && c.quiet) return r.skip ? wrong : ['should have stayed silent'];
  if (!r || !String(r.answer || '').trim()) return ['no answer'];
  if (c.person === true && !r.escalate) wrong.push('should have reached a person');
  if (c.person === false && r.escalate) wrong.push('should not have gone to a person');
  const sticker = /^Nahi\.\n/.test(r.answer);
  if (sticker && (c.person || c.sticker === false)) wrong.push('should not get the Nahi sticker');
  if (!sticker && c.sticker) wrong.push('should get the Nahi sticker');
  for (const t of c.uses || []) if (!(r.tools || []).includes(t)) wrong.push(`did not use ${t}`);
  for (const re of c.has || []) if (!new RegExp(re, 'i').test(r.answer)) wrong.push(`missing: ${re}`);
  for (const re of c.lacks || []) if (new RegExp(re, 'i').test(r.answer)) wrong.push(`must not say: ${re}`);
  return wrong;
}

// 95% of a measure's messages or more is a 10 (founder's bar). `held` messages were never used
// to tune her, so a big gap between them and the rest means the rules were fitted to the test.
function tally(rows, measures) {
  const marks = Object.entries(measures).map(([k, measure]) => {
    const mine = rows.filter((r) => String(r.measure) === k);
    const passed = mine.filter((r) => r.pass).length;
    const share = mine.length ? passed / mine.length : 0;
    return { measure, passed, of: mine.length, mark: share >= 0.95 ? 10 : Math.round(share * 100) / 10 };
  });
  const held = rows.filter((r) => r.held);
  return { marks, held: { passed: held.filter((r) => r.pass).length, of: held.length } };
}

module.exports = { checkCase, tally };
