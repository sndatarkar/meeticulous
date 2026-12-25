import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { adminGetBookings, adminGetStats, adminUpdateBooking, adminDeleteBooking, adminExecuteRefund } from '../../services/api';
import toast from 'react-hot-toast';
import { Badge, Btn, PageHeader, StatRow, HistoryChart, FilterBar, SearchBox, Tabs, Table, Pager, usePaged, openDetail, Skeleton, TableSkeleton } from '../../components/admin/ui';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { exportCsv } from '../../components/admin/exportCsv';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { toastError } from '../../utils/toastError';
import { earningsLines, platformRevenue, revenueSplit } from './bookingMoney';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';

// ───────────────────────────────────────────────────────────────
// Admin Bookings — support/operations console
//
// SCOPE NOTE (UI/UX restructure only):
//   The list endpoint (GET /admin/bookings) currently supports only
//   { status, page, limit }. There is NO server-side search or
//   time-aware state filter. Per the redesign brief we do NOT add
//   backend features here, so search + operational-state filtering
//   are done CLIENT-SIDE over a generously-limited fetch. A real
//   backend search/state endpoint is future work (see TODO below).
//
//   Likewise: Disputes (no `dispute` column), Payouts (P2 not built),
//   Session start/end timestamps, meeting provider/id, vendor phone,
//   and several actions are PLACEHOLDERS. They are intentionally left
//   visible + active-styled and wired to notImplemented() so the final
//   workflow is locked in before the backend lands.
// ───────────────────────────────────────────────────────────────

// TODO(backend): add GET /admin/bookings search params (q matches
// booking id / guest_phone / guest_email) + server-side operational
// state filter so we can drop the high-limit client-side fetch below.
const FETCH_LIMIT = 200;

// Abuse signal: bookings with this many or more guest-initiated reschedules
// get an amber warning badge in the list row and mobile card.
const RESCHEDULE_ALERT_THRESHOLD = 3;


// ── Status model ──────────────────────────────────────────────────
// Keyed by the DB `booking.status` field (NOT time-derived). Colours:
// Confirmed green · Completed maroon · Cancelled red · Disputed amber ·
// Pending gray. `disputed` has no backend source yet (no dispute column)
// so the Disputed tab stays empty — the icon/colour are designed for when
// it lands. Mapping is shared by the list (icon-only) and the modal
// (full pill) so status reads identically across every booking view.
const STATUS = {
  pending:   { label: 'Pending',   icon: IC.clock,       tone: 'neutral' },
  confirmed: { label: 'Confirmed', icon: IC.check,       tone: 'ok' },
  completed: { label: 'Completed', icon: IC.checkCircle, tone: 'info' },
  cancelled: { label: 'Cancelled', icon: IC.xCircle,     tone: 'danger' },
  disputed:  { label: 'Disputed',  icon: IC.alert,       tone: 'warn' },
};
const statusKey = (b) => (b && STATUS[b.status]) ? b.status : 'pending';

// Customer→platform payment (NOT vendor payout). Labels say money direction
// ("Received") so "Unpaid" can't be misread as "vendor not paid out".
const PAYMENT = {
  paid:     { label: 'Received', tone: 'ok' },
  unpaid:   { label: 'Pending',  tone: 'neutral' },
  refunded: { label: 'Refunded', tone: 'info' },
};

// Tabs map 1:1 to the /admin/bookings/:filter routes (sidebar). Filtering
// is by booking.status. Pending bookings surface only under "All".
const TABS = [
  { key: 'all',       label: 'All',       to: '/admin/bookings' },
  { key: 'confirmed', label: 'Confirmed', to: '/admin/bookings/confirmed' },
  { key: 'completed', label: 'Completed', to: '/admin/bookings/completed' },
  { key: 'cancelled', label: 'Cancelled', to: '/admin/bookings/cancelled' },
  { key: 'disputed',  label: 'Disputed',  to: '/admin/bookings/disputed' },
  // Abandoned is NOT a booking.status — it's a derived state (see isAbandoned).
  // Guest started a booking, never paid, and left it stale. The ops dashboard
  // "Abandoned bookings" card links here.
  { key: 'abandoned', label: 'Abandoned', to: '/admin/bookings/abandoned' },
];

// Abandoned = pending + unpaid + older than the 1h grace window. Mirrors the
// ops-summary count (opsAdminController: status=pending, payment_status=unpaid,
// created_at < 1h ago) so the dashboard card and this tab agree.
const ABANDON_GRACE_MS = 60 * 60 * 1000;
const isAbandoned = (b) => b
  && b.status === 'pending'
  && b.payment_status === 'unpaid'
  && b.created_at != null
  && (Date.now() - new Date(b.created_at).getTime()) >= ABANDON_GRACE_MS;

// ── Formatting helpers ────────────────────────────────────────────
const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const shortId = (id) => (id ? `#${String(id).slice(0, 8).toUpperCase()}` : '#—');
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
const endTime = (b) => {
  const durMin = b.services?.duration || 30;
  return new Date(new Date(b.scheduled_at).getTime() + durMin * 60000);
};
const meetingProvider = (link) => {
  if (!link) return '—';
  if (/meet\.google/.test(link)) return 'Google Meet';
  if (/zoom\./.test(link)) return 'Zoom';
  return 'Online';
};
const meetingId = (link) => {
  if (!link) return '—';
  try { return new URL(link).pathname.split('/').filter(Boolean).pop() || '—'; }
  catch { return '—'; }
};
const copy = (val, label) => {
  if (!val) return toast.error(`No ${label} to copy`);
  navigator.clipboard?.writeText(val).then(() => toast.success(`${label} copied`)).catch(() => toast.error('Copy failed'));
};
// Single sink for every not-yet-built action so the workflow stays visible.
const notImplemented = (name) => toast(`${name} — coming soon`);

// ── Small presentational atoms ────────────────────────────────────
// Full pill (dot + label) — used inside the modal where space allows.
const StatusBadge = ({ status }) => {
  const s = STATUS[status] || STATUS.pending;
  return <Badge tone={s.tone}><span className="w-1.5 h-1.5 rounded-full bg-current" />{s.label}</Badge>;
};

// Icon-only status (list Status column). Coloured icon in a tinted chip;
// native tooltip shows the full status name. Same colour scheme as the pill.
const StatusIcon = ({ status }) => {
  const s = STATUS[status] || STATUS.pending;
  return (
    <span title={s.label} aria-label={s.label}
      className={`inline-flex flex-shrink-0 items-center justify-center w-7 h-7 rounded-lg adm-badge-${s.tone}`}>
      <Ic d={s.icon} size={15} />
    </span>
  );
};

const PaymentPill = ({ status, bookingStatus }) => {
  // A cancelled + unpaid booking will never be paid, so a "Pending" pill there
  // reads as "awaiting payment" for a dead row. Show a neutral dash instead.
  // (cancelled + paid/refunded still show Received/Refunded — money did move.)
  if (bookingStatus === 'cancelled' && status === 'unpaid')
    return <span className="adm-t3 text-[12px]" title="No payment — booking cancelled">—</span>;
  const p = PAYMENT[status] || PAYMENT.unpaid;
  return <Badge tone={p.tone}>{p.label}</Badge>;
};

const IconBtn = ({ icon, label, onClick, href, tone = 'gray' }) => {
  const tones = {
    gray:    'adm-t3 hover:text-[color:var(--adm-text-1)] adm-hoverable',
    primary: 'text-maroon adm-hoverable',
    danger:  'text-maroon adm-hoverable',
  };
  const cls = `inline-flex items-center justify-center w-8 h-8 min-h-[40px] rounded-lg transition-colors ${tones[tone]}`;
  if (href) return <a href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} className={cls}><Ic d={icon} size={16} /></a>;
  return <button type="button" title={label} aria-label={label} onClick={onClick} className={cls}><Ic d={icon} size={16} /></button>;
};

