// client/src/components/admin/panels.js
// What the side panel shows for the records that turn up on many admin screens.
// Pass the result to openDetail(). Figures come from the row and from existing endpoints.
import { adminHost360Get } from '../../services/api';
import { planLabel } from '../../utils/themeUtils';

const inr = (n) => (n == null ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const count = (n) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export const hostPanel = (h) => {
  const known = [
    { label: 'Email', value: h.email || '—' },
    { label: 'Phone', value: h.phone || '—' },
    { label: 'Plan', value: planLabel(h.plan, 'Starter') },
    { label: 'Joined', value: day(h.created_at) },
  ];
  return {
    title: h.name || h.email || 'Host', subtitle: h.username ? `@${h.username}` : h.email, icon: 'users',
    badge: h.is_banned ? 'Suspended' : h.is_verified ? 'Verified' : 'Not verified',
    badgeTone: h.is_banned ? 'danger' : h.is_verified ? 'ok' : 'warn',
    fields: known,
    actions: [
      ...(!h.is_verified && !h.is_banned ? [{ label: 'Review verification', to: '/admin/providers/pending' }] : []),
      { label: 'Open Host 360', to: `/admin/host360/${h.id}` },
    ],
    load: async () => {
      const { data } = await adminHost360Get(h.id);
      const { counts = {}, revenue = {} } = data || {};
      return {
        value: inr(revenue.lifetime ?? revenue.total), caption: 'Earned so far',
        fields: [...known,
          { label: 'Services', value: count(counts.services) },
          { label: 'Bookings', value: count(counts.bookings) },
          { label: 'Customers', value: count(counts.customers) },
          { label: 'Open tickets', value: count(data?.open_tickets), tone: data?.open_tickets ? 'warn' : undefined },
          ...(revenue.available == null ? [] : [
            { label: 'Ready to pay out', value: inr(revenue.available), tone: 'ok' },
            { label: 'Clearing', value: inr(revenue.clearing) },
            { label: 'Paid out', value: inr(revenue.paidOut) }]),
          ...(data?.account_manager ? [{ label: 'Account manager', value: data.account_manager.name }] : []),
        ],
      };
    },
  };
};

const BOOKING_TONE = { confirmed: 'ok', completed: 'info', cancelled: 'danger' };
export const bookingPanel = (b) => {
  const total = b.customer_total ?? b.services?.price ?? null;
  return {
    title: b.services?.title || 'Booking', subtitle: `#${String(b.id).slice(0, 8).toUpperCase()}`, icon: 'calendar',
    badge: (b.status || 'pending').replace('_', ' '), badgeTone: BOOKING_TONE[b.status] || 'warn',
    value: inr(total), caption: b.payment_status === 'paid' ? 'Paid by the guest' : b.payment_status === 'refunded' ? 'Refunded' : 'Not paid yet',
    fields: [
      { label: 'Guest', value: b.guest_name || '—' },
      { label: 'Guest email', value: b.guest_email || '—' },
      { label: 'Host', value: b.profiles?.name || b.profiles?.email || '—' },
      { label: 'Session', value: when(b.scheduled_at) },
      { label: 'Booked on', value: when(b.created_at) },
      { label: 'Payment', value: b.payment_status || '—' },
    ],
    actions: [{ label: 'Open bookings', to: '/admin/bookings' }],
  };
};
