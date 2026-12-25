'use strict';
/**
 * Bring the live rows in line with "Starter's 9% on appointments includes the payment
 * charge, GST, TDS and TCS". Run it when the switch is on, after the site is deployed.
 *
 *   node scripts/updateNinePercentContent.js            # dry run: prints every change
 *   node scripts/updateNinePercentContent.js --apply    # writes
 *
 * What it does, from scripts/data/ninePercentEdits.json:
 *   rows       exact before/after text in one column of one row (blogs, bot_faqs)
 *   newFaqs    questions to add, answers taken from scripts/data/botFaqs.json
 *   repoPosts  live posts that take their text from client/src/data/blogPosts.js. The value is
 *              the fingerprint of the live text when this list was made: if someone has edited
 *              the live post since, it is refused, so their edit is not lost.
 *   emails     only checked. services/email/templateSync.js updates an untouched email row on
 *              the next production boot; writing it here would make it look hand-edited.
 *
 * A row that does not match is refused and listed. Running it twice changes nothing.
 */
const crypto = require('crypto');
const { applyEdits } = require('./updateProCommissionContent');
const DATA = require('./data/ninePercentEdits.json');

const esc = (s) => JSON.stringify(s).slice(1, -1);
const texts = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(texts) : []);
// Postgres jsonb returns keys in its own order, so compare with the keys sorted.
const canon = (v) => (Array.isArray(v) ? v.map(canon)
  : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
const same = (a, b) => JSON.stringify(canon(a ?? null)) === JSON.stringify(canon(b ?? null));

/** md5 of every piece of text in a post body, in byte order. */
const fingerprint = (body) => crypto.createHash('md5')
  .update(texts(body).map((t) => Buffer.from(t)).sort(Buffer.compare).map(String).join('\n')).digest('hex');

/** Exact edits on a text or JSON column. */
function planRow(value, edits) {
  const isJson = typeof value !== 'string';
  const r = applyEdits(isJson ? JSON.stringify(value) : value, isJson ? edits.map((e) => e.map(esc)) : edits);
  return { status: r.status, reason: r.reason, value: isJson && r.status === 'change' ? JSON.parse(r.text) : r.text };
}

/** A live post against its copy in blogPosts.js. Titles are only reported: some differ on purpose. */
function planPost(live, repo, seen) {
  if (!repo) return { status: 'refuse', reason: 'not in blogPosts.js' };
  const note = live.title === repo.title ? '' : `title left alone: live "${live.title}", repo "${repo.title}"`;
  const patch = {};
  for (const col of ['excerpt', 'summary', 'body']) if (repo[col] && !same(live[col], repo[col])) patch[col] = repo[col];
  if (!Object.keys(patch).length) return { status: 'applied', note };
  if (fingerprint(live.body) !== seen) return { status: 'refuse', reason: 'the live text changed after this list was made; compare by hand', note };
  const diff = Object.keys(patch).map((col) => {
    const [a, b] = [texts(live[col]), texts(repo[col])];
    return [col, a.filter((t) => !b.includes(t)), b.filter((t) => !a.includes(t))];
  });
  return { status: 'change', patch, diff, note };
}

function planFaq(live, row) {
  if (!live) return { status: 'change' };
  return live.answer === row.answer ? { status: 'applied' } : { status: 'refuse', reason: 'this question already exists with another answer' };
}

function planEmail(live, code) {
  const { toRow, templateHash } = require('../services/email/templateSync');
  const hash = templateHash(live);
  if (hash === templateHash(toRow(code))) return { status: 'applied' };
  return hash === live.seed_hash
    ? { status: 'waiting', reason: 'updates itself on the next production boot' }
    : { status: 'refuse', reason: 'edited in the admin editor, so it will not update itself; correct it there' };
}

async function main({ posts } = {}) {
  require('dotenv').config();
  const apply = process.argv.includes('--apply');
  const { supabaseAdmin: db } = require('../config/supabase');
  const counts = {};
  const say = (head, r) => {
    counts[r.status] = (counts[r.status] || 0) + 1;
    console.log(`${r.status.toUpperCase().padEnd(8)}${head}${r.reason ? `: ${r.reason}` : ''}${r.note ? ` (${r.note})` : ''}`);
  };
  const write = async (query) => {
    if (!apply) return;
    const { error } = await query();
    if (error) { console.log(`  ! not written: ${error.message}`); process.exitCode = 1; } else console.log('  written');
  };
  const read = async (query) => { const { data, error } = await query; if (error) throw new Error(error.message); return data; };

  for (const row of DATA.rows) {
    const live = await read(db.from(row.table).select(row.column).eq('id', row.id).maybeSingle());
    const r = live ? planRow(live[row.column], row.edits) : { status: 'refuse', reason: 'row not found' };
    say(`${row.table}.${row.column} "${row.label}"`, r);
    if (r.status !== 'change') continue;
    for (const [from, to] of row.edits) console.log(`  - ${from}\n  + ${to}`);
    const stamp = row.table === 'blogs' ? { updated_at: new Date().toISOString() } : {};
    await write(() => db.from(row.table).update({ [row.column]: r.value, ...stamp }).eq('id', row.id));
  }

  const faqs = require('./data/botFaqs.json');
  for (const pattern of DATA.newFaqs) {
    const row = faqs.find((f) => f.pattern === pattern);
    const found = await read(db.from('bot_faqs').select('answer').eq('pattern', pattern).limit(1));
    const r = planFaq(found[0], row);
    say(`bot_faqs new question "${pattern}"`, r);
    if (r.status !== 'change') continue;
    console.log(`  + ${row.answer}`);
    await write(() => db.from('bot_faqs').insert(row));
  }

  const BLOG_POSTS = posts || (await import('../../client/src/data/blogPosts.js')).BLOG_POSTS;
  for (const [slug, seen] of Object.entries(DATA.repoPosts)) {
    const live = await read(db.from('blogs').select('title, excerpt, summary, body').eq('slug', slug).maybeSingle());
    const r = live ? planPost(live, BLOG_POSTS.find((p) => p.slug === slug), seen) : { status: 'refuse', reason: 'not live' };
    say(`blogs "${slug}" from blogPosts.js`, r);
    if (r.status !== 'change') continue;
    for (const [col, gone, added] of r.diff) {
      console.log(`  ${col}`);
      gone.forEach((t) => console.log(`  - ${t}`));
      added.forEach((t) => console.log(`  + ${t}`));
    }
    await write(() => db.from('blogs').update({ ...r.patch, updated_at: new Date().toISOString() }).eq('slug', slug));
  }

  const templates = require('../config/emailTemplates');
  for (const key of DATA.emails) {
    const code = templates.find((t) => t.event_key === key);
    const live = await read(db.from('email_templates').select('*').eq('event_key', key).eq('status', 'active').limit(1));
    say(`email_templates ${key}`, live[0] ? planEmail(live[0], code) : { status: 'refuse', reason: 'no active row' });
  }

  console.log(`\n${apply ? 'APPLIED' : 'DRY RUN'}: ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ')}`);
  if (counts.refuse) process.exitCode = 1;
}

if (require.main === module) main().then(() => process.exit(), (e) => { console.error(e.message); process.exit(1); });

module.exports = { planRow, planPost, planFaq, planEmail, fingerprint, main, DATA };
