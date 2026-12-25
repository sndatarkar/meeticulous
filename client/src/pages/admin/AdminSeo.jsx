// AdminSeo.jsx — /admin/seo control center. Section tabs switch between the Dashboard,
// list-first views (Services / Profiles / Products / Courses / Memberships / Blog / Pages) each
// with a side panel per page, and the operational tabs (Issues / Fixes / Search
// Console). View is the :view route param so every tab is a real, linkable URL.
import MeetDropdown from '../../components/ui/MeetDropdown';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/adminNav';
import { PageHeader, Card, Badge, Btn, Tabs, FilterBar, SearchBox, Table, Pager, usePaged, openDetail, closeDetail } from '../../components/admin/ui';
import {
  adminSeoIssues, adminSeoFixes, adminSeoGenerateFixes, adminSeoDecideFix,
  adminSeoApplyFix, adminSeoMarkApplied, adminSeoRollbackFix, adminSeoRetestFix,
  adminSeoRunCrawl, adminSeoCrawlStatus, adminSeoMuteIssue, adminSeoGsc, adminSeoGscStatus, adminSeoGscSync,
} from '../../services/api';
import SeoDashboard from '../../components/admin/seo/SeoDashboard';
import SeoList from '../../components/admin/seo/SeoList';
import SeoNetwork from '../../components/admin/seo/SeoNetwork';
import { TableLoading, LoadFailed } from '../../components/admin/seo/SeoLoading';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const secs = (ms) => (ms == null ? '' : `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)}s`);

// One sequential progress line (Crawl, then Search Console) with a live timer.
function PhaseLine({ label, state, elapsed, note }) {
  return (
    <div className="flex items-center gap-2">
      {state === 'active' && <span className="inline-block h-3.5 w-3.5 animate-pulse rounded-full bg-[var(--adm-accent)]" />}
      {state === 'done' && <Ic d={IC.check} size={14} style={{ color: 'var(--adm-ok)' }} />}
      {state === 'error' && <Ic d={IC.x} size={14} style={{ color: 'var(--adm-danger)' }} />}
      {state === 'pending' && <span className="inline-block w-3.5 h-3.5 rounded-full border-2 adm-t3" style={{ opacity: 0.3 }} />}
      {state === 'skipped' && <span className="adm-t3">–</span>}
      <span className={state === 'pending' ? 'adm-t3' : 'adm-t1 font-medium'}>{label}</span>
      {state === 'skipped' && <span className="adm-t3 text-[12px]">not connected — skipped</span>}
      {elapsed != null && state !== 'pending' && state !== 'skipped' && <span className="adm-t3 tabular-nums text-[12px]">{secs(elapsed)}</span>}
      {note && <span className="adm-t3 text-[12px]">· {note}</span>}
    </div>
  );
}

function RunStatus({ job, onDismiss }) {
  const now = Date.now();
  const crawlEl = job.crawlStart ? (job.crawlEnd || now) - job.crawlStart : null;
  const gscEl = job.gscStart ? (job.gscEnd || now) - job.gscStart : null;
  const total = job.crawlStart ? (job.gscEnd || job.crawlEnd || now) - job.crawlStart : null;
  const crawlState = job.phase === 'error' && !job.crawlEnd ? 'error' : job.crawlEnd ? 'done' : job.phase === 'crawl' ? 'active' : 'pending';
  const gscState = job.gscSkipped ? 'skipped' : (job.phase === 'error' && job.crawlEnd && !job.gscEnd) ? 'error' : job.gscEnd ? 'done' : job.phase === 'gsc' ? 'active' : 'pending';
  return (
    <Card className="mb-4 py-3">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex flex-col gap-1.5 text-[13px]">
          <PhaseLine label="1 · Crawl site" state={crawlState} elapsed={crawlEl} />
          <PhaseLine label="2 · Sync Search Console" state={gscState} elapsed={gscEl} note={job.gscTimeout ? 'started — still finishing in background' : undefined} />
        </div>
        <div className="flex items-center gap-3">
          {job.phase === 'done' && <Badge tone="ok">Done in {secs(total)}</Badge>}
          {job.phase === 'error' && <Badge tone="danger">{job.error || 'Failed'}</Badge>}
          {job.active && <span className="adm-t3 text-[12px] tabular-nums">{secs(total)}</span>}
          {!job.active && <button onClick={onDismiss} className="adm-t3 text-[12px] adm-hoverable rounded-xs px-2 py-1 sm:!min-h-0 adm-focus">Dismiss</button>}
        </div>
      </div>
    </Card>
  );
}

