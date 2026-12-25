import { useEffect, useState, useCallback, useRef } from 'react';
import { PageHeader, Card, Btn, Badge, Table, StatRow, Tabs, FilterBar, SearchBox, Pager, TableSkeleton, openDetail } from '../../../components/admin/ui';
import AdminFilters from '../../../components/admin/ui/AdminFilters';
import LeadDrawer from './LeadDrawer';
import {
  crmListLeads, crmCreateLead, crmBulk, crmLeadsExportCsv, crmImportPreview, crmImportCommit,
  crmListTags, crmCreateTag, crmUpdateTag, crmDeleteTag, crmDashboard, crmListFollowUps,
  crmUpdateLead, crmListTemplates, crmListSequences,
  crmListViews, crmCreateView, crmDeleteView, getCategories,
  adminCampCreateSegment,
} from '../../../services/api';
import { categoryLabel } from '../../../utils/categoryUtils';
import LeadsBoard from './LeadsBoard';
import { ALL_STATUSES, STATUS_LABEL, STATUS_TONE, SOURCES, SMART_VIEWS, needsReason, rupees, count, relTime } from './salesConstants';
import { guardedSetStatus } from './statusMove';
import { colorMap, TAG_PALETTE, swatchClass } from './salesTagColors';
import TagChip from './TagChip';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import EmptyState from './EmptyState';
import { InlineText, InlineStatus } from './InlineCell';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';
import { toastError } from '../../../utils/toastError';

const PAGE_SIZE = 25;

// Live count for each smart view. Views the dashboard does not count (Has value) show no number.
const viewCount = (s, key) => ({
  all: s?.total, new: s?.byStatus?.new, needs_followup: s?.followUpsDueToday, overdue: s?.followUpsOverdue,
  contacted: s?.byStatus?.contacted, qualified: s?.byStatus?.qualified, subscribed: s?.byStatus?.paid,
}[key]);

// Minimal CSV parse (handles quoted fields + escaped quotes).
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (field !== '' || row.length) { row.push(field); rows.push(row); row = []; field = ''; } if (c === '\r' && text[i + 1] === '\n') i++; }
    else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const CHECK = 'h-4 !min-h-0 !w-4 accent-[var(--mt-maroon)]';
const HEADER_MAP = { name: 'name', phone: 'phone', whatsapp: 'whatsapp', email: 'email', business: 'business', company: 'business', profession: 'profession', city: 'city', source: 'source', tags: 'tags' };

// Status pill for the lead's funnel stage. Restored after #707 dropped the
// definition while leaving a usage in the mobile card render (crashed the page
// with "StageBadge is not defined" once any lead row rendered).
const StageBadge = ({ s }) => <Badge tone={STATUS_TONE[s] || 'neutral'}>{STATUS_LABEL[s] || s}</Badge>;