// Action button used inside the detail modal's Actions sections.
const ActionBtn = ({ icon, label, onClick, href, variant = 'default' }) => {
  const variants = {
    default: 'adm-card adm-t2 adm-hoverable',
    primary: 'bg-maroon text-white hover:bg-maroon-700',
    danger:  'adm-card text-maroon adm-hoverable',
  };
  const cls = `btn inline-flex items-center justify-center gap-2 px-3 py-2 text-[13px] font-medium transition-colors ${variants[variant]}`;
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}><Ic d={icon} size={15} />{label}</a>;
  return <button type="button" onClick={onClick} className={cls}><Ic d={icon} size={15} />{label}</button>;
};

// ── Booking card (mobile fast-scan) ───────────────────────────────
const BookingCard = ({ b, status, onView, onEdit, onDelete }) => {
  const amount = Number(b.customer_total ?? b.services?.price ?? 0);
  const rev = platformRevenue(b);
  return (
    <div className="adm-card rounded-md p-4"
      onClick={() => onView(b)}>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <StatusIcon status={status} />
        <code className="text-[12px] font-bold adm-t1 font-mono">{shortId(b.id)}</code>
        <PaymentPill status={b.payment_status} bookingStatus={b.status} />
        {Number(b.reschedule_count) >= RESCHEDULE_ALERT_THRESHOLD && (
          <Badge tone="warn" title={`${b.reschedule_count} reschedules`}>
            <Ic d={IC.alert} size={12} />{b.reschedule_count}× resched
          </Badge>
        )}
        <span className="ml-auto font-bold text-sm adm-t1 tabular-nums">{inr(amount)}</span>
      </div>
      <p className="text-[13px] font-semibold adm-t1 truncate">{b.services?.title || 'Service'}</p>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 mt-1 text-[12px]">
        <p className="truncate"><span className="adm-t3">Customer </span><span className="font-medium adm-t2">{b.guest_name || '—'}</span></p>
        <p className="truncate"><span className="adm-t3">Host </span><span className="font-medium adm-t2">{b.profiles?.name || '—'}</span></p>
      </div>
      <div className="flex items-center justify-between mt-2 pt-2 border-t adm-border">
        <span className="inline-flex items-center gap-1.5 text-[12px] adm-t3 tabular-nums">
          <Ic d={IC.calendar} size={13} className="adm-t3" />{fmtDate(b.scheduled_at)} · {fmtTime(b.scheduled_at)}
        </span>
        <span className="text-[12px] adm-t3">Rev <span className="font-semibold text-[color:var(--adm-ok)] tabular-nums">{rev == null ? '—' : inr(rev)}</span></span>
      </div>
      <div className="flex items-center gap-0.5 justify-end mt-1" onClick={(e) => e.stopPropagation()}>
        <IconBtn icon={IC.eye}    label="View details" tone="primary" onClick={() => onView(b)} />
        <IconBtn icon={IC.pencil} label="Edit booking"  tone="gray"    onClick={() => onEdit(b)} />
        <IconBtn icon={IC.trash}  label="Delete booking" tone="danger"  onClick={() => onDelete(b)} />
      </div>
    </div>
  );
};

// ── Booking table (desktop) ───────────────────────────────────────
const two = (top, sub, width) => (
  <>
    <span className={`block truncate font-medium adm-t1 ${width}`}>{top}</span>
    {sub && <span className={`block truncate text-[12px] adm-t3 ${width}`}>{sub}</span>}
  </>
);
const bookingColumns = (onEdit, onDelete) => [
  { key: 'id', label: 'Booking ID', className: '!px-3 first:!pl-5', render: ({ b }) => (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="font-semibold adm-t1 tabular-nums">{shortId(b.id)}</span>
      {Number(b.reschedule_count) >= RESCHEDULE_ALERT_THRESHOLD && (
        <Badge tone="warn" title={`${b.reschedule_count} reschedules`}><Ic d={IC.alert} size={12} />{b.reschedule_count}× resched</Badge>
      )}
    </span>) },
  { key: 'status', label: 'Status', className: '!px-3', render: ({ status }) => <StatusBadge status={status} /> },
  { key: 'service', label: 'Service', className: '!px-3', render: ({ b }) => two(b.services?.title || 'Service', `${b.services?.duration || 30} min`, 'max-w-[160px]') },
  { key: 'host', label: 'Host', className: '!px-3', render: ({ b }) => two(b.profiles?.name || '—', b.profiles?.username && `@${b.profiles.username}`, 'max-w-[140px]') },
  { key: 'customer', label: 'Customer', className: '!px-3', render: ({ b }) => two(b.guest_name || '—', b.guest_email || '—', 'max-w-[170px]') },
  { key: 'when', label: 'Date & time', className: '!px-3 whitespace-nowrap', render: ({ b }) => <><span className="block">{fmtDate(b.scheduled_at)}</span><span className="block text-[12px] adm-t3 tabular-nums">{fmtTime(b.scheduled_at)}</span></> },
  { key: 'amount', label: 'Amount', className: '!px-3 text-right', render: ({ b }) => <span className="font-bold adm-t1 tabular-nums">{inr(b.customer_total ?? b.services?.price)}</span> },
  { key: 'payment', label: 'Payment', className: '!px-3', render: ({ b }) => <PaymentPill status={b.payment_status} bookingStatus={b.status} /> },
  // Revenue = platform take
  { key: 'revenue', label: 'Revenue', className: '!px-3 text-right', render: ({ b }) => {
    const rev = platformRevenue(b);
    return <span className="font-semibold text-[color:var(--adm-ok)] tabular-nums">{rev == null ? '—' : inr(rev)}</span>;
  } },
  { key: 'actions', label: <span className="sr-only">Actions</span>, className: '!px-2', render: ({ b }) => (
    <span className="flex justify-end" onClick={(e) => e.stopPropagation()}>
      <IconBtn icon={IC.pencil} label="Edit booking" tone="gray" onClick={() => onEdit(b)} />
      <IconBtn icon={IC.trash} label="Delete booking" tone="danger" onClick={() => onDelete(b)} />
    </span>) },
];

const CSV = [
  ['Booking ID', ({ b }) => b.id], ['Status', ({ status }) => STATUS[status].label], ['Service', ({ b }) => b.services?.title],
  ['Host', ({ b }) => b.profiles?.name], ['Customer', ({ b }) => b.guest_name], ['Customer email', ({ b }) => b.guest_email],
  ['Customer phone', ({ b }) => b.guest_phone], ['Session', ({ b }) => b.scheduled_at], ['Amount', ({ b }) => b.customer_total ?? b.services?.price],
  ['Payment', ({ b }) => b.payment_status], ['Platform revenue', ({ b }) => platformRevenue(b)],
];

const SERIES = [
  { key: 'total', label: 'All bookings' },
  { key: 'paid', label: 'Paid' },
  { key: 'other', label: 'Not paid or refunded' },
];
const share = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '—');

// ── Detail modal: world-class 3-column ops console ────────────────
//
// Layout: sticky header · left snapshot (20%) · tabbed center (55%) ·
//   sticky action panel (25%). Collapses to a single vertical scroll
//   below lg. Many actions/fields depend on backend that isn't built
//   yet (payout P2, session start/end ts, vendor phone, disputes,
//   audit log, refund/note/dispute) — those stay visible + wired to
//   notImplemented() so the workflow is locked in before the API lands.

// Payout / settlement status (P2 not built — derived from snapshots).
const PAYOUT = {
  settled:                 { label: 'Settled',      tone: 'ok' },
  eligible_for_settlement: { label: 'Eligible',     tone: 'info' },
  pending_completion:      { label: 'Pending',      tone: 'warn' },
  not_eligible:            { label: 'Not eligible', tone: 'neutral' },
};
const payoutKey = (b) => b.settled_at ? 'settled'
  : (b.settlement_status || (b.payment_status === 'paid' ? 'pending_completion' : 'not_eligible'));
const PayoutPill = ({ b }) => {
  const p = PAYOUT[payoutKey(b)] || PAYOUT.not_eligible;
  return <Badge tone={p.tone}>{p.label}</Badge>;
};

