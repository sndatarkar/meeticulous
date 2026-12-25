// Escalations — conversations Bolt handed to a human. List + shared detail
// (EscalationDetail). The unified Support inbox reuses the same detail component.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminListEscalations } from '../../../services/api';
import { Badge, Table, TableSkeleton, Pager, Tabs, FilterBar, SearchBox, usePaged } from '../../../components/admin/ui';
import EscalationDetail from './EscalationDetail';
import { LoadError, Empty } from '../pageBits';
import { fmtDate, hit } from './boltBits';

const STATUS_TONE = { open: 'warn', replied: 'ok', closed: 'neutral' };
const STATUSES = [['open', 'Open'], ['replied', 'Replied'], ['closed', 'Closed'], ['all', 'All']];
const whoOf = (e) => (e.logged_in ? (e.is_host ? 'Host' : 'Guest') : 'Anon');

const COLUMNS = [
  { key: 'reference', label: 'Reference', render: (e) => <span className="font-semibold adm-t1 whitespace-nowrap">{e.reference}</span> },
  { key: 'summary', label: 'What they need', render: (e) => (
    <div className="min-w-[220px] max-w-xl">
      <p className="font-medium adm-t1">{e.summary || '—'}</p>
      <p className="mt-0.5 text-[12px] adm-t3">{e.contact_channel || '—'} · {e.email || e.phone || 'no contact'}</p>
    </div>
  ) },
  { key: 'who', label: 'Who', render: (e) => (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">{whoOf(e)}{e.contact_verified && <Badge tone="ok">Verified</Badge>}</span>
  ) },
  { key: 'rating', label: 'Rating', render: (e) => (e.rating ? `${e.rating}/5` : '—') },
  { key: 'status', label: 'Status', render: (e) => <Badge tone={STATUS_TONE[e.status] || 'neutral'}><span className="capitalize">{e.status}</span></Badge> },
  { key: 'created_at', label: 'Date', className: 'whitespace-nowrap', render: (e) => fmtDate(e.created_at) },
];

export default function EscalationsPage() {
  const [escStatus, setEscStatus] = useState('open');
  const [escs, setEscs] = useState([]);
  const [selId, setSelId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');

  const load = async () => {
    setLoading(true); setFailed(false);
    try { const { data } = await adminListEscalations({ status: escStatus }); setEscs(data.escalations || []); }
    catch { toast.error('Could not load escalations'); setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [escStatus]);

  const { rows, pager } = usePaged(escs.filter((e) => hit(q, e.reference, e.summary, e.email, e.phone, e.name)), 10, `${escStatus}|${q}`);

  if (selId) return <EscalationDetail id={selId} onBack={() => setSelId(null)} onChanged={load} />;

  return (
    <>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search reference, need or contact" className="w-full sm:w-72" />
        <Tabs label="Escalation status" options={STATUSES} value={escStatus} onChange={setEscStatus} />
      </FilterBar>
      {loading ? <TableSkeleton rows={6} cols={6} />
        : failed ? <LoadError onRetry={load}>Could not load the escalations.</LoadError>
          : <Table columns={COLUMNS} rows={rows} rowKey={(e) => e.id} onRowClick={(e) => setSelId(e.id)} footer={<Pager {...pager} noun="escalations" />}
              empty={<Empty>{escs.length ? 'No escalation matches your search.' : escStatus === 'open' ? 'No escalations — Tithi is handling everything.' : 'No escalations with this status.'}</Empty>} />}
    </>
  );
}
