import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { adminGetStats, adminGetBookings, adminGetUsers, adminOpsSummary, adminGetProviderPlanAnalytics, adminGetProviderOverview, adminGetRevenueTrend, adminGetRevenueBreakdown } from '../../services/api';
import Ic from '../../components/admin/Ic';
import { IC, sessionCan } from '../../components/admin/adminNav';
import AdminInsights from './AdminInsights';
import {
  PageHeader, Card, StatRow, GroupCard, Badge, Btn, Table, Tabs, SearchBox, Pager, usePaged,
  HistoryChart, useHistory, openDetail, TableSkeleton, ChartSkeleton, SkeletonRows, Skeleton,
} from '../../components/admin/ui';
import { totalOf, windowOf, todayIst, summarise } from '../../components/admin/ui/chartMath';
import { hostPanel, bookingPanel } from '../../components/admin/panels';
import { exportCsv } from '../../components/admin/exportCsv';
import { planLabel } from '../../utils/themeUtils';

// The host growth chart needs analytics.view; this page opens with professionals.view.
const canSeeAnalytics = () => { try { return sessionCan(JSON.parse(localStorage.getItem('bas_admin') || 'null'), 'analytics.view'); } catch { return false; } };

// Booking status → badge tone. Anything else (pending, no-show) stays a warning, as before.
const STATUS_TONE = { confirmed: 'ok', completed: 'info', cancelled: 'danger' };

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const int = (n) => (Number(n) || 0).toLocaleString('en-IN');
const shortDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

// Host plan → display label. normalizeSlug already collapses explorer/legacy to
// the free tier, so anything not creator/professional/supreme reads as Starter.
const planLabelOf = (p) => planLabel(p, 'Starter');

const OVERVIEW_SERIES = [
  { key: 'collections', label: 'Collected', unit: 'currency' },
  { key: 'revenue', label: 'Our revenue', unit: 'currency' },
  { key: 'bookings', label: 'Bookings', unit: 'count' },
];
const REVENUE_SERIES = [
  { key: 'gross', label: 'Gross', unit: 'currency' },
  { key: 'bookingFees', label: 'Booking fees', unit: 'currency' },
  { key: 'subscriptions', label: 'Plan payments', unit: 'currency' },
  { key: 'tax', label: 'GST', unit: 'currency' },
];
const HOST_SERIES = [
  { key: 'signups', label: 'New hosts' },
  { key: 'services', label: 'New services' },
  { key: 'firstPaid', label: 'First paid booking' },
];
const BOOKING_SERIES = [
  { key: 'total', label: 'All bookings' },
  { key: 'paid', label: 'Paid' },
  { key: 'other', label: 'Not paid or refunded' },
];
const QUEUE_SERIES = [
  { key: 'emails', label: 'Failed emails' },
  { key: 'notifications', label: 'Failed messages' },
  { key: 'reports', label: 'Community reports' },
];

// Last 30 days of one line, with its change on the 30 before when those are recorded.
const last30 = (history, key) => {
  if (!history.rows) return null;
  const [s] = summarise(history.rows, [{ key, mode: 'sum' }], windowOf('30d', todayIst())).totals;
  return { total: totalOf(history.rows.slice(-30), { key, mode: 'sum' }), change: s?.change ?? null };
};
const trendOf = (l) => (l?.change == null ? undefined : { text: `${Math.abs(l.change).toFixed(1)}%`, dir: l.change >= 0 ? 'up' : 'down' });

// ── Shortcut card (icon, title, one line) ─────────────────────
const QuickLink = ({ to, title, desc, icon }) => (
  <Link to={to} className="flex items-center gap-3.5 adm-card rounded-md px-4 py-3.5 transition-colors hover:bg-[var(--adm-card-hover)] adm-focus">
    <span className="w-10 h-10 rounded-full adm-badge-info flex items-center justify-center flex-shrink-0">
      <Ic d={IC[icon]} size={16} />
    </span>
    <span className="min-w-0">
      <span className="block font-semibold adm-t1 text-sm">{title}</span>
      <span className="block text-[12px] adm-t3 mt-0.5">{desc}</span>
    </span>
    <Ic d={IC.arrow} size={16} className="adm-t3 ml-auto" />
  </Link>
);

// ── Attention queue pieces (Overview + Pending) ───────────────
// ops is null when the summary failed to load: that must never read as "nothing pending".
const OpsNotice = ({ failed }) => (
  <div className={`flex items-center gap-3 rounded-md px-4 py-3 text-[13px] ${failed ? 'adm-badge-danger' : 'adm-badge-ok'}`}>
    <Ic d={failed ? IC.alert : IC.check} size={16} />
    <div role={failed ? 'alert' : undefined}>
      <span className="font-semibold">{failed ? "Couldn't load pending actions" : 'All clear'}</span>
      <span className="ml-2 adm-t2">{failed ? 'Refresh the page to check what is waiting.' : 'Nothing needs attention right now.'}</span>
    </div>
  </div>
);

// ── Empty state ───────────────────────────────────────────────
const Empty = ({ icon, title, desc }) => (
  <div className="flex flex-col items-center justify-center py-16 text-center">
    <div className="w-12 h-12 rounded-md bg-[var(--adm-hover)] flex items-center justify-center mb-3">
      <Ic d={IC[icon]} size={20} className="adm-t3" />
    </div>
    <p className="text-sm font-semibold adm-t2 mb-1">{title}</p>
    <p className="text-[13px] adm-t3 max-w-xs">{desc}</p>
  </div>
);

// ── Recent hosts (Overview + Hosts) ───────────────────────────
const HOST_FILTERS = [['all', 'All'], ['verified', 'Verified'], ['unverified', 'Not verified'], ['pro', 'Paid plan']];
const HOST_TEST = { all: () => true, verified: (h) => h.is_verified, unverified: (h) => !h.is_verified, pro: (h) => planLabelOf(h.plan) !== 'Starter' };

