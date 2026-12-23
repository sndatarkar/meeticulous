import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { adminGetStats, adminGetBookings, adminGetUsers, adminOpsSummary, adminGetProviderPlanAnalytics, adminGetProviderOverview, adminGetRevenueTrend, adminGetRevenueBreakdown } from '../../services/api';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/adminNav';
import AdminInsights from './AdminInsights';
import { PageHeader, Card, StatCard, Badge } from '../../components/admin/ui';
import { planLabel } from '../../utils/themeUtils';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

const TABS = [
  { id: 'overview',   label: 'Overview',        to: '/super-dashboard' },
  { id: 'revenue',    label: 'Revenue',          to: '/super-dashboard/revenue' },
  { id: 'providers',  label: 'Hosts',            to: '/super-dashboard/providers' },
  { id: 'bookings',   label: 'Bookings',         to: '/super-dashboard/bookings' },
  { id: 'pending',    label: 'Pending Actions',  to: '/super-dashboard/pending' },
  { id: 'insights',   label: 'Insights',         to: '/super-dashboard/insights' },
];

// Booking status → badge tone. Anything else (pending, no-show) stays a warning, as before.
const STATUS_TONE = { confirmed: 'ok', completed: 'info', cancelled: 'danger' };

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// Host plan → display label. normalizeSlug already collapses explorer/legacy to
// the free tier, so anything not creator/professional/supreme reads as Starter.
const planLabelOf = (p) => planLabel(p, 'Starter');

const STAT_GRID = 'grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4';

// ── Shortcut card (icon, title, one line) ─────────────────────
const QuickLink = ({ to, title, desc, icon }) => (
  <Link to={to} className="flex items-center gap-4 adm-card rounded-lg p-4 transition-colors hover:bg-[var(--adm-card-hover)] adm-focus">
    <span className="w-10 h-10 rounded-sm adm-badge-info flex items-center justify-center flex-shrink-0">
      <Ic d={IC[icon]} size={17} />
    </span>
    <span className="min-w-0">
      <span className="block font-semibold adm-t1 text-sm">{title}</span>
      <span className="block text-[12px] adm-t3 mt-0.5">{desc}</span>
    </span>
    <Ic d={IC.chevR} size={16} className="adm-t3 ml-auto" />
  </Link>
);

// ── Segmented control (chart period / granularity) ────────────
const Segments = ({ label, options, value, onChange }) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-0.5 rounded-sm bg-[var(--adm-hover)] p-0.5">
    {options.map(([k, lbl]) => (
      <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}
        className={`px-3 py-1.5 rounded-sm text-[12px] font-medium transition-colors adm-focus ${value === k ? 'adm-card adm-t1' : 'border border-transparent adm-t2'}`}>
        {lbl}
      </button>
    ))}
  </div>
);

// ── Attention queue pieces (Overview + Pending) ───────────────
// ops is null when the summary failed to load: that must never read as "nothing pending".
const OpsNotice = ({ failed }) => (
  <Card className="flex items-center gap-4">
    <span className={`w-10 h-10 rounded-sm flex items-center justify-center flex-shrink-0 ${failed ? 'adm-badge-danger' : 'adm-badge-ok'}`}>
      <Ic d={failed ? IC.alert : IC.check} size={18} />
    </span>
    <div role={failed ? 'alert' : undefined}>
      <p className="font-semibold adm-t1">{failed ? "Couldn't load pending actions" : 'All clear'}</p>
      <p className="text-sm adm-t2">{failed ? 'Refresh the page to check what is waiting.' : 'Nothing needs attention right now.'}</p>
    </div>
  </Card>
);

const AttentionLink = ({ item, showCount = true, note = 'Needs attention', onClick }) => {
  const tone = !showCount ? 'neutral' : item.severity === 'danger' ? 'danger' : 'warn';
  return (
    <Link to={item.to} onClick={onClick}
      className="adm-card rounded-lg px-4 py-3.5 flex items-center gap-3.5 transition-colors hover:bg-[var(--adm-card-hover)] adm-focus">
      <span className={`w-10 h-10 rounded-sm flex items-center justify-center flex-shrink-0 adm-badge-${tone}`}>
        <Ic d={showCount ? IC.alert : IC.check} size={16} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-semibold adm-t1 text-sm">{item.label}</span>
        <span className="block text-[12px] adm-t3 mt-0.5">{note}</span>
      </span>
      {showCount && <span className="text-xl font-bold adm-t1 tabular-nums">{item.count.toLocaleString('en-IN')}</span>}
      <Ic d={IC.chevR} size={16} className="adm-t3" />
    </Link>
  );
};

