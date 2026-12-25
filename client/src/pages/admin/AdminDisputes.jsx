import { useState, useEffect, useCallback } from 'react';
import { adminGetDisputes, adminResolveDispute, adminReverseBookingPayout } from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Btn, Badge, Table, TableSkeleton, StatRow, Tabs, FilterBar, SearchBox, Pager, usePaged, openDetail } from '../../components/admin/ui';
import { exportCsv } from '../../components/admin/exportCsv';
import { LoadError, Empty } from './pageBits';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmt = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const RAISED_BY = { guest: 'guest', admin: 'our team', razorpay: 'Razorpay' };
const XFER_TONE = { reversed: 'danger', processed: 'ok', pending: 'warn', failed: 'danger' };
const guestOf = (d) => d.bookings?.guest_name || d.bookings?.guest_email || '—';
const refOf = (d) => (d.bookings?.id ? `#${String(d.bookings.id).slice(0, 8).toUpperCase()}` : '—');
const canReverse = (b) => b?.razorpay_transfer_id && b.transfer_status !== 'reversed';

// Totals over every dispute. Two disputes on one booking share one payout, so it counts once.
export const disputeTotals = (all) => {
  const open = all.filter((d) => d.status === 'open');
  const atStake = new Map(open.filter((d) => canReverse(d.bookings)).map((d) => [d.bookings.id, Number(d.bookings.vendor_amount) || 0]));
  const by = (k) => open.filter((d) => d.raised_by === k).length;
  return {
    open: open.length, resolved: all.length - open.length,
    payouts: [...atStake.values()].reduce((a, n) => a + n, 0), payoutCount: atStake.size,
    guest: by('guest'), admin: by('admin'), razorpay: by('razorpay'),
  };
};

const cardsFor = (t) => {
  const v = (n) => (t ? n(t) : '—');
  const raisedBy = t && { title: 'Who raised the open ones', items: [
    { label: 'Guest', value: t.guest }, { label: 'Our team', value: t.admin }, { label: 'Razorpay', value: t.razorpay }] };
  return [
    { label: 'Open Disputes', value: v((x) => x.open), sub: 'waiting for a decision', icon: 'alert', iconColor: t?.open ? 'amber' : undefined,
      info: 'Reports from guests, holds by our team and Razorpay disputes that nobody has resolved yet.', share: raisedBy },
    { label: 'Payouts in Dispute', value: v((x) => inr(x.payouts)), sub: 'can still be taken back', icon: 'wallet',
      info: 'Host payouts on bookings with an open dispute, where a transfer was made and has not been reversed.',
      fields: t && [{ label: 'Bookings', value: t.payoutCount }, { label: 'Host payouts', value: inr(t.payouts) }] },
    { label: 'Resolved', value: v((x) => x.resolved), sub: 'all time', icon: 'checkCircle', iconColor: 'green',
      info: 'Every dispute our team has closed with a note.',
      share: t && { title: 'All disputes', items: [{ label: 'Resolved', value: t.resolved }, { label: 'Open', value: t.open }] } },
    { label: 'Raised by Razorpay', value: v((x) => x.razorpay), sub: 'open card or bank disputes', icon: 'shieldOk', iconColor: t?.razorpay ? 'red' : undefined,
      info: 'Open disputes that came from Razorpay, usually because the guest asked their bank for the money back.', share: raisedBy },
  ].map(({ share, fields, ...c }) => ({
    ...c,
    onClick: t ? () => openDetail({ title: c.label, subtitle: 'Disputes', icon: c.icon, value: c.value, caption: c.sub, description: c.info, share, fields }) : undefined,
  }));
};

const CSV = [
  ['Booking', refOf], ['Service', (d) => d.bookings?.services?.title], ['Guest', guestOf], ['Raised by', (d) => d.raised_by], ['Reason', (d) => d.reason],
  ['Host payout', (d) => Number(d.bookings?.vendor_amount || 0)], ['Payout status', (d) => d.bookings?.transfer_status], ['Status', (d) => d.status],
  ['Resolution', (d) => d.resolution], ['Raised on', (d) => fmt(d.created_at)],
];

