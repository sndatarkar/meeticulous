// client/src/pages/admin/AdminFeedback.jsx
import { useEffect, useState } from 'react';
import MeetDropdown from '../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import { adminListFeedback, adminUpdateFeedback } from '../../services/api';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { IC } from '../../components/admin/icons';
import { PageHeader, Badge, Btn, Card, Skeleton, Tabs, FilterBar, SearchBox, Pager, usePaged, openDetail, closeDetail } from '../../components/admin/ui';
import { LoadError, Field, FIELD, H2 } from './pageBits';

const STATUSES = ['new', 'reviewing', 'planned', 'shipped', 'declined'];
const STATUS_TONE = {
  new: 'neutral', reviewing: 'info',
  planned: 'warn', shipped: 'ok',
  declined: 'danger',
};
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

// The triage form inside the side panel: reply, note, then the status that saves both.
function Triage({ item, onSaved }) {
  const [resp, setResp] = useState(item.admin_response || '');
  const [note, setNote] = useState(item.admin_note || '');
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState('');

  const save = async (status) => {
    setBusy(status); setErr('');
    try {
      await adminUpdateFeedback(item.id, { status, admin_response: resp, admin_note: note });
      toast.success(`Marked ${status}`);
      closeDetail(); onSaved(status);
    } catch (e) {
      const msg = e?.response?.data?.message || 'Update failed';
      toast.error(msg); setErr(msg); setBusy(null); // a toast sits behind the panel, so say it here too
    }
  };

  return (
    <>
      <Card><h3 className={H2}>Feedback</h3><p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-relaxed adm-t2">{item.body}</p></Card>
      <Card className="space-y-4">
        <h3 className={H2}>Triage</h3>
        <Field label="Reply to host (sent on planned/shipped/declined)">
          <textarea value={resp} onChange={(e) => setResp(e.target.value)} rows={3} className={`${FIELD} !h-auto py-2`} />
        </Field>
        <Field label="Internal note">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className={`${FIELD} !h-auto py-2`} />
        </Field>
        {err && <p role="alert" className="text-[13px] font-medium text-[color:var(--adm-danger)]">{err}</p>}
        <div>
          <p className="mb-2 text-[12px] adm-t3">Save and mark as</p>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map((s) => (
              <Btn key={s} size="sm" variant={s === item.status ? 'primary' : 'outline'} disabled={!!busy} onClick={() => save(s)}>{busy === s ? 'Saving…' : cap(s)}</Btn>
            ))}
          </div>
        </div>
      </Card>
    </>
  );
}

export default function AdminFeedback() {
  const [items, setItems] = useState([]);
  const [counts, setCounts] = useState({});
  const [filter, setFilter] = useState('');
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    setLoading(true); setFailed(false);
    try {
      const { data } = await adminListFeedback(filter ? { status: filter } : {});
      const list = data.feedback || [];
      setItems(list);
      // The full list gives every tab's number; a filtered one gives only its own.
      setCounts((c) => (filter ? { ...c, [filter]: list.length } : Object.fromEntries([['', list.length], ...STATUSES.map((s) => [s, list.filter((f) => f.status === s).length])])));
    } catch (e) { toast.error('Could not load feedback'); setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [filter]);

  // A saved item leaves one tab for another. Tabs we have no number for stay blank.
  const move = (from, to) => setCounts((c) => (c[from] == null || c[to] == null || from === to ? c : { ...c, [from]: c[from] - 1, [to]: c[to] + 1 }));

  const openRow = (f) => openDetail({
    title: f.subject || cap(f.type || 'feedback'), subtitle: [f.profiles?.name, f.profiles?.email].filter(Boolean).join(' · '), icon: 'chat',
    badge: cap(f.status), badgeTone: STATUS_TONE[f.status],
    fields: [
      { label: 'Host', value: f.profiles?.name || '—' },
      { label: 'Type', value: f.type || '—' },
      { label: 'Area', value: f.area || '—' },
      ...(f.source ? [{ label: 'Sent from', value: f.source }] : []),
      { label: 'Sent on', value: fmt(f.created_at) || '—' },
    ],
    content: <div className="space-y-4"><Triage item={f} onSaved={(to) => { move(f.status, to); load(); }} /></div>,
    actions: f.vendor_id ? [{ label: 'Open host', to: `/admin/host360/${f.vendor_id}`, variant: 'outline' }] : [],
  });

  const word = q.trim().toLowerCase();
  const areas = [...new Set(items.map((f) => f.area).filter(Boolean))].sort();
  const found = items.filter((f) => (!area || f.area === area)
    && (!word || [f.profiles?.name, f.profiles?.email, f.subject, f.body].some((t) => String(t || '').toLowerCase().includes(word))));
  const { rows, pager } = usePaged(found, 10, `${filter}|${area}|${q}`);

  return (
    <div className="space-y-5">
      <PageHeader title="Host Feedback" subtitle="Ideas, requests and problems hosts sent from their dashboard." />

      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search host feedback" className="w-full sm:w-64" />
        <Tabs label="Status" value={filter} onChange={(s) => { setFilter(s); setArea(''); }}
          options={[['', 'All', counts['']], ...STATUSES.map((s) => [s, cap(s), counts[s]])]} />
        {(areas.length > 1 || area) && (
          <MeetDropdown size="sm" ariaLabel="Filter by area" value={area} onChange={setArea} placeholder="All areas"
            options={[{ value: '', label: 'All areas' }, ...areas.map((a) => ({ value: a, label: a }))]} />
        )}
      </FilterBar>

      {loading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">Loading…</span>
          {[0, 1, 2, 3, 4].map((i) => (
            <Card key={i} className="flex items-center justify-between gap-4 !p-4">
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3.5 w-3/4" /></div><Skeleton className="h-8 w-20" />
            </Card>
          ))}
        </div>
      ) : failed ? <LoadError onRetry={load}>Could not load the feedback.</LoadError>
        : found.length === 0 ? (
          <AdminEmptyState icon={IC.chat} title="No feedback."
            description={items.length ? 'Nothing matches. Try another word or area.' : filter ? `Nothing is marked ${filter} right now.` : 'New feedback sent from the host dashboard will appear here.'} />
        ) : (
          <div className="space-y-3">
            {rows.map((f) => (
              <button key={f.id} type="button" onClick={() => openRow(f)}
                className="adm-card adm-focus flex w-full flex-wrap items-center justify-between gap-3 rounded-md p-4 text-left transition-colors hover:bg-[var(--adm-card-hover)]">
                <span className="block min-w-0 flex-1 basis-60">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-bold adm-t1">{f.profiles?.name || '—'}</span>
                    <Badge tone="neutral">{f.type}{f.area ? ` · ${f.area}` : ''}</Badge>
                    <span className="text-[12px] adm-t3">{fmt(f.created_at)}</span>
                  </span>
                  <span className="mt-1.5 block text-[13px] adm-t2 line-clamp-2">{f.subject || f.body}</span>
                </span>
                <span className="flex items-center gap-3">
                  <Badge tone={STATUS_TONE[f.status]}>{cap(f.status)}</Badge>
                  <span className="text-[13px] font-semibold text-maroon">Triage</span>
                </span>
              </button>
            ))}
            <div className="adm-card overflow-hidden rounded-md [&>div]:border-t-0"><Pager {...pager} noun="messages" /></div>
          </div>
        )}
    </div>
  );
}
