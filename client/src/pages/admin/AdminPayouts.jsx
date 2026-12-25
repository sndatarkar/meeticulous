import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { adminGetPayouts, adminApprovePayout, adminRejectPayout, adminMarkPayoutPaid, adminReleasePayoutRoute, adminGetPayoutClearing, adminRunPayoutReconcile } from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Btn, Badge, StatRow, Tabs, FilterBar, Table, TableSkeleton, Pager, usePaged, openDetail } from '../../components/admin/ui';
import { Empty, FIELD, LoadError } from './pageBits';
import { toastError } from '../../utils/toastError';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmt = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const STATUS_TONE = {
  pending: 'warn',
  approved: 'info',
  paid: 'ok',
  rejected: 'danger',
};
// 'clearing' is a read-only view of funds not yet in the payout queue (maturing
// or below the withdrawal minimum) — it is not a payout_requests status.
const TABS = ['all', 'pending', 'approved', 'paid', 'rejected', 'clearing'];
const cap = (t) => t[0].toUpperCase() + t.slice(1);
const total = (list, key) => list.reduce((t, r) => t + (Number(r[key]) || 0), 0);
const many = (n, one) => `${n.toLocaleString('en-IN')} ${one}${n === 1 ? '' : 's'}`;

const Host = ({ row }) => (
  <>
    <span className="block font-semibold adm-t1">{row?.name || '—'}</span>
    {row?.username && <span className="block text-[12px] adm-t3">@{row.username}</span>}
  </>
);

const payoutPanel = (r) => ({
  title: r.profiles?.name || 'Payout request', subtitle: r.profiles?.username ? `@${r.profiles.username}` : 'Payout request', icon: 'payout',
  badge: cap(r.status), badgeTone: STATUS_TONE[r.status] || 'warn', value: inr(r.amount), caption: `Requested ${fmt(r.created_at)}`,
  fields: [
    { label: 'Email', value: r.profiles?.email || '—' },
    ...(r.notes ? [{ label: 'For', value: r.notes }] : []),
    { label: 'Requested', value: fmt(r.created_at) },
    ...(r.approved_at ? [{ label: 'Approved', value: fmt(r.approved_at) }] : []),
    { label: 'Payment reference', value: r.payment_reference || '—' },
    ...(r.transfer_status ? [{ label: 'Route transfer', value: r.transfer_status }] : []),
    ...(r.admin_note ? [{ label: 'Note', value: r.admin_note }] : []),
    { label: 'Request ID', value: r.id },
  ],
  actions: r.host_id ? [{ label: 'Open Host 360', to: `/admin/host360/${r.host_id}` }] : [],
});

const clearingPanel = (h, threshold) => ({
  title: h.name || 'Host', subtitle: h.username ? `@${h.username}` : 'Funds in clearing', icon: 'clock',
  badge: h.eligible ? 'Eligible' : `Below ${inr(threshold)}`, badgeTone: h.eligible ? 'ok' : 'warn', value: inr(h.available), caption: 'Available',
  fields: [{ label: 'In Clearing', value: inr(h.clearing) }, { label: 'Pending Completion', value: inr(h.pendingCompletion) }, { label: 'Available', value: inr(h.available) }],
  notes: [`Payouts are automatic. Available is money with no transfer yet (minimum ${inr(threshold)}).`],
  actions: [{ label: 'Open Host 360', to: `/admin/host360/${h.host_id}` }],
});

const Modal = ({ title, label, placeholder, confirmText, onClose, onConfirm }) => {
  const [val, setVal] = useState('');
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative adm-card w-full max-w-sm rounded-md p-5">
        <h3 className="text-sm font-bold adm-t1 mb-3">{title}</h3>
        <label className="block mb-3">
          <span className="text-[12px] adm-t3">{label}</span>
          <input autoFocus value={val} onChange={e => setVal(e.target.value)} placeholder={placeholder}
            className={`${FIELD} mt-1.5`} />
        </label>
        <div className="flex justify-end gap-2">
          <Btn variant="ghost" size="sm" onClick={onClose}>Cancel</Btn>
          <Btn size="sm" disabled={!val.trim()} onClick={() => onConfirm(val.trim())}>{confirmText}</Btn>
        </div>
      </div>
    </div>
  );
};