const RecentHosts = () => {
  const navigate = useNavigate();
  const [hosts, setHosts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  useEffect(() => {
    adminGetUsers({ page: 1, limit: 50, role: 'host' })
      .then((r) => setHosts(r.data.users || []))
      .catch(() => setFailed(true));
  }, []);
  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (hosts || []).filter((h) => HOST_TEST[filter](h)
      && (!term || [h.name, h.username, h.email].some((v) => String(v || '').toLowerCase().includes(term))));
  }, [hosts, filter, q]);
  const { rows, pager } = usePaged(list, 5, `${filter}|${q}`);
  const columns = [
    { key: 'host', label: 'Host', render: (h) => (
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 flex-shrink-0 place-items-center rounded-full bg-maroon text-[12px] font-bold text-white">{(h.name || h.email || '?')[0].toUpperCase()}</span>
        <span className="min-w-0"><span className="block font-semibold adm-t1">{h.name || '—'}</span><span className="block text-[12px] adm-t3">@{h.username || h.email}</span></span>
      </div>) },
    { key: 'plan', label: 'Plan', render: (h) => <Badge tone={planLabelOf(h.plan) === 'Starter' ? 'neutral' : 'info'}>{planLabelOf(h.plan)}</Badge> },
    { key: 'joined', label: 'Joined', className: 'whitespace-nowrap tabular-nums', render: (h) => (h.created_at ? shortDay(h.created_at) : '—') },
    { key: 'status', label: 'Status', render: (h) => <Badge tone={h.is_verified ? 'ok' : 'warn'}>{h.is_verified ? 'Verified' : 'Not verified'}</Badge> },
    { key: 'action', label: 'Action', className: 'text-right', render: (h) => (h.is_verified
      ? <span className="text-[12px] font-semibold text-maroon">View</span>
      : <Btn size="sm" onClick={(e) => { e.stopPropagation(); navigate('/admin/providers/pending'); }}>Review</Btn>) },
  ];
  return (
    <section aria-labelledby="recent-hosts">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="recent-hosts" className="!mb-0 text-base leading-6 font-bold adm-t1">Recent hosts</h2>
          <p className="text-[12px] adm-t3">The newest 50 hosts. Press a row for the full picture. <Link to="/admin/providers/active" className="font-semibold text-maroon hover:underline">View all</Link></p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Name, handle or email" className="w-full sm:w-56" />
          <Tabs label="Filter hosts" options={HOST_FILTERS} value={filter} onChange={setFilter} />
        </div>
      </div>
      {failed ? <Card><p role="alert" className="text-[13px] text-[color:var(--adm-danger)]">Couldn't load hosts. Refresh the page to try again.</p></Card>
        : !hosts ? <TableSkeleton rows={5} cols={5} />
          : (
            <Table columns={columns} rows={rows} rowKey={(h) => h.id} onRowClick={(h) => openDetail(hostPanel(h))}
              footer={<Pager {...pager} noun="hosts" />}
              empty={hosts.length ? <Empty icon="search" title="No host matches" desc="Change the search or the filter." />
                : <Empty icon="building" title="No hosts yet" desc="Hosts will appear here once they register." />} />
          )}
    </section>
  );
};

// ── Overview Tab ──────────────────────────────────────────────
const OverviewTab = ({ stats, ops, loading }) => {
  const history = useHistory('overview');
  const navigate = useNavigate();
  const s = stats || {};
  const num = (v) => (stats ? int(v) : '—');
  const waiting = (ops?.attention || []).filter(i => i.count > 0);
  const toVerify = waiting.find((i) => i.key === 'pending_verifications')?.count || 0;
  const money = last30(history, 'revenue');
  const made = last30(history, 'bookings');
  const notPaid = Math.max(0, (s.bookings || 0) - (s.confirmed || 0) - (s.cancelled || 0));
  const trendRows = (keys) => (history.rows ? { rows: history.rows, series: OVERVIEW_SERIES.filter((x) => keys.includes(x.key)) } : undefined);

  const cards = [
    { label: 'Platform Revenue', value: stats ? inr(s.revenue) : '—', icon: 'rupee', iconColor: 'green',
      trend: trendOf(money), sub: money && `${inr(money.total)} in 30 days`,
      info: 'What we keep from paid bookings: platform fee plus commission, without GST. Plan payments are counted separately.',
      onClick: () => openDetail({
        title: 'Platform revenue', subtitle: 'All time, demo bookings left out', icon: 'rupee', value: stats ? inr(s.revenue) : '—', caption: 'From paid bookings',
        description: 'Platform fee plus commission on every paid booking, without GST. GST is money we pass on, not money we earn.',
        trend: trendRows(['collections', 'revenue']),
        share: { title: 'Where our income comes from', unit: 'currency', items: [{ label: 'Bookings', value: s.platformFeeRevenue || 0 }, { label: 'Plan payments', value: s.subscriptionRevenue || 0 }] },
        fields: stats && [{ label: 'Paid by guests (before our fee)', value: inr(s.gmv) }, { label: 'Booking income', value: inr(s.platformFeeRevenue ?? s.revenue), tone: 'ok' },
          { label: 'Plan payments, after gateway fees', value: inr(s.subscriptionRevenue) }, { label: 'Paid bookings', value: int(s.confirmed) }, { label: 'Paying guests', value: int(s.payingCustomers) }],
        actions: [{ label: 'Open revenue', to: '/super-dashboard/revenue' }],
      }) },
    { label: 'Total Bookings', value: num(s.bookings), icon: 'calendar',
      trend: trendOf(made), sub: stats && `${int(s.confirmed)} paid · ${int(notPaid)} not paid`,
      info: 'Every booking ever made, paid or not. Demo bookings are left out.',
      onClick: () => openDetail({
        title: 'Total bookings', subtitle: 'All time', icon: 'calendar', value: num(s.bookings), caption: 'Demo bookings left out',
        trend: trendRows(['bookings']),
        share: { title: 'By payment', unit: 'count', items: [{ label: 'Paid', value: s.confirmed || 0 }, { label: 'Not paid', value: notPaid }, { label: 'Refunded', value: s.cancelled || 0 }] },
        fields: stats && [{ label: 'Paid', value: int(s.confirmed), tone: 'ok' }, { label: 'Not paid', value: int(notPaid) }, { label: 'Refunded', value: int(s.cancelled) },
          { label: 'Paid and completed', value: int(s.completedPaidBookings) }, { label: 'Open disputes', value: int(s.disputed), tone: s.disputed ? 'danger' : undefined }],
        actions: [{ label: 'Open bookings', to: '/super-dashboard/bookings' }],
      }) },
    { label: 'Active Hosts', value: num(s.vendors), icon: 'building',
      trend: toVerify ? { text: int(toVerify), dir: 'flat' } : undefined, sub: toVerify ? 'waiting for verification' : 'registered hosts',
      info: 'Everyone with a host account, on any plan.',
      onClick: () => openDetail({
        title: 'Active hosts', subtitle: 'All registered hosts', icon: 'building', value: num(s.vendors), caption: 'On any plan',
        actions: [{ label: 'Open hosts', to: '/super-dashboard/providers' }],
        load: async () => {
          const { data: o } = await adminGetProviderOverview();
          return {
            share: { title: 'Paying or free', unit: 'count', items: [{ label: 'Paid for a plan', value: o.premiumHosts || 0 }, { label: 'Free', value: o.freeHosts || 0 }] },
            fields: [{ label: 'Not verified', value: int(o.unverifiedHosts), tone: o.unverifiedHosts ? 'warn' : undefined }, { label: 'Suspended', value: int(o.suspendedHosts) },
              { label: 'Joined in 30 days', value: int(o.newHosts30) }, { label: 'Got a booking in 30 days', value: int(o.activeHosts30) }, { label: 'Never booked', value: int(o.zeroBookingHosts) }],
          };
        },
      }) },
    { label: 'Pending Actions', value: ops ? int(ops.totalAttention) : '—', icon: 'alert', iconColor: ops?.totalAttention ? 'red' : 'neutral', highlight: !!ops?.totalAttention,
      trend: ops && (ops.totalAttention ? { text: 'Needs attention', dir: 'down' } : { text: 'Nothing waiting', dir: 'up' }),
      sub: waiting.slice(0, 2).map((i) => `${int(i.count)} ${i.label.toLowerCase()}`).join(' · '),
      info: 'Everything waiting for a person: payouts, failed messages, unpaid bookings, reviews, reports and new hosts.',
      onClick: () => (ops ? openDetail({
        title: 'Pending actions', subtitle: 'What is waiting right now', icon: 'alert', value: int(ops.totalAttention), caption: 'Across all queues',
        badge: ops.totalAttention ? 'Needs attention' : 'All clear', badgeTone: ops.totalAttention ? 'danger' : 'ok',
        share: { title: 'By queue', unit: 'count', items: waiting.map((i) => ({ label: i.label, value: i.count })) },
        fields: ops.attention.map((i) => ({ label: i.label, value: int(i.count), tone: i.count ? (i.severity === 'danger' ? 'danger' : 'warn') : undefined })),
        actions: [{ label: 'Open pending actions', to: '/super-dashboard/pending' }],
      }) : navigate('/super-dashboard/pending')) },
  ];

  const more = [
    { label: 'Total Users', value: num(s.users), icon: 'users', tone: 'ok', to: '/admin/guest360' },
    { label: 'Active Services', value: num(s.services), icon: 'layers', tone: 'info', to: '/admin/services' },
    { label: 'Host Activation', value: 'Open', icon: 'trendUp', to: '/admin/activation' },
    { label: 'Disputes', value: stats ? `${int(s.disputed)} open` : '—', icon: 'shieldOk', to: '/admin/support/disputes' },
  ];

  const manage = [
    { title: 'Manage Bookings',  desc: 'View, update status, resolve disputes',    to: '/admin/bookings',        icon: 'calendar' },
    { title: 'Manage Services',  desc: 'Review and moderate provider services',    to: '/admin/services',        icon: 'grid' },
    { title: 'Payouts',          desc: 'Approve and release host payout requests', to: '/admin/finance/payouts', icon: 'rupee' },
    { title: 'Platform Settings',desc: 'Configure fees, maintenance, branding',    to: '/admin/settings',        icon: 'activity' },
    { title: 'Support Chat',     desc: 'Respond to user issues and conversations', to: '/admin/support/chat',    icon: 'clock' },
  ];

  return (
    <div className="space-y-6">
      {/* What is waiting comes first. Server counts, same as the Pending Actions total:
          "Cleared for today" only hides badges on the Pending tab. */}
      {loading ? <Skeleton className="h-12 w-full !rounded-md" /> : waiting.length > 0 ? (
        <section aria-labelledby="attention-title" className="adm-badge-info flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border adm-border px-4 py-3 text-[13px]">
          <h2 id="attention-title" className="!mb-0 text-[13px] leading-5 font-bold text-[color:var(--adm-accent)]">Needs attention</h2>
          {waiting.map((item) => (
            <Link key={item.key} to={item.to} className="rounded-sm adm-t1 adm-focus">
              <strong className="tabular-nums">{int(item.count)}</strong> <span className="underline underline-offset-2">{item.label}</span>
            </Link>
          ))}
          <Link to="/super-dashboard/pending" className="ml-auto rounded-sm font-semibold text-[color:var(--adm-accent)] adm-focus">View all</Link>
        </section>
      ) : <OpsNotice failed={!ops} />}

      <StatRow cards={cards} loading={loading} className="!mb-0" />

      <HistoryChart history={history} title="Collections, revenue and bookings" subtitle="Compare the lines over any period. Everything is counted from real payments."
        series={OVERVIEW_SERIES} note="Collected includes GST and the host's share. Our revenue is what we keep, without GST." />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {more.map((m) => (
          <Link key={m.label} to={m.to} className={`flex items-center justify-between gap-3 rounded-md border adm-border px-4 py-3 text-[13px] transition-colors adm-focus ${m.tone ? `adm-badge-${m.tone}` : 'adm-card adm-hoverable'}`}>
            <span className="inline-flex items-center gap-2 font-medium"><Ic d={IC[m.icon]} size={15} />{m.label}</span>
            {loading ? <Skeleton className="h-4 w-10" />
              : <span className="inline-flex items-center gap-1.5 font-bold adm-t1 tabular-nums">{m.value}<Ic d={IC.chevR} size={13} className="adm-t3" /></span>}
          </Link>
        ))}
      </div>

      <RecentHosts />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
        {manage.map(item => <QuickLink key={item.to} {...item} />)}
      </div>
    </div>
  );
};

