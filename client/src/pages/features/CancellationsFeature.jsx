// /features/cancellations-and-refunds — who gets what back, and when.
//
// The policy is /refund; the tiers are server/lib/cancellationPolicy.js DEFAULT_TIERS
// (24 h → 100%, 6 h → 50%, else nothing, on the service price). Refunds are described
// as team-reviewed, as /refund says (founder, 2026-12-24).
// The custom-tier flag (pro_cancellation_policy) is OFF: every host has these rules.
// Deliberately NOT said here: what a host is paid after a late cancellation.
import InfoPage, { InfoSection, TextLink } from '../../components/common/InfoPage';
import { PREMIUM_PLAN, PLATFORM_FEE_INR } from '../../data/plans';

export const TIERS = [
  { when: '24 hours or more before', back: 'Full price back', example: '₹1,000' },
  { when: '6 to 24 hours before', back: 'Half back', example: '₹500' },
  { when: 'Less than 6 hours before', back: 'Nothing back', example: '₹0' },
];

const CASES = [
  ['You cancel', 'Your client gets everything back, the Platform Fee included. There is no payout for that booking.'],
  ['Your client doesn’t come', 'No refund. The time was held for them.'],
  ['You don’t come', 'Your client gets everything back. They email us within 7 days with the booking ID.'],
  ['They were charged twice', 'We return the extra charge in full.'],
];

const GOODS = [
  ['Digital products', 'Not refundable once the download link has been issued.'],
  ['Courses', 'Reviewed case by case. A full refund ends access to the course.'],
  ['Memberships', 'Not refundable. Members can cancel at any time and keep access until the period they paid for ends.'],
];

export const FAQS = [
  { q: 'Can I set my own refund rules?', a: 'Not today. The same rules apply to every host, so clients know what to expect before they pay.' },
  { q: 'Is the Platform Fee refunded?', a: `Not when the client cancels. The ₹${PLATFORM_FEE_INR} fee covers the cost of taking the payment. If you cancel, or the session isn’t delivered, it goes back too.` },
  { q: 'How does a client cancel?', a: 'From My Bookings, or from the manage booking link in their confirmation email. No password is needed.' },
  { q: 'How long does a refund take?', a: 'Our team reviews it and starts an approved refund within 5 to 7 working days. The bank then usually takes 5 to 10 working days. It goes back to the original payment method.' },
  { q: 'What about free bookings?', a: 'They can be cancelled at any time. Nothing was paid, so there is nothing to refund.' },
];

const Rows = ({ rows }) => (
  <dl className="divide-y divide-ink/10 rounded-xl bg-white px-6">
    {rows.map(([k, v]) => (
      <div key={k} className="grid gap-1 py-4 sm:grid-cols-[1fr_2fr] sm:gap-6">
        <dt className="font-semibold">{k}</dt>
        <dd className="text-ink/80">{v}</dd>
      </div>
    ))}
  </dl>
);

export default function CancellationsFeature() {
  return (
    <InfoPage
      path="/features/cancellations-and-refunds" crumb="Cancellations and refunds" og="features-cancellations-and-refunds" illo="reschedule"
      crumbs={[{ name: 'Features', path: '/features' }]}
      title="Cancellations, Rescheduling and Refunds | Meeticulous"
      description="What a client gets back when they cancel a paid booking, what happens after a no-show, and how to move a session instead. The same clear rules for every host."
      heading="When plans change," accent="everyone knows the rules."
      lead="Late cancellations are awkward when the rules are made up on the day. On Meeticulous they are the same for every booking, and your client sees them before paying."
      faqs={FAQS}
      cta={{ to: '/become-a-host', label: 'Create your booking page', more: <TextLink to="/refund">Read the full refund policy</TextLink> }}
    >
      <InfoSection id="tiers" title="If your client cancels" lead={`What goes back depends on how early they tell you. The amounts below are for a ₹1,000 session. The ₹${PLATFORM_FEE_INR} Platform Fee is not returned.`} tint>
        <ul className="grid gap-4 sm:grid-cols-3">
          {TIERS.map((t) => (
            <li key={t.when} className="mt-card mt-card--s">
              <span className="text-sm font-medium text-ink/80">{t.when}</span>
              <span className="font-display text-5xl font-extrabold tracking-[-0.03em] text-maroon">{t.example}</span>
              <span className="font-semibold">{t.back}</span>
            </li>
          ))}
        </ul>
      </InfoSection>

      <InfoSection id="move" title="Or move it instead" lead="Moving a session keeps the booking and the payment.">
        <div className="max-w-3xl space-y-4 text-base leading-relaxed sm:text-lg">
          <p><strong>You can move a booking on any plan.</strong> Pick a new time from your dashboard, and your client gets an email to confirm it.</p>
          <p><strong>Clients can move their own on {PREMIUM_PLAN.name}.</strong> They choose from your open slots, and their first move is free.</p>
          <p>The Google Calendar event moves too, with the same Meet link.</p>
        </div>
      </InfoSection>

      <InfoSection id="cases" title="Everything else that can happen" tint><Rows rows={CASES} /></InfoSection>
      <InfoSection id="goods" title="Products, courses and memberships" lead="These work differently from appointments. A wrong charge is always returned.">
        <Rows rows={GOODS} />
      </InfoSection>
    </InfoPage>
  );
}
