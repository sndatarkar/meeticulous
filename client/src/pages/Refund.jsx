import { Link } from 'react-router-dom';
import LegalLayout, { Section, MARKETPLACE_EFFECTIVE } from '../components/common/LegalLayout';

// /refund — Refund & Cancellation Policy.
//
// MARKETPLACE MODEL v4: the host is the seller, and Meeticulous FACILITATES refunds and
// grievance redressal under the Consumer Protection (E-Commerce) Rules, 2020 — the guest
// can still claim from us. Consumer rights are preserved.
//
// RECONCILED TO PRODUCT (main, Aug 2026): there is NO automated guest-refund code — refunds
// are assessed and issued MANUALLY by our team (Razorpay dashboard). The tiers below are the
// POLICY we apply on review, not an automatic engine. FLAG for founder+lawyer: checkout
// currently shows "Free to cancel" and does NOT mark the booking/processing charge
// non-refundable — the non-refundable position needs the checkout disclosure fixed (product)
// or the claim softened (lawyer call). Wording below no longer claims a checkout "non-refundable" notice.

const Mail = () => <a href="mailto:team@meeticulous.com" className="text-primary hover:underline">team@meeticulous.com</a>;

const Th = ({ children }) => (
  <th className="text-left p-2.5 font-semibold text-ink border-b-2 border-gray-200">{children}</th>
);
const Td = ({ children, className = '' }) => (
  <td className={`p-2.5 border-b border-gray-100 ${className}`}>{children}</td>
);