const SEVERITY_TONE = { P0: 'danger', P1: 'danger', P2: 'warn', P3: 'neutral', P4: 'neutral' };
const LEVEL_TONE = { AUTO: 'ok', REVIEW: 'warn', DO_NOT: 'danger' };
const SECTIONS = [
  ['dashboard', 'Dashboard'], ['services', 'Services'], ['profiles', 'Profiles'], ['products', 'Products'], ['courses', 'Courses'], ['memberships', 'Memberships'],
  ['blogs', 'Blog'], ['pages', 'Pages'], ['network', 'Link network'], ['issues', 'Issues'], ['fixes', 'Fixes'], ['search-console', 'Search Console'],
];
const words = (v) => String(v ?? '').replace(/_/g, ' ');
const CATEGORIES = ['technical', 'onpage', 'content', 'semantic', 'structured_data', 'indexability', 'internal_linking'];

export default function AdminSeo() {
  const { view = 'dashboard' } = useParams();
  const [job, setJob] = useState(null);
  const [, setTick] = useState(0); // drives the live timer while a run is active
  const mountedRef = useRef(true);
  useEffect(() => () => { mountedRef.current = false; }, []);
  useEffect(() => {
    if (!job?.active) return undefined;
    const id = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(id);
  }, [job?.active]);

  // One button, two phases, in order: crawl the site → then sync Search Console.
  // Each phase polls to real completion (crawl via crawl status; GSC via the newest
  // last_synced advancing), so the UI shows genuine done/failed, never a guess.
  const runAll = async () => {
    if (job?.active) return;
    const j = { active: true, phase: 'crawl', crawlStart: Date.now() };
    setJob({ ...j });
    try {
      const { data } = await adminSeoRunCrawl();
      let status = 'running'; let ticks = 0;
      while (status === 'running' && ticks < 90 && mountedRef.current) {
        await sleep(2000); // eslint-disable-line no-await-in-loop
        const res = await adminSeoCrawlStatus(data.crawlId); // eslint-disable-line no-await-in-loop
        status = res.data.crawl?.status; ticks += 1;
      }
      if (!mountedRef.current) return;
      if (status === 'running') throw new Error('Crawl timed out — still running in the background.');
      j.crawlEnd = Date.now(); j.phase = 'gsc'; j.gscStart = Date.now(); setJob({ ...j });

      const before = await adminSeoGscStatus().then((r) => r.data).catch(() => ({ configured: true, last_synced: null }));
      if (before.configured === false) {
        j.gscSkipped = true; j.gscEnd = Date.now();
      } else {
        await adminSeoGscSync();
        let advanced = false; let t2 = 0;
        while (!advanced && t2 < 40 && mountedRef.current) { // ~2min at 3s/tick
          await sleep(3000); // eslint-disable-line no-await-in-loop
          const s = await adminSeoGscStatus().then((r) => r.data).catch(() => ({})); // eslint-disable-line no-await-in-loop
          if (s.last_synced && (!before.last_synced || s.last_synced > before.last_synced)) advanced = true;
          t2 += 1;
        }
        if (!mountedRef.current) return;
        j.gscEnd = Date.now(); if (!advanced) j.gscTimeout = true;
      }
      j.phase = 'done'; j.active = false; setJob({ ...j });
      toast.success('Crawl + Search Console sync complete');
    } catch (e) {
      if (!mountedRef.current) return;
      j.phase = 'error'; j.active = false; j.error = e.response?.data?.message || e.message || 'Failed'; setJob({ ...j });
      toast.error(j.error);
    }
  };

  return (
    <div>
      <PageHeader
        title="SEO & GEO"
        subtitle="Traditional search health + AI/GEO readiness. List → inspect → diagnose → fix → measure."
        actions={<Btn variant="primary" size="sm" icon="refresh" onClick={runAll} disabled={job?.active}>{job?.active ? (job.phase === 'crawl' ? 'Crawling…' : 'Syncing…') : 'Run crawl + sync'}</Btn>}
      />
      <Tabs label="SEO sections" options={SECTIONS} value={view} to={(v) => (v === 'dashboard' ? '/admin/seo' : `/admin/seo/${v}`)} className="mb-5" />
      {job && <RunStatus job={job} onDismiss={() => setJob(null)} />}

      {view === 'dashboard' && <SeoDashboard />}
      {view === 'services' && <SeoList type="service" name="services" />}
      {view === 'profiles' && <SeoList type="host" name="profiles" />}
      {view === 'products' && <SeoList type="product,product_list" name="products" />}
      {view === 'courses' && <SeoList type="course,course_list" name="courses" />}
      {view === 'memberships' && <SeoList type="membership" name="memberships" />}
      {view === 'blogs' && <SeoList type="blog" name="blog posts" />}
      {view === 'pages' && <SeoList type="static,unknown" name="pages" />}
      {view === 'network' && <SeoNetwork />}
      {view === 'issues' && <IssuesTab />}
      {view === 'fixes' && <FixesTab />}
      {view === 'search-console' && <GscTab />}
    </div>
  );
}

