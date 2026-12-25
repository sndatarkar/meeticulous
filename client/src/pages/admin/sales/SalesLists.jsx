import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { PageHeader, Card, Btn, Table, TableSkeleton, FilterBar, SearchBox, Pager, usePaged } from '../../../components/admin/ui';
import { crmListLists, crmCreateList, crmGetList, crmListLeads, crmBulk, crmImportCommit, crmListTags, adminCampCreateSegment } from '../../../services/api';
import { relTime, count } from './salesConstants';
import { Empty } from './EmptyState';
import TagChip from './TagChip';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import LeadDrawer from './LeadDrawer';
import toast from 'react-hot-toast';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';

const PAGE_SIZE = 25;
const CHECK = 'h-4 !min-h-0 !w-4 accent-[var(--mt-maroon)]';
const day = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

// Minimal CSV parse (quotes + escaped quotes + embedded newlines).
function parseCsv(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') q = false; else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (field !== '' || row.length) { row.push(field); rows.push(row); row = []; field = ''; } if (c === '\r' && text[i + 1] === '\n') i++; }
    else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const HEADER_MAP = { name: 'name', phone: 'phone', whatsapp: 'whatsapp', email: 'email', business: 'business', company: 'business', profession: 'profession', website: 'website', linkedin: 'linkedin', instagram: 'instagram', twitter: 'twitter', x: 'x', youtube: 'youtube', facebook: 'facebook', city: 'city', tags: 'tags' };

const LoadError = ({ children, onRetry }) => (
  <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[13px]">
    <span>{children}</span><Btn size="sm" variant="outline" icon="refresh" onClick={onRetry}>Try again</Btn>
  </div>
);

// CSV-sourced URLs are admin-uploaded but unsanitized — only render http(s) as a link (blocks javascript: etc).
const isHttpUrl = (u) => typeof u === 'string' && u.startsWith('http');

export default function SalesLists() {
  const { id } = useParams();
  return id ? <ListDetail listId={id} /> : <ListsIndex />;
}

function ListsIndex() {
  const [lists, setLists] = useState(null);
  const [failed, setFailed] = useState(false);
  const [importTo, setImportTo] = useState(null);   // list id the CSV goes into
  const nav = useNavigate();
  const load = useCallback(() => crmListLists().then(({ data }) => { setLists(Array.isArray(data) ? data : []); setFailed(false); }).catch(() => { setLists([]); setFailed(true); }), []);
  useEffect(() => { load(); }, [load]);

  const newList = async () => {
    const name = prompt('New list name (e.g. "Instagram — Oct"):'); if (!name || !name.trim()) return;
    const source = prompt('Source tag (instagram / linkedin / topmate / manual):', 'manual') || 'manual';
    try { const { data } = await crmCreateList({ name: name.trim(), source: source.trim(), consentBasis: 'b2b_legitimate_interest' }); nav(`/admin/sales/lists/${data.id}`); }
    catch (e) { toast.error(e.response?.data?.message || 'Could not create'); }
  };

  const { rows, pager } = usePaged(lists || []);
  const columns = [
    { key: 'name', label: 'List name', render: (l) => <span className="font-semibold adm-t1">{l.name}</span> },
    { key: 'cold_count', label: 'Cold contacts', render: (l) => <span className="tabular-nums adm-t1">{count(l.cold_count)}</span> },
    { key: 'source', label: 'Source', render: (l) => l.source || '—' },
    { key: 'created_at', label: 'Created', render: (l) => <span className="whitespace-nowrap">{day(l.created_at)}</span> },
    { key: 'action', label: <span className="sr-only">Action</span>, className: 'text-right', render: (l) => (
      <Btn size="sm" variant="outline" icon="upload" aria-label={`Import CSV into ${l.name}`} onClick={(e) => { e.stopPropagation(); setImportTo(l.id); }}>Import CSV</Btn>) },
  ];

  return (
    <>
      <div className="space-y-5">
        <PageHeader title="Lists" subtitle="Cold contact pools. Import contacts, send a cold email, then move people who reply to the pipeline."
          actions={<Btn size="sm" icon="plus" onClick={newList}>New list</Btn>} />
        {failed && <LoadError onRetry={load}>Could not load your lists. Check your connection and try again.</LoadError>}
        {lists === null ? <TableSkeleton rows={4} cols={5} />
          : failed ? null
          : <Table columns={columns} rows={rows} rowKey={(l) => l.id} onRowClick={(l) => nav(`/admin/sales/lists/${l.id}`)}
              empty={<Empty title="No lists yet" hint="Make a list, then import a CSV of contacts."><Btn size="sm" variant="outline" onClick={newList}>New list</Btn></Empty>}
              footer={<Pager {...pager} noun="lists" />} />}
      </div>
      {importTo && <ImportModal listId={importTo} onClose={() => setImportTo(null)} onDone={() => { setImportTo(null); load(); }} />}
    </>
  );
}

function ListDetail({ listId }) {
  const nav = useNavigate();
  const [list, setList] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [sel, setSel] = useState(new Set());
  const [showImport, setShowImport] = useState(false);
  const [drawerId, setDrawerId] = useState(null);
  // Filters
  const [tag, setTag] = useState('');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');            // debounced search
  const [tagCatalog, setTagCatalog] = useState([]);

  useEffect(() => { crmGetList(listId).then(({ data }) => setList(data)).catch(() => setList(null)); }, [listId]);
  useEffect(() => { crmListTags().then(({ data }) => setTagCatalog(Array.isArray(data) ? data : [])).catch(() => setTagCatalog([])); }, []);
  // Debounce the search box (300ms) so we don't query per keystroke.
  const t = useRef();
  useEffect(() => { clearTimeout(t.current); t.current = setTimeout(() => { setDq(q); setPage(1); }, 300); return () => clearTimeout(t.current); }, [q]);

  const load = useCallback(() => {
    setLoading(true);
    crmListLeads({ listId, tag: tag || undefined, q: dq || undefined, page, pageSize: PAGE_SIZE })
      .then(({ data }) => { setRows(data.rows || []); setTotal(data.total || 0); setFailed(false); })
      .catch(() => { setRows([]); setTotal(0); setFailed(true); }).finally(() => setLoading(false));
  }, [listId, tag, dq, page]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { setSel(new Set()); }, [rows]);

  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const allSel = rows.length > 0 && rows.every((r) => sel.has(r.id));
  const toggleAll = () => setSel(allSel ? new Set() : new Set(rows.map((r) => r.id)));

  const bulk = async (action, value, payload) => {
    if (!sel.size) return;
    try { const { data } = await crmBulk({ ids: [...sel], action, value, payload });
      toast.success(`${data.done}/${data.total} ${action === 'status' ? 'promoted' : 'queued'}`); setSel(new Set()); load(); }
    catch { toast.error('Bulk action failed'); }
  };

  // Save the current filter as a reusable CAMPAIGN segment over the prospect
  // contacts synced from this list's leads. Scoped by the list's source tag (every
  // contact here carries it) AND the active tag filter — both 'contains', so the
  // resolver ANDs them. Free-text search is view-only (segments filter by tag, not text).
  const createSegment = async () => {
    const scopeTag = list?.source;
    if (!scopeTag) return toast.error('This list has no source tag to scope a segment');
    const name = prompt('Name this campaign segment:', tag ? `${list.name} · ${tag}` : list.name);
    if (!name || !name.trim()) return;
    const filters = [{ field: 'tags', op: 'contains', value: scopeTag }];
    if (tag) filters.push({ field: 'tags', op: 'contains', value: tag });
    try {
      await adminCampCreateSegment({ name: name.trim(), description: `List "${list.name}"${tag ? ` · tag ${tag}` : ''}`, definition: { contact_type: 'prospect', filters } });
      toast.success(`Segment "${name.trim()}" saved — pick it in Campaigns`);
    } catch (e) { toast.error(e.response?.data?.message || 'Could not save segment'); }
  };

  const Links = ({ r }) => (
    <div className="flex items-center gap-1.5 text-[13px]">
      {isHttpUrl(r.website) && <a href={r.website} target="_blank" rel="noreferrer" title="Website" aria-label="Website" className="text-maroon" onClick={(e) => e.stopPropagation()}><Ic d={IC.globe} size={14} /></a>}
      {isHttpUrl(r.linkedin) && <a href={r.linkedin} target="_blank" rel="noreferrer" title="LinkedIn" className="text-maroon" onClick={(e) => e.stopPropagation()}>in</a>}
      {isHttpUrl(r.instagram) && <a href={r.instagram} target="_blank" rel="noreferrer" title="Instagram" className="text-maroon" onClick={(e) => e.stopPropagation()}>ig</a>}
    </div>
  );

  const columns = [
    { key: 'sel', label: <input type="checkbox" aria-label="Select all on this page" className={CHECK} checked={allSel} onChange={toggleAll} />, className: 'w-8',
      render: (r) => <input type="checkbox" aria-label={`Select ${r.name || 'contact'}`} className={CHECK} checked={sel.has(r.id)} onChange={() => toggle(r.id)} onClick={(e) => e.stopPropagation()} /> },
    { key: 'name', label: 'Name', render: (r) => (
      <div className="min-w-0"><div className="max-w-[240px] font-semibold adm-t1 truncate">{r.name || <span className="adm-t3">Unnamed</span>}</div>
        <p className="max-w-[240px] text-[12px] adm-t3 truncate">{[r.phone, r.email].filter(Boolean).join(' · ') || '—'}</p></div>) },
    { key: 'business', label: 'Business', render: (r) => <span className="adm-t2 whitespace-nowrap">{r.business_name || '—'}</span> },
    { key: 'links', label: 'Links', render: (r) => <Links r={r} /> },
    { key: 'tags', label: 'Tags', render: (r) => (r.tags || []).length ? <div className="flex flex-wrap gap-1">{r.tags.slice(0, 3).map((t) => <TagChip key={t} name={t} />)}</div> : <span className="adm-t3">—</span> },
    { key: 'added', label: 'Added', render: (r) => <span className="text-[12px] adm-t3">{relTime(r.created_at)}</span> },
  ];
  const filtered = !!(tag || dq);
  const clear = () => { setTag(''); setQ(''); setDq(''); setPage(1); };

  return (
    <>
    <div className="space-y-5">
      <PageHeader title={list?.name || 'List'} subtitle={`${failed ? '—' : count(total)} cold contact${total === 1 ? '' : 's'}${filtered ? ' match' : ''} · ${list?.source || '—'}`}
        actions={<>
          <Btn variant="outline" size="sm" onClick={() => nav('/admin/sales/lists')}>All lists</Btn>
          <Btn variant="outline" size="sm" icon="upload" onClick={() => setShowImport(true)}>Import CSV</Btn>
        </>} />

      {/* Filters + segment. Search is view-only; the segment captures the tag filter. */}
      <FilterBar className="!mb-0">
        <SearchBox className="min-w-[220px] flex-1" placeholder="Search name, business, phone, email…" value={q} onChange={setQ} />
        <MeetDropdown size="sm" className="min-w-[130px]" value={tag} onChange={(v) => { setTag(v); setPage(1); }} placeholder="Any tag" ariaLabel="Tag" searchable options={tagCatalog.map((tg) => ({ value: tg.name, label: tg.name }))} />
        {(tag || q) && <Btn variant="outline" size="sm" onClick={clear}>Clear</Btn>}
        <Btn size="sm" icon="users2" onClick={createSegment}>Create segment</Btn>
      </FilterBar>

      {sel.size > 0 && (
        <Card className="!p-3 flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold adm-t1">{sel.size} selected</span>
          <Btn size="sm" onClick={async () => { if (await confirmDialog(`Promote ${sel.size} to the pipeline as New?`)) bulk('status', 'new'); }}>Promote to New</Btn>
          <Btn variant="outline" size="sm" onClick={() => bulk('email', null, promptEmail())}>Cold email</Btn>
          <button type="button" className="ml-auto text-[12px] adm-t3 adm-focus hover:text-maroon sm:!min-h-0" onClick={() => setSel(new Set())}>Clear</button>
        </Card>
      )}

      {failed && <LoadError onRetry={load}>Could not load these contacts. Check your connection and try again.</LoadError>}
      {loading ? <TableSkeleton rows={6} cols={6} />
        : failed ? null
        : <Table columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={(r) => setDrawerId(r.id)}
            empty={filtered
              ? <Empty title="No contacts match" hint="Try another name or tag."><Btn size="sm" variant="outline" onClick={clear}>Clear filters</Btn></Empty>
              : <Empty title="No contacts yet" hint="Import a CSV to fill this list."><Btn size="sm" variant="outline" onClick={() => setShowImport(true)}>Import CSV</Btn></Empty>}
            footer={<Pager page={page} total={total} pageSize={PAGE_SIZE} onPage={setPage} noun="contacts" />} />}
    </div>

      <LeadDrawer leadId={drawerId} onClose={() => setDrawerId(null)} onChanged={() => { load(); }} />
      {showImport && <ImportModal listId={listId} onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); load(); }} />}
    </>
  );
}