// ══ Revenue trend chart (dependency-free SVG line/area) ═══════
const TREND_GRAN = [['weekly', 'Weekly'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly']];
const ACCENT = 'var(--adm-accent)';
// Tooltip rows — one per revenue stream. Only gross is drawn as a line, so only it gets a dot.
const TIP_ROWS = [
  { key: 'gross',        label: 'Gross Revenue', dot: true },
  { key: 'total',        label: 'Total Revenue' },
  { key: 'subscription', label: 'Subscription Revenue' },
  { key: 'platformFee',  label: 'Platform Fee Revenue' },
  { key: 'tax',          label: 'Govt Tax' },
];
const TIP_W = 232;
// Compact ₹ for axis labels: 1.2k / 3.4L.
const inrShort = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e5) return `₹${(v / 1e5).toFixed(1)}L`;
  if (v >= 1e3) return `₹${(v / 1e3).toFixed(1)}k`;
  return `₹${Math.round(v)}`;
};

const RevenueTrendChart = () => {
  const [data, setData] = useState(null);
  const [gran, setGran] = useState('monthly');
  const [err, setErr]   = useState(false);
  const [hover, setHover]   = useState(null); // transient (mouse)
  const [pinned, setPinned] = useState(null); // sticky (click)
  // Drawn at its real width, so axis text keeps its size on a phone.
  const box = useRef(null);
  const [W, setW] = useState(720);

  useEffect(() => {
    adminGetRevenueTrend().then(r => setData(r.data)).catch(() => setErr(true));
  }, []);
  useEffect(() => { setHover(null); setPinned(null); }, [gran]);
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);

  const series = data?.[gran] || [];
  const H = 260, padL = 52, padR = 20, padT = 16, padB = 30;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = Math.max(1, ...series.map(d => d.value));
  const n = series.length;
  const x = (i) => padL + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v) => padT + plotH - (v / max) * plotH;
  const pts = series.map((d, i) => [x(i), y(d.value)]);
  const linePath = pts.map((p, i) => `${i ? 'L' : 'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const areaPath = pts.length
    ? `${linePath} L ${pts[pts.length - 1][0].toFixed(1)} ${padT + plotH} L ${pts[0][0].toFixed(1)} ${padT + plotH} Z`
    : '';
  const total = series.reduce((t, d) => t + d.value, 0);

  const active = hover ?? pinned;
  const ad = active != null ? series[active] : null;
  const ap = active != null ? pts[active] : null;
  // Every Nth x-label so ticks don't collide (a label needs about 56px).
  const labelEvery = Math.max(1, Math.ceil((n * 56) / plotW));

  return (
    <Card className="sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
        <div>
          <p className="font-display text-base font-bold adm-t1">Gross revenue by week, month or quarter</p>
          <p className="text-[12px] adm-t3 mt-0.5">Gross = Total + tax, per period · since 30 Jun 2026 · tap a point for the breakdown</p>
        </div>
        <Tabs label="Trend period" options={TREND_GRAN} value={gran} onChange={setGran} />
      </div>

      <p className="text-2xl font-bold adm-t1 tabular-nums mt-2 mb-4">{inr(total)}
        <span className="text-[12px] font-medium adm-t3 ml-2">gross in view</span></p>

      <div ref={box}>
      {err ? (
        <div className="py-10 text-center text-[12px] adm-t3">Couldn't load trend data.</div>
      ) : !data ? (
        <ChartSkeleton height={200} />
      ) : total === 0 ? (
        <div className="py-10 text-center text-[12px] adm-t3">No revenue in this window yet.</div>
      ) : (
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full h-auto"
            onMouseLeave={() => setHover(null)}>
            <defs>
              <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"  stopColor={ACCENT} stopOpacity="0.20" />
                <stop offset="100%" stopColor={ACCENT} stopOpacity="0" />
              </linearGradient>
            </defs>
            {/* gridlines + y-axis value labels */}
            {[0, 0.25, 0.5, 0.75, 1].map(f => (
              <g key={f}>
                <line x1={padL} x2={W - padR} y1={padT + plotH * f} y2={padT + plotH * f}
                  stroke="currentColor" className="adm-t3" strokeOpacity="0.12" strokeWidth="1" />
                <text x={padL - 8} y={padT + plotH * f + 4} textAnchor="end" className="adm-t3"
                  fill="currentColor" style={{ fontSize: 12 }}>{inrShort(max * (1 - f))}</text>
              </g>
            ))}
            <path d={areaPath} fill="url(#revFill)" />
            <path d={linePath} fill="none" stroke={ACCENT} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {/* active guide line */}
            {ap && <line x1={ap[0]} x2={ap[0]} y1={padT} y2={padT + plotH} stroke={ACCENT} strokeOpacity="0.35" strokeWidth="1" strokeDasharray="3 3" />}
            {pts.map((p, i) => (
              <g key={i}>
                {i % labelEvery === 0 && (
                  <text x={p[0]} y={H - 10} textAnchor="middle" className="adm-t3" fill="currentColor" style={{ fontSize: 12 }}>
                    {series[i].label}
                  </text>
                )}
                <circle cx={p[0]} cy={p[1]} r={active === i ? 5 : 3} fill={ACCENT} stroke="var(--adm-card)" strokeWidth={active === i ? 2 : 0} />
                {/* fat invisible hit target */}
                <circle cx={p[0]} cy={p[1]} r="16" fill="transparent" style={{ cursor: 'pointer' }}
                  onMouseEnter={() => setHover(i)}
                  onClick={() => setPinned(pinned === i ? null : i)} />
              </g>
            ))}
          </svg>

          {/* Tooltip over the active point, kept inside the chart's width */}
          {ad && ap && (
            <div className="absolute z-20 pointer-events-none rounded-md border adm-border bg-[var(--adm-card)] shadow-lg px-3.5 py-3"
              style={{ width: TIP_W, left: Math.min(Math.max(ap[0] - TIP_W / 2, 0), W - TIP_W), top: ap[1], transform: 'translateY(calc(-100% - 12px))' }}>
              <p className="text-[12px] font-semibold adm-t2 mb-2">{ad.label}</p>
              <div className="space-y-1.5">
                {TIP_ROWS.map(r => (
                  <div key={r.key} className="flex items-center gap-2 text-[12px]">
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: r.dot ? ACCENT : undefined }} />
                    <span className="adm-t2 flex-1">{r.label}</span>
                    <span className="font-semibold adm-t1 tabular-nums">{inr(ad[r.key] ?? 0)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      </div>
    </Card>
  );
};

// ── Revenue Tab ───────────────────────────────────────────────
// Three cards: revenue streams, lifetime averages, 30-Jun cohort LTV.
const inr0 = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

const RevenueTab = () => {
  const history = useHistory('revenue');
  const [rb, setRb] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => { adminGetRevenueBreakdown().then(r => setRb(r.data)).catch(() => setErr(true)); }, []);
  const b = rb || {};

  // A failed fetch shows "—", never a misleading ₹0.
  const loading = !rb && !err;
  const money = (v) => (err ? '—' : inr(v));
  const money0 = (v) => (err ? '—' : inr0(v));
  const count = (v) => (err || v == null ? '—' : int(v));
  const netPct = b.grossRevenue > 0 ? Math.round((b.totalRevenue / b.grossRevenue) * 100) : null;
  const trend = history.rows ? { rows: history.rows, series: REVENUE_SERIES } : undefined;

  return (
    <div className="space-y-6">
      {err && (
        <p role="alert" className="text-[13px] font-medium text-[color:var(--adm-danger)]">Couldn't load revenue — retry in a moment (server may be waking up).</p>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Gross = Total + taxes; Total = net income (money kept). */}
        <GroupCard loading={loading} label="Gross Revenue" icon="rupee" value={money(b.grossRevenue)}
          sub={netPct != null && `${netPct}% ours · ${100 - netPct}% tax`}
          bar={rb && [{ label: 'Ours', value: b.totalRevenue, tone: 'ok' }, { label: 'Tax', value: b.govtExtorted, tone: 'danger' }]}
          parts={[{ label: 'Total Revenue', value: money(b.totalRevenue), tone: 'ok' }, { label: 'Platform Fee Revenue', value: money(b.platformFeeRevenue) },
            { label: 'Subscription Revenue', value: money(b.subscriptionRevenue) }, { label: 'Govt Tax', value: money(b.govtExtorted), tone: 'danger' }]}
          onClick={() => openDetail({
            title: 'Gross revenue', subtitle: 'Since 30 Jun 2026', icon: 'rupee', value: money(b.grossRevenue), caption: `Ours: ${money(b.totalRevenue)}`,
            description: 'Booking fees and plan payments with GST included. GST is held for the government, so only the total below is ours.', trend,
            share: rb && { title: 'What it is made of', unit: 'currency', items: [{ label: 'Booking fees', value: b.platformFeeRevenue }, { label: 'Plan payments', value: b.subscriptionRevenue }, { label: 'GST', value: b.govtExtorted }] },
            fields: [{ label: 'Total revenue', value: money(b.totalRevenue), tone: 'ok' }, { label: 'Platform fee revenue', value: money(b.platformFeeRevenue) }, { label: 'Subscription revenue', value: money(b.subscriptionRevenue) }, { label: 'Govt tax', value: money(b.govtExtorted), tone: 'danger' }],
            actions: [{ label: 'Open ledger', to: '/admin/finance/ledger' }],
          })} />
        {/* Average values (rounded to whole ₹). */}
        <GroupCard loading={loading} label="Avg Revenue / Host" icon="building" note={b.payingHosts != null && `${int(b.payingHosts)} paying hosts`} value={money0(b.ltvPerHost)}
          caption="What we have earned from each host who has brought in money"
          parts={[{ label: 'Avg / Guest', value: money0(b.ltvPerGuest) }, { label: 'Avg / Booking', value: money0(b.revenuePerBooking) }, { label: 'Avg / Week', value: money0(b.revenuePerWeek) }]}
          onClick={() => openDetail({
            title: 'Average revenue', subtitle: 'Since 30 Jun 2026', icon: 'building', value: money(b.ltvPerHost), caption: 'Per paying host',
            fields: [{ label: 'Per paying host', value: money(b.ltvPerHost) }, { label: 'Per paying guest', value: money(b.ltvPerGuest) }, { label: 'Per paid booking', value: money(b.revenuePerBooking) }, { label: 'Per week', value: money(b.revenuePerWeek) },
              { label: 'Paying hosts', value: count(b.payingHosts) }, { label: 'Paying guests', value: count(b.payingGuests) }, { label: 'Paid bookings', value: count(b.paidBookings) }, { label: 'Weeks counted', value: count(b.weeksSinceStart) }],
            notes: ['Guest and booking averages use booking fees only. Host and week averages also count plan payments.'],
            actions: [{ label: 'Open hosts', to: '/super-dashboard/providers' }],
          })} />
        {/* Post-launch registered-user cohort. */}
        <GroupCard loading={loading} label="LTV / Registered User" icon="users" note={b.registeredCohort != null && `${int(b.registeredCohort)} users`} value={money0(b.ltvPerRegisteredUser)}
          caption="Only people who signed up on or after 30 Jun 2026"
          parts={[{ label: 'Paid bookings', value: count(b.paidBookings) }, { label: 'Paying hosts', value: count(b.payingHosts) }, { label: 'Paying guests', value: count(b.payingGuests) }]}
          onClick={() => openDetail({
            title: 'Lifetime value per user', subtitle: 'People who joined since 30 Jun 2026', icon: 'users', value: money(b.ltvPerRegisteredUser), caption: `${count(b.registeredCohort)} registered users`,
            description: 'Revenue from everyone who signed up since we started charging, divided by how many of them there are. Most have not paid yet, so this is low by design.',
            fields: [{ label: 'Registered users', value: count(b.registeredCohort) }, { label: 'Paying guests', value: count(b.payingGuests) }, { label: 'Paying hosts', value: count(b.payingHosts) }, { label: 'Paid bookings', value: count(b.paidBookings) }],
            actions: [{ label: 'Open fee settings', to: '/admin/settings' }],
          })} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        <QuickLink to="/admin/finance/journal" title="Accounting Journal" desc="View double-entry ledger" icon="file" />
        <QuickLink to="/admin/bookings" title="Refunds & Bookings" desc="Issue policy or full refunds" icon="refresh" />
        <QuickLink to="/admin/finance/payouts" title="Payouts" desc="Approve & release" icon="rupee" />
      </div>

      <HistoryChart history={history} title="Revenue stream comparison" subtitle="Gross, booking fees, plan payments and GST over any period" parts={['bookingFees', 'subscriptions', 'tax']}
        series={REVENUE_SERIES} note="Gross is booking fees plus plan payments plus GST." />

      <RevenueTrendChart />
    </div>
  );
};

// ══ Provider plan charts (dependency-free SVG) ════════════════
// Plan visual identity. The free plan is the quiet neutral; the legend names every slice.
const PLAN_ORDER = ['free', 'premium', 'premium_founding', 'creator', 'professional'];
const PLAN_META = {
  free:             { label: 'Starter',        color: 'var(--neutral-500)' },
  premium:          { label: 'Pro',            color: 'var(--adm-accent)' },
  premium_founding: { label: 'Pro (Founding)', color: 'var(--rose-500)' },
  creator:          { label: planLabel('creator'),      color: 'var(--adm-text-1)' },
  professional:     { label: planLabel('professional'), color: 'var(--marigold-600)' },
};
const PIE_GAP = 'var(--adm-card)'; // slices are parted by the card's own colour, in light and dark
const PLAN_NAME = {
  free: 'Starter',
  premium: 'Pro',
  premium_founding: 'Pro (Founding)',
  creator: planLabel('creator'),
  professional: planLabel('professional'),
};

const polar = (cx, cy, r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
};
const arcPath = (cx, cy, r, start, end) => {
  const [x1, y1] = polar(cx, cy, r, end);
  const [x2, y2] = polar(cx, cy, r, start);
  const large = end - start <= 180 ? 0 : 1;
  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 0 ${x2} ${y2} Z`;
};

