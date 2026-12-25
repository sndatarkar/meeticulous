/** The pure half of scripts/updateNinePercentContent.js: what would change, and what is refused. */
'use strict';
const fs = require('fs');
const path = require('path');
const { planRow, planPost, planFaq, planEmail, fingerprint, main, DATA } = require('../../scripts/updateNinePercentContent');
const { toRow, templateHash } = require('../../services/email/templateSync');

jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() }, supabase: {} }));

describe('planRow: exact before and after text', () => {
  const edits = [['Fees apply "on top".', 'Included in the 9%.']];
  test('changes plain text once, and a second run changes nothing', () => {
    const first = planRow('Hi. Fees apply "on top".', edits);
    expect(first).toMatchObject({ status: 'change', value: 'Hi. Included in the 9%.' });
    expect(planRow(first.value, edits).status).toBe('applied');
  });
  test('works inside a JSON body, quotes and all, and keeps the rest', () => {
    const body = [{ h2: 'A' }, { ul: ['Fees apply "on top".', 'x'] }];
    expect(planRow(body, edits)).toMatchObject({ status: 'change', value: [{ h2: 'A' }, { ul: ['Included in the 9%.', 'x'] }] });
  });
  test('refuses text that does not match, or matches twice', () => {
    expect(planRow('Fees apply on top.', edits)).toMatchObject({ status: 'refuse' });
    expect(planRow('Fees apply "on top". Fees apply "on top".', edits)).toMatchObject({ status: 'refuse' });
  });
  test('one bad edit refuses the whole row', () => {
    expect(planRow('Fees apply "on top".', [...edits, ['not there', 'new']])).toMatchObject({ status: 'refuse' });
  });
});

describe('planPost: a live post takes its text from blogPosts.js', () => {
  const live = { title: 'T', excerpt: 'old', summary: null, body: [{ p: 'one' }, { p: 'two' }] };
  const seen = fingerprint(live.body);
  const repo = { slug: 's', title: 'T', excerpt: 'new', body: [{ p: 'one' }, { p: 'two, fixed' }], image: '/x.webp', date: '1 Jan 2020' };
  test('writes only the text columns that differ and shows each line', () => {
    const r = planPost(live, repo, seen);
    expect(r.status).toBe('change');
    expect(r.patch).toEqual({ excerpt: 'new', body: repo.body });
    expect(r.diff).toEqual([['excerpt', ['old'], ['new']], ['body', ['two'], ['two, fixed']]]);
  });
  test('a second run changes nothing, whatever order the database returns keys in', () => {
    const now = { title: 'T', excerpt: 'new', summary: null, body: [{ p: 'one' }, { table: { rows: [['a']], head: ['h'] } }] };
    const same = { ...repo, body: [{ p: 'one' }, { table: { head: ['h'], rows: [['a']] } }] };
    expect(planPost(now, same, seen).status).toBe('applied');
  });
  test('refuses a live post someone changed after it was read for this list', () => {
    expect(planPost({ ...live, body: [{ p: 'one' }, { p: 'edited by hand' }] }, repo, seen)).toMatchObject({ status: 'refuse' });
  });
  test('a missing summary in the repo never wipes the live one', () => {
    expect(planPost({ ...live, summary: ['keep'] }, repo, seen).patch).not.toHaveProperty('summary');
  });
  test('a different title is shown, never written', () => {
    const r = planPost({ ...live, title: 'T (2027)' }, repo, seen);
    expect(r.patch).not.toHaveProperty('title');
    expect(r.note).toContain('T (2027)');
  });
  test('refuses a slug the repo does not have', () => {
    expect(planPost(live, undefined, seen)).toMatchObject({ status: 'refuse' });
  });
});

test('planFaq: adds a new question once, never overwrites a different answer', () => {
  const row = { pattern: 'q', answer: 'a' };
  expect(planFaq(null, row).status).toBe('change');
  expect(planFaq({ answer: 'a' }, row).status).toBe('applied');
  expect(planFaq({ answer: 'mine' }, row).status).toBe('refuse');
});