// ── Issues (operational) ─────────────────────────────────────────────────────
function IssuesTab() {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [severity, setSeverity] = useState('');
  const [category, setCategory] = useState('');
  const { rows, pager } = usePaged(issues, 10, `${severity}|${category}`);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const params = {};
      if (severity) params.severity = severity;
      if (category) params.category = category;
      const res = await adminSeoIssues(params);
      setIssues(res.data.issues || []);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load SEO issues');
      setIssues([]); setFailed(true);
    } finally { setLoading(false); }
  }, [severity, category]);

  useEffect(() => { load(); }, [load]);

  const openIssue = (iss) => openDetail({
    title: iss.title, subtitle: words(iss.category), icon: 'alert', badge: iss.severity, badgeTone: SEVERITY_TONE[iss.severity],
    fields: [{ label: 'Severity', value: iss.severity }, { label: 'Category', value: words(iss.category) }, { label: 'Affected URL', value: iss.affected_url || '—' }],
    content: <IssueDetails issue={iss} onMuted={load} />,
  });
  const columns = [
    { key: 'severity', label: 'Severity', render: (iss) => <Badge tone={SEVERITY_TONE[iss.severity]}>{iss.severity}</Badge> },
    { key: 'category', label: 'Category', className: 'whitespace-nowrap', render: (iss) => <span className="capitalize">{words(iss.category)}</span> },
    { key: 'title', label: 'Title', render: (iss) => <span className="font-semibold adm-t1">{iss.title}</span> },
    { key: 'url', label: 'Affected URL', render: (iss) => <span className="break-all text-[12px] adm-t3">{iss.affected_url || '—'}</span> },
  ];

  return (
    <div>
      <FilterBar>
        <MeetDropdown size="sm" ariaLabel="Severity" placeholder="All severities" value={severity} onChange={setSeverity}
          options={[{ value: '', label: 'All severities' }, 'P0', 'P1', 'P2', 'P3', 'P4']} />
        <MeetDropdown size="sm" ariaLabel="Category" placeholder="All categories" value={category} onChange={setCategory}
          options={[{ value: '', label: 'All categories' }, ...CATEGORIES.map((c) => ({ value: c, label: words(c) }))]} />
      </FilterBar>
      {failed ? <LoadFailed what="The issues list" onRetry={load} /> : loading ? <TableLoading label="Loading issues" heads={columns} />
        : <Table columns={columns} rows={rows} rowKey={(iss) => iss.id} onRowClick={openIssue} footer={<Pager {...pager} noun="issues" />}
          empty={<p className="p-8 text-center text-[13px] adm-t3">{severity || category ? 'No issues match these filters.' : 'No issues found.'}</p>} />}
    </div>
  );
}