const Refund = () => (
  <LegalLayout
    title="Refund & Cancellation Policy"
    updated="11 December 2026"
    effective={MARKETPLACE_EFFECTIVE}
    current="/refund"
    description="Meeticulous refund and cancellation policy — cancellation windows, what is refundable, video courses, paid memberships, host cancellations, timelines, and how to claim."
    intro={
      <>
        <p>
          This Refund &amp; Cancellation Policy applies to every payment made on the Meeticulous platform (the
          &ldquo;<strong>Platform</strong>&rdquo;), operated by <strong>Rajmudra Media LLP</strong>{' '}
          (&ldquo;<strong>Meeticulous</strong>&rdquo;,
          &ldquo;we&rdquo;, &ldquo;us&rdquo;). It forms part of our{' '}
          <Link to="/guest-terms" className="text-primary hover:underline">Guest Booking Terms</Link> and our{' '}
          <Link to="/terms" className="text-primary hover:underline">Terms of Use</Link>.
        </p>
        <p className="rounded-xl border-2 border-primary/20 bg-primary/5 p-4">
          <strong>You claim from us.</strong> Even though the host is the seller of the service, Meeticulous
          facilitates refunds and grievance redressal as the marketplace. You never need to chase a host for your money
          &mdash; you claim from us, and we take it up with the host.
        </p>
        <p>
          Payments are processed through <strong>Razorpay</strong>. All amounts are in Indian Rupees.
        </p>
      </>
    }
  >
    <Section title="1. Cancellation windows for bookings">
      <p>
        Unless the listing states a different window, the default cancellation policy we apply is:
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-2 border-gray-200 rounded-xl overflow-hidden">
          <thead className="bg-gray-50">
            <tr>
              <Th>You cancel</Th>
              <Th>Service amount</Th>
              <Th>Booking &amp; processing charge</Th>
            </tr>
          </thead>
          <tbody className="text-gray-600">
            <tr><Td>More than <strong>24 hours</strong> before the start time</Td><Td><strong>Refunded in full</strong></Td><Td>Not refunded</Td></tr>
            <tr><Td>Between <strong>6 and 24 hours</strong> before</Td><Td><strong>50% refunded</strong></Td><Td>Not refunded</Td></tr>
            <tr><Td>Less than <strong>6 hours</strong> before</Td><Td>Not refunded</Td><Td>Not refunded</Td></tr>
            <tr><Td className="border-b-0">You do not attend</Td><Td className="border-b-0">Not refunded</Td><Td className="border-b-0">Not refunded</Td></tr>
          </tbody>
        </table>
      </div>
      <p className="pt-1">
        The reason for the shorter windows is simple: the time was held for you and could not be sold to anyone else.
      </p>
      <p>
        <strong>Free bookings</strong> (₹0) can be cancelled at any time at no cost.
      </p>
    </Section>

    <Section title="2. Why the booking and processing charge is not refunded">
      <p>
        The small booking charge and payment processing charge shown at checkout cover costs we incur the moment your
        payment is taken. Our payment provider does not return its processing fee to us when a payment is refunded, so
        that cost is real and already spent.
      </p>
      <p>
        These charges are itemised at checkout as part of your total <strong>before</strong> you pay. Because our
        payment provider does not return its fee to us on a refund, they are not returned on a cancellation you
        initiate, as set out in this Policy.
      </p>
      <p>
        <strong>This does not apply where the fault is ours.</strong> If we or the host cancel, or the service is not
        delivered, you get <strong>everything</strong> back, including these charges. See Section 3.
      </p>
    </Section>

    <Section title="3. When you get a full refund, including all charges">
      <p>We refund the entire amount you paid in each of these cases:</p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li><strong>The host does not attend</strong>, cancels, or does not deliver the service that was paid for.</li>
        <li><strong>We cancel</strong> the booking for any reason.</li>
        <li><strong>The service was not delivered</strong> because of a technical failure on the Platform after your payment succeeded.</li>
        <li><strong>You were charged more than once</strong> for the same booking, or a technical error charged an incorrect amount.</li>
        <li><strong>Money was debited but the transaction failed.</strong> In most cases your bank reverses this automatically within its own timelines.</li>
        <li><strong>We substituted the person performing the service</strong> and you told us before the scheduled time that this was not acceptable to you.</li>
        <li><strong>The service was materially different</strong> from its description, or fell materially below reasonable standards. We will investigate and may refund in full or in part depending on what we find.</li>
      </ul>
    </Section>

    <Section title="4. Rescheduling">
      <p>
        Where the listing allows it, you may reschedule free of charge up to the cut-off shown at checkout, subject to
        availability. Rescheduling keeps your original payment &mdash; no refund is issued and no new payment is taken.
      </p>
      <p>
        A reschedule requested after the cut-off is treated as a cancellation under Section 1. A rescheduled booking may
        be rescheduled once; after that, the cancellation windows apply from the original booking time.
      </p>
    </Section>

    <Section title="5. What is not refundable">
      <ul className="list-disc pl-5 space-y-1.5">
        <li><strong>Change of mind</strong> after the applicable cancellation window has closed.</li>
        <li><strong>Non-attendance or late arrival</strong> by you, including where you arrive so late that the service cannot reasonably be delivered.</li>
        <li><strong>Services already delivered</strong> as described.</li>
        <li><strong>Sessions ended early</strong> because of abusive, threatening, discriminatory, or unsafe behaviour.</li>
        <li><strong>Booking and payment processing charges</strong> on a cancellation you initiate (Section 2).</li>
        <li><strong>Subscription and plan fees</strong> paid by hosts (Pro), including GST, once the plan is activated. These give immediate access to plan features. If you cancel a subscription, it stops renewing at the end of the paid period; the remainder of that period is not refunded.</li>
        <li><strong>Digital products</strong> once delivered or once a download link has been issued.</li>
        <li><strong>Your own costs</strong> &mdash; travel, data, equipment, time, or any other expense connected with a booking.</li>
        <li><strong>Bank or card conversion charges</strong> on international payments.</li>
      </ul>
      <p className="pt-1">
        Nothing in this Section removes your right to a remedy where a service was not delivered or was deficient. That
        right is protected by law and is dealt with in Section 3.
      </p>
    </Section>

    {/* Sections 6-7 describe what the code does today (Dec 2026), not an aspiration:
        courseController hasAccess() only lets a buyer watch while course_purchases.payment_status
        is 'paid', and paymentController markPurchaseRefunded() flips a FULLY refunded sale to
        'refunded' — so a full course refund ends access; a partial one does not. Memberships:
        membershipBillingService cancelForMember() cancels at cycle end, or at once when the member
        asks; quoteUpgrade() charges the difference; membershipPlanChange schedules the rest. Neither product has a self-serve refund. Refund windows are a founder/legal call. */}
    <Section title="6. Video courses">
      <ul className="list-disc pl-5 space-y-1.5">
        <li><strong>One payment, ongoing access.</strong> You pay the listed course price once. There is no separate booking or Platform Fee on a course. Access is granted in your account as soon as the payment is confirmed.</li>
        <li><strong>No self-serve refund.</strong> A course cannot be cancelled or refunded from the Platform. Any request is reviewed case by case by our team, who may consult the host. Because the full course is available to you immediately, a request made only because you changed your mind may be declined.</li>
        <li><strong>You get a full refund</strong> in the cases listed in Section 3 &mdash; for example if you were charged twice, or a technical failure on our side stops you watching a course you paid for.</li>
        <li><strong>A full refund ends access.</strong> Once a course payment is refunded in full, the course is removed from your account.</li>
        <li>If a course you bought stops being available, email <Mail /> and we will review it under Section 3.</li>
      </ul>
    </Section>

    <Section title="7. Paid memberships">
      <ul className="list-disc pl-5 space-y-1.5">
        <li><strong>Renewal.</strong> A paid membership is billed through Razorpay, monthly or yearly as you chose, and renews automatically until you cancel. There is no Platform Fee on top of the tier price.</li>
        <li><strong>Cancel any time.</strong> You can cancel from <Link to="/user/memberships" className="text-primary hover:underline">your memberships</Link>. Cancelling stops the next renewal. Your membership stays active until the end of the period you have already paid for, and then ends. If the host has a free tier, you move to it.</li>
        <li><strong>Ending it straight away.</strong> After cancelling you can also choose to end access at once. This does not bring a refund for the days left.</li>
        <li><strong>Changing your mind.</strong> Until that date you can keep the membership by approving a new AutoPay. Nothing is charged until your next renewal date.</li>
        <li><strong>No automatic refund for the current period.</strong> Cancelling does not refund the period already paid for. Any refund request is reviewed case by case by our team, who may consult the host.</li>
        <li><strong>Moving up a tier</strong> takes effect straight away. You pay only the difference between the two tiers for the days left in your current period, and the new tier&rsquo;s full price is charged from your next renewal date. You are never charged twice for the same days.</li>
        <li><strong>Moving down a tier, or between monthly and yearly:</strong> you approve the new plan now and pay nothing. You keep your current tier until the end of the period you have paid for; the new plan starts, and is charged, then.</li>
        <li><strong>If a renewal payment fails,</strong> we will let you know. Your membership may stay active for a short time while payment is retried, and may end if it cannot be collected.</li>
        <li><strong>Free tiers</strong> involve no payment, so there is nothing to refund. You can leave a free tier at any time.</li>
        <li><strong>You get a full refund</strong> of a membership charge in the cases listed in Section 3 &mdash; for example if you were charged twice or charged after your cancellation took effect.</li>
      </ul>
    </Section>

    <Section title="8. How to claim a refund">
      <ol className="list-decimal pl-5 space-y-1.5">
        <li>Cancel through the Platform where the option is available, then email <Mail /> so we can process any refund due under Section 1.</li>
        <li>For anything in Section 3, email <Mail /> within <strong>7 days</strong> of the scheduled time.</li>
        <li>Include your name, the phone number or email used for the booking, the booking reference (and the Razorpay payment ID if you have it), the date and time of the appointment, and what went wrong.</li>
      </ol>
      <p>
        Refunds are <strong>reviewed and issued by our team</strong> &mdash; they are not automatic. We aim to
        acknowledge within <strong>48 hours</strong> and decide within <strong>7 working days</strong>. We may contact
        the host to verify what happened, and we may ask you for further information. If we do, please reply within 5
        working days so we can close the matter.
      </p>
    </Section>

    <Section title="9. How refunds are paid">
      <ul className="list-disc pl-5 space-y-1.5">
        <li>Approved refunds go back to your <strong>original payment method</strong> through Razorpay. We cannot refund to a different account, card, or person.</li>
        <li>We initiate approved refunds within <strong>5&ndash;7 working days</strong> of approval.</li>
        <li>After we initiate it, the amount usually reaches you in <strong>5&ndash;10 working days</strong>, depending on your bank or card issuer. Those timelines are outside our control.</li>
        <li>Refunds are made in INR. Currency conversion differences and third-party charges are not our responsibility.</li>
        {/* Credit-note / GST-adjustment is made against whichever invoice is reversed (our fee
            invoice, or the host's own service invoice); stated in general terms in the copy. */}
        <li>Where a refund is issued, any credit note and tax adjustment are made against the applicable invoice in accordance with law.</li>
        <li>Where only part of a booking is refunded, the adjustment reflects the refunded portion.</li>
      </ul>
    </Section>

    <Section title="10. Our arrangement with hosts">
      <p>
        The host is the seller of the service; Meeticulous is the marketplace that facilitates your booking, payment,
        and refund. Where we facilitate a refund to you for something the host caused, we recover that amount from the
        host under our agreement with them. That is a matter between us and the host and it never delays or reduces your
        refund.
      </p>
    </Section>

    <Section title="11. Chargebacks">
      <p>
        If you have a concern about a payment, please contact us first at <Mail />. We can usually resolve it faster
        than a bank dispute.
      </p>
      <p>
        Raising a chargeback without contacting us generally slows resolution down. We reserve the right to contest
        chargebacks we consider unwarranted and to provide the relevant transaction records &mdash; booking
        confirmation, attendance record, and correspondence &mdash; to the payment provider.
      </p>
    </Section>

    <Section title="12. Fraud and misuse">
      <p>
        We may decline a refund, and may restrict or close an account, where we have reasonable grounds to believe a
        claim is fraudulent, where cancellations are used repeatedly to hold time without intending to attend, or where
        the Platform is used to obtain services without paying for them.
      </p>
    </Section>

    <Section title="13. Changes to this Policy">
      <p>
        We may update this Policy. <strong>The version in force at the time of your purchase governs that
        purchase</strong> &mdash; a later change never applies retrospectively to a booking you have already made. We
        publish revised versions with a new &ldquo;Last updated&rdquo; date.
      </p>
    </Section>

    <Section title="14. Your rights and how to escalate">
      <p>
        Nothing in this Policy limits any right you have under the <strong>Consumer Protection Act, 2019</strong> or
        any other law that cannot be excluded by agreement.
      </p>
      <p>
        If you are not satisfied with our decision, escalate to our Grievance Officer,{' '}
        <strong>Shubham Narendra Datarkar</strong>, at <Mail />.
      </p>
      <p><strong>Email:</strong> <Mail /> &middot; <strong>Phone:</strong> +91 8637758344</p>
      <p className="pt-1"><strong>Rajmudra Media LLP</strong></p>
      <p>Registered &amp; operations office: Eureka CoWorking, 2nd &amp; 4th floor, 11, Friends Colony, Mate Square, Pratap Nagar Rd, P &amp; T Colony, Kotwal Nagar, Pratap Nagar, Nagpur, Maharashtra 440022, India</p>
    </Section>
  </LegalLayout>
);

export default Refund;