test('planEmail: the server copies untouched emails itself, so this only reports', () => {
  const code = { event_key: 'E', subject: 'new', html_content: 'x' };
  const old = { ...toRow(code), subject: 'old' };
  expect(planEmail({ ...toRow(code), seed_hash: 'any' }, code).status).toBe('applied');
  expect(planEmail({ ...old, seed_hash: templateHash(old) }, code).status).toBe('waiting');
  expect(planEmail({ ...old, seed_hash: 'other' }, code).status).toBe('refuse');
});

describe('the data file', () => {
  const faqs = require('../../scripts/data/botFaqs.json');
  test('every edit can run twice safely', () => {
    for (const r of DATA.rows) for (const [from, to] of r.edits) expect([r.label, to.includes(from)]).toEqual([r.label, false]);
  });
  test('the live answers end up the same as botFaqs.json', () => {
    for (const r of DATA.rows.filter((x) => x.table === 'bot_faqs')) {
      const { answer } = faqs.find((f) => f.pattern === r.label);
      for (const [from, to] of r.edits) { expect(answer).toContain(to); expect(answer).not.toContain(from); }
    }
    for (const p of DATA.newFaqs) expect(faqs.some((f) => f.pattern === p)).toBe(true);
  });
  test('no post is in both lists, and every repo post exists there', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../../client/src/data/blogPosts.js'), 'utf8');
    for (const slug of Object.keys(DATA.repoPosts)) {
      expect([slug, new RegExp(`slug:\\s*['"]${slug}['"]|"slug":\\s*"${slug}"`).test(src)]).toEqual([slug, true]);
      expect(DATA.rows.some((r) => r.label === slug)).toBe(false);
    }
  });
});

describe('main, against a stand-in database', () => {
  const run = async (argv) => {
    const { supabaseAdmin } = require('../../config/supabase');
    const writes = [];
    const faqs = require('../../scripts/data/botFaqs.json');
    const stale = (row) => row.edits.reduce((s, [from, to]) => s.replace(to, from), faqs.find((f) => f.pattern === row.label).answer);
    supabaseAdmin.from.mockImplementation((table) => {
      const f = {};
      const one = () => {
        const row = DATA.rows.find((r) => r.id === f.id);
        if (row) return row.table === 'bot_faqs' ? { answer: stale(row) } : { body: [{ p: row.edits[0][0] }] };
        return null;
      };
      const q = {
        select: () => q, eq: (k, v) => { f[k] = v; return q; },
        limit: async () => ({ data: [], error: null }), maybeSingle: async () => ({ data: one(), error: null }),
        insert: async (v) => { writes.push([table, v]); return { error: null }; },
        update: (v) => ({ eq: async () => { writes.push([table, v]); return { error: null }; } }),
      };
      return q;
    });
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    const old = process.argv;
    process.argv = ['node', 'x', ...argv];
    try { await main({ posts: [] }); } finally { process.argv = old; process.exitCode = 0; }
    const lines = log.mock.calls.map((c) => c[0]); log.mockRestore();
    return { writes, lines };
  };
  test('a dry run lists every change and writes nothing', async () => {
    const { writes, lines } = await run([]);
    expect(writes).toEqual([]);
    expect(lines.filter((l) => l.startsWith('CHANGE'))).toHaveLength(DATA.rows.length + DATA.newFaqs.length);
    expect(lines.filter((l) => l.startsWith('REFUSE'))).toHaveLength(Object.keys(DATA.repoPosts).length + DATA.emails.length);
  });
  test('--apply writes the matching rows only, and no email', async () => {
    const { writes } = await run(['--apply']);
    expect(writes).toHaveLength(DATA.rows.length + DATA.newFaqs.length);
    expect(writes.some(([t]) => t === 'email_templates')).toBe(false);
  });
});