function IssueDetails({ issue, onMuted }) {
  const [muting, setMuting] = useState(false);
  const [err, setErr] = useState('');
  const mute = async () => {
    setMuting(true); setErr('');
    try {
      await adminSeoMuteIssue(issue.id, { ruleType: true });
      toast.success('Issue muted'); onMuted?.(); closeDetail();
    } catch (e) { const m = e.response?.data?.message || 'Mute failed'; toast.error(m); setErr(m); } finally { setMuting(false); }
  };
  return (
    <Card className="space-y-3 text-[13px]">
      {issue.detail && <div><p className="adm-t3">Why it matters</p><p className="adm-t1">{issue.detail}</p></div>}
      {issue.evidence && <div><p className="adm-t3">Evidence</p><pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded-sm border adm-border bg-[var(--adm-bg)] p-3 text-[12px] adm-t2">{typeof issue.evidence === 'string' ? issue.evidence : JSON.stringify(issue.evidence, null, 2)}</pre></div>}
      {err && <p role="alert" className="text-[color:var(--adm-danger)]">{err}</p>}
      <Btn size="sm" icon="bellOff" onClick={mute} disabled={muting}>{muting ? 'Muting…' : 'Mute this type'}</Btn>
    </Card>
  );
}

// ── Fixes (Phase 2/3 queue) ──────────────────────────────────────────────────
function FixesTab() {
  const [fixes, setFixes] = useState([]);
  const [summary, setSummary] = useState({});
  const [dryRun, setDryRun] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('proposed');
  const { rows, pager } = usePaged(fixes, 10, `${level}|${status}`);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const params = {};
      if (status) params.status = status;
      if (level) params.approvalLevel = level;
      const res = await adminSeoFixes(params);
      setFixes(res.data.fixes || []);
      setSummary(res.data.summary || {});
      setDryRun(res.data.dryRun !== false);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load fixes');
      setFixes([]); setFailed(true);
    } finally { setLoading(false); }
  }, [level, status]);

  useEffect(() => { load(); }, [load]);

  const generate = async () => {
    setGenerating(true);
    try {
      const { data } = await adminSeoGenerateFixes();
      if (data.skipped) toast(data.skipped); else if (data.proposed) toast.success(`${data.proposed} new ${data.proposed === 1 ? 'proposal' : 'proposals'}`);
      else toast(data.already ? 'Nothing new. Every fix is already in the list.' : 'Nothing to fix in the latest crawl.');
      await load();
    } catch (e) { toast.error(e.response?.data?.message || 'Failed to generate proposals'); } finally { setGenerating(false); }
  };

  const byLevel = summary.byLevel || {};
  const openFix = (f) => openDetail({
    title: f.rule_key || 'Proposed fix', subtitle: f.url, icon: 'checkCircle', badge: f.approval_level, badgeTone: LEVEL_TONE[f.approval_level] || 'neutral',
    fields: [{ label: 'Status', value: words(f.status) }, { label: 'Target / field', value: `${f.target || '—'}${f.field ? ` · ${f.field}` : ''}` }, { label: 'Evidence', value: f.evidence_maturity || '—' }],
    content: <FixDetails fix={f} onDecided={load} />,
  });
  const columns = [
    { key: 'level', label: 'Level', render: (f) => <Badge tone={LEVEL_TONE[f.approval_level] || 'neutral'}>{f.approval_level}</Badge> },
    { key: 'rule', label: 'Rule', render: (f) => <span className="font-semibold adm-t1">{f.rule_key}</span> },
    { key: 'url', label: 'URL', render: (f) => <span className="break-all">{f.url}</span> },
    { key: 'target', label: 'Target' },
    { key: 'evidence', label: 'Evidence', render: (f) => f.evidence_maturity || '—' },
  ];
  return (
    <div>
      <Card className="mb-4 !p-4 text-[13px] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {dryRun ? <Badge tone="warn">DRY RUN</Badge> : <Badge tone="danger">LIVE APPLY</Badge>}
          <span className="adm-t2">Proposals only — approving stages a fix; nothing publishes in this phase.</span>
        </div>
        <Btn variant="primary" size="sm" onClick={generate} disabled={generating}>{generating ? 'Generating…' : 'Generate proposals'}</Btn>
      </Card>
      <FilterBar>
        <MeetDropdown size="sm" ariaLabel="Status" placeholder="all statuses" value={status} onChange={setStatus}
          options={['proposed', 'approved', 'applied', 'failed', 'rejected', { value: 'rolled_back', label: 'rolled back' }, { value: '', label: 'all statuses' }]} />
        <MeetDropdown size="sm" ariaLabel="Level" placeholder="All levels" value={level} onChange={setLevel}
          options={[{ value: '', label: 'All levels' }, 'AUTO', 'REVIEW', { value: 'DO_NOT', label: 'DO NOT' }]} />
        <div className="flex flex-wrap gap-2">{['AUTO', 'REVIEW', 'DO_NOT'].map((l) => <Badge key={l} tone={LEVEL_TONE[l]}>{words(l)}: {loading || failed ? '—' : byLevel[l] || 0}</Badge>)}</div>
      </FilterBar>
      {failed ? <LoadFailed what="The fixes list" onRetry={load} /> : loading ? <TableLoading label="Loading fixes" heads={columns} />
        : <Table columns={columns} rows={rows} rowKey={(f) => f.id} onRowClick={openFix} footer={<Pager {...pager} noun="fixes" />}
          empty={<p className="p-8 text-center text-[13px] adm-t3">No proposals — run Generate proposals after a crawl.</p>} />}
    </div>
  );
}

