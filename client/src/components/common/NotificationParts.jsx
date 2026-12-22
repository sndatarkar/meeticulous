// The pieces both notification surfaces draw: the bell's drawer (desktop) and the
// full-screen list (/dashboard/notifications), so the two can never look or behave
// differently. Option A "Kept drawer, grouped by day" (founder pick 2026-12-11):
// actions as compact cream cards with one button, updates grouped by day with a
// type chip on every row, unread = pink-50 row + blush chip + semibold + maroon dot.
import {
  AlertTriangle, Bell, CalendarCheck2, CalendarClock, CalendarX2, Crown, IndianRupee,
  MessageCircle, ShieldCheck, Users, X,
} from 'lucide-react';
import { cn } from '../dashboard/ui/cn';
import { fmtTime } from '../dashboard/ui/v2';
import { markHandled } from '../../utils/attentionQueue';

const KIND_ICON = { kyc: ShieldCheck, confirm: CalendarCheck2, unpaid: IndianRupee };
const URGENCY = { now: ['Now', 'bg-error-bg text-error-fg'], today: ['Today', 'bg-warning-bg text-warning-fg'], this_week: ['This week', 'bg-neutral-100 text-muted'] };

// in_app_notifications.type → the row's chip icon. Order matters: the specific
// booking kinds before the BOOKING_ catch-all.
const TYPE_ICON = [
  [/^BOOKING_CANCELLED/, CalendarX2],
  [/^BOOKING_(RESCHEDULED|NO_SHOW)/, CalendarClock],
  [/^BOOKING_/, CalendarCheck2],
  [/PAYOUT|PAYMENT|ORDER_|REFUND/, IndianRupee],
  [/^KYC_/, ShieldCheck],
  [/^(SUPPORT|TITHI)_/, MessageCircle],
  [/^(COMMUNITY|MEMBERSHIP)_/, Users],
  [/^(SUBSCRIPTION|PLAN|PRO)_/, Crown],
];
export const iconForType = (type) => (TYPE_ICON.find(([re]) => re.test(type || '')) || [null, Bell])[1];

const dayKey = (iso) => { const d = new Date(iso); d.setHours(0, 0, 0, 0); return d.getTime(); };
const dayLabel = (key) => {
  const today = dayKey(Date.now());
  if (key === today) return 'Today';
  if (key === today - 86_400_000) return 'Yesterday';
  const d = new Date(key);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
};

export const groupByDay = (list) => {
  const groups = [];
  for (const n of list) {
    const key = n.created_at ? dayKey(n.created_at) : 0;
    let g = groups.find((x) => x.key === key);
    if (!g) groups.push((g = { key, label: key ? dayLabel(key) : 'Earlier', items: [] }));
    g.items.push(n);
  }
  return groups;
};

export const SectionTitle = ({ id, children, action }) => (
  <div className="mb-2 flex items-center justify-between gap-2">
    <h3 id={id} className="mb-0 font-display text-[17px] font-bold tracking-[-0.02em] text-ink">{children}</h3>
    {action}
  </div>
);