// Bulk WhatsApp / email / enrol for the selected leads. Sends are QUEUED through
// the gated worker (kill-switch + DNC + opt-out + frequency cap), so a blast can
// never bypass the coordinated-conversation limits. WhatsApp params are sent as
// {{token}} placeholders so each lead's message is personalised at send time.
function BulkSendModal({ mode, count, onClose, onSubmit }) {
  const [waTemplates, setWaTemplates] = useState([]);
  const [sequences, setSequences] = useState([]);
  const [tpl, setTpl] = useState('');
  const [seqId, setSeqId] = useState('');
  const [subject, setSubject] = useState('');
  const [html, setHtml] = useState('');

  useEffect(() => {
    if (mode === 'wa') crmListTemplates('whatsapp').then(({ data }) => setWaTemplates(Array.isArray(data) ? data : [])).catch(() => {});
    if (mode === 'enroll') crmListSequences().then(({ data }) => setSequences((Array.isArray(data) ? data : []).filter((s) => s.is_active))).catch(() => {});
  }, [mode]);

  const title = { wa: 'Bulk WhatsApp', email: 'Bulk email', enroll: 'Enrol in sequence' }[mode];

  const submit = () => {
    if (mode === 'wa') {
      const t = waTemplates.find((x) => x.id === tpl);
      if (!t) return toast.error('Pick a template');
      onSubmit('whatsapp', { templateKey: t.name, params: (t.variables || []).map((v) => `{{${v.key}}}`) });
    } else if (mode === 'email') {
      if (!subject.trim() || !html.trim()) return toast.error('Subject and body required');
      onSubmit('email', { subject, html });
    } else {
      if (!seqId) return toast.error('Pick a sequence');
      onSubmit('enroll', { sequenceId: seqId });
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <Card className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">{title} · {count} lead{count === 1 ? '' : 's'}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.x} size={16} /></button>
        </div>
        <div className="space-y-3">
          {mode === 'wa' && (waTemplates.length === 0
            ? <p className="text-[13px] adm-t2">No approved WhatsApp templates. Add them in <a href="/admin/sales/templates" className="text-maroon">Templates</a>.</p>
            : <MeetDropdown value={tpl} onChange={setTpl} placeholder="Pick a template…" ariaLabel="WhatsApp template" options={waTemplates.map((t) => ({ value: String(t.id), label: `${t.label} (${t.name})` }))} />)}
          {mode === 'email' && <>
            <input className="fb-input text-sm w-full" placeholder="Subject — {{first_name}} supported" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <textarea className="fb-input text-sm w-full" rows={6} placeholder="HTML body — {{first_name}}, {{business_name}}…" value={html} onChange={(e) => setHtml(e.target.value)} />
          </>}
          {mode === 'enroll' && (sequences.length === 0
            ? <p className="text-[13px] adm-t2">No active sequences. <a href="/admin/sales/sequences" className="text-maroon">Create one</a>.</p>
            : <MeetDropdown value={seqId} onChange={setSeqId} placeholder="Pick a sequence…" ariaLabel="Sequence" options={sequences.map((s) => ({ value: String(s.id), label: s.name }))} />)}
          <p className="text-[12px] adm-t3">Queued through the send gate — nothing goes out while the CRM kill-switch is off, and per-lead frequency limits apply.</p>
          <div className="flex justify-end gap-2">
            <Btn variant="outline" size="sm" onClick={onClose}>Cancel</Btn>
            <Btn size="sm" onClick={submit}>{mode === 'enroll' ? 'Enrol' : 'Queue send'}</Btn>
          </div>
        </div>
      </Card>
    </div>
  );
}

export default function SalesLeads() {
  const [drawerId, setDrawerId] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Filters
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');          // debounced query
  const [view, setView] = useState('new');   // smart-view key — default to New
  const [stage, setStage] = useState('');     // explicit stage override
  const [source, setSource] = useState('');
  const [tag, setTag] = useState('');

  const [sel, setSel] = useState(new Set());
  const [bulkMode, setBulkMode] = useState(null); // 'wa' | 'email' | 'enroll'
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [followMap, setFollowMap] = useState({}); // lead_id -> next due iso
  const [showNew, setShowNew] = useState(false);
  const [showImport, setShowImport] = useState(false);

  // The command palette's "New lead" opens this page with ?new=1 — honour it once,
  // then strip the param so a refresh doesn't reopen the modal.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setShowNew(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [showTags, setShowTags] = useState(false);
  const [tagCatalog, setTagCatalog] = useState([]);
  const [categories, setCategories] = useState([]); // slug→label for Business col

  useEffect(() => { getCategories().then(({ data }) => setCategories(Array.isArray(data) ? data : (data?.categories || []))).catch(() => setCategories([])); }, []);

  // Debounce the search box (300ms) so we don't hammer the API per keystroke.
  const t = useRef();
  useEffect(() => { clearTimeout(t.current); t.current = setTimeout(() => { setDq(q); setPage(1); }, 300); return () => clearTimeout(t.current); }, [q]);

  const viewFilter = SMART_VIEWS.find((v) => v.key === view)?.filter || {};
  const params = {
    ...viewFilter,
    status: stage || viewFilter.status || undefined,
    source: source || undefined,
    tag: tag || undefined,
    q: dq || undefined,
    hasValue: viewFilter.hasValue || undefined,
  };

  const load = useCallback(() => {
    setLoading(true); setError(false);
    crmListLeads({ ...params, page, pageSize: PAGE_SIZE })
      .then(({ data }) => { setRows(data.rows || []); setTotal(data.total || 0); })
      .catch(() => { setError(true); setRows([]); setTotal(0); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, stage, source, tag, dq, page]);

  const loadStats = useCallback(() => {
    setStatsLoading(true);
    crmDashboard().then(({ data }) => setStats(data)).catch(() => setStats(null)).finally(() => setStatsLoading(false));
  }, []);
  const loadTags = useCallback(() => crmListTags().then(({ data }) => setTagCatalog(Array.isArray(data) ? data : [])).catch(() => setTagCatalog([])), []);
  const loadFollowups = useCallback(() => crmListFollowUps({}).then(({ data }) => {
    const m = {};
    (Array.isArray(data) ? data : []).forEach((f) => { if (!m[f.lead_id] || f.due_at < m[f.lead_id]) m[f.lead_id] = f.due_at; });
    setFollowMap(m);
  }).catch(() => setFollowMap({})), []);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadStats(); loadTags(); loadFollowups(); }, [loadStats, loadTags, loadFollowups]);
  useEffect(() => { setSel(new Set()); }, [rows]);

  const tagColors = colorMap(tagCatalog);
  const filtersActive = view !== 'all' || stage || source || tag || dq;

  const pickView = (key) => { setView(key); setStage(''); setPage(1); };
  const clearFilters = () => { setView('all'); setStage(''); setSource(''); setTag(''); setQ(''); setDq(''); setPage(1); };

  const toggleSel = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allSelected = rows.length > 0 && rows.every((r) => sel.has(r.id));
  const toggleAll = () => setSel(allSelected ? new Set() : new Set(rows.map((r) => r.id)));

  const bulk = async (action, value, payload) => {
    if (!sel.size) return;
    try {
      const { data } = await crmBulk({ ids: [...sel], action, value, payload });
      const verb = ['whatsapp', 'email'].includes(action) ? 'queued' : action === 'enroll' ? 'enrolled' : 'updated';
      toast.success(`${data.done}/${data.total} ${verb}`);
      if (['whatsapp', 'email', 'enroll'].includes(action)) setSel(new Set());
      load(); loadStats();
    } catch { toast.error('Bulk action failed'); }
  };

  // The server skips a backward, exit or first-paid move that has no reason: ask once for the batch.
  const moveSelected = (to) => {
    const guarded = rows.filter((r) => sel.has(r.id) && needsReason(r.status, to)).length;
    if (!guarded) return bulk('status', to);
    const reason = window.prompt(`Reason for moving to ${STATUS_LABEL[to]}? Needed for ${guarded} of the ${sel.size} selected leads.`)?.trim();
    if (reason) bulk('status', to, { reason });
  };

  const exportCsv = async () => {
    try {
      const { data } = await crmLeadsExportCsv(params);
      const url = URL.createObjectURL(new Blob([data], { type: 'text/csv' }));
      const a = document.createElement('a'); a.href = url; a.download = 'leads.csv'; a.click(); URL.revokeObjectURL(url);
    } catch { toast.error('Export failed'); }
  };

  // Row helpers
  const nextFollow = (r) => followMap[r.id];

  // Optimistic inline edits — patch the row in place (Notion-fast), no reload.
  const patchRow = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const saveField = async (id, field, value) => {
    patchRow(id, { [field]: value });
    try { await crmUpdateLead(id, { [field]: value }); } catch { toast.error('Save failed'); load(); }
  };
  const saveStage = async (id, from, to) => {
    patchRow(id, { status: to });
    try {
      const ok = await guardedSetStatus(id, from, to);   // prompts for a reason on backward/exit moves
      if (ok) loadStats(); else load();                  // cancelled → revert
    } catch { toast.error('Save failed'); load(); }
  };
  const [viewType, setViewType] = useState('table'); // 'table' | 'board' | 'list'
  const [savedViews, setSavedViews] = useState([]);
  useEffect(() => { crmListViews().then(({ data }) => setSavedViews(Array.isArray(data) ? data : [])).catch(() => setSavedViews([])); }, []);

  const applyView = (v) => {
    const f = v.definition?.filters || {};
    setView(f.smartView || 'all'); setStage(f.stage || ''); setSource(f.source || '');
    setTag(f.tag || ''); setQ(f.q || ''); setDq(f.q || '');
    setViewType(v.definition?.viewType || 'table'); setPage(1);
  };
  const saveView = async () => {
    const name = prompt('Name this view:'); if (!name || !name.trim()) return;
    try {
      const { data } = await crmCreateView({ name: name.trim(), definition: { viewType, filters: { smartView: view, stage, source, tag, q: dq } } });
      setSavedViews((vs) => [...vs, data]); toast.success(`Saved “${data.name}”`);
    } catch (e) { toast.error(e.response?.data?.message || 'Could not save'); }
  };
  const deleteView = async (id) => { try { await crmDeleteView(id); setSavedViews((vs) => vs.filter((v) => v.id !== id)); } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); } };

  // Save the current lead filter as a reusable CAMPAIGN audience (segment over
  // the prospect contacts). The tag filter maps to attributes.tags contains <tag>;
  // no tag = all Topmate prospects. Appears in the campaign composer's segment list.
  const saveAudience = async () => {
    const name = prompt('Name this campaign audience:', tag ? `Topmate — ${tag}` : 'Topmate — All Prospects');
    if (!name || !name.trim()) return;
    const filters = tag ? [{ field: 'tags', op: 'contains', value: tag }] : [];
    const definition = { contact_type: 'prospect', filters };
    try {
      await adminCampCreateSegment({ name: name.trim(), description: tag ? `Lead list · tag ${tag}` : 'Lead list · all prospects', definition });
      toast.success(`Audience “${name.trim()}” saved — pick it in Campaigns`);
    } catch (e) { toast.error(e.response?.data?.message || 'Could not save audience'); }
  };

  // ── Number cards ──
  const has = !!stats;
  const showView = (key, label) => ({ label, onClick: () => pickView(key) });
  const stages = ALL_STATUSES.map((s) => ({ label: STATUS_LABEL[s], value: stats?.byStatus?.[s] || 0 }));
  const panel = (d) => (has ? () => openDetail({ subtitle: 'Leads', ...d }) : undefined);
  const cards = [
    { label: 'Total leads', icon: 'users', value: count(stats?.total), sub: 'Cold lists left out',
      info: 'Every lead your team is working or has worked. People who are only on a cold list are not counted.',
      onClick: panel({ title: 'Total leads', icon: 'users', value: count(stats?.total), caption: 'All stages', share: { title: 'By stage', unit: 'count', items: stages },
        fields: [{ label: 'Paying customers', value: count(stats?.paidCustomers) }, { label: 'Contacted today', value: count(stats?.contactedToday) }], actions: [showView('all', 'Show all leads')] }) },
    { label: 'Overdue follow-ups', icon: 'clock', iconColor: 'red', value: count(stats?.followUpsOverdue), sub: has ? `${count(stats.followUpsDueToday)} more due today` : undefined, highlight: stats?.followUpsOverdue > 0,
      info: 'Leads whose follow-up time has passed. Automatic next steps are counted too.',
      onClick: panel({ title: 'Overdue follow-ups', icon: 'clock', value: count(stats?.followUpsOverdue), caption: 'Leads waiting',
        fields: [{ label: 'Overdue', value: count(stats?.followUpsOverdue), tone: stats?.followUpsOverdue ? 'danger' : 'ok' }, { label: 'Due today', value: count(stats?.followUpsDueToday) }],
        actions: [{ label: 'Open follow-ups', to: '/admin/sales/follow-ups' }, showView('overdue', 'Show these leads')] }) },
    { label: 'Qualified', icon: 'userCheck', iconColor: 'green', value: count(viewCount(stats, 'qualified')), sub: 'Good fit, not subscribed yet',
      info: 'Leads at the Qualified stage right now.',
      onClick: panel({ title: 'Qualified leads', icon: 'userCheck', value: count(viewCount(stats, 'qualified')), caption: 'At this stage now',
        fields: ['contacted', 'replied', 'qualified', 'demo', 'paid'].map((s) => ({ label: STATUS_LABEL[s], value: count(stats?.byStatus?.[s]) })),
        actions: [{ label: 'Open pipeline', to: '/admin/sales/pipeline' }, showView('qualified', 'Show these leads')] }) },
    { label: 'Pipeline value', icon: 'rupee', iconColor: 'amber', value: has ? rupees(stats.pipelineValuePaise) : '—', sub: has ? `${stats.conversionRate ?? 0}% conversion rate` : undefined,
      info: 'The deal values set on leads that are still open, added up. Leads with no value set add nothing.',
      onClick: panel({ title: 'Pipeline value', icon: 'rupee', value: rupees(stats?.pipelineValuePaise), caption: 'Open leads with a deal value',
        fields: [{ label: 'Revenue from customers so far', value: rupees(stats?.revenuePaise), tone: 'ok' }, { label: 'Conversion rate', value: `${stats?.conversionRate ?? 0}%` }, { label: 'Paying customers', value: count(stats?.paidCustomers) }],
        actions: [showView('value', 'Show leads with a value')] }) },
  ];
  const pager = <Pager page={page} total={total} pageSize={PAGE_SIZE} onPage={setPage} noun="leads" />;

  const columns = [
    { key: 'sel', label: <input type="checkbox" aria-label="Select all on this page" className={CHECK} checked={allSelected} onChange={toggleAll} onClick={(e) => e.stopPropagation()} />,
      className: 'w-8', render: (r) => <input type="checkbox" aria-label={`Select ${r.name || 'lead'}`} className={CHECK} checked={sel.has(r.id)} onChange={() => toggleSel(r.id)} onClick={(e) => e.stopPropagation()} /> },
    { key: 'name', label: 'Lead', render: (r) => (
      <div className="min-w-0">
        <div className="max-w-[220px] font-semibold adm-t1 truncate">{r.name || <span className="adm-t3">Unnamed</span>}</div>
        <p className="max-w-[220px] text-[12px] adm-t3 truncate">{[r.phone, r.email].filter(Boolean).join(' · ') || '—'}</p>
      </div>
    )},
    { key: 'business', label: 'Business', render: (r) => (
      // Cap the width so long business names clip (InlineText truncates) and the table stays visible.
      <div className="adm-t2 min-w-0 max-w-[160px] sm:max-w-[200px]"><InlineText value={r.business_name} onSave={(v) => saveField(r.id, 'business_name', v)} placeholder={categoryLabel(r.profession, categories) || '—'} /></div>
    )},
    { key: 'source', label: 'Source', render: (r) => <span className="text-[12px] adm-t3">{r.source || '—'}</span> },
    { key: 'tags', label: 'Tags', render: (r) => (
      (r.tags || []).length
        ? <div className="flex flex-wrap gap-1">
            {r.tags.slice(0, 3).map((tg) => <TagChip key={tg} name={tg} color={tagColors[tg]} />)}
            {r.tags.length > 3 && <span className="text-[12px] adm-t3">+{r.tags.length - 3}</span>}
          </div>
        : <span className="text-[12px] adm-t3">—</span>
    )},
    { key: 'stage', label: 'Stage', render: (r) => <InlineStatus value={r.status} onSave={(s) => saveStage(r.id, r.status, s)} /> },
    { key: 'next', label: 'Next action', render: (r) => {
      const due = nextFollow(r);
      if (due) { const overdue = new Date(due) < new Date(); return <span className={`text-[12px] ${overdue ? 'text-[color:var(--adm-danger)] font-medium' : 'adm-t2'}`}>Follow up {relTime(due)}</span>; }
      return <span className="text-[12px] adm-t3">—</span>;
    }},
    { key: 'last', label: 'Last activity', render: (r) => <span className="text-[12px] adm-t3">{r.last_activity_at ? relTime(r.last_activity_at) : relTime(r.created_at)}</span> },
    { key: 'revenue_paise', label: 'Value', render: (r) => <span className="adm-t2">{r.revenue_paise ? rupees(r.revenue_paise) : '—'}</span> },
  ];

  return (
    <>
    <div className="space-y-5">
      <PageHeader title="Leads" subtitle="Manage prospects, follow-ups and conversations from one place."
        actions={<>
          <Btn variant="outline" size="sm" icon="tag" onClick={() => setShowTags(true)}>Manage tags</Btn>
          <Btn variant="outline" size="sm" icon="download" onClick={exportCsv}>Export</Btn>
          <Btn variant="outline" size="sm" icon="upload" onClick={() => setShowImport(true)}>Import</Btn>
          <Btn size="sm" icon="plus" onClick={() => setShowNew(true)}>Add lead</Btn>
        </>} />

      {!statsLoading && !stats && <div role="alert" className="adm-badge-warn rounded-sm px-4 py-3 text-[13px]">Could not load the totals. The list below still works.</div>}
      <StatRow loading={statsLoading && !stats} cards={cards} />

      <FilterBar className="!mb-0">
        <Tabs label="Leads to show" value={view} onChange={pickView} options={SMART_VIEWS.map((v) => [v.key, v.label, viewCount(stats, v.key)])} />
        <div className="flex w-full flex-wrap items-center gap-3">
          <Tabs label="Layout" value={viewType} onChange={setViewType} options={[['table', 'Table'], ['board', 'Board'], ['list', 'List']]} />
          <SearchBox className="min-w-[220px] flex-1" placeholder="Search name, business, phone, email…" value={q} onChange={setQ} />
          <AdminFilters
            showClear={false}
            value={{ stage: stage || undefined, source: source || undefined, tag: tag || undefined }}
            onChange={(next) => { setStage(next.stage || ''); setSource(next.source || ''); setTag(next.tag || ''); setPage(1); }}
            config={[
              { key: 'stage', label: 'Stage', options: ALL_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] })) },
              { key: 'source', label: 'Source', options: SOURCES.map((s) => ({ value: s, label: s })) },
              { key: 'tag', label: 'Tag', options: tagCatalog.map((tg) => ({ value: tg.name, label: tg.name })) },
            ]}
          />
          {filtersActive && <Btn variant="outline" size="sm" onClick={clearFilters}>Clear</Btn>}
        </div>
        {/* Saved views + segments: ONE horizontal-scroll row (was wrapping to 3+ rows);
            the save buttons stay pinned on the right so they never scroll out of reach. */}
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 border-t adm-border pt-3">
          <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto" style={{ scrollbarWidth: 'thin' }}>
            {savedViews.length === 0 && <span className="text-[12px] adm-t3">No saved views yet</span>}
            {savedViews.map((v) => (
              <span key={v.id} className="inline-flex shrink-0 items-center whitespace-nowrap rounded-xs border adm-border text-[12px] adm-t2">
                <button type="button" onClick={() => applyView(v)} className="px-2 py-1 adm-focus hover:text-maroon sm:!min-h-0">{v.name}</button>
                <button type="button" aria-label={`Delete view ${v.name}`} onClick={() => deleteView(v.id)} className="py-1 pr-1.5 adm-t3 adm-focus hover:text-maroon sm:!min-h-0"><Ic d={IC.x} size={12} /></button>
              </span>
            ))}
          </div>
          <Btn variant="ghost" size="sm" icon="bookmark" onClick={saveView}>Save view</Btn>
          <Btn variant="ghost" size="sm" icon="users2" title="Save the current filter as a reusable campaign audience" onClick={saveAudience}>Save as audience</Btn>
        </div>
      </FilterBar>

      {/* Bulk bar */}
      {sel.size > 0 && (
        <Card className="!p-3 flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold adm-t1">{sel.size} selected</span>
          <MeetDropdown size="sm" value="" onChange={(v) => { if (v) moveSelected(v); }} placeholder="Set stage…" ariaLabel="Set stage" options={ALL_STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
          <Btn variant="outline" size="sm" onClick={() => { const tg = prompt('Tag to add:'); if (tg) bulk('tag_add', tg.trim()); }}>Add tag</Btn>
          <span className="w-px h-5 bg-[var(--adm-border)]" />
          <Btn size="sm" onClick={() => setBulkMode('wa')}>WhatsApp</Btn>
          <Btn size="sm" onClick={() => setBulkMode('email')}>Email</Btn>
          <Btn variant="outline" size="sm" onClick={() => setBulkMode('enroll')}>Enrol</Btn>
          <Btn variant="outline" size="sm" onClick={async () => { if (await confirmDialog('Mark selected as Do Not Contact?')) bulk('dnc'); }}>Do Not Contact</Btn>
          <Btn variant="outline" size="sm" onClick={async () => { if (await confirmDialog('Move selected back to a List (cold)? Paying customers are skipped.')) bulk('status', 'list'); }}>Move to List</Btn>
          <button type="button" className="ml-auto text-[12px] adm-t3 adm-focus hover:text-maroon sm:!min-h-0" onClick={() => setSel(new Set())}>Clear selection</button>
        </Card>
      )}

      {/* Body: board / list / table */}
      {viewType === 'board' ? (
        <LeadsBoard filters={{ source: source || undefined, tag: tag || undefined, q: dq || undefined, followup: viewFilter.followup, hasValue: viewFilter.hasValue }} onOpen={(id) => setDrawerId(id)} />
      ) : error ? (
        <Card className="!p-10 text-center">
          <p role="alert" className="mb-1 text-sm font-semibold adm-t1">Couldn't load leads</p>
          <p className="mb-4 text-[13px] adm-t3">Something went wrong reaching the server.</p>
          <Btn size="sm" onClick={load}>Retry</Btn>
        </Card>
      ) : loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : rows.length === 0 ? (
        <Card><EmptyState filtered={filtersActive} onAdd={() => setShowNew(true)} onImport={() => setShowImport(true)} onClear={clearFilters} /></Card>
      ) : viewType === 'list' ? (
        <Card className="!p-0 overflow-hidden divide-y divide-[color:var(--adm-border)] [&>:last-child]:!border-t">
          {rows.map((r) => {
            const due = nextFollow(r); const overdue = due && new Date(due) < new Date();
            return (
              <div key={r.id} className="relative flex items-center gap-3 px-4 py-2.5 adm-hoverable sm:px-5">
                <button type="button" onClick={() => setDrawerId(r.id)} className="min-w-0 flex-1 truncate text-left text-[13px] font-semibold adm-t1 after:absolute after:inset-0 adm-focus sm:!min-h-0">{r.name || '—'}</button>
                <Badge tone={STATUS_TONE[r.status] || 'neutral'}>{STATUS_LABEL[r.status] || r.status}</Badge>
                <span className={`text-[12px] w-28 text-right ${overdue ? 'text-[color:var(--adm-danger)]' : 'adm-t3'}`}>{due ? `Follow up ${relTime(due)}` : relTime(r.last_activity_at || r.created_at)}</span>
                <span className="hidden w-20 text-right text-[12px] adm-t2 sm:block">{(r.expected_value_paise || r.revenue_paise) ? rupees(r.expected_value_paise || r.revenue_paise) : '—'}</span>
              </div>
            );
          })}
          {pager}
        </Card>
      ) : (
        <>
          <div className="hidden md:block">
            <Table columns={columns} rows={rows} rowKey={(r) => r.id}
              onRowClick={(r) => setDrawerId(r.id)} footer={pager} />
          </div>
          {/* Mobile cards */}
          <div className="md:hidden space-y-2">
            {rows.map((r) => {
              const due = nextFollow(r); const overdue = due && new Date(due) < new Date();
              return (
                <Card key={r.id} className="!p-3 cursor-pointer adm-hoverable" onClick={() => setDrawerId(r.id)}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold adm-t1 truncate">{r.name || '—'}</p>
                      <p className="text-[12px] adm-t3 truncate">{[r.phone, r.email].filter(Boolean).join(' · ')}</p>
                    </div>
                    <StageBadge s={r.status} />
                  </div>
                  <div className="flex items-center justify-between mt-2 text-[12px]">
                    <span className={overdue ? 'text-[color:var(--adm-danger)] font-medium' : 'adm-t3'}>{due ? `Follow up ${relTime(due)}` : `Active ${relTime(r.last_activity_at || r.created_at)}`}</span>
                    {r.revenue_paise > 0 && <span className="font-semibold text-[color:var(--adm-ok)]">{rupees(r.revenue_paise)}</span>}
                  </div>
                  {(r.tags || []).length > 0 && <div className="flex flex-wrap gap-1 mt-2">{r.tags.slice(0, 3).map((tg) => <TagChip key={tg} name={tg} color={tagColors[tg]} />)}</div>}
                </Card>
              );
            })}
            <div className="adm-card overflow-hidden rounded-md">{pager}</div>
          </div>
        </>
      )}

    </div>

      {bulkMode && <BulkSendModal mode={bulkMode} count={sel.size} onClose={() => setBulkMode(null)}
        onSubmit={(action, payload) => { bulk(action, null, payload); setBulkMode(null); }} />}
      {showNew && <NewLeadModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); loadStats(); }} />}
      {showImport && <ImportModal onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); load(); loadStats(); }} />}
      {showTags && <ManageTagsModal tags={tagCatalog} onClose={() => setShowTags(false)} onChanged={() => { loadTags(); load(); }} />}
      <LeadDrawer leadId={drawerId} onClose={() => setDrawerId(null)} onChanged={() => { load(); loadStats(); loadFollowups(); }} />
    </>
  );
}

function NewLeadModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', business_name: '', profession: '', city: '', source: 'manual' });
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!form.phone && !form.email) return toast.error('Phone or email required');
    setBusy(true);
    try { await crmCreateLead(form); toast.success('Lead saved'); onCreated(); }
    catch { toast.error('Could not save'); } finally { setBusy(false); }
  };
  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <Modal title="New lead" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Name"><input className="fb-input text-sm" {...f('name')} /></Field>
          <Field label="Business"><input className="fb-input text-sm" {...f('business_name')} /></Field>
          <Field label="Phone"><input className="fb-input text-sm" {...f('phone')} /></Field>
          <Field label="Email"><input className="fb-input text-sm" {...f('email')} /></Field>
          <Field label="Profession"><input className="fb-input text-sm" {...f('profession')} /></Field>
          <Field label="City"><input className="fb-input text-sm" {...f('city')} /></Field>
          <Field label="Source">
            <MeetDropdown value={form.source} onChange={(v) => setForm({ ...form, source: v })} ariaLabel="Source" options={SOURCES} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Btn variant="outline" size="sm" type="button" onClick={onClose}>Cancel</Btn>
          <Btn size="sm" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save lead'}</Btn>
        </div>
      </form>
    </Modal>
  );
}

function ImportModal({ onClose, onDone }) {
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState([]);
  const [busy, setBusy] = useState(false);

  const onFile = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const text = await file.text();
    const grid = parseCsv(text).filter((r) => r.some((c) => c.trim()));
    if (grid.length < 2) return toast.error('Empty CSV');
    const headers = grid[0].map((h) => HEADER_MAP[h.trim().toLowerCase()] || h.trim().toLowerCase());
    const parsed = grid.slice(1).map((cells) => Object.fromEntries(headers.map((h, i) => [h, (cells[i] || '').trim()])));
    setRows(parsed);
    try { const { data } = await crmImportPreview(parsed); setPreview(data); } catch { toast.error('Preview failed'); }
  };
  const commit = async () => {
    setBusy(true);
    try { const { data } = await crmImportCommit(rows); toast.success(`Imported: ${data.created} new, ${data.merged} merged, ${data.skipped} skipped`); onDone(); }
    catch { toast.error('Import failed'); } finally { setBusy(false); }
  };
  return (
    <Modal title="Import leads (CSV)" onClose={onClose}>
      <p className="text-[12px] adm-t3 mb-3">Headers recognised: name, phone, whatsapp, email, business, profession, city, source, tags.</p>
      <input type="file" accept=".csv,text/csv" onChange={onFile} className="text-sm mb-3" />
      {preview && (
        <>
          <p className="text-[13px] adm-t2 mb-2">{preview.valid}/{preview.total} valid rows.</p>
          <div className="max-h-52 overflow-auto rounded-lg border adm-card mb-3">
            <table className="w-full text-[12px]">
              <thead><tr className="adm-t3"><th className="px-2 py-1 text-left">#</th><th className="px-2 py-1 text-left">Name</th><th className="px-2 py-1 text-left">Contact</th><th className="px-2 py-1 text-left">Issues</th></tr></thead>
              <tbody>
                {preview.preview.slice(0, 50).map((p) => (
                  <tr key={p.row} className={p.errors.length ? 'text-[color:var(--adm-danger)]' : ''}>
                    <td className="px-2 py-1">{p.row}</td><td className="px-2 py-1">{p.name || '—'}</td>
                    <td className="px-2 py-1">{p.phone || p.email || '—'}</td>
                    <td className="px-2 py-1">{[...p.errors, p.dupInBatch ? 'dup in file' : ''].filter(Boolean).join(', ') || 'ok'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end gap-2">
            <Btn variant="outline" size="sm" onClick={onClose}>Cancel</Btn>
            <Btn size="sm" onClick={commit} disabled={busy || !preview.valid}>{busy ? 'Importing…' : `Import ${preview.valid} rows`}</Btn>
          </div>
        </>
      )}
    </Modal>
  );
}

function ManageTagsModal({ tags, onClose, onChanged }) {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState('gray');
  const create = async () => {
    if (!newName.trim()) return;
    try { await crmCreateTag({ name: newName.trim(), color: newColor }); setNewName(''); setNewColor('gray'); onChanged(); }
    catch (e) { toast.error(e.response?.data?.message || 'Could not create'); }
  };
  const recolor = async (t, color) => { try { await crmUpdateTag(t.id, { color }); onChanged(); } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); } };
  const rename = async (t) => { const n = prompt('Rename tag:', t.name); if (n && n.trim() && n !== t.name) { try { await crmUpdateTag(t.id, { name: n.trim() }); onChanged(); } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); } } };
  const del = async (t) => { if (await confirmDialog(`Delete tag "${t.name}" from the catalogue? (leads keep the label)`)) { try { await crmDeleteTag(t.id); onChanged(); } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); } } };
  return (
    <Modal title="Manage tags" onClose={onClose}>
      <div className="flex items-center gap-2 mb-4">
        <input className="fb-input text-sm flex-1" placeholder="New tag name" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <div className="flex gap-1">
          {TAG_PALETTE.map((c) => (
            <button key={c} type="button" title={c} onClick={() => setNewColor(c)}
              className={`w-5 h-5 min-h-0 shrink-0 rounded-full ${swatchClass(c)} ${newColor === c ? 'ring-2 ring-offset-2 ring-offset-[color:var(--adm-card)] ring-[color:var(--adm-text-2)]' : ''}`} />
          ))}
        </div>
        <Btn size="sm" onClick={create}>Add</Btn>
      </div>
      {tags.length === 0 ? <p className="adm-t3 text-sm">No tags yet.</p> : (
        <div className="space-y-1 max-h-72 overflow-auto">
          {tags.map((t) => (
            <div key={t.id} className="flex items-center gap-2 px-1 py-1">
              <TagChip name={t.name} color={t.color} />
              <div className="flex gap-1 ml-auto">
                {TAG_PALETTE.map((c) => (
                  <button key={c} type="button" title={c} onClick={() => recolor(t, c)}
                    className={`w-4 h-4 min-h-0 shrink-0 rounded-full ${swatchClass(c)} ${t.color === c ? 'ring-2 ring-[color:var(--adm-text-2)]' : 'opacity-60 hover:opacity-100'}`} />
                ))}
              </div>
              <button onClick={() => rename(t)} className="text-[12px] adm-t3 adm-focus hover:text-[color:var(--adm-accent)] sm:!min-h-0">rename</button>
              <button onClick={() => del(t)} className="text-[12px] text-maroon adm-focus sm:!min-h-0">delete</button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <Card className="w-full max-w-lg max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">{title}</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.x} size={16} /></button>
          </div>
          {children}
        </div>
      </Card>
    </div>
  );
}

function Field({ label, children }) {
  return <div><label className="block text-[12px] font-medium adm-t2 mb-1">{label}</label>{children}</div>;
}