const AdminDisputes = () => {
  const [tab, setTab] = useState('open');
  const [rows, setRows] = useState([]);
  const [totals, setTotals] = useState(undefined); // undefined = loading, null = did not load
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(null);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try { const { data } = await adminGetDisputes(tab); setRows(data || []); }
    catch { toast.error('Failed to load disputes'); setFailed(true); }
    finally { setLoading(false); }
  }, [tab]);
  useEffect(() => { load(); }, [load]);

  // The number cards count every dispute, whichever tab is open.
  const loadTotals = useCallback(() => {
    adminGetDisputes('all').then(({ data }) => setTotals(disputeTotals(data || []))).catch(() => setTotals(null));
  }, []);
  useEffect(() => { loadTotals(); }, [loadTotals]);

  const resolve = async (id) => {
    const resolution = window.prompt('Resolution note (what did you decide?)');
    if (!resolution) return;
    setBusy(id);
    try { await adminResolveDispute(id, resolution); toast.success('Resolved'); load(); loadTotals(); }
    catch (e) { toast.error(e?.response?.data?.message || 'Failed'); }
    finally { setBusy(null); }
  };

  const reversePayout = async (bookingId) => {
    const reason = window.prompt('Reverse the host payout — reason?');
    if (reason == null) return;
    setBusy(bookingId);
    try { await adminReverseBookingPayout(bookingId, reason); toast.success('Payout reversed'); load(); loadTotals(); }
    catch (e) { toast.error(e?.response?.data?.message || 'Failed'); }
    finally { setBusy(null); }
  };

  const openDispute = (d) => {
    const b = d.bookings || {};
    openDetail({
      title: b.services?.title || 'Booking', subtitle: `Booking ${refOf(d)}`, icon: 'alert',
      badge: d.status === 'open' ? 'Open' : 'Resolved', badgeTone: d.status === 'open' ? 'warn' : 'ok',
      value: inr(b.vendor_amount), caption: 'Host payout', description: d.reason,
      fields: [
        { label: 'Raised by', value: <span className="capitalize">{d.raised_by}</span> },
        { label: 'Raised on', value: fmt(d.created_at) },
        { label: 'Guest', value: b.guest_name || '—' },
        { label: 'Guest email', value: b.guest_email || '—' },
        { label: 'Session', value: fmt(b.scheduled_at) },
        ...(b.customer_total == null ? [] : [{ label: 'Guest paid', value: inr(b.customer_total) }]),
        { label: 'Payout status', value: b.transfer_status || '—' },
        ...(d.resolution ? [{ label: 'Resolution', value: d.resolution }, { label: 'Resolved on', value: fmt(d.resolved_at) }] : []),
      ],
      actions: [
        ...(b.host_id ? [{ label: 'Open host', to: `/admin/host360/${b.host_id}` }] : []),
        ...(canReverse(b) ? [{ label: 'Reverse payout', variant: 'outline', onClick: () => reversePayout(b.id) }] : []),
        ...(d.status === 'open' ? [{ label: 'Resolve', onClick: () => resolve(d.id) }] : []),
      ],
    });
  };

  const word = q.trim().toLowerCase();
  const found = rows.filter((d) => !word || [refOf(d), d.bookings?.services?.title, d.bookings?.guest_name, d.bookings?.guest_email, d.reason].some((t) => String(t || '').toLowerCase().includes(word)));
  const { rows: shown, pager } = usePaged(found, 10, `${tab}|${q}`);

  const columns = [
    { key: 'booking', label: 'Booking', render: (d) => (
      <div className="min-w-[160px]">
        <p className="font-semibold adm-t1">{d.bookings?.services?.title || 'Booking'}</p>
        <p className="text-[12px] adm-t3">{refOf(d)} · Guest {guestOf(d)}</p>
      </div>
    ) },
    { key: 'reason', label: 'Reason', render: (d) => (
      <div className="min-w-[180px] max-w-md">
        <p className="line-clamp-2">{d.reason || '—'}</p>
        {d.resolution && <p className="mt-0.5 line-clamp-1 text-[12px] text-[color:var(--adm-ok)]">Resolution: {d.resolution}</p>}
      </div>
    ) },
    { key: 'amount', label: 'Host payout', className: 'text-right', render: (d) => (
      <div className="whitespace-nowrap">
        <p className="font-semibold tabular-nums adm-t1">{inr(d.bookings?.vendor_amount)}</p>
        {d.bookings?.transfer_status && <Badge tone={XFER_TONE[d.bookings.transfer_status] || 'warn'}>{d.bookings.transfer_status}</Badge>}
      </div>
    ) },
    { key: 'status', label: 'Status', render: (d) => (
      <div className="flex flex-col items-start gap-1">
        <Badge tone={d.status === 'open' ? 'warn' : 'ok'}><span className="capitalize">{d.status}</span></Badge>
        <span className={`whitespace-nowrap text-[12px] ${d.raised_by === 'razorpay' ? 'font-semibold text-[color:var(--adm-danger)]' : 'adm-t3'}`}>by {RAISED_BY[d.raised_by] || d.raised_by}</span>
      </div>
    ) },
    { key: 'created_at', label: 'Date', className: 'whitespace-nowrap', render: (d) => fmt(d.created_at) },
    { key: 'actions', label: '', className: 'text-right', render: (d) => (
      <div className="flex justify-end gap-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
        {canReverse(d.bookings) && <Btn size="sm" variant="outline" disabled={busy === d.bookings.id} onClick={() => reversePayout(d.bookings.id)}>Reverse payout</Btn>}
        {d.status === 'open' && <Btn size="sm" disabled={busy === d.id} onClick={() => resolve(d.id)}>Resolve</Btn>}
      </div>
    ) },
  ];

  const tabs = [['open', 'Open', totals?.open], ['resolved', 'Resolved', totals?.resolved], ['all', 'All', totals ? totals.open + totals.resolved : undefined]];

  return (
    <div className="space-y-5">
      <PageHeader title="Disputes" subtitle="Review reported bookings, hold host payouts, and resolve."
        actions={<Btn size="sm" variant="outline" icon="download" disabled={loading || !found.length} onClick={() => exportCsv(`disputes-${tab}.csv`, CSV, found)}>Export CSV</Btn>} />

      {totals === null && <LoadError onRetry={() => { setTotals(undefined); loadTotals(); }}>The totals did not load. The list below still works.</LoadError>}
      <StatRow cards={cardsFor(totals)} loading={totals === undefined} />

      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search booking, guest or reason" className="w-full sm:w-72" />
        <Tabs label="Status" options={tabs} value={tab} onChange={setTab} />
      </FilterBar>

      {loading ? <TableSkeleton rows={5} cols={5} />
        : failed ? <LoadError onRetry={load}>Could not load the disputes.</LoadError>
          : <Table columns={columns} rows={shown} rowKey={(d) => d.id} onRowClick={openDispute} footer={<Pager {...pager} noun="disputes" />}
              empty={<Empty>{rows.length ? 'No dispute matches your search.' : `No ${tab === 'all' ? '' : `${tab} `}disputes. Reported bookings, admin holds, and Razorpay disputes appear here.`}</Empty>} />}
    </div>
  );
};

export default AdminDisputes;