// ── Empty state ───────────────────────────────────────────────
const Empty = ({ icon, title, desc }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="w-14 h-14 rounded-2xl bg-[var(--adm-hover)] flex items-center justify-center mb-4">
      <Ic d={IC[icon]} size={22} className="adm-t3" />
    </div>
    <p className="text-base font-semibold adm-t2 mb-1">{title}</p>
    <p className="text-sm adm-t3 max-w-xs">{desc}</p>
  </div>
);

// ── Overview Tab ──────────────────────────────────────────────
const OverviewTab = ({ stats, ops }) => {
  const s = stats || {};
  const num = (v) => (stats ? (v || 0).toLocaleString() : '—');
  const waiting = (ops?.attention || []).filter(i => i.count > 0);
  const cards = [
    { label: 'Platform Revenue', value: stats ? inr(s.revenue) : '—', icon: 'rupee', iconColor: 'green', to: '/super-dashboard/revenue' },
    { label: 'Total Bookings',   value: num(s.bookings), icon: 'calendar', to: '/super-dashboard/bookings' },
    { label: 'Active Hosts',     value: num(s.vendors),  icon: 'building', to: '/super-dashboard/providers' },
    { label: 'Total Users',      value: num(s.users),    icon: 'users' },
    { label: 'Active Services',  value: num(s.services), icon: 'grid', to: '/admin/services' },
    { label: 'Pending Actions',  value: ops ? (ops.totalAttention ?? 0).toLocaleString() : '—', icon: 'alert', iconColor: ops?.totalAttention ? 'amber' : 'neutral', to: '/super-dashboard/pending' },
  ];

  const manage = [
    { title: 'Manage Bookings',  desc: 'View, update status, resolve disputes',    to: '/admin/bookings',        icon: 'calendar' },
    { title: 'Manage Services',  desc: 'Review and moderate provider services',    to: '/admin/services',        icon: 'grid' },
    { title: 'Payouts',          desc: 'Approve and release host payout requests', to: '/admin/finance/payouts', icon: 'rupee' },
    { title: 'Platform Settings',desc: 'Configure fees, maintenance, branding',    to: '/admin/settings',        icon: 'activity' },
    { title: 'Support Chat',     desc: 'Respond to user issues and conversations', to: '/admin/support/chat',    icon: 'clock' },
  ];

  return (
    <div className="space-y-7">
      {/* What is waiting comes first. Server counts, same as the Pending Actions total:
          "Cleared for today" only hides badges on the Pending tab. */}
      <section aria-labelledby="attention-title">
        <div className="flex items-center gap-2 mb-3">
          <h2 id="attention-title" className="!mb-0 text-lg leading-6 font-semibold adm-t1">Needs attention</h2>
          {waiting.length > 0 && (
            <Link to="/super-dashboard/pending" className="ml-auto text-[13px] font-medium text-maroon adm-focus rounded-sm">View all</Link>
          )}
        </div>
        {waiting.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {waiting.map(item => <AttentionLink key={item.key} item={item} />)}
          </div>
        ) : <OpsNotice failed={!ops} />}
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {cards.map(c => <StatCard key={c.label} {...c} />)}
      </div>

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
          <p className="text-sm font-semibold adm-t1">Gross revenue trend</p>
          <p className="text-[12px] adm-t3 mt-0.5">Gross = Total + tax, per period · since 30 Jun 2026 · tap a point for the breakdown</p>
        </div>
        <Segments label="Trend period" options={TREND_GRAN} value={gran} onChange={setGran} />
      </div>

      <p className="text-2xl font-bold adm-t1 tabular-nums mt-2 mb-4">{inr(total)}
        <span className="text-[12px] font-medium adm-t3 ml-2">gross in view</span></p>

      <div ref={box}>
      {err ? (
        <div className="py-10 text-center text-[12px] adm-t3">Couldn't load trend data.</div>
      ) : !data ? (
        <div className="py-10 text-center text-[12px] adm-t3">Loading trend…</div>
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
// 10 cards over 3 rows: revenue streams → lifetime averages → 30-Jun cohort LTV.
const inr0 = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

const RevenueTab = ({ stats }) => {
  const [rb, setRb] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => { adminGetRevenueBreakdown().then(r => setRb(r.data)).catch(() => setErr(true)); }, []);
  const b = rb || {};

  // Loading shows "…", a failed fetch shows "—" — never a misleading ₹0.
  const loading = !rb && !err;
  const money = (v) => (loading ? '…' : err ? '—' : inr(v));
  const money0 = (v) => (loading ? '…' : err ? '—' : inr0(v));

  // Row 1 — revenue streams. Gross = Total + taxes; Total = net income (money kept).
  const revenueCards = [
    { label: 'Gross Revenue',        value: money(b.grossRevenue), icon: 'rupee', iconColor: 'green' },
    { label: 'Total Revenue',        value: money(b.totalRevenue), icon: 'rupee', iconColor: 'green' },
    { label: 'Subscription Revenue', value: money(b.subscriptionRevenue), icon: 'rupee' },
    { label: 'Platform Fee Revenue', value: money(b.platformFeeRevenue), icon: 'rupee' },
  ];
  // Row 2 — average values (rounded to whole ₹).
  const avgCards = [
    { label: 'Avg Revenue / Host',    value: money0(b.ltvPerHost), icon: 'rupee' },
    { label: 'Avg Revenue / Guest',   value: money0(b.ltvPerGuest), icon: 'rupee' },
    { label: 'Avg Revenue / Booking', value: money0(b.revenuePerBooking), icon: 'rupee' },
    { label: 'Avg Revenue / Week',    value: money0(b.revenuePerWeek), icon: 'rupee' },
  ];
  // Row 3 — post-launch registered-user cohort.
  const cohortCards = [
    { label: 'LTV / Registered User', value: money0(b.ltvPerRegisteredUser), icon: 'rupee' },
    { label: 'Govt Tax', value: money(b.govtExtorted), icon: 'rupee', iconColor: 'neutral' },
  ];

  return (
    <div className="space-y-6">
      <p className="text-[12px] adm-t3 -mb-2">
        All figures from <span className="font-semibold adm-t2">30 Jun 2026, 00:00 IST</span> (monetization start). Earlier test payments are excluded.
      </p>
      {err && (
        <p role="alert" className="text-[13px] font-medium text-[color:var(--adm-danger)]">Couldn't load revenue — retry in a moment (server may be waking up).</p>
      )}
      <div className={STAT_GRID}>
        {revenueCards.map(c => <StatCard key={c.label} {...c} />)}
      </div>

      <div className={STAT_GRID}>
        {avgCards.map(c => <StatCard key={c.label} {...c} />)}
      </div>

      <div className={STAT_GRID}>
        {cohortCards.map(c => <StatCard key={c.label} {...c} />)}
      </div>

      <RevenueTrendChart />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        <QuickLink to="/admin/finance/journal" title="Accounting Journal" desc="View double-entry ledger" icon="file" />
        <QuickLink to="/admin/bookings" title="Refunds & Bookings" desc="Issue policy or full refunds" icon="calendar" />
        <QuickLink to="/admin/finance/payouts" title="Payouts" desc="Approve & release" icon="rupee" />
      </div>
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
      <p className="text-sm font-semibold adm-t1 mb-0.5">Plan Share</p>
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
          <p className="text-sm font-semibold adm-t1 mb-0.5">Earnings by Plan</p>
          <p className="text-[12px] adm-t3">Contracted plan value vs cash actually collected</p>
        </div>
        {onPeriod && (
          <Segments label="Collected in" options={EARN_PERIODS} value={period} onChange={onPeriod} />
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
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState(null);
  const [period, setPeriod] = useState('all');
  const [ov, setOv] = useState(null);
  const [ovErr, setOvErr] = useState(false);

  useEffect(() => {
    adminGetUsers({ page: 1, limit: 10, role: 'host' })
      .then(r => setProviders(r.data.users || []))
      .catch(() => {})
      .finally(() => setLoading(false));
    adminGetProviderOverview().then(r => setOv(r.data)).catch(() => setOvErr(true));
  }, []);

  useEffect(() => {
    adminGetProviderPlanAnalytics({ since: periodSince(period) })
      .then(r => setAnalytics(r.data))
      .catch(() => {});
  }, [period]);

  const o = ov || {};
  const ovLoading = !ov && !ovErr;
  const num = (v) => (ovLoading ? '…' : ovErr ? '—' : (Number(v) || 0).toLocaleString('en-IN'));
  const money = (v) => (ovLoading ? '…' : ovErr ? '—' : inr(v));
  const pct = (v) => (ovLoading ? '…' : ovErr ? '—' : `${Number(v) || 0}%`);

  // Row 1 — host overview (all-time; entitlement / verification / suspension independent)
  const row1 = [
    { label: 'Total Hosts',      value: num(o.totalHosts),      icon: 'users' },
    { label: 'Premium Hosts',    value: num(o.premiumHosts),    icon: 'card' },
    { label: 'Free Hosts',       value: num(o.freeHosts),       icon: 'userCheck', iconColor: 'neutral' },
    { label: 'Unverified Hosts', value: num(o.unverifiedHosts), icon: 'alert', iconColor: 'amber', to: '/admin/providers/pending' },
  ];
  // Row 2 — business generated (since 30 Jun 2026)
  const row2 = [
    { label: 'Total Revenue',      value: money(o.completedValue),    icon: 'rupee', iconColor: 'green' },
    { label: 'Completed Bookings', value: num(o.completedBookings),   icon: 'calCheck' },
    { label: 'Upcoming Bookings',  value: num(o.upcomingBookings),    icon: 'calendar' },
    { label: 'Cancel / No-show Rate', value: pct(o.failRate),         icon: 'ban', iconColor: 'red' },
  ];
  // Row 3 — growth
  const row3 = [
    { label: 'New Hosts (30d)',      value: num(o.newHosts30),       icon: 'trendUp' },
    { label: 'Active Hosts (30d)',   value: num(o.activeHosts30),    icon: 'activity' },
    { label: 'Zero-Booking Hosts',   value: num(o.zeroBookingHosts), icon: 'alert', iconColor: 'amber' },
    { label: 'Avg Revenue / Host',   value: money(o.avgRevenuePerHost), icon: 'rupee' },
  ];
  // Row 4 — revenue breakdown (since 30 Jun 2026)
  const row4 = [
    { label: 'GMV (Booking Value)',  value: money(o.gmv),                icon: 'rupee' },
    { label: 'Platform Revenue',     value: money(o.platformRevenue),    icon: 'rupee', iconColor: 'green' },
    { label: 'Subscription Revenue', value: money(o.subscriptionRevenue),icon: 'rupee' },
    { label: 'Booking Fee Revenue',  value: money(o.bookingFeeRevenue),  icon: 'rupee' },
  ];

  return (
    <div className="space-y-5">
      <p className="text-[12px] adm-t3 -mb-1">
        Host counts are all-time. Business &amp; revenue figures are since <span className="font-semibold adm-t2">30 Jun 2026 IST</span> (pre-launch test data excluded).
      </p>
      {[row1, row2, row3, row4].map((row, i) => (
        <div key={i} className={STAT_GRID}>
          {row.map(c => <StatCard key={c.label} {...c} />)}
        </div>
      ))}

      {/* Plan analytics — two columns: share pie + earnings bars */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <PlanSharePie distribution={analytics?.distribution} />
        <PlanEarningsBars planContracted={analytics?.planContracted} planEarnings={analytics?.planEarnings} period={period} onPeriod={setPeriod} />
      </div>

      <Card className="!p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b adm-border">
          <p className="font-semibold adm-t1 text-sm">Active Hosts</p>
          <Link to="/admin/providers/active" className="text-[12px] text-maroon hover:underline font-medium">View all</Link>
        </div>
        {loading ? (
          <SkeletonRows className="px-5" />
        ) : providers.length === 0 ? (
          <Empty icon="building" title="No hosts yet" desc="Hosts will appear here once they register." />
        ) : (
          <div className="divide-y divide-[var(--adm-border)]">
            {providers.map(p => (
              <div key={p.id} className="flex items-center gap-3 px-5 py-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[12px] font-bold flex-shrink-0 bg-maroon">
                  {(p.name || p.email || '?')[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium adm-t1 truncate">{p.name || '—'}</p>
                    <Badge tone={p.is_verified ? 'ok' : 'warn'}>{p.is_verified ? 'Verified' : 'Unverified'}</Badge>
                  </div>
                  <p className="text-[12px] adm-t3 truncate">@{p.username || p.email}</p>
                </div>
                <span className="text-[12px] font-semibold flex-shrink-0 px-2 py-0.5 rounded-sm bg-[var(--adm-hover)] adm-t2">{planLabelOf(p.plan)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

// ── Bookings Tab ──────────────────────────────────────────────
const BookingsTab = ({ stats }) => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminGetBookings({ page: 1, limit: 10 })
      .then(r => setBookings(r.data.bookings || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const num = (v) => (stats ? (v || 0).toLocaleString() : '—');
  const pending = (stats?.bookings || 0) - (stats?.confirmed || 0) - (stats?.cancelled || 0);
  const cards = [
    { label: 'Total',     value: num(stats?.bookings), icon: 'calendar' },
    { label: 'Paid',      value: num(stats?.confirmed), icon: 'calCheck', iconColor: 'green' },
    { label: 'Pending',   value: num(Math.max(0, pending)),     icon: 'clock', iconColor: 'amber' },
    { label: 'Cancelled', value: num(stats?.cancelled), icon: 'ban', iconColor: 'red' },
    { label: 'Disputed',  value: num(stats?.disputed), icon: 'alert', iconColor: 'amber' },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4">
        {cards.map(c => <StatCard key={c.label} {...c} />)}
      </div>
      <Card className="!p-0 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b adm-border">
          <p className="font-semibold adm-t1 text-sm">Recent Bookings</p>
          <Link to="/admin/bookings" className="text-[12px] text-maroon hover:underline font-medium">View all</Link>
        </div>
        {loading ? (
          <SkeletonRows className="px-5" />
        ) : bookings.length === 0 ? (
          <Empty icon="calendar" title="No bookings yet" desc="Bookings will appear here once guests start booking." />
        ) : (
          <div className="divide-y divide-[var(--adm-border)]">
            {bookings.map(b => {
              const dt = new Date(b.scheduled_at);
              return (
                <div key={b.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium adm-t1 truncate">{b.services?.title || 'Service'}</p>
                    <p className="text-[12px] adm-t3">{b.guest_name || b.guest_email} · {dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold adm-t1">{inr(b.services?.price || 0)}</p>
                    <Badge tone={STATUS_TONE[b.status] || 'warn'}><span className="capitalize">{b.status?.replace('_', ' ')}</span></Badge>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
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

const PendingTab = ({ ops }) => {
  const items = ops?.attention || [];
  const clear = ops?.totalAttention === 0;
  const [dismissed, setDismissed] = useState(readDismissed);

  const dismiss = (key) => {
    const next = { ...readDismissed(), [key]: Date.now() };
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* ignore quota */ }
    setDismissed(next);
  };

  return (
    <div className="space-y-4">
      {(!ops || clear) && <OpsNotice failed={!ops} />}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {items.map(item => {
          const isDismissed = !!dismissed[item.key];
          const showCount = item.count > 0 && !isDismissed;
          return (
            <AttentionLink key={item.key} item={item} showCount={showCount}
              note={showCount ? 'Needs attention' : isDismissed && item.count > 0 ? 'Cleared for today' : 'Nothing pending'}
              onClick={() => item.count > 0 && dismiss(item.key)} />
          );
        })}
      </div>
    </div>
  );
};

// ── SuperDashboard ────────────────────────────────────────────
const SuperDashboard = () => {
  const { view } = useParams();
  const navigate  = useNavigate();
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

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Platform overview and key metrics"
        actions={
          <div className="text-[12px] adm-t2">
            {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex items-center gap-1 mb-6 adm-card rounded-md p-1 w-fit max-w-full flex-wrap">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => navigate(tab.to)}
            aria-current={activeTab === tab.id ? 'page' : undefined}
            className={`px-3.5 py-2 rounded-sm text-[13px] font-medium transition-colors adm-focus
              ${activeTab === tab.id ? 'bg-maroon text-white' : 'adm-t2 adm-hoverable'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-2 border-maroon border-t-transparent rounded-full animate-spin" />
            <p className="text-sm adm-t3">Loading dashboard...</p>
          </div>
        </div>
      ) : (
        <>
          {!stats && ['overview', 'bookings'].includes(activeTab) && (
            <p role="alert" className="mb-4 text-[13px] font-medium text-[color:var(--adm-danger)]">Couldn't load platform numbers. Refresh the page to try again.</p>
          )}
          {activeTab === 'overview'  && <OverviewTab  stats={stats} ops={ops} />}
          {activeTab === 'revenue'   && <RevenueTab   stats={stats} />}
          {activeTab === 'providers' && <ProvidersTab />}
          {activeTab === 'bookings'  && <BookingsTab   stats={stats} />}
          {activeTab === 'pending'   && <PendingTab ops={ops} />}
          {activeTab === 'insights'  && <AdminInsights />}
        </>
      )}
    </div>
  );
};

export default SuperDashboard;
