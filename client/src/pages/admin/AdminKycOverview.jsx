import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, StatRow, Table, Btn, Badge, TableSkeleton, openDetail } from '../../components/admin/ui';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { adminKycStats, adminListKyc } from '../../services/api';
import { KycDetail, KycTabs } from './AdminKYC';

const TONE = { pending: 'warn', approved: 'ok', rejected: 'danger' };
const LABEL = { pending: 'Pending', approved: 'Verified', rejected: 'Rejected' };
const SEEN_KEY = 'kyc_admin_seen';

const fmtDur = (ms) => {
  if (ms == null) return '—';
  const m = Math.floor(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return `${d}d ${h % 24}h`;
  if (h > 0) return `${h}h ${m % 60}m`;
  return `${m}m`;
};
const fmtAgo = (iso) => {
  if (!iso) return '';
  const s = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  if (d > 0) return `${d}d ago`;
  if (h > 0) return `${h}h ago`;
  return `${m}m ago`;
};

export default function AdminKycOverview() {
  const [stats, setStats] = useState(null);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);
  const [bellOpen, setBellOpen] = useState(false);
  const [seenAt, setSeenAt] = useState(() => Number(localStorage.getItem(SEEN_KEY) || 0));

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      adminKycStats().then((r) => r.data).catch(() => null),
      adminListKyc('pending').then((r) => r.data).catch(() => null),
    ]).then(([s, p]) => { setStats(s); setPending(p); }) // null = did not load
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const c = stats?.counts || {};
  const t = stats?.throughput || {};

  // In-page notification feed: pending arrivals + recent decisions, newest first.
  const events = useMemo(() => {
    const fromPending = (pending || []).map((r) => ({ id: r.id, full_name: r.full_name, status: 'pending', at: r.created_at, kind: 'New submission' }));
    const fromRecent = (stats?.recent || []).map((r) => ({ id: r.id, full_name: r.full_name, status: r.status, at: r.reviewed_at, kind: r.status === 'approved' ? 'Verified' : 'Rejected' }));
    return [...fromPending, ...fromRecent].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12);
  }, [pending, stats]);
  const unread = events.filter((e) => new Date(e.at).getTime() > seenAt).length;

  const openBell = () => {
    setBellOpen((v) => !v);
    if (!bellOpen) { const now = Date.now(); localStorage.setItem(SEEN_KEY, String(now)); setSeenAt(now); }
  };

  const queue = useMemo(
    () => [...(pending || [])].sort((a, b) => new Date(a.created_at) - new Date(b.created_at)),
    [pending]
  );

  const num = (v) => (stats ? v ?? 0 : '—');
  const share = (n) => (stats && c.total ? `${Math.round(((n || 0) / c.total) * 100)}% of all submissions` : undefined);
  const decided = (c.approved || 0) + (c.rejected || 0);
  const panel = (extra) => () => openDetail({
    subtitle: 'Identity checks', icon: 'shieldOk',
    share: { title: 'All submissions', items: [{ label: 'Pending', value: c.pending || 0 }, { label: 'Verified', value: c.approved || 0 }, { label: 'Rejected', value: c.rejected || 0 }] },
    fields: [
      { label: 'Average time to decide', value: fmtDur(t.avgDecisionMs) },
      { label: 'Oldest one waiting', value: c.pending ? fmtDur(t.oldestPendingAgeMs) : 'None waiting' },
      { label: 'Approval rate', value: t.approvalRate == null ? '—' : `${t.approvalRate}%` },
      { label: 'Decided today', value: t.todayDecisions ?? 0 },
    ],
    ...extra,
  });
  const on = (extra) => (stats ? panel(extra) : undefined);
  const cards = [
    { label: 'Pending', value: num(c.pending), sub: stats ? (c.pending ? 'Waiting for a decision' : 'Queue is clear') : undefined, icon: 'clock', iconColor: 'amber', info: 'Hosts who sent their documents and are waiting for us.',
      onClick: on({ title: 'Pending', value: c.pending || 0, caption: 'Waiting', actions: [{ label: 'Open the pending list', to: '/admin/kyc/pending' }] }) },
    { label: 'Verified', value: num(c.approved), sub: share(c.approved), icon: 'checkCircle', iconColor: 'green', info: 'Submissions we approved.',
      onClick: on({ title: 'Verified', value: c.approved || 0, caption: 'Approved', actions: [{ label: 'Open the verified list', to: '/admin/kyc/approved' }] }) },
    { label: 'Rejected', value: num(c.rejected), sub: share(c.rejected), icon: 'xCircle', iconColor: 'red', info: 'Submissions we turned down, with a reason.',
      onClick: on({ title: 'Rejected', value: c.rejected || 0, caption: 'Turned down', actions: [{ label: 'Open the rejected list', to: '/admin/kyc/rejected' }] }) },
    { label: 'Total', value: num(c.total), sub: stats ? `${decided} reviewed` : undefined, icon: 'users', iconColor: 'gray', info: 'Every submission, in any state.',
      onClick: on({ title: 'All submissions', value: c.total || 0, caption: 'Submissions', actions: [{ label: 'Open the pending list', to: '/admin/kyc/pending' }] }) },
    { label: 'Avg time to decision', value: stats ? fmtDur(t.avgDecisionMs) : '—', sub: 'From sent to decided', icon: 'clock', info: 'The average time between a host sending documents and our decision.' },
    { label: 'Oldest pending', value: stats ? (c.pending ? fmtDur(t.oldestPendingAgeMs) : 'None') : '—', sub: 'Longest wait right now', icon: 'inbox', iconColor: 'amber', info: 'How long the oldest undecided submission has waited.' },
    { label: 'Approval rate', value: t.approvalRate == null ? '—' : `${t.approvalRate}%`, sub: stats ? `${c.approved || 0} of ${decided} approved` : undefined, icon: 'badgeCheck', iconColor: 'green', info: 'Approved submissions out of all decided ones.' },
    { label: 'Decisions today', value: num(t.todayDecisions), sub: 'Approved or rejected', icon: 'list', iconColor: 'gray', info: 'Submissions decided since midnight, server time.' },
  ];

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="KYC Operations"
          subtitle="Identity verification command centre"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <KycTabs value="overview" counts={stats?.counts} />
              <div className="relative">
                <Btn variant="outline" size="sm" icon="bell" onClick={openBell} aria-expanded={bellOpen}>
                  Notifications{unread > 0 && <span className="rounded-full bg-maroon px-1.5 text-[12px] text-white">{unread}</span>}
                </Btn>
                {bellOpen && (
                  <div className="adm-card absolute left-0 z-40 mt-2 max-h-96 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-md p-2 shadow-lg sm:left-auto sm:right-0">
                    {events.length === 0 ? (
                      <p className="p-4 text-center text-[13px] adm-t3">No KYC activity yet.</p>
                    ) : events.map((e, i) => (
                      <button key={e.id + i} onClick={() => { setOpenId(e.id); setBellOpen(false); }}
                        className="adm-hoverable flex w-full items-center gap-2 rounded-sm px-3 py-2 text-left">
                        <Badge tone={TONE[e.status]}>{e.kind}</Badge>
                        <span className="flex-1 truncate text-[13px] adm-t2">{e.full_name || '—'}</span>
                        <span className="text-[12px] adm-t3">{fmtAgo(e.at)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          }
        />
        {!loading && (!stats || !pending) && (
          <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
            {stats ? 'The pending submissions' : pending ? 'The KYC totals' : 'The KYC details'} did not load. <Btn size="sm" variant="outline" onClick={load}>Try again</Btn>
          </p>
        )}

        <StatRow className="!mb-0" loading={loading} cards={cards} />

        <div className="grid items-start gap-5 lg:grid-cols-2">
          {/* Action queue — oldest pending first */}
          <section className="min-w-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="!mb-0 flex items-center gap-2 text-base leading-6 font-bold adm-t1"><Ic d={IC.list} size={16} className="text-maroon" />Action queue</h2>
              <Link to="/admin/kyc/pending" className="inline-flex items-center gap-1 text-[13px] font-semibold text-maroon hover:underline">View all<Ic d={IC.arrow} size={13} /></Link>
            </div>
            {loading ? <TableSkeleton rows={5} cols={3} /> : pending && (
              <Table
                columns={[
                  { key: 'full_name', label: 'Host', render: (r) => <span className="font-semibold adm-t1">{r.full_name || '—'}</span> },
                  { key: 'created_at', label: 'Sent', className: 'whitespace-nowrap', render: (r) => fmtAgo(r.created_at) },
                  { key: 'act', label: <span className="sr-only">Review</span>, className: 'text-right', render: (r) => <Btn size="sm" onClick={(e) => { e.stopPropagation(); setOpenId(r.id); }}>Review</Btn> },
                ]}
                rows={queue.slice(0, 6)}
                rowKey={(r) => r.id}
                onRowClick={(r) => setOpenId(r.id)}
                empty={<p className="p-10 text-center text-[13px] adm-t3">The queue is clear. Nobody is waiting.</p>}
              />
            )}
          </section>

          <section className="min-w-0">
            <h2 className="!mb-3 flex items-center gap-2 text-base leading-6 font-bold adm-t1"><Ic d={IC.clock} size={16} className="text-maroon" />Recent activity</h2>
            {loading ? <TableSkeleton rows={5} cols={3} /> : stats && (
              <Table
                columns={[
                  { key: 'full_name', label: 'Host', render: (r) => <span className="font-semibold adm-t1">{r.full_name || '—'}</span> },
                  { key: 'status', label: 'Result', render: (r) => <Badge tone={TONE[r.status]}>{LABEL[r.status]}</Badge> },
                  { key: 'reviewed_at', label: 'When', className: 'text-right whitespace-nowrap', render: (r) => fmtAgo(r.reviewed_at) },
                ]}
                rows={stats.recent || []}
                rowKey={(r) => r.id}
                onRowClick={(r) => setOpenId(r.id)}
                empty={<p className="p-10 text-center text-[13px] adm-t3">No decisions yet.</p>}
              />
            )}
          </section>
        </div>
      </div>

      {openId && <KycDetail id={openId} onClose={() => setOpenId(null)} onDecided={() => { setOpenId(null); load(); }} />}
    </>
  );
}