export const AttentionList = ({ items, onGo }) => (
  items.length === 0 ? (
    <p className="mb-0 rounded-md bg-cream p-4 text-[14px] font-medium text-success-fg">
      All clear. Nothing needs you right now.
    </p>
  ) : (
    <ul className="mb-0 flex list-none flex-col gap-2 p-0">
      {items.map((a) => {
        const Icon = KIND_ICON[a.kind] || AlertTriangle;
        const [word, cls] = URGENCY[a.urgency] || URGENCY.this_week;
        return (
          <li key={a.id} className="grid grid-cols-[36px_minmax(0,1fr)_36px] items-center gap-2 rounded-md bg-cream p-3 sm:flex sm:gap-3">
            <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-[12px] bg-blush text-maroon"><Icon className="h-[18px] w-[18px]" strokeWidth={2} /></span>
            <div className="contents sm:block sm:min-w-0 sm:flex-1">
              <p className="mb-0 flex flex-wrap items-center gap-x-2 text-[14px] font-semibold text-ink">
                {a.title} <span className={cn('rounded-xs px-1.5 text-[12px] font-semibold', cls)}>{word}</span>
              </p>
              <p className="col-span-full mb-0 text-[13px] text-muted sm:mt-0.5">{a.detail}</p>
            </div>
            <button type="button" onClick={() => onGo(a.to)}
              className="col-span-full min-h-[44px] shrink-0 rounded-sm bg-maroon px-3.5 text-[13px] font-semibold text-white transition-colors hover:bg-maroon-700 active:bg-maroon-800 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose sm:min-h-[36px]">
              {a.cta}
            </button>
            <button type="button" onClick={() => markHandled(a.id)} aria-label={`Mark handled: ${a.title}`} title="Mark handled"
              className="col-start-3 row-start-1 grid h-9 w-9 shrink-0 place-items-center rounded-sm text-muted transition-colors hover:bg-blush hover:text-maroon focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
              <X className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  )
);

export const UpdateRow = ({ n, onOpen, time = fmtTime }) => {
  const Icon = iconForType(n.type);
  const unread = !n.read_at;
  return (
    <button type="button" onClick={() => onOpen(n)}
      className={cn('flex min-h-[56px] w-full items-start gap-3 rounded-[12px] px-2 py-2.5 text-left transition-colors hover:bg-cream active:bg-blush focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose',
        unread && 'bg-pink-50')}>
      <span aria-hidden="true" className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-sm text-maroon', unread ? 'bg-blush' : 'bg-cream')}>
        <Icon className="h-4 w-4" strokeWidth={2} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-[14px] text-ink', unread && 'font-semibold')}>{n.title}</span>
        {n.body && <span className="line-clamp-2 block text-[13px] text-muted">{n.body}</span>}
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1.5 pt-0.5">
        {n.created_at && <span className="whitespace-nowrap text-[12.5px] text-muted">{time(n.created_at)}</span>}
        <span aria-hidden="true" className={cn('h-2 w-2 rounded-full', unread ? 'bg-maroon' : 'bg-transparent')} />
      </span>
      {unread && <span className="sr-only">Unread</span>}
    </button>
  );
};

// Updates grouped by day ("Today", "Yesterday", "Tue 9 Dec"). Each group is its own
// list so a screen reader hears the day before the rows.
export const UpdateGroups = ({ groups, onOpen, className = '', listClassName = '' }) => (
  <div className={cn('flex flex-col gap-3', className)}>
    {groups.map((g) => (
      <section key={g.key} aria-labelledby={`day-${g.key}`}>
        <h4 id={`day-${g.key}`} className="mb-1 px-2 text-[12.5px] font-semibold text-muted">{g.label}</h4>
        <ul className={cn('mb-0 flex list-none flex-col gap-0.5 p-0', listClassName)}>
          {g.items.map((n) => <li key={n.id}><UpdateRow n={n} onOpen={onOpen} /></li>)}
        </ul>
      </section>
    ))}
  </div>
);

export const UpdatesSkeleton = () => (
  <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading updates">
    {[0, 1, 2].map((i) => <span key={i} className="h-14 animate-pulse rounded-[14px] bg-neutral-100" />)}
  </div>
);

export const UpdatesError = ({ onRetry }) => (
  <p className="mb-0 rounded-md bg-cream p-4 text-[14px] text-muted">
    Couldn&apos;t load updates. <button type="button" onClick={onRetry} className="font-semibold text-maroon underline">Try again</button>
  </p>
);

// Empty: Pal (Bookings/Today mascot, decorative) and the one serif phrase here.
export const UpdatesEmpty = () => (
  <div className="flex flex-col items-center gap-2 rounded-xl bg-cream px-5 py-7 text-center">
    <img src="/about/mascot-pal.png" alt="" width="112" height="112" className="h-28 w-28 object-contain" />
    <p className="mb-0 font-display text-[21px] font-extrabold leading-tight tracking-[-0.03em] text-maroon">
      Nothing waiting. <span className="font-serif text-[23px] font-normal italic tracking-normal text-rose">Enjoy the quiet.</span>
    </p>
    <p className="mb-0 max-w-[30ch] text-[14px] text-muted">New bookings, payouts and support replies show up here.</p>
  </div>
);
