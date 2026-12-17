// "Generate proposals" (SEO → Fixes) never saved anything: the upsert named columns that no
// unique index matches, because the live index is on COALESCE(field, '').
let table; let writes;
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
let mockBusy = false;
jest.mock('../../utils/jobLock', () => ({ runLocked: async (_n, fn) => (mockBusy ? undefined : fn()) }));
jest.mock('../../services/seo/seoAuditService', () => ({ pageReports: jest.fn(), listIssues: jest.fn() }));
const { supabaseAdmin } = require('../../config/supabase');
const audit = require('../../services/seo/seoAuditService');
const { generateProposals } = require('../../services/seo/fixes');

const RULE = 'technical.missing_canonical';
const url = (n) => `https://meeticulous.com/p${n}`;
const page = (n) => ({ crawl_id: 'c2', url: url(n), page_type: 'static', category: 'page', title: 'T', h1: ['T'], indexable: true, http_status: 200 });
const issue = (n, id = `i${n}`) => ({ id, rule_key: RULE, affected_url: url(n), priority_score: 1, confidence: 1 });

beforeEach(() => {
  table = []; writes = [];
  audit.pageReports.mockResolvedValue({ crawlId: 'c2', pages: [page(1), page(2)] });
  audit.listIssues.mockResolvedValue([issue(1), issue(2)]);
  supabaseAdmin.from.mockImplementation(() => {
    const q = {};
    for (const m of ['select', 'order']) q[m] = () => q;
    q.or = (f) => { q.filter = f; return q; };
    q.range = async (a, b) => ({ data: table.filter((r) => q.filter.includes(r.crawl_id) || ['proposed', 'approved'].includes(r.status)).slice(a, b + 1), error: null });
    q.insert = async (rows) => { writes.push(rows); table.push(...rows); return { error: null }; };
    q.upsert = async () => ({ error: { code: '42P10', message: 'there is no unique or exclusion constraint matching the ON CONFLICT specification' } });
    return q;
  });
});

test('saves a proposal for each fixable issue', async () => {
  const r = await generateProposals();
  expect(r).toMatchObject({ crawlId: 'c2', proposed: 2, already: 0 });
  expect(table.map((x) => x.url)).toEqual([url(1), url(2)]);
});

test('running it again adds nothing and keeps decisions already made', async () => {
  await generateProposals();
  table[0].status = 'rejected';
  expect(await generateProposals()).toMatchObject({ proposed: 0, already: 2 });
  expect(table).toHaveLength(2);
  expect(table[0].status).toBe('rejected');
});

test('a proposal still open from an earlier check is not listed twice; a closed one comes back', async () => {
  const field = (await generateProposals(), table[0].field);
  table = [{ crawl_id: 'c1', url: url(1), rule_key: RULE, field, status: 'proposed' }, { crawl_id: 'c1', url: url(2), rule_key: RULE, field, status: 'applied' }];
  expect(await generateProposals()).toMatchObject({ proposed: 1, already: 1 });
  expect(table[2].url).toBe(url(2));
});

test('two issues of one kind on a page make one proposal', async () => {
  audit.listIssues.mockResolvedValue([issue(1, 'a'), issue(1, 'b')]);
  expect(await generateProposals()).toMatchObject({ proposed: 1 });
});

test('a failed save is reported, not hidden', async () => {
  supabaseAdmin.from.mockImplementation(() => { const q = { select: () => q, or: () => q, order: () => q, range: async () => ({ data: [], error: null }), insert: async () => ({ error: { code: '23502', message: 'bad row' } }) }; return q; });
  await expect(generateProposals()).rejects.toMatchObject({ code: '23502' });
});

test('a second click while one run is going says so instead of failing', async () => {
  mockBusy = true;
  expect(await generateProposals()).toMatchObject({ proposed: 0, skipped: expect.stringContaining('already being generated') });
  mockBusy = false;
});