// Minimal cold-email prompt (reuses the gated bulk email path). Returns a payload
// or throws-safe empty; the send worker still enforces the kill-switch + opt-out.
function promptEmail() {
  const subject = window.prompt('Cold email subject ({{first_name}} supported):'); if (!subject) return { subject: '', html: '' };
  const html = window.prompt('HTML body:') || ''; return { subject, html };
}

function ImportModal({ listId, onClose, onDone }) {
  const [rows, setRows] = useState([]);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const grid = parseCsv(await file.text()).filter((r) => r.some((c) => c.trim()));
    if (grid.length < 2) return toast.error('Empty CSV');
    const headers = grid[0].map((h) => HEADER_MAP[h.trim().toLowerCase()] || h.trim().toLowerCase());
    const parsed = grid.slice(1).map((cells) => Object.fromEntries(headers.map((h, i) => [h, (cells[i] || '').trim()])))
      .filter((r) => r.email || r.phone);
    setRows(parsed); setCount(parsed.length);
  };
  const commit = async () => {
    setBusy(true);
    try { const { data } = await crmImportCommit(rows, listId); toast.success(`Imported: ${data.created} new, ${data.merged} merged, ${data.skipped} skipped`); onDone(); }
    catch { toast.error('Import failed'); } finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <Card className="w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <h2 className="!mb-2 text-base leading-6 font-bold adm-t1">Import into list (CSV)</h2>
        <p className="text-[12px] adm-t3 mb-3">Headers: name, email, phone, whatsapp, business, profession, website, linkedin, instagram, city, tags. Rows without email or phone are skipped.</p>
        <input type="file" accept=".csv,text/csv" onChange={onFile} className="text-sm mb-3" />
        {count > 0 && <p className="text-[13px] adm-t2 mb-3">{count} contacts ready.</p>}
        <div className="flex justify-end gap-2">
          <Btn variant="outline" size="sm" onClick={onClose}>Cancel</Btn>
          <Btn size="sm" onClick={commit} disabled={busy || !count}>{busy ? 'Importing…' : `Import ${count}`}</Btn>
        </div>
      </Card>
    </div>
  );
}
