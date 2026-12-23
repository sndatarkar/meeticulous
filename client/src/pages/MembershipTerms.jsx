import { Link, Navigate } from 'react-router-dom';
import LegalLayout, { Section } from '../components/common/LegalLayout';
import useFeatureFlags from '../hooks/useFeatureFlags';
import { MEMBERSHIP_TERMS_PATH, MEMBERSHIP_TERMS_VERSION } from '../config/membershipTerms';

// /terms/memberships — what a member agrees to at checkout, for every host's membership.
// DRAFT until the founder approves it: shown only while `membership_storefront_v2` is on, which
// is also when checkout starts asking for it. Change MEMBERSHIP_TERMS_VERSION (client + server)
// whenever the meaning changes. Each line must match what the product does.
const A = ({ to, children }) => <Link to={to} className="text-primary hover:underline">{children}</Link>;

export default function MembershipTerms() {
  const { flags, ready } = useFeatureFlags();
  if (!ready) return null;
  if (flags?.membership_storefront_v2 !== true) return <Navigate to="/terms" replace />;
  return (
    <LegalLayout title="Membership terms" updated="23 December 2026" current={MEMBERSHIP_TERMS_PATH} robots="noindex"
      description="What you agree to when you join a host's membership on Meeticulous: price, renewal, changes, cancelling and refunds."
      intro={<p>These terms apply when you join a host&rsquo;s membership on Meeticulous. They add to the <A to="/terms">Terms of Use</A> and the <A to="/refund">Refund and Cancellation Policy</A>. Version {MEMBERSHIP_TERMS_VERSION}.</p>}>
      <Section title="1. Who provides the membership">
        <p>The host whose page you joined from provides the membership and everything in it. Meeticulous runs the page, the payments and your account.</p>
      </Section>
      <Section title="2. What you get">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>You get the benefits marked as included for your tier, and those of the tiers below it.</li>
          <li>A benefit marked &ldquo;Coming&rdquo; is planned. It is not part of what you are paying for yet, and there is no promised date.</li>
          <li>Live sessions are group sessions unless the page says otherwise. Places, dates and limits are shown with the benefit or in a members&rsquo; post. A membership does not include unlimited personal help.</li>
          <li>If the host stops a benefit, the page is updated to say so. You can cancel at any time, but the period you have paid for is not refunded.</li>
        </ul>
      </Section>
      <Section title="3. Price and renewal">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>The price and the billing cycle are shown before you pay, with all taxes included.</li>
          <li>A paid membership renews by itself every month or every year, through UPI AutoPay or card, until you cancel.</li>
          <li>If the host changes a price, your current AutoPay keeps the price you approved. A new AutoPay uses the price shown then.</li>
          <li>The company that collects payments may change. If it does, you may need to approve AutoPay again, and you keep the days you have paid for.</li>
        </ul>
      </Section>
      <Section title="4. Changing tier or billing">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Moving up a tier on the same billing cycle happens at once. You pay the price difference for the days left, and the full new price from your next renewal.</li>
          <li>Moving down, or between monthly and yearly, starts when the period you have paid for ends.</li>
        </ul>
      </Section>
      <Section title="5. Cancelling">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>You can cancel at any time from <A to="/user/memberships">Your memberships</A>. Nothing more is charged, and you keep access until the end of the period you have paid for.</li>
          <li>You can also end it at once. The days left are not refunded.</li>
          <li>If a renewal payment fails, access stays open for 3 days after the period ends while it is tried again.</li>
        </ul>
      </Section>
      <Section title="6. Refunds">
        <p>Memberships are not refundable. That includes cancelling early, ending a membership at once, and days you did not use, on monthly and yearly billing. The one exception is a payment mistake, such as being charged twice or after your cancellation took effect: we return that charge, as the <A to="/refund">Refund and Cancellation Policy</A> says. Nothing here takes away rights you have by law.</p>
      </Section>
      <Section title="7. Using members-only content">
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Members-only posts, files, sessions and links are for you. Do not share, sell or publish them, or share your account.</li>
          <li>Be respectful in posts and sessions. A member who breaks the <A to="/community/guidelines">community guidelines</A> can lose access.</li>
        </ul>
      </Section>
      <Section title="8. Help">
        <p>For anything about your membership or a payment, reach us from the <A to="/help">Help</A> page.</p>
      </Section>
    </LegalLayout>
  );
}