// mailto with URL-encoded subject referencing the booking id.
const mailto = (email, b) => email
  ? `mailto:${email}?subject=${encodeURIComponent(`About your booking ID ${shortId(b.id)}`)}`
  : undefined;

// Never show the full meeting URL by default — reveal on hover.
const shortUrl = (link) => {
  if (!link) return '—';
  try {
    const u = new URL(link);
    const seg = u.pathname.replace(/^\/+/, '');
    return `${u.host}/${seg.slice(0, 3)}${seg.length > 3 ? '…' : ''}`;
  } catch { return link.length > 24 ? `${link.slice(0, 24)}…` : link; }
};

// ── Detail-modal presentational atoms ─────────────────────────────
const Card = ({ title, icon, action, children, className = '' }) => (
  <div className={`adm-card rounded-md ${className}`}>
    {title && (
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1.5">
        <h4 className="flex items-center gap-2 text-[12px] font-semibold adm-t3">
          {icon && <Ic d={icon} size={13} className="adm-t3" />}{title}
        </h4>
        {action}
      </div>
    )}
    <div className="px-4 pb-3">{children}</div>
  </div>
);

const Field = ({ label, value, mono, children }) => (
  <div className="flex items-center justify-between gap-4 py-[5px] border-b adm-border last:border-0">
    <span className="text-[12px] adm-t3 flex-shrink-0">{label}</span>
    {children || (
      <span className={`text-[12.5px] adm-t1 text-right truncate tabular-nums ${mono ? 'font-mono' : 'font-medium'}`}>{value ?? '—'}</span>
    )}
  </div>
);

const CopyField = ({ label, value, mono = true }) => (
  <div className="flex items-center justify-between gap-2 py-[5px] border-b adm-border last:border-0">
    <span className="text-[12px] adm-t3 flex-shrink-0">{label}</span>
    <span className="flex items-center gap-1 min-w-0">
      <span className={`text-[12.5px] adm-t1 truncate ${mono ? 'font-mono' : 'font-medium'}`}>{value || '—'}</span>
      {value && <IconBtn icon={IC.copy} label={`Copy ${label}`} onClick={() => copy(value, label)} />}
    </span>
  </div>
);

// Contact card: clickable envelope sits BEFORE the email; the email text
// itself is plain (not a link), per the brief. `accent` tints the header
// icon + adds a colored top rule (blue = customer, crimson = vendor).
const CONTACT_ACCENTS = {
  blue:    { rule: '!border-t-maroon-400', chip: 'adm-badge-info' },
  crimson: { rule: '!border-t-rose-400',   chip: 'adm-badge-neutral' },
  gray:    { rule: '',                     chip: 'adm-badge-neutral' },
};
const ContactCard = ({ title, icon, name, email, phone, b, mailLabel, extra, accent = 'gray' }) => {
  const a = CONTACT_ACCENTS[accent] || CONTACT_ACCENTS.gray;
  return (
    <div className={`adm-card !border-t-2 ${a.rule} rounded-md`}>
      <div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1.5">
        <h4 className="flex items-center gap-2 text-[12px] font-semibold adm-t3">
          <span className={`w-5 h-5 rounded-md flex items-center justify-center ${a.chip}`}><Ic d={icon} size={12} /></span>
          {title}
        </h4>
        <div className="flex items-center gap-0.5">
          <IconBtn icon={IC.call} label={`Call ${title.split(' ')[0]}`} href={phone ? `tel:${phone}` : undefined} onClick={phone ? undefined : () => toast.error('No phone on file')} />
          {extra}
        </div>
      </div>
      <div className="px-4 pb-3">
        <Field label="Name" value={name} />
        <div className="flex items-center justify-between gap-2 py-[5px] border-b adm-border">
          <span className="text-[12px] adm-t3">Email</span>
          <span className="flex items-center gap-1 min-w-0">
            <IconBtn icon={IC.mail} label={mailLabel} href={mailto(email, b)} onClick={email ? undefined : () => toast.error('No email on file')} />
            <span className="text-[12.5px] font-medium adm-t1 truncate">{email || '—'}</span>
            {email && <IconBtn icon={IC.copy} label="Copy email" onClick={() => copy(email, 'Email')} />}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 py-[5px]">
          <span className="text-[12px] adm-t3">Phone</span>
          <span className="flex items-center gap-1 min-w-0">
            <span className="text-[12.5px] font-medium adm-t1 truncate">{phone || '—'}</span>
            {phone && <IconBtn icon={IC.copy} label="Copy phone" onClick={() => copy(phone, 'Phone')} />}
          </span>
        </div>
      </div>
    </div>
  );
};

// ── Net-earnings card (left-column anchor) ────────────────────────
// Itemized breakdown straight from existing booking fields. Renders
// `—` for any null field; never NaN/₹0 from missing data.
const EarningsLine = ({ label, value, sign }) => (
  <div className="flex items-center justify-between gap-3 py-[5px] text-[12.5px]">
    <span className="adm-t3">{label}</span>
    <span className="font-medium adm-t1 tabular-nums whitespace-nowrap">
      {value == null ? '—' : `${sign === '−' ? '−' : ''}${inr(value)}`}
    </span>
  </div>
);
const EarningsCard = ({ b }) => {
  const net = b.vendor_amount;
  const lines = earningsLines(b);
  return (
    <div className="rounded-xl border adm-border bg-[var(--adm-ok-bg)] p-4">
      <h4 className="flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--adm-ok)] mb-1.5">
        <Ic d={IC.wallet} size={13} />Net Earnings From This Booking
      </h4>
      <div className="divide-y divide-[var(--adm-border)]">
        {lines.map((l, i) => <EarningsLine key={i} {...l} />)}
      </div>
      <div className="flex items-center justify-between gap-3 pt-2.5 mt-1 border-t-2 adm-border">
        <span className="text-[12px] font-semibold adm-t2">Final Net Earnings</span>
        <span className="text-[20px] font-bold text-[color:var(--adm-ok)] tabular-nums leading-none">{net == null ? '—' : inr(net)}</span>
      </div>
    </div>
  );
};