// Plan-share pie — slice size = provider headcount. Border on pie + each slice.
const PlanSharePie = ({ distribution }) => {
  const countFor = (k) => k === 'free'
    ? ((distribution?.free || 0) + (distribution?.starter || 0))
    : (distribution?.[k] || 0);
  const data = PLAN_ORDER
    .map((k) => ({ key: k, ...PLAN_META[k], value: countFor(k) }))
    .filter((d) => ['free', 'premium', 'premium_founding'].includes(d.key) || d.value > 0);
  const total = data.reduce((s, d) => s + d.value, 0);
  const top = data.reduce((a, b) => (b.value > a.value ? b : a), data[0]);
  const cx = 90, cy = 90, r = 80;

  return (
    <Card>
      <p className="font-display text-base font-bold adm-t1 mb-0.5">Plan Share</p>
      <p className="text-[12px] adm-t3 mb-4">Hosts by subscription plan</p>
      {total === 0 ? (
        <div className="py-10 text-center text-[12px] adm-t3">No hosts on any plan yet.</div>
      ) : (
        <>
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <svg width="180" height="180" viewBox="0 0 180 180" className="flex-shrink-0">
            {data.filter((d) => d.value > 0).length === 1 ? (() => {
              const only = data.find((d) => d.value > 0);
              return (
                <circle cx={cx} cy={cy} r={r} fill={only.color}>
                  <title>{PLAN_NAME[only.key]}: {only.value} (100%)</title>
                </circle>
              );
            })() : (() => {
              let acc = 0;
              return data.filter((d) => d.value > 0).map((d) => {
                const start = (acc / total) * 360;
                acc += d.value;
                const end = (acc / total) * 360;
                return (
                  <path key={d.key} d={arcPath(cx, cy, r, start, end)} fill={d.color} stroke={PIE_GAP} strokeWidth="2" strokeLinejoin="round">
                    <title>{PLAN_NAME[d.key]}: {d.value} ({Math.round((d.value / total) * 100)}%)</title>
                  </path>
                );
              });
            })()}
          </svg>
          <ul className="flex-1 w-full space-y-2">
            {data.map((d) => (
              <li key={d.key} className="flex items-center gap-2 text-[12px]">
                <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: d.color }} />
                <span className="adm-t2 flex-1">{d.label}</span>
                <span className="font-semibold adm-t1 tabular-nums">{d.value}</span>
                <span className="adm-t3 tabular-nums w-10 text-right">{total ? Math.round((d.value / total) * 100) : 0}%</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-4 pt-3 border-t adm-border text-[12px] adm-t3">
          Largest group: <span className="font-semibold adm-t2">{PLAN_NAME[top.key]}</span> — {top.value} host{top.value !== 1 ? 's' : ''} ({Math.round((top.value / total) * 100)}%).
        </p>
        </>
      )}
    </Card>
  );
};

// Grouped (double) bar — per plan: CONTRACTED plan value (list price × current
// holders — always live) vs COLLECTED (real subscription payments recorded).
const EARN_PERIODS = [['all', 'All'], ['12m', '12m'], ['6m', '6m'], ['3m', '3m'], ['7d', 'Last week']];

const PlanEarningsBars = ({ planContracted, planEarnings, period, onPeriod }) => {
  const allGroups = [
    { key: 'premium',          label: 'Pro' },
    { key: 'premium_founding', label: 'Pro (Founding)' },
    { key: 'creator',          label: planLabel('creator') },
    { key: 'professional',     label: planLabel('professional') },
  ];
  const groups = allGroups.filter((g) =>
    ['premium', 'premium_founding'].includes(g.key) ||
    Number(planContracted?.[g.key]) > 0 ||
    Number(planEarnings?.[g.key]) > 0
  );
  // Outline = promised, solid = in hand, so the pair reads without relying on colour.
  const series = [
    { key: 'contracted', label: 'Contracted (plan × holders)', cls: 'border-2 border-[var(--adm-accent)] bg-[var(--adm-info-bg)]', data: planContracted },
    { key: 'collected',  label: 'Collected (paid to us)',      cls: 'bg-[var(--adm-accent)]', data: planEarnings },
  ];
  const valueOf = (g, s) => Number(s.data?.[g.key]) || 0;
  const max = Math.max(1, ...groups.flatMap((g) => series.map((s) => valueOf(g, s))));
  const grand = groups.reduce((t, g) => t + series.reduce((a, s) => a + valueOf(g, s), 0), 0);
  const contractedTotal = groups.reduce((t, g) => t + valueOf(g, series[0]), 0);
  const H = 176;
  const hasData = grand > 0;

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <p className="font-display text-base font-bold adm-t1 mb-0.5">Earnings by Plan</p>
          <p className="text-[12px] adm-t3">Contracted plan value vs cash actually collected</p>
        </div>
        {onPeriod && (
          <Tabs label="Collected in" options={EARN_PERIODS} value={period} onChange={onPeriod} />
        )}
      </div>

      <div className="mb-4">
        <p className="text-2xl font-bold adm-t1 tabular-nums">{inr(contractedTotal)}</p>
        <p className="text-[12px] adm-t3">Contracted subscription value (current plan holders)</p>
      </div>

      {!hasData ? (
        <div className="flex items-center justify-center text-center text-[12px] adm-t3" style={{ height: H + 28 }}>
          No hosts on paid plans yet.
        </div>
      ) : (
        <>
          <div className="flex items-end justify-around gap-6" style={{ height: H + 28 }}>
            {groups.map((g) => (
              <div key={g.key} className="flex-1 flex flex-col items-center">
                <div className="flex items-end justify-center gap-3" style={{ height: H }}>
                  {series.map((s) => {
                    const v = valueOf(g, s);
                    const h = Math.max(v > 0 ? 3 : 0, (v / max) * H);
                    return (
                      <div key={s.key} className="group relative flex flex-col items-center justify-end" style={{ height: H }}>
                        <span className="text-[12px] font-semibold adm-t2 tabular-nums mb-1 whitespace-nowrap">{inr(v)}</span>
                        <div className={`w-9 rounded-t-sm transition-opacity group-hover:opacity-80 ${s.cls}`} style={{ height: h }} />
                        <div className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-sm bg-[var(--adm-text-1)] px-2 py-1 text-[12px] font-medium text-[color:var(--adm-card)] opacity-0 transition-opacity group-hover:opacity-100 z-10">
                          {s.label}: {inr(v)}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <span className="mt-2 text-[12px] font-medium adm-t3 text-center">{g.label}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-4 mt-3 pt-3 border-t adm-border flex-wrap">
            {series.map((s) => (
              <span key={s.key} className="flex items-center gap-1.5 text-[12px] adm-t3">
                <span className={`w-3 h-3 rounded-full ${s.cls}`} />{s.label}
              </span>
            ))}
          </div>
        </>
      )}
    </Card>
  );
};

// ── Providers Tab ─────────────────────────────────────────────
const PERIOD_DAYS = { all: null, '12m': 365, '6m': 180, '3m': 90, '7d': 7 };
const periodSince = (key) => {
  const days = PERIOD_DAYS[key];
  if (!days) return undefined;
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
};

const ProvidersTab = () => {
  const [analytics, setAnalytics] = useState(null);
  const [period, setPeriod] = useState('all');
  const [ov, setOv] = useState(null);
  const [ovErr, setOvErr] = useState(false);

  useEffect(() => {
    adminGetProviderOverview().then(r => setOv(r.data)).catch(() => setOvErr(true));
  }, []);

  const [planErr, setPlanErr] = useState(false);
  useEffect(() => {
    adminGetProviderPlanAnalytics({ since: periodSince(period) })
      .then(r => { setAnalytics(r.data); setPlanErr(false); })
      .catch(() => setPlanErr(true));
  }, [period]);

  const o = ov || {};
  const num = (v) => (ovErr ? '—' : int(v));
  const money = (v) => (ovErr ? '—' : inr(v));
  const pct = (v) => (ovErr ? '—' : `${Number(v) || 0}%`);
  const since = 'Since 30 Jun 2026';

  const cards = [
    { label: 'Total Hosts', value: num(o.totalHosts), icon: 'users', trend: { text: num(o.unverifiedHosts), dir: 'flat' }, sub: `not verified · ${num(o.premiumHosts)} paid for a plan`,
      info: 'Every host account, on any plan. Paid for a plan means a real plan payment exists; plans we gave away do not count.',
      onClick: () => openDetail({ title: 'Total hosts', subtitle: 'All time', icon: 'users', value: num(o.totalHosts), caption: 'Host accounts',
        share: { title: 'Paying or free', unit: 'count', items: [{ label: 'Paid for a plan', value: o.premiumHosts || 0 }, { label: 'Free', value: o.freeHosts || 0 }] },
        fields: [{ label: 'Paid for a plan', value: num(o.premiumHosts), tone: 'ok' }, { label: 'Free hosts', value: num(o.freeHosts) }, { label: 'Not verified', value: num(o.unverifiedHosts), tone: 'warn' }, { label: 'Suspended', value: num(o.suspendedHosts) }],
        actions: [{ label: 'Hosts to verify', to: '/admin/providers/pending' }, { label: 'Open all hosts', to: '/admin/providers' }] }) },
    { label: 'New Hosts (30d)', value: num(o.newHosts30), icon: 'trendUp', trend: { text: num(o.activeHosts30), dir: 'up' }, sub: `got bookings · ${num(o.zeroBookingHosts)} never booked`,
      info: 'Hosts who joined in the last 30 days. Got bookings counts hosts with at least one booking in the same 30 days.',
      onClick: () => openDetail({ title: 'New hosts', subtitle: 'Last 30 days', icon: 'trendUp', value: num(o.newHosts30), caption: 'Joined in 30 days',
        fields: [{ label: 'Got a booking in 30 days', value: num(o.activeHosts30), tone: 'ok' }, { label: 'Never booked', value: num(o.zeroBookingHosts), tone: 'warn' }, { label: 'Avg revenue / host', value: money(o.avgRevenuePerHost) }],
        actions: [{ label: 'Open host activation', to: '/admin/activation' }] }) },
    { label: 'Completed Bookings', value: num(o.completedBookings), icon: 'calCheck', iconColor: 'green', trend: { text: pct(o.failRate), dir: 'flat' }, sub: `cancelled or no-show · worth ${money(o.completedValue)}`,
      info: 'Paid bookings that took place since 30 Jun 2026.',
      onClick: () => openDetail({ title: 'Completed bookings', subtitle: since, icon: 'calCheck', value: num(o.completedBookings), caption: 'Paid and completed',
        fields: [{ label: 'Worth', value: money(o.completedValue), tone: 'ok' }, { label: 'Upcoming bookings', value: num(o.upcomingBookings) }, { label: 'Cancel / no-show rate', value: pct(o.failRate) }],
        actions: [{ label: 'Open bookings', to: '/admin/bookings' }] }) },
    { label: 'Platform Revenue', value: money(o.platformRevenue), icon: 'rupee', iconColor: 'green', trend: { text: `GMV ${money(o.gmv)}`, dir: 'flat' }, sub: `plans ${money(o.subscriptionRevenue)}`,
      info: 'Booking fees plus plan payments since 30 Jun 2026, without GST. GMV is the full value of paid bookings.',
      onClick: () => openDetail({ title: 'Platform revenue', subtitle: since, icon: 'rupee', value: money(o.platformRevenue), caption: 'Without GST',
        share: { title: 'Where it comes from', unit: 'currency', items: [{ label: 'Booking fees', value: o.bookingFeeRevenue || 0 }, { label: 'Plan payments', value: o.subscriptionRevenue || 0 }] },
        fields: [{ label: 'GMV (booking value)', value: money(o.gmv) }, { label: 'Booking fee revenue', value: money(o.bookingFeeRevenue), tone: 'ok' }, { label: 'Subscription revenue', value: money(o.subscriptionRevenue) }, { label: 'Avg revenue / host', value: money(o.avgRevenuePerHost) }],
        actions: [{ label: 'Open revenue', to: '/super-dashboard/revenue' }] }) },
  ];

  return (
    <div className="space-y-6">
      {ovErr && <p role="alert" className="text-[13px] font-medium text-[color:var(--adm-danger)]">Couldn't load host numbers. Refresh the page to try again.</p>}
      <StatRow cards={cards} loading={!ov && !ovErr} className="!mb-0" />

      {/* Plan analytics — two columns: share pie + earnings bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {analytics ? (
          <>
            <PlanSharePie distribution={analytics.distribution} />
            <PlanEarningsBars planContracted={analytics.planContracted} planEarnings={analytics.planEarnings} period={period} onPeriod={setPeriod} />
          </>
        ) : planErr ? (
          <Card className="lg:col-span-2"><p role="alert" className="text-[13px] text-[color:var(--adm-danger)]">Couldn't load the plan charts. Refresh the page to try again.</p></Card>
        ) : [0, 1].map((i) => <Card key={i}><SkeletonRows rows={5} /></Card>)}
      </div>

      {canSeeAnalytics() && <HistoryChart area="activation" title="Host growth" subtitle="New hosts, new services and first paid bookings over any period" series={HOST_SERIES} />}

      <RecentHosts />
    </div>
  );
};

// ── Bookings Tab ──────────────────────────────────────────────
const SEG_TEST = { all: () => true, paid: (b) => b.payment_status === 'paid', cancelled: (b) => b.payment_status === 'refunded', pending: (b) => !['paid', 'refunded'].includes(b.payment_status) };
const CSV_COLUMNS = [['Booking', (b) => b.id], ['Service', (b) => b.services?.title], ['Guest', (b) => b.guest_name || b.guest_email], ['Host', (b) => b.profiles?.name],
  ['Session', (b) => b.scheduled_at], ['Amount', (b) => b.customer_total ?? b.services?.price], ['Payment', (b) => b.payment_status], ['Status', (b) => b.status]];

const BookingsTab = ({ stats, loading: statsLoading }) => {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState(null);
  const [failed, setFailed] = useState(false);
  const [seg, setSeg] = useState('all');

  useEffect(() => {
    adminGetBookings({ page: 1, limit: 50 })
      .then(r => setBookings(r.data.bookings || []))
      .catch(() => setFailed(true));
  }, []);

  const num = (v) => (stats ? int(v) : '—');
  const pending = Math.max(0, (stats?.bookings || 0) - (stats?.confirmed || 0) - (stats?.cancelled || 0));
  const segs = [
    { key: 'all',       label: 'Total',     value: num(stats?.bookings),  icon: 'calendar' },
    { key: 'paid',      label: 'Paid',      value: num(stats?.confirmed), icon: 'calCheck' },
    { key: 'pending',   label: 'Pending',   value: num(pending),          icon: 'clock' },
    { key: 'cancelled', label: 'Cancelled', value: num(stats?.cancelled), icon: 'ban' },
    { key: 'disputed',  label: 'Disputed',  value: num(stats?.disputed),  icon: 'alert' },
  ];
  const list = (bookings || []).filter(SEG_TEST[seg]);
  const { rows, pager } = usePaged(list, 10, seg);
  const share = (n) => (stats?.bookings ? `${Math.round(((n || 0) / stats.bookings) * 100)}%` : null);
  const columns = [
    { key: 'service', label: 'Service', render: (b) => <span className="font-semibold adm-t1">{b.services?.title || 'Service'}</span> },
    { key: 'guest', label: 'Guest', render: (b) => b.guest_name || b.guest_email || '—' },
    { key: 'host', label: 'Host', render: (b) => b.profiles?.name || '—' },
    { key: 'date', label: 'Session', className: 'whitespace-nowrap tabular-nums', render: (b) => (b.scheduled_at ? shortDay(b.scheduled_at) : '—') },
    { key: 'amount', label: 'Amount', className: 'text-right tabular-nums', render: (b) => <span className="font-semibold adm-t1">{inr(b.customer_total ?? b.services?.price ?? 0)}</span> },
    { key: 'status', label: 'Status', render: (b) => <Badge tone={STATUS_TONE[b.status] || 'warn'}><span className="capitalize">{b.status?.replace('_', ' ')}</span></Badge> },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">Bookings by payment</h2>
            <p className="text-[12px] adm-t3">Press one to filter the recent bookings below</p>
          </div>
          {stats?.bookings > 0 && <p className="text-[12px] font-semibold text-[color:var(--adm-ok)] tabular-nums">{share(stats.confirmed)} paid · {share(pending)} pending</p>}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {segs.map((c) => (
            <button key={c.key} type="button" aria-pressed={c.key === 'disputed' ? undefined : seg === c.key}
              onClick={() => (c.key === 'disputed' ? navigate('/admin/support/disputes') : setSeg(c.key))}
              className={`rounded-sm border px-3.5 py-3 text-left transition-colors adm-focus ${seg === c.key ? 'border-[var(--adm-accent)] bg-[var(--adm-info-bg)]' : 'adm-border bg-[var(--adm-bg)] hover:bg-[var(--adm-hover)]'}`}>
              <span className="block text-[12px] font-medium adm-t2">{c.label}</span>
              <span className="mt-2 flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-sm adm-card adm-t2"><Ic d={IC[c.icon]} size={14} /></span>
                {statsLoading ? <Skeleton className="h-6 w-12" /> : <span className="font-display text-xl leading-none font-bold adm-t1 tabular-nums">{c.value}</span>}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <HistoryChart area="bookings" title="Booking volume and payment" subtitle="All, paid and unpaid bookings over any period, by the day they were made" series={BOOKING_SERIES} parts={['paid', 'other']} />

      <section aria-labelledby="recent-bookings">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="recent-bookings" className="!mb-0 text-base leading-6 font-bold adm-t1">Recent bookings</h2>
            <p className="text-[12px] adm-t3">The newest 50. <Link to="/admin/bookings" className="font-semibold text-maroon hover:underline">View all</Link></p>
          </div>
          <Btn size="sm" variant="outline" icon="file" disabled={!list.length} onClick={() => exportCsv('recent-bookings.csv', CSV_COLUMNS, list)}>Export CSV</Btn>
        </div>
        {failed ? <Card><p role="alert" className="text-[13px] text-[color:var(--adm-danger)]">Couldn't load bookings. Refresh the page to try again.</p></Card>
          : !bookings ? <TableSkeleton rows={6} cols={6} />
            : (
              <Table columns={columns} rows={rows} rowKey={(b) => b.id} onRowClick={(b) => openDetail(bookingPanel(b))}
                footer={<Pager {...pager} noun="bookings" />}
                empty={bookings.length ? <Empty icon="search" title="None among the newest 50" desc="Open all bookings to look further back." />
                  : <Empty icon="calendar" title="No bookings yet" desc="Bookings will appear here once guests start booking." />} />
            )}
      </section>
    </div>
  );
};

// ── Pending Tab — Operations Center attention queue (real data) ───────────
// Count badges are dismissible: clicking a card hides its number for 24h (stored
// per-browser in localStorage). The card still navigates; only the badge clears.
const DISMISS_KEY = 'sd_pending_dismissed';
const DISMISS_MS = 24 * 60 * 60 * 1000;

const readDismissed = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(DISMISS_KEY) || '{}');
    const now = Date.now();
    // Drop expired entries so the map self-cleans.
    return Object.fromEntries(Object.entries(raw).filter(([, ts]) => now - ts < DISMISS_MS));
  } catch { return {}; }
};

// What each queue holds, in plain words. Keys come from the server (opsAdminController).
const QUEUE_NOTE = {
  pending_payouts: 'Hosts asked to be paid and are waiting for approval',
  failed_emails: 'Emails from the last 14 days that did not go out',
  failed_notifications: 'WhatsApp messages from the last 14 days that did not go out',
  stale_unpaid_bookings: 'Started more than an hour ago and never paid',
  pending_reviews: 'Reviews flagged for a decision',
  open_community_reports: 'Posts or comments members reported',
  pending_verifications: 'New hosts who finished sign-up and wait for approval',
};

const PendingTab = ({ ops, loading }) => {
  const items = ops?.attention || [];
  const [dismissed, setDismissed] = useState(readDismissed);

  const dismiss = (...keys) => {
    const next = { ...readDismissed(), ...Object.fromEntries(keys.map((k) => [k, Date.now()])) };
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* ignore quota */ }
    setDismissed(next);
  };

  const waiting = items.filter((i) => i.count > 0);
  const clear = items.filter((i) => !i.count);
  const showing = waiting.filter((i) => !dismissed[i.key]);

  return (
    <div className="space-y-6">
      {loading ? <Card><SkeletonRows rows={4} /></Card> : (
        <>
          {(!ops || ops.totalAttention === 0) && <OpsNotice failed={!ops} />}

          {waiting.length > 0 && (
            <div>
              {showing.length > 0 && (
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-[13px] adm-t2">Hiding a number lasts 24 hours and only in this browser. The item stays in its queue.</p>
                  <Btn size="sm" variant="outline" onClick={() => dismiss(...showing.map((i) => i.key))}>Hide all for today</Btn>
                </div>
              )}
              <ul className="adm-card divide-y divide-[var(--adm-border)] overflow-hidden rounded-md">
                {waiting.map((item) => {
                  const hidden = !!dismissed[item.key];
                  const danger = item.severity === 'danger';
                  return (
                    <li key={item.key}>
                      <Link to={item.to} onClick={() => dismiss(item.key)} className="flex items-center gap-3.5 px-4 py-4 transition-colors hover:bg-[var(--adm-card-hover)] adm-focus sm:px-5">
                        <span className={`grid h-10 min-w-10 flex-shrink-0 place-items-center rounded-sm px-1.5 text-sm font-bold tabular-nums ${hidden ? 'adm-badge-neutral' : danger ? 'adm-badge-danger' : 'adm-badge-info'}`}>
                          {hidden ? <Ic d={IC.check} size={16} /> : int(item.count)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-2 text-sm font-semibold adm-t1">{item.label}
                            <Badge tone={hidden ? 'neutral' : danger ? 'danger' : 'warn'}>{hidden ? 'Cleared for today' : 'Needs attention'}</Badge>
                          </span>
                          <span className="mt-0.5 block text-[12px] adm-t3">{QUEUE_NOTE[item.key]}</span>
                        </span>
                        <span className="hidden flex-shrink-0 rounded-sm border adm-border px-3 py-1.5 text-[13px] font-semibold adm-t1 sm:block">{danger ? 'Open log' : 'Review'}</span>
                        <Ic d={IC.chevR} size={16} className="adm-t3 sm:hidden" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {clear.length > 0 && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {clear.map((item) => (
                <Link key={item.key} to={item.to} className="adm-card flex items-center justify-between gap-2 rounded-md px-4 py-3 transition-colors hover:bg-[var(--adm-card-hover)] adm-focus">
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold adm-t1">{item.label}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-[12px] text-[color:var(--adm-ok)]"><Ic d={IC.checkCircle} size={12} />Clear</span>
                  </span>
                  <Ic d={IC.chevR} size={15} className="adm-t3" />
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      <HistoryChart area="pending" title="New items per day" subtitle="Failed emails, failed messages and community reports, by the day they came in" series={QUEUE_SERIES} parts={['emails', 'notifications', 'reports']}
        note="We record when an item comes in, not how long the queue was on a past day." />
    </div>
  );
};

// ── SuperDashboard ────────────────────────────────────────────
const VIEWS = {
  overview:  { title: 'Dashboard', sub: 'Platform overview and key numbers' },
  revenue:   { title: 'Revenue', sub: <>All figures from <strong className="font-semibold adm-t1">30 Jun 2026, 00:00 IST</strong> (monetization start). Earlier test payments are excluded.</> },
  providers: { title: 'Hosts', sub: <>Host counts are all-time. Business and revenue figures are since <strong className="font-semibold adm-t1">30 Jun 2026 IST</strong> (pre-launch test data excluded).</> },
  bookings:  { title: 'Bookings', sub: 'Booking volume, payments and disputes' },
  pending:   { title: 'Pending Actions', sub: 'What is waiting for a person' },
};

const SuperDashboard = () => {
  const { view } = useParams();
  const navigate = useNavigate();
  const [stats, setStats]     = useState(null);
  const [ops, setOps]         = useState(null);
  const [loading, setLoading] = useState(true);

  const activeTab = view || 'overview';

  useEffect(() => {
    // Independent: one call failing must not blank the other. A failed half stays null and the tabs say so.
    Promise.allSettled([adminGetStats(), adminOpsSummary()]).then(([s, o]) => {
      if (s.value?.data) setStats(s.value.data);
      if (Array.isArray(o.value?.data?.attention)) setOps(o.value.data);
      setLoading(false);
    });
  }, []);

  if (activeTab === 'insights') return <AdminInsights />; // has its own heading
  const page = VIEWS[activeTab] || VIEWS.overview;

  return (
    <div>
      <PageHeader title={page.title}
        subtitle={activeTab === 'pending' && ops ? (ops.totalAttention ? `${int(ops.totalAttention)} waiting for a person` : 'All queues clear') : page.sub}
        actions={activeTab === 'revenue'
          ? <Btn size="sm" onClick={() => navigate('/admin/settings')}>Fee settings</Btn>
          : <div className="text-[12px] adm-t2 tabular-nums">{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</div>} />

      {!loading && !stats && ['overview', 'bookings'].includes(activeTab) && (
        <p role="alert" className="mb-4 text-[13px] font-medium text-[color:var(--adm-danger)]">Couldn't load platform numbers. Refresh the page to try again.</p>
      )}
      {activeTab === 'overview'  && <OverviewTab  stats={stats} ops={ops} loading={loading} />}
      {activeTab === 'revenue'   && <RevenueTab />}
      {activeTab === 'providers' && <ProvidersTab />}
      {activeTab === 'bookings'  && <BookingsTab  stats={stats} loading={loading} />}
      {activeTab === 'pending'   && <PendingTab ops={ops} loading={loading} />}
    </div>
  );
};

export default SuperDashboard;