function FixDetails({ fix, onDecided }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const run = async (fn, okMsg) => {
    setBusy(true); setNote(null);
    try {
      const res = await fn();
      const d = res?.data || {};
      if (d.ok === false) {
        setNote(d.message || d.reason || 'No change applied.');
        if (d.dryRun) toast('DRY_RUN — nothing applied.'); else if (d.requiresPr) toast('Land this as a PR, then Mark applied.'); else toast(d.message || 'No change applied.');
      } else if (d.retest) {
        toast(d.resolved ? 'Re-test: issue resolved' : 'Re-test: issue still present');
        setNote(`Re-test → ${d.retest.status} · health ${d.retest.health}${d.resolved != null ? ` · resolved: ${d.resolved}` : ''}`);
      } else { toast.success(okMsg); onDecided?.(); closeDetail(); return; }
      onDecided?.();
    } catch (e) { const m = e.response?.data?.message || 'Action failed'; toast.error(m); setNote(m); } finally { setBusy(false); }
  };
  const st = fix.status;
  const canApprove = fix.approval_level !== 'DO_NOT';
  const PRE = 'mt-1 overflow-x-auto whitespace-pre-wrap rounded-sm border adm-border bg-[var(--adm-bg)] p-3 text-[12px] adm-t2';
  return (
    <Card className="space-y-3 text-[13px]">
      {fix.reason && <div><p className="adm-t3">Reason</p><p className="adm-t1">{fix.reason}</p></div>}
      {fix.new_value != null && (
        <div><p className="adm-t3">Change</p><pre className={PRE}><span className="text-[color:var(--adm-danger)]">- {fix.old_value ?? '(none)'}</span>{'\n'}<span className="text-[color:var(--adm-ok)]">+ {fix.new_value}</span></pre></div>
      )}
      {fix.new_value == null && <div><p className="adm-t3">Content context</p><pre className={PRE}>{JSON.stringify(fix.context || {}, null, 2)}</pre></div>}
      {fix.test_after && Object.keys(fix.test_after).length > 0 && (
        <div><p className="adm-t3">Re-test</p><p className="adm-t1">{fix.test_after.status} · health {fix.test_after.health} · resolved: {String(fix.test_after.resolved)}</p></div>
      )}
      {note && <div role="status" className="rounded-sm adm-badge-warn p-3">{note}</div>}
      <div className="flex flex-wrap justify-end gap-2 border-t adm-border pt-3">
        <Btn size="sm" variant="outline" onClick={() => run(() => adminSeoRetestFix(fix.id))} disabled={busy}>Re-test</Btn>
        {st === 'proposed' && (
          <>
            <Btn size="sm" variant="outline" onClick={() => run(() => adminSeoDecideFix(fix.id, { decision: 'reject' }), 'Rejected')} disabled={busy}>Reject</Btn>
            {canApprove && <Btn size="sm" onClick={() => run(() => adminSeoDecideFix(fix.id, { decision: 'approve' }), 'Approved (staged)')} disabled={busy}>Approve (stage)</Btn>}
          </>
        )}
        {st === 'approved' && (
          fix.target === 'db_field'
            ? <Btn size="sm" onClick={() => run(() => adminSeoApplyFix(fix.id), 'Applied')} disabled={busy}>Apply</Btn>
            : <Btn size="sm" onClick={() => run(() => adminSeoMarkApplied(fix.id, {}), 'Marked applied')} disabled={busy}>Mark applied (PR landed)</Btn>
        )}
        {(st === 'applied' || st === 'failed') && (
          <Btn size="sm" onClick={() => run(() => adminSeoRollbackFix(fix.id), 'Rolled back')} disabled={busy}>Rollback</Btn>
        )}
      </div>
    </Card>
  );
}