// ── Dependency-free SVG donut + legend ────────────────────────────
const PieChart = ({ segments }) => {
  const data = segments.filter(s => Number(s.value) > 0);
  const sum = data.reduce((s, x) => s + Number(x.value), 0);
  if (!sum) return <p className="text-[12px] adm-t3 py-2">Breakdown unavailable for this booking.</p>;
  const r = 54, c = 70, C = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
      <div className="relative flex-shrink-0">
        <svg width="140" height="140" viewBox="0 0 140 140" className="-rotate-90">
          <circle cx={c} cy={c} r={r} fill="none" strokeWidth="28" style={{ stroke: 'var(--adm-hover)' }} />
          {data.map((s, i) => {
            const len = (Number(s.value) / sum) * C;
            const el = (
              <circle key={i} cx={c} cy={c} r={r} fill="none" strokeWidth="28" style={{ stroke: s.color }}
                strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} strokeLinecap="butt" />
            );
            acc += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-[12px] adm-t3">Total</span>
          <span className="text-[13px] font-bold adm-t1 tabular-nums">{inr(sum)}</span>
        </div>
      </div>
      <ul className="flex-1 min-w-[260px] space-y-1.5">
        {data.map((s, i) => (
          <li key={i} className="flex items-center gap-2 text-[12px]">
            <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: s.color }} />
            <span className="adm-t2 flex-1 truncate">{s.label}</span>
            <span className="font-semibold adm-t1 tabular-nums">{inr(s.value)}</span>
            <span className="adm-t3 tabular-nums w-9 text-right">{Math.round((Number(s.value) / sum) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ── Static, always-inactive Google Maps placeholder ───────────────
const MapsPlaceholder = () => (
  <Card title="Host Location" icon={IC.mapPin}>
    <div className="py-6 flex flex-col items-center text-center">
      <div className="w-11 h-11 rounded-xl bg-[var(--adm-hover)] flex items-center justify-center mb-3"><Ic d={IC.mapPin} size={20} className="adm-t3" /></div>
      <p className="text-[12px] adm-t3 max-w-[230px] mb-3 leading-relaxed">
        Host location — coming soon. Once hosts add a business address to their profile, an Open in Google Maps button appears here.
      </p>
      <button type="button" disabled aria-disabled="true"
        className="btn adm-card inline-flex items-center gap-2 px-3 py-2 text-[12.5px] font-medium adm-t3 opacity-60 cursor-not-allowed">
        <Ic d={IC.external} size={14} />Open in Google Maps
      </button>
    </div>
  </Card>
);

// ── Compact "More" dropdown for secondary actions ─────────────────
const MoreMenu = ({ items }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative" onBlur={() => setTimeout(() => setOpen(false), 120)}>
      <button type="button" onClick={() => setOpen(o => !o)}
        className="btn adm-card inline-flex items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-medium adm-t2 adm-hoverable transition-colors">
        <Ic d={IC.more} size={15} />More
      </button>
      {open && (
        <div className="absolute right-0 bottom-11 z-20 w-52 adm-card rounded-md shadow-lg py-1">
          {items.map((it, i) => (
            <MenuItem key={i} icon={it.icon} label={it.label} onClick={() => { setOpen(false); it.onClick?.(); }} />
          ))}
        </div>
      )}
    </div>
  );
};

// Lifecycle events — REAL timestamps only. No fake "pending session" rows
// (they read as broken). Terminal node is Cancelled or Completed.
const lifecycle = (b) => {
  const events = [
    { label: 'Booking Created',  at: b.created_at, done: !!b.created_at },
    { label: 'Payment Received', at: b.paid_at,    done: b.payment_status === 'paid' || !!b.paid_at },
    { label: 'Host Confirmed', at: null,         done: ['confirmed', 'completed'].includes(b.status) },
  ];
  if (b.status === 'cancelled') {
    events.push({ label: 'Cancelled', at: b.updated_at, done: true, cancelled: true });
  } else {
    events.push({ label: 'Completed', at: b.completed_at, done: b.status === 'completed' || !!b.completed_at });
  }
  return events;
};

// Node fill per event: cancelled = rose, done = green, else hollow.
const nodeFill = (e) => e.cancelled ? 'bg-rose-600 text-white'
  : e.done ? 'bg-[var(--green-600)] text-white' : 'bg-[var(--adm-card)] border-2 adm-border';
const connFill = (e) => e.cancelled ? 'bg-rose-400' : e.done ? 'bg-[var(--green-600)]' : 'bg-[var(--adm-border)]';

// Horizontal on desktop (spec), vertical on mobile.
const LifecycleTimeline = ({ b }) => {
  const events = lifecycle(b);
  const n = events.length;
  return (
    <>
      {/* Horizontal (md+) */}
      <div className="hidden md:flex items-start pt-1">
        {events.map((e, i) => (
          <div key={i} className="flex-1 flex flex-col items-center text-center relative px-1">
            {i < n - 1 && <span className={`absolute top-[9px] left-1/2 w-full h-[2px] ${connFill(events[i + 1])}`} />}
            <span className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${nodeFill(e)}`}>
              {e.done && <Ic d={e.cancelled ? IC.x : IC.check} size={11} strokeWidth={3} />}
            </span>
            <span className={`mt-2 text-[12px] leading-tight ${e.cancelled ? 'font-semibold text-[color:var(--adm-danger)]' : e.done ? 'font-semibold adm-t1' : 'adm-t3'}`}>{e.label}</span>
            {e.at && <span className="mt-0.5 text-[12px] adm-t3 tabular-nums">{fmtDate(e.at)}<br />{fmtTime(e.at)}</span>}
          </div>
        ))}
      </div>
      {/* Vertical (mobile) */}
      <ol className="md:hidden relative ml-1">
        {events.map((e, i) => (
          <li key={i} className="flex gap-3 pb-3 last:pb-0 relative">
            {i < n - 1 && <span className={`absolute left-[8px] top-5 bottom-0 w-[2px] ${connFill(events[i + 1])}`} />}
            <span className={`relative z-10 mt-0.5 w-[18px] h-[18px] rounded-full flex items-center justify-center flex-shrink-0 ${nodeFill(e)}`}>
              {e.done && <Ic d={e.cancelled ? IC.x : IC.check} size={10} strokeWidth={3} />}
            </span>
            <div className="flex-1 min-w-0 flex items-baseline justify-between gap-2">
              <span className={`text-[12.5px] ${e.cancelled ? 'font-medium text-[color:var(--adm-danger)]' : e.done ? 'font-medium adm-t1' : 'adm-t3'}`}>{e.label}</span>
              {e.at && <span className="text-[12px] adm-t3 flex-shrink-0 tabular-nums">{fmtDate(e.at)} · {fmtTime(e.at)}</span>}
            </div>
          </li>
        ))}
      </ol>
    </>
  );
};

// Tab in the center column.
const TabBtn = ({ active, label, onClick }) => (
  <button type="button" onClick={onClick}
    className={`relative px-3 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap
      ${active ? 'adm-t1' : 'adm-t3 hover:text-[color:var(--adm-text-1)]'}`}>
    {label}
    {active && <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-maroon" />}
  </button>
);

// Action-panel button (full width, icon-left).
const PanelBtn = ({ icon, label, onClick, href, tone = 'default' }) => {
  const tones = {
    default: 'adm-card adm-t2 adm-hoverable',
    primary: 'bg-maroon text-white hover:bg-maroon-700',
    success: 'bg-[var(--green-600)] text-white hover:bg-[var(--green-700)]',
    danger:  'adm-card text-maroon adm-hoverable',
  };
  const cls = `btn w-full inline-flex items-center gap-2.5 px-3 py-2 text-[12.5px] font-medium transition-colors ${tones[tone]}`;
  const inner = <><Ic d={icon} size={15} className="flex-shrink-0" /><span className="truncate">{label}</span></>;
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls}>{inner}</a>;
  return <button type="button" onClick={onClick} className={cls}>{inner}</button>;
};

const PanelGroup = ({ title, children }) => (
  <div>
    <h5 className="text-[12px] font-semibold adm-t3 mb-1.5 px-0.5">{title}</h5>
    <div className="space-y-1.5">{children}</div>
  </div>
);

const MenuItem = ({ icon, label, onClick, href }) => {
  const cls = 'w-full flex items-center gap-2.5 px-3 py-2 text-[12.5px] adm-t2 adm-hoverable transition-colors';
  const inner = <><Ic d={icon} size={14} className="adm-t3" />{label}</>;
  if (href) return <a href={href} target="_blank" rel="noreferrer" className={cls} onClick={onClick}>{inner}</a>;
  return <button type="button" className={cls} onClick={onClick}>{inner}</button>;
};

const DETAIL_TABS = ['Overview', 'Timeline', 'Meeting', 'Financials', 'Logs'];

const BookingDetailModal = ({ b, status, onClose, onEdit, onCancel, onDelete, onMarkComplete, onRefund }) => {
  const [tab, setTab] = useState('Overview');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // 'cancel' | 'delete' | 'refund' | 'force-refund' | null
  const [delText, setDelText] = useState('');
  const panelRef = useRef(null);

  // Lock body scroll while open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Keyboard: ESC closes (menu → confirm → modal). Cmd/Ctrl+C copies the
  // booking id when nothing is selected. Tab is trapped within the panel.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (menuOpen) { setMenuOpen(false); return; }
        if (confirm) { setConfirm(null); return; }
        onClose();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
        if (!window.getSelection?.().toString()) { copy(b.id, 'Booking ID'); }
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const f = panelRef.current.querySelectorAll('a[href],button:not([disabled]),input,select,[tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [b.id, onClose, menuOpen, confirm]);

  useEffect(() => { setDelText(''); }, [confirm]);

  // Confirmation-dialog copy per action. Refund modes map to the execute endpoint:
  // 'refund' → tiered policy amount; 'force-refund' → full customer_total.
  const payoutSettled = b.transfer_status === 'processed';
  const CONFIRM_META = {
    delete:         { icon: IC.trash,   title: 'Delete booking permanently?', body: 'This removes the booking and cannot be undone.', btn: 'Delete Forever' },
    cancel:         { icon: IC.ban,     title: 'Cancel this booking?',        body: 'The booking will be marked cancelled. The customer and host are not auto-notified.', btn: 'Cancel Booking' },
    refund:         { icon: IC.refresh, title: 'Issue a policy refund?',      body: 'Refunds the guest the eligible amount for the cancellation window (≥24h: full service price · 6–24h: 50% · under 6h: nothing). Platform fee & GST are non-refundable. The exact amount is computed on confirm.', btn: 'Issue Refund' },
    'force-refund': { icon: IC.wallet,  title: 'Force a full refund?',        body: `Refunds the entire amount the guest paid${b.customer_total ? ` (${inr(b.customer_total)})` : ''}. Use only when we or the host are at fault.`, btn: 'Force Refund' },
  };
  const cm = confirm ? CONFIRM_META[confirm] : null;
  const isRefund = confirm === 'refund' || confirm === 'force-refund';

  if (!b) return null;

  const host = b.profiles || {};
  const dur = b.services?.duration || 30;
  const servicePrice = Number(b.services?.price || 0);
  const total = Number(b.customer_total ?? b.services?.price ?? 0);
  const platformFee = b.platform_fee_amount;
  const vendorEarnings = b.vendor_amount;
  const taxes = (Number(b.platform_fee_gst) || 0) + (Number(b.commission_gst) || 0) + (Number(b.razorpay_tax_actual) || 0);
  const requiredId = String(b.id).slice(0, 8).toUpperCase();
  const timeRange = `${fmtTime(b.scheduled_at)} – ${fmtTime(endTime(b))}`;

  // Action visibility (spec 4.2): Mark Completed for any active booking;
  // Cancel hidden once terminal.
  const showMarkComplete = !['completed', 'cancelled'].includes(b.status);
  const showCancel = !['cancelled', 'completed'].includes(b.status);

  const split = revenueSplit(b); // four buckets that add up to the customer payment
  const pieSegments = [
    { label: 'Host',          value: split.host,   color: 'var(--adm-ok)' },
    { label: 'Razorpay',        value: split.razorpay, color: 'var(--mt-marigold)' },
    { label: 'Govt (GST, TDS, TCS)', value: split.govt,     color: 'var(--adm-text-3)' },
    { label: 'Us (Net Income)', value: split.us,       color: 'var(--adm-accent)' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label="Booking details">
      <div className="absolute inset-0 bg-black/50 animate-[fadeIn_.15s_ease-out]" onClick={onClose} />
      <div ref={panelRef} tabIndex={-1} onMouseDown={() => menuOpen && setMenuOpen(false)}
        className="relative adm-card w-full sm:max-w-[1480px] h-[94vh] sm:h-[88vh] rounded-t-2xl sm:rounded-md flex flex-col overflow-hidden outline-none animate-[slideUp_.18s_ease-out]">

        {/* ── Sticky header ── */}
        <header className="flex items-center gap-3 px-3 sm:px-4 py-2.5 border-b adm-border flex-shrink-0">
          {/* Left: back + id copy */}
          <div className="flex items-center gap-0.5 flex-shrink-0">
            <IconBtn icon={IC.arrowL} label="Back" onClick={onClose} />
            <IconBtn icon={IC.copy} label="Copy booking ID" onClick={() => copy(b.id, 'Booking ID')} />
          </div>
          {/* Center: slim identity — service · date · time · duration */}
          <div className="flex-1 min-w-0">
            <h3 className="text-[14px] font-bold adm-t1 truncate">{b.services?.title || 'Service'}</h3>
            <p className="text-[12px] adm-t3 truncate tabular-nums">
              {fmtDate(b.scheduled_at)} · {timeRange} · {dur} min
            </p>
          </div>
          {/* Right: more + close */}
          <div className="flex items-center gap-0.5 flex-shrink-0 relative">
            <button type="button" title="More actions" aria-label="More actions"
              onClick={(e) => { e.stopPropagation(); setMenuOpen(o => !o); }}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg adm-t3 hover:text-[color:var(--adm-text-1)] adm-hoverable transition-colors">
              <Ic d={IC.more} size={16} />
            </button>
            <IconBtn icon={IC.x} label="Close" onClick={onClose} />
            {menuOpen && (
              <div className="absolute right-0 top-9 z-[56] w-52 adm-card rounded-md shadow-lg py-1" onMouseDown={(e) => e.stopPropagation()}>
                <MenuItem icon={IC.copy} label="Copy Booking ID" onClick={() => { copy(b.id, 'Booking ID'); setMenuOpen(false); }} />
                <MenuItem icon={IC.link2} label="Copy Meeting Link" onClick={() => { copy(b.meeting_link, 'Link'); setMenuOpen(false); }} />
                {host.username && <MenuItem icon={IC.external} label="View Host Profile" href={`/${host.username}`} onClick={() => setMenuOpen(false)} />}
                <MenuItem icon={IC.pencil} label="Edit Booking" onClick={() => { onEdit(b); setMenuOpen(false); }} />
              </div>
            )}
          </div>
        </header>

        {/* ── Body: 3 columns on lg, single scroll below ── */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden lg:flex">

          {/* Left: earnings anchor + primary actions + condensed snapshot */}
          <aside className="lg:w-[272px] lg:flex-shrink-0 lg:overflow-y-auto bg-[var(--adm-bg)] border-b lg:border-b-0 lg:border-r adm-border p-4 space-y-4">
            <EarningsCard b={b} />

            {/* Action buttons */}
            <div className="space-y-1.5">
              <PanelBtn icon={IC.pencil} label="Edit Booking" tone="primary" onClick={() => onEdit(b)} />
              {showMarkComplete && <PanelBtn icon={IC.checkCircle} label="Mark Completed" tone="success" onClick={() => onMarkComplete?.()} />}
              {showCancel && <PanelBtn icon={IC.ban} label="Cancel Booking" tone="danger" onClick={() => setConfirm('cancel')} />}
              <PanelBtn icon={IC.alert} label="Open Dispute" onClick={() => notImplemented('Open Dispute')} />
            </div>
          </aside>

          {/* Center: tabs + content */}
          <div className="lg:flex-1 lg:min-w-0 lg:overflow-y-auto">
            <div className="sticky top-0 z-10 bg-[var(--adm-card)] border-b adm-border px-3 sm:px-4 flex gap-1 overflow-x-auto" style={{ scrollbarWidth: 'none' }}>
              {DETAIL_TABS.map(t => <TabBtn key={t} label={t} active={tab === t} onClick={() => setTab(t)} />)}
            </div>

            <div className="p-4 space-y-3">
              {tab === 'Overview' && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <ContactCard title="Customer" icon={IC.user} b={b} accent="blue"
                      name={b.guest_name} email={b.guest_email} phone={b.guest_phone} mailLabel="Email Customer" />
                    <ContactCard title="Host" icon={IC.building} b={b} accent="crimson"
                      name={host.name} email={host.email}
                      /* TODO(backend): host phone not selected by list endpoint */
                      phone={null} mailLabel="Email Host"
                      extra={<IconBtn icon={IC.external} label="View host profile" href={host.username ? `/${host.username}` : undefined} onClick={host.username ? undefined : () => toast.error('No profile')} />} />
                  </div>
                  <Card title="Booking Information" icon={IC.calendar}>
                    <div className="grid grid-cols-2 gap-x-6">
                      <CopyField label="Booking ID" value={shortId(b.id)} />
                      <Field label="Duration" value={`${dur} min`} />
                      <Field label="Date" value={fmtDate(b.scheduled_at)} />
                      <Field label="Timezone" value="Asia/Kolkata" />
                      <Field label="Start Time" value={fmtTime(b.scheduled_at)} />
                      <Field label="End Time" value={fmtTime(endTime(b))} />
                      <div className="flex items-center justify-between gap-4 py-[5px] col-span-2 border-t adm-border mt-0.5 pt-2">
                        <span className="text-[12px] adm-t3">Current State</span>
                        <StatusBadge status={status} />
                      </div>
                    </div>
                  </Card>
                </>
              )}

              {tab === 'Timeline' && (
                <Card title="Booking Lifecycle" icon={IC.clock} action={
                  <span className="flex items-center gap-1.5 text-[12px] adm-t3">Current state <StatusBadge status={statusKey(b)} /></span>
                }>
                  <LifecycleTimeline b={b} />
                </Card>
              )}

              {tab === 'Meeting' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <Card title="Meeting Information" icon={IC.video}>
                    {b.meeting_link ? (
                      <>
                        <Field label="Provider" value={meetingProvider(b.meeting_link)} />
                        <CopyField label="Meeting ID" value={meetingId(b.meeting_link)} />
                        <div className="flex items-center justify-between gap-2 py-[5px] border-b adm-border">
                          <span className="text-[12px] adm-t3">Meeting URL</span>
                          <span className="group flex items-center gap-1 min-w-0" title={b.meeting_link}>
                            <span className="font-mono text-[12.5px] adm-t2 truncate group-hover:hidden">{shortUrl(b.meeting_link)}</span>
                            <span className="font-mono text-[12.5px] adm-t2 truncate hidden group-hover:inline">{b.meeting_link}</span>
                            <IconBtn icon={IC.copy} label="Copy link" onClick={() => copy(b.meeting_link, 'Link')} />
                          </span>
                        </div>
                        <div className="flex items-center gap-2 pt-3">
                          <ActionBtn icon={IC.video} label="Join Meeting" href={b.meeting_link} variant="primary" />
                          <MoreMenu items={[
                            { icon: IC.copy, label: 'Copy Link', onClick: () => copy(b.meeting_link, 'Link') },
                            { icon: IC.link2, label: 'Regenerate Meeting Link', onClick: () => notImplemented('Regenerate Meeting Link') },
                          ]} />
                        </div>
                      </>
                    ) : (
                      <div className="py-8 text-center">
                        <div className="w-11 h-11 rounded-xl bg-[var(--adm-hover)] flex items-center justify-center mx-auto mb-3"><Ic d={IC.video} size={20} className="adm-t3" /></div>
                        <p className="text-[12.5px] adm-t3">No meeting link on this booking.</p>
                      </div>
                    )}
                  </Card>
                  <MapsPlaceholder />
                </div>
              )}

              {tab === 'Financials' && (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <Card title="Payment Summary" icon={IC.receipt}>
                      <Field label="Service Price" value={inr(servicePrice)} />
                      <Field label="Platform Fee" value={platformFee != null ? inr(platformFee) : '—'} />
                      <Field label="Taxes" value={taxes ? inr(taxes) : '—'} />
                      <div className="flex items-center justify-between gap-4 py-2 border-t adm-border mt-1">
                        <span className="text-[12.5px] font-semibold adm-t2">Total Amount</span>
                        <span className="text-[14px] font-bold adm-t1 tabular-nums">{inr(total)}</span>
                      </div>
                      <Field label="Host Earnings" value={vendorEarnings != null ? inr(vendorEarnings) : '—'} />
                      <Field label="Payment Method" value={b.payment_id ? 'Razorpay' : '—'} />
                      <div className="flex items-center justify-between gap-4 py-[5px]">
                        <span className="text-[12px] adm-t3">Customer Payment</span>
                        <PaymentPill status={b.payment_status} bookingStatus={b.status} />
                      </div>
                    </Card>
                    <Card title="Revenue Split" icon={IC.zap}>
                      <div className="pt-1"><PieChart segments={pieSegments} /></div>
                    </Card>
                  </div>
                  <Card title="Payout Information" icon={IC.wallet}>
                    {/* TODO(backend): settlement/payout (P2) not implemented */}
                    <div className="flex items-center justify-between gap-4 py-[5px] border-b adm-border">
                      <span className="text-[12px] adm-t3">Payout Status</span>
                      <PayoutPill b={b} />
                    </div>
                    <Field label="Payout Date" value={b.settled_at ? fmtDate(b.settled_at) : '—'} />
                    <CopyField label="Transaction ID" value={b.payment_id} />
                  </Card>
                </>
              )}

              {tab === 'Logs' && (
                <Card title="Activity" icon={IC.list}>
                  {(() => {
                    const logs = [
                      { label: 'Booking created', at: b.created_at, icon: IC.calendar },
                      b.paid_at && { label: 'Payment received', at: b.paid_at, icon: IC.card },
                      b.completed_at && { label: 'Booking completed', at: b.completed_at, icon: IC.checkCircle },
                      b.status === 'cancelled' && { label: 'Booking cancelled', at: b.updated_at, icon: IC.xCircle },
                      b.updated_at && b.updated_at !== b.created_at && { label: 'Last updated', at: b.updated_at, icon: IC.pencil },
                    ].filter(Boolean);
                    return (
                      <>
                        <ul className="space-y-2.5">
                          {logs.map((l, i) => (
                            <li key={i} className="flex items-center gap-3">
                              <span className="w-7 h-7 rounded-lg bg-[var(--adm-hover)] flex items-center justify-center flex-shrink-0"><Ic d={l.icon} size={13} className="adm-t3" /></span>
                              <span className="text-[12.5px] adm-t2 flex-1">{l.label}</span>
                              <span className="text-[12px] adm-t3 tabular-nums">{fmtDate(l.at)} · {fmtTime(l.at)}</span>
                            </li>
                          ))}
                        </ul>
                        {/* TODO(backend): admin_audit_logs not yet joined to bookings */}
                        <p className="mt-3 pt-3 border-t adm-border text-[12px] adm-t3">Derived from booking timestamps. Full audit trail coming soon.</p>
                      </>
                    );
                  })()}
                </Card>
              )}
            </div>
          </div>

          {/* Right action panel */}
          <aside className="lg:w-[284px] lg:flex-shrink-0 lg:overflow-y-auto border-t lg:border-t-0 lg:border-l adm-border p-4 space-y-5">
            <PanelGroup title="Financial">
              <PanelBtn icon={IC.refresh} label="Issue Refund" onClick={() => setConfirm('refund')} />
              <PanelBtn icon={IC.wallet} label="Force Refund" onClick={() => setConfirm('force-refund')} />
            </PanelGroup>
            <PanelGroup title="Meeting">
              <PanelBtn icon={IC.link2} label="Regenerate Meeting Link" onClick={() => notImplemented('Regenerate Meeting Link')} />
              {b.meeting_link && <PanelBtn icon={IC.video} label="Open Meeting" href={b.meeting_link} />}
            </PanelGroup>
            <div className="rounded-xl border adm-border bg-[var(--adm-danger-bg)] p-3">
              <h5 className="flex items-center gap-1.5 text-[12px] font-semibold text-[color:var(--adm-danger)] mb-2">
                <Ic d={IC.alert} size={12} />Danger Zone
              </h5>
              <div className="space-y-1.5">
                <PanelBtn icon={IC.trash} label="Delete Permanently" tone="danger" onClick={() => setConfirm('delete')} />
              </div>
            </div>
          </aside>
        </div>

        {/* ── Confirmation overlays ── */}
        {confirm && (
          <div className="absolute inset-0 z-[70] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/40" onClick={() => setConfirm(null)} />
            <div className="relative adm-card w-full max-w-sm rounded-md p-5 animate-[slideUp_.16s_ease-out]">
              <div className="flex items-start gap-3 mb-3">
                <span className="w-9 h-9 rounded-md adm-badge-danger flex items-center justify-center flex-shrink-0"><Ic d={cm?.icon} size={17} /></span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold adm-t1">{cm?.title}</h3>
                  <p className="text-[12.5px] adm-t3 mt-0.5">{cm?.body}</p>
                  {isRefund && payoutSettled && (
                    <p className="mt-2 text-[12px] font-medium text-[color:var(--adm-warn)]">Host already paid out — this refund will be blocked; recover from the host first.</p>
                  )}
                </div>
              </div>
              {confirm === 'delete' && (
                <label className="block mb-3">
                  <span className="text-[12px] adm-t3">Type <code className="font-mono font-semibold adm-t2">{requiredId}</code> to confirm</span>
                  <input autoFocus value={delText} onChange={e => setDelText(e.target.value)}
                    className="mt-1.5 w-full px-3 py-2 text-sm font-mono"
                    placeholder={requiredId} />
                </label>
              )}
              <div className="flex justify-end gap-2">
                <button onClick={() => setConfirm(null)} className="px-4 py-2 rounded-lg text-sm font-medium adm-t2 adm-hoverable transition-colors">Cancel</button>
                <button
                  disabled={confirm === 'delete' && delText.trim().toUpperCase() !== requiredId}
                  onClick={() => {
                    const c = confirm; setConfirm(null);
                    if (c === 'delete') onDelete();
                    else if (c === 'cancel') onCancel();
                    else if (c === 'refund') onRefund?.('tiered');
                    else if (c === 'force-refund') onRefund?.('full');
                  }}
                  className="btn px-4 py-2 text-sm font-semibold bg-maroon text-white hover:bg-maroon-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                  {cm?.btn}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Edit modal (preserves existing capability: status + payment) ──
// Backend updateBooking only accepts { status, payment_status }.
const EditModal = ({ b, onClose, onSave }) => {
  const [status, setStatus] = useState(b.status);
  const [payment, setPayment] = useState(b.payment_status);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try { await onSave(b.id, { status, payment_status: payment }); onClose(); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative adm-card w-full sm:max-w-sm sm:rounded-md rounded-t-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b adm-border">
          <h3 className="font-bold text-sm adm-t1">Edit Booking <span className="font-mono adm-t3">{shortId(b.id)}</span></h3>
          <button onClick={onClose} aria-label="Close" className="p-1.5 -mr-1.5 rounded-lg adm-t3 adm-hoverable"><Ic d={IC.x} size={18} /></button>
        </div>
        <div className="p-5 space-y-4">
          <label className="block">
            <span className="text-[12px] font-medium adm-t3 mb-1.5 block">Booking Status</span>
            <MeetDropdown value={status} onChange={setStatus} ariaLabel="Booking Status"
              options={['pending', 'confirmed', 'completed', 'cancelled']} />
          </label>
          <label className="block">
            <span className="text-[12px] font-medium adm-t3 mb-1.5 block">Customer Payment</span>
            <MeetDropdown value={payment} onChange={setPayment} ariaLabel="Customer Payment"
              options={[{ value: 'unpaid', label: 'Pending' }, { value: 'paid', label: 'Received' }, { value: 'refunded', label: 'Refunded' }]} />
          </label>
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t adm-border">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium adm-t2 adm-hoverable transition-colors">Cancel</button>
          <button onClick={save} disabled={saving} className="btn px-4 py-2 text-sm font-semibold bg-maroon text-white hover:bg-maroon-700 disabled:opacity-50 transition-colors">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Delete confirm (type-to-confirm) — used by the list row/card ──
const DeleteDialog = ({ b, onClose, onConfirm }) => {
  const [txt, setTxt] = useState('');
  const reqId = String(b.id).slice(0, 8).toUpperCase();
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative adm-card w-full max-w-sm rounded-md p-5 animate-[slideUp_.16s_ease-out]">
        <div className="flex items-start gap-3 mb-3">
          <span className="w-9 h-9 rounded-md adm-badge-danger flex items-center justify-center flex-shrink-0"><Ic d={IC.trash} size={17} /></span>
          <div className="min-w-0">
            <h3 className="text-sm font-bold adm-t1">Delete booking permanently?</h3>
            <p className="text-[12.5px] adm-t3 mt-0.5">This removes the booking and cannot be undone.</p>
          </div>
        </div>
        <label className="block mb-3">
          <span className="text-[12px] adm-t3">Type <code className="font-mono font-semibold adm-t2">{reqId}</code> to confirm</span>
          <input autoFocus value={txt} onChange={e => setTxt(e.target.value)}
            className="mt-1.5 w-full px-3 py-2 text-sm font-mono"
            placeholder={reqId} />
        </label>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium adm-t2 adm-hoverable transition-colors">Cancel</button>
          <button disabled={txt.trim().toUpperCase() !== reqId} onClick={onConfirm}
            className="btn px-4 py-2 text-sm font-semibold bg-maroon text-white hover:bg-maroon-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
            Delete Forever
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Page ──────────────────────────────────────────────────────────
const AdminBookings = () => {
  const { filter = 'all' } = useParams();
  const tab = TABS.find(t => t.key === filter) ? filter : 'all';

  const [raw, setRaw] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [total, setTotal] = useState(0);
  const [err, setErr] = useState(false);
  const [disputes, setDisputes] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);

  // Client-side fetch (see scope note). Pulls a generous page so search
  // + state filters work across the whole recent set without a new API.
  const fetchBookings = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await adminGetBookings({ status: 'all', page: 1, limit: FETCH_LIMIT });
      setRaw(data.bookings || []);
      setTotal(data.total ?? (data.bookings || []).length);
      setErr(false);
    } catch { setErr(true); toast.error('Failed to load bookings'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchBookings(); }, [fetchBookings]);
  // Open disputes live in their own table, so the count comes from the stats endpoint.
  useEffect(() => { adminGetStats().then(({ data }) => setDisputes(data?.disputed ?? null)).catch(() => {}); }, []);

  // Annotate each booking with its status key once.
  const withStatus = useMemo(() => raw.map(b => ({ b, status: statusKey(b) })), [raw]);

  // Search: Booking ID / phone / email ONLY (per brief — nothing else).
  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return withStatus;
    const digits = q.replace(/\D/g, '');
    return withStatus.filter(({ b }) => {
      const idMatch = String(b.id).toLowerCase().includes(q);
      const emailMatch = (b.guest_email || '').toLowerCase().includes(q);
      const phoneMatch = digits.length >= 3 && (b.guest_phone || '').replace(/\D/g, '').includes(digits);
      return idMatch || emailMatch || phoneMatch;
    });
  }, [withStatus, query]);

  // Tab filter by booking.status (Disputed has no backend source → empty).
  // Abandoned is derived (pending + unpaid + stale), not a status key.
  const filtered = useMemo(() => {
    if (tab === 'all') return searched;
    if (tab === 'abandoned') return searched.filter(({ b }) => isAbandoned(b));
    return searched.filter(({ status }) => status === tab);
  }, [searched, tab]);

  // Tab counts (over the searched set so counts respect active search).
  const counts = useMemo(() => {
    const c = { all: searched.length, confirmed: 0, completed: 0, cancelled: 0, disputed: 0, abandoned: 0 };
    searched.forEach(({ b, status }) => {
      if (c[status] != null) c[status] += 1;
      if (isAbandoned(b)) c.abandoned += 1;
    });
    return c;
  }, [searched]);

  const { rows: pageItems, pager } = usePaged(filtered);
  const { onPage } = pager;
  useEffect(() => { onPage(1); }, [tab, query]); // eslint-disable-line react-hooks/exhaustive-deps

  // Figures for the cards, over every loaded booking (search and tabs do not change them).
  const sums = useMemo(() => {
    const by = (k) => raw.filter((b) => b.status === k).length;
    const paid = raw.filter((b) => b.payment_status === 'paid');
    return {
      completed: by('completed'), cancelled: by('cancelled'), confirmed: by('confirmed'), abandoned: raw.filter(isAbandoned).length,
      paid: paid.length, gross: paid.reduce((n, b) => n + Number(b.customer_total ?? b.services?.price ?? 0), 0),
    };
  }, [raw]);
  // The API sends the newest 100 at most, so figures counted here must say so when there are more.
  const partial = total > raw.length ? ` in the newest ${raw.length}` : '';
  const num = (v) => (err ? '—' : v);
  const sub = (v) => (err ? undefined : v);
  const cards = [
    { label: 'All bookings', value: num(total.toLocaleString('en-IN')), sub: sub(`${sums.completed} done · ${sums.cancelled} cancelled${partial}`), icon: 'calendar', info: 'Every booking on the platform, whatever its state.',
      onClick: err ? undefined : () => openDetail({ title: 'All bookings', subtitle: 'Every booking on the platform', icon: 'calendar', value: total.toLocaleString('en-IN'), caption: partial ? `Split below counts the newest ${raw.length}` : 'Split by status',
        share: { title: 'By status', items: Object.entries(STATUS).map(([k, st]) => ({ label: st.label, value: raw.filter((b) => statusKey(b) === k).length })).filter((x) => x.value) } }) },
    { label: 'Completion rate', value: num(share(sums.completed, raw.length)), sub: sub(`${share(sums.cancelled, raw.length)} cancelled${partial}`), icon: 'checkCircle', iconColor: 'green', info: 'Bookings marked completed, out of all bookings listed here.',
      onClick: err ? undefined : () => openDetail({ title: 'Completion rate', subtitle: 'Completed out of all bookings', icon: 'checkCircle', value: share(sums.completed, raw.length), caption: `${sums.completed} of ${raw.length} bookings${partial}`,
        fields: [{ label: 'Completed', value: sums.completed, tone: 'ok' }, { label: 'Confirmed, not held yet', value: sums.confirmed }, { label: 'Cancelled', value: sums.cancelled, tone: sums.cancelled ? 'warn' : undefined }] }) },
    { label: 'Gross volume', value: num(inr(sums.gross)), sub: sub(`${sums.paid} paid bookings${partial}`), icon: 'rupee', info: 'What guests paid for bookings that are still paid. Refunded bookings are left out.',
      onClick: err ? undefined : () => openDetail({ title: 'Gross volume', subtitle: 'What guests paid', icon: 'rupee', value: inr(sums.gross), caption: `${sums.paid} paid bookings${partial}`,
        fields: [{ label: 'Average per paid booking', value: sums.paid ? inr(Math.round(sums.gross / sums.paid)) : '—' }], actions: [{ label: 'Open finance', to: '/admin/finance' }] }) },
    { label: 'Disputes', value: disputes == null ? '—' : disputes.toLocaleString('en-IN'), sub: sub(`${sums.abandoned} abandoned${partial}`), icon: 'alert', iconColor: 'amber', to: '/admin/support/disputes', info: 'Open disputes. Abandoned means a guest started, never paid, and an hour has passed.' },
  ];

  // ── Real mutations (preserved) ──────────────────────────────────
  const handleSave = async (id, updates) => {
    try {
      await adminUpdateBooking(id, updates);
      toast.success('Booking updated');
      setRaw(rs => rs.map(r => (r.id === id ? { ...r, ...updates, updated_at: new Date().toISOString() } : r)));
      setDetail(d => (d && d.id === id ? { ...d, ...updates } : d));
    } catch { toast.error('Update failed'); }
  };

  // Confirmation is owned by the detail modal (Danger Zone dialogs).
  const handleCancel = async (id) => {
    await handleSave(id, { status: 'cancelled' });
  };

  const handleDelete = async (id) => {
    try {
      await adminDeleteBooking(id);
      toast.success('Booking deleted');
      setRaw(rs => rs.filter(r => r.id !== id));
      setDetail(null);
    } catch { toast.error('Delete failed'); }
  };

  // Execute a real Razorpay refund. mode 'tiered' = cancellation-window policy;
  // 'full' = entire customer_total (our/host fault). Server computes the amount.
  const handleRefund = async (id, mode) => {
    try {
      const { data } = await adminExecuteRefund({ booking_id: id, mode });
      toast.success(`Refunded ${inr(data.amount)}${data.transfer_reversed ? ' · payout reversed' : ''}`);
      if (data.payment_status) {
        setRaw(rs => rs.map(r => (r.id === id ? { ...r, payment_status: data.payment_status } : r)));
        setDetail(d => (d && d.id === id ? { ...d, payment_status: data.payment_status } : d));
      }
    } catch (e) { toastError(e, 'Refund failed'); }
  };

  return (
    <>
      <style>{`@keyframes slideUp{from{transform:translateY(12px);opacity:.6}to{transform:translateY(0);opacity:1}}@keyframes fadeIn{from{opacity:0}to{opacity:1}}`}</style>
      <div className="space-y-5">
      <PageHeader title="Bookings" subtitle="Search, triage, and manage every booking on the platform."
        actions={<Btn size="sm" variant="outline" icon={IC.download} disabled={!filtered.length} onClick={() => exportCsv('bookings.csv', CSV, filtered)}>Export CSV</Btn>} />

      {err && (
        <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
          Bookings did not load, so the figures are blank. <Btn size="sm" variant="outline" onClick={fetchBookings}>Try again</Btn>
        </p>
      )}

      <StatRow className="!mb-0" loading={loading} cards={cards} />
      <HistoryChart area="bookings" title="Booking throughput" subtitle="Bookings made each day, and how many were paid" series={SERIES} />

      <div>
        <FilterBar>
          <SearchBox value={query} onChange={setQuery} placeholder="Search by booking ID, phone or email" className="w-full lg:w-72" />
          <Tabs label="Booking status" className="lg:ml-auto" value={tab} to={(k) => TABS.find((t) => t.key === k).to} options={TABS.map((t) => [t.key, t.label, loading || err ? null : counts[t.key]])} />
          {partial && <p className="text-[12px] adm-t3">Search and tabs cover the newest {raw.length} of {total.toLocaleString('en-IN')} bookings.</p>}
        </FilterBar>

        {loading ? (
          <>
            <div className="hidden md:block"><TableSkeleton rows={10} cols={9} /></div>
            <div className="space-y-3 md:hidden">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-[88px]" />)}</div>
          </>
        ) : err ? null : pageItems.length === 0 ? (
          <AdminEmptyState icon={tab === 'disputed' ? IC.alert : IC.inbox}
            title={query ? 'No matches' : tab === 'disputed' ? 'No disputes' : `No ${tab === 'all' ? '' : `${tab} `}bookings`}
            description={query ? 'No booking matches that ID, phone, or email.'
              : tab === 'disputed' ? 'Disputed bookings will appear here once a customer or host raises a dispute.'
              : 'Nothing to show in this view yet.'} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table columns={bookingColumns(setEditing, setDeleting)} rows={pageItems} rowKey={({ b }) => b.id} onRowClick={({ b }) => setDetail(b)} footer={<Pager {...pager} noun="bookings" />} />
            </div>
            <div className="space-y-3 md:hidden">
              {pageItems.map(({ b, status }) => (
                <BookingCard key={b.id} b={b} status={status} onView={setDetail} onEdit={setEditing} onDelete={setDeleting} />
              ))}
              <div className="adm-card overflow-hidden rounded-md"><Pager {...pager} noun="bookings" /></div>
            </div>
          </>
        )}
      </div>

      </div>

      {/* Modals (outside the spaced column, or its margin would push the full-screen overlay down) */}
      {detail && (
        <BookingDetailModal
          b={detail}
          status={statusKey(detail)}
          onClose={() => setDetail(null)}
          onEdit={(b) => { setEditing(b); }}
          onCancel={() => handleCancel(detail.id)}
          onDelete={() => handleDelete(detail.id)}
          onRefund={(mode) => handleRefund(detail.id, mode)}
          onMarkComplete={() => handleSave(detail.id, { status: 'completed' })}
        />
      )}
      {editing && (
        <EditModal b={editing} onClose={() => setEditing(null)} onSave={handleSave} />
      )}
      {deleting && (
        <DeleteDialog b={deleting}
          onClose={() => setDeleting(null)}
          onConfirm={() => { handleDelete(deleting.id); setDeleting(null); }} />
      )}
    </>
  );
};

export default AdminBookings;