const AdminPayouts = () => {
  // Deep-link support: ops dashboard "Pending payouts" card links with ?status=pending.
  const [searchParams] = useSearchParams();
  const initTab = TABS.includes(searchParams.get('status')) ? searchParams.get('status') : 'pending';
  const [tab, setTab] = useState(initTab);
  const [rows, setRows] = useState([]);
  const [clearing, setClearing] = useState({ threshold: 1, hosts: [] });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [summary, setSummary] = useState(null); // { all, hosts }: null inside = that read failed
  const [modal, setModal] = useState(null); // { kind: 'reject'|'pay', id }
  const [reconciling, setReconciling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      if (tab === 'clearing') {
        const { data } = await adminGetPayoutClearing();
        setClearing(data || { threshold: 1, hosts: [] });
      } else {
        const { data } = await adminGetPayouts(tab);
        setRows(data || []);
      }
    }
    catch { toast.error('Failed to load payouts'); setFailed(true); }
    finally { setLoading(false); }
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  // The cards and tab counts cover every request, whichever tab is open.
  const loadSummary = useCallback(async () => {
    const [all, hosts] = await Promise.allSettled([
      Promise.resolve().then(() => adminGetPayouts('all')),
      Promise.resolve().then(() => adminGetPayoutClearing()),
    ]);
    setSummary({ all: all.status === 'fulfilled' ? all.value.data || [] : null, hosts: hosts.status === 'fulfilled' ? hosts.value.data?.hosts || [] : null });
  }, []);
  useEffect(() => { loadSummary(); }, [loadSummary]);

  const act = async (fn, id, ...args) => {
    try { await fn(id, ...args); toast.success('Done'); load(); loadSummary(); }
    catch (e) { toastError(e, 'Action failed'); }
  };

  // Force a payout-reconciler run now — the cron is every 15 min and pauses when
  // free-tier Render sleeps, so this lets an admin sync/settle without waiting.
  const runReconcile = async () => {
    setReconciling(true);
    try {
      const { data } = await adminRunPayoutReconcile();
      if (data?.skipped === 'off') toast('Reconciler is off (set mode to observe/live).');
      else toast.success(`Reconcile (${data.mode}): created ${data.created || 0}, finalized ${data.finalized || 0}, released ${data.released || 0}`);
      load(); loadSummary();
    } catch (e) { toastError(e, 'Reconcile failed'); }
    finally { setReconciling(false); }
  };

  const of = (status) => (summary?.all ? summary.all.filter((r) => r.status === status) : null);
  const hosts = summary?.hosts;
  const requestCard = (status, card) => {
    const list = of(status);
    return {
      ...card, value: list ? inr(total(list, 'amount')) : '—', sub: list ? many(list.length, 'request') : undefined,
      onClick: list ? () => openDetail({
        title: card.label, subtitle: 'Payout requests', icon: card.icon, value: inr(total(list, 'amount')), caption: many(list.length, 'request'), description: card.info,
        fields: list.slice(0, 10).map((r) => ({ label: `${r.profiles?.name || r.profiles?.username || 'Host'} · ${fmt(r.created_at)}`, value: inr(r.amount) })),
        notes: list.length > 10 ? ['Only the 10 newest requests are listed here.'] : [],
        actions: [{ label: `Show ${status} requests`, onClick: () => setTab(status) }],
      }) : undefined,
    };
  };
  const cards = [
    requestCard('pending', { label: 'Pending Requests', icon: 'clock', iconColor: 'amber', info: 'Payouts that nobody has approved or rejected yet.' }),
    requestCard('approved', { label: 'Approved, Not Paid', icon: 'checkCircle', info: 'Approved requests that still have to be paid.' }),
    requestCard('paid', { label: 'Paid Requests', icon: 'payout', iconColor: 'green', info: 'Every payout request marked as paid so far.' }),
    {
      label: 'In Clearing', icon: 'wallet', value: hosts ? inr(total(hosts, 'clearing')) : '—',
      sub: hosts ? `${many(hosts.length, 'host')} · ${inr(total(hosts, 'pendingCompletion'))} pending completion` : undefined,
      info: 'Host money still inside the settlement window. It is not in the payout queue yet.',
      onClick: hosts ? () => openDetail({
        title: 'In Clearing', subtitle: 'Host funds not in the payout queue', icon: 'wallet', value: inr(total(hosts, 'clearing')), caption: many(hosts.length, 'host'),
        fields: [{ label: 'In Clearing', value: inr(total(hosts, 'clearing')) }, { label: 'Pending Completion', value: inr(total(hosts, 'pendingCompletion')) }, { label: 'Available', value: inr(total(hosts, 'available')) }],
        notes: ['These three move with time: a session is completed, the settlement window passes, then the money is available.', 'Hosts with only available money above the minimum are not in this list.'],
        actions: [{ label: 'Show hosts in clearing', onClick: () => setTab('clearing') }],
      }) : undefined,
    },
  ];
  const countOf = (t) => (t === 'clearing' ? hosts?.length : t === 'all' ? summary?.all?.length : of(t)?.length);

  const list = usePaged(rows, 10, tab);
  const clearingList = usePaged(clearing.hosts);
  const money = 'text-right tabular-nums whitespace-nowrap';
  const columns = [
    { key: 'host', label: 'Host', render: (r) => <><Host row={r.profiles} />{r.notes && <span className="block text-[12px] adm-t2">{r.notes}</span>}</> },
    { key: 'amount', label: 'Amount', className: money, render: (r) => <span className="font-bold adm-t1">{inr(r.amount)}</span> },
    { key: 'created_at', label: 'Requested', className: 'whitespace-nowrap tabular-nums', render: (r) => fmt(r.created_at) },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={STATUS_TONE[r.status] || 'warn'}>{cap(r.status)}</Badge> },
    { key: 'actions', label: 'Actions', className: 'text-right', render: (r) => (
      <div className="flex items-center justify-end gap-1.5" onClick={(e) => { if (e.target.closest('button')) e.stopPropagation(); }}>
        {r.status === 'pending' && (
          <>
            <Btn size="sm" onClick={() => act(adminApprovePayout, r.id)}>Approve</Btn>
            <Btn variant="outline" size="sm" onClick={() => setModal({ kind: 'reject', id: r.id })}>Reject</Btn>
          </>
        )}
        {r.status === 'approved' && (
          <>
            {r.notes !== 'Referral reward' && <Btn size="sm" onClick={() => act(adminReleasePayoutRoute, r.id)}>Pay via Route</Btn>}
            <Btn variant="outline" size="sm" onClick={() => setModal({ kind: 'pay', id: r.id })}>Mark Paid</Btn>
          </>
        )}
        {r.status === 'paid' && (
          <span className="font-mono text-[12px] adm-t3" title={r.transfer_status ? `Route transfer: ${r.transfer_status}` : undefined}>{r.payment_reference || '—'}</span>
        )}
        {r.status === 'rejected' && <span className="max-w-[200px] truncate text-[12px] adm-t3" title={r.admin_note}>{r.admin_note || '—'}</span>}
      </div>
    ) },
  ];
  const clearingColumns = [
    { key: 'host', label: 'Host', render: (h) => <Host row={h} /> },
    { key: 'clearing', label: 'In Clearing', className: money, render: (h) => <span className="font-medium text-[color:var(--adm-warn)]">{inr(h.clearing)}</span> },
    { key: 'pendingCompletion', label: 'Pending Completion', className: money, render: (h) => <span className="text-[color:var(--adm-info)]">{inr(h.pendingCompletion)}</span> },
    { key: 'available', label: 'Available', className: money, render: (h) => <span className="font-bold adm-t1">{inr(h.available)}</span> },
    { key: 'eligible', label: 'Eligibility', render: (h) => (h.eligible ? <Badge tone="ok">Eligible</Badge> : <Badge tone="warn">Below {inr(clearing.threshold)}</Badge>) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Payouts" subtitle="Booking and sale payouts are automatic. Referral rewards land here: approve, pay by bank transfer, then mark as paid."
        actions={(
          <Btn size="sm" icon="refresh" disabled={reconciling} onClick={runReconcile}
            title="Run the payout reconciler now (create/finalize transfers, sync bank-settlement status)">
            {reconciling ? 'Running…' : 'Run reconcile'}
          </Btn>
        )} />

      {summary && (!summary.all || !hosts) && <LoadError onRetry={loadSummary}>Some payout totals could not be loaded.</LoadError>}
      <StatRow cards={cards} loading={!summary} className="!mb-0" />

      <FilterBar className="!mb-0">
        <Tabs label="Payout status" value={tab} onChange={setTab} options={TABS.map((t) => [t, cap(t), countOf(t)])} />
      </FilterBar>

      {loading ? <TableSkeleton rows={5} cols={5} />
        : failed ? <LoadError onRetry={load}>Could not load this list.</LoadError>
          : tab === 'clearing' ? (
            <div>
              <p className="mb-3 text-[13px] leading-relaxed adm-t3">
                Funds owed to hosts that are <strong className="adm-t2">not yet in the payout queue</strong>.
                {' '}<span className="font-medium text-[color:var(--adm-warn)]">In Clearing</span> and
                {' '}<span className="font-medium text-[color:var(--adm-info)]">Pending Completion</span> mature over the settlement window (time-based).
                Payouts are automatic; <span className="font-medium text-[color:var(--adm-ok)]">Available</span> is money with no transfer yet
                {' '}(minimum {inr(clearing.threshold)}).
              </p>
              <Table columns={clearingColumns} rows={clearingList.rows} rowKey={(h) => h.host_id} onRowClick={(h) => openDetail(clearingPanel(h, clearing.threshold))}
                empty={<Empty>No host funds in clearing right now.</Empty>} footer={<Pager {...clearingList.pager} noun="hosts" />} />
            </div>
          ) : (
            <Table columns={columns} rows={list.rows} rowKey={(r) => r.id} onRowClick={(r) => openDetail(payoutPanel(r))}
              empty={<Empty>No {tab === 'all' ? '' : `${tab} `}payout requests.</Empty>} footer={<Pager {...list.pager} noun="requests" />} />
          )}

      {modal?.kind === 'reject' && (
        <Modal title="Reject payout request" label="Reason (shown to host)" placeholder="e.g. Bank details missing" confirmText="Reject"
          onClose={() => setModal(null)}
          onConfirm={(reason) => { setModal(null); act(adminRejectPayout, modal.id, reason); }} />
      )}
      {modal?.kind === 'pay' && (
        <Modal title="Mark payout as paid" label="Payment reference (UTR / txn id)" placeholder="e.g. UTR1234567890" confirmText="Mark Paid"
          onClose={() => setModal(null)}
          onConfirm={(ref) => { setModal(null); act(adminMarkPayoutPaid, modal.id, ref); }} />
      )}
    </div>
  );
};

export default AdminPayouts;