// ── Search Console ───────────────────────────────────────────────────────────
function GscTab() {
  const [gsc, setGsc] = useState([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const shown = gsc.filter((row) => (row.url || '').toLowerCase().includes(search.trim().toLowerCase()));
  const { rows, pager } = usePaged(shown, 10, search);

  const loadGsc = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const res = await adminSeoGsc();
      setGsc(res.data.gsc || []);
      setConfigured(!!res.data.configured);
    } catch (e) { toast.error(e.response?.data?.message || 'Failed to load Search Console data'); setGsc([]); setFailed(true); } finally { setLoading(false); }
  }, []);

  useEffect(() => { loadGsc(); }, [loadGsc]);

  const columns = [
    { key: 'url', label: 'URL', render: (row) => <span className="break-all font-medium adm-t1">{row.url}</span> },
    { key: 'coverage', label: 'Coverage', render: (row) => (row.coverage_state ? <Badge tone={/^submitted and indexed$/i.test(row.coverage_state) ? 'ok' : 'neutral'}>{row.coverage_state}</Badge> : '—') },
    { key: 'impressions', label: 'Impressions', right: true, className: 'text-right tabular-nums', render: (row) => row.impressions ?? 0 },
    { key: 'clicks', label: 'Clicks', right: true, className: 'text-right tabular-nums', render: (row) => row.clicks ?? 0 },
    { key: 'position', label: 'Position', right: true, className: 'text-right tabular-nums', render: (row) => (row.position != null ? Math.round(row.position) : '—') },
  ];
  const openRow = (row) => openDetail({
    title: row.url, subtitle: 'Google Search Console', icon: 'search',
    fields: [{ label: 'Coverage', value: row.coverage_state || '—' }, { label: 'Impressions', value: row.impressions ?? 0 }, { label: 'Clicks', value: row.clicks ?? 0 }, { label: 'Average position', value: row.position != null ? Number(row.position).toFixed(1) : '—' }],
    actions: /^https?:/.test(row.url || '') ? [{ label: 'Open live page', onClick: () => window.open(row.url, '_blank', 'noopener,noreferrer') }] : [],
  });

  if (failed) return <LoadFailed what="Search Console data" onRetry={loadGsc} />;
  if (loading) return <TableLoading label="Loading Search Console data" heads={columns} />;
  return (
    <div>
      {!configured && <Card className="mb-4 !p-4 text-[13px]">Google Search Console not connected — set GSC_SA_KEY and GSC_PROPERTY to enable.</Card>}
      <FilterBar>
        <SearchBox value={search} onChange={setSearch} placeholder="Search URL" className="w-full sm:w-72" />
        <span className="text-[12px] adm-t3 sm:ml-auto">Use <b>Run crawl + sync</b> in the header to refresh this data.</span>
      </FilterBar>
      <Table columns={columns} rows={rows} rowKey={(row) => row.id || row.url} onRowClick={openRow} footer={<Pager {...pager} noun="pages" />}
        empty={<p className="p-8 text-center text-[13px] adm-t3">{gsc.length ? 'No pages match your search.' : configured ? 'No Search Console data yet — runs on the next gsc-sync' : 'No data — connect Search Console to enable.'}</p>} />
    </div>
  );
}
