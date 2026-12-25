import { Link } from 'react-router-dom';
import LegalLayout, { Section } from '../components/common/LegalLayout';
import { FREE_PLAN, PREMIUM_PLAN } from '../data/plans';

// /host-fees — Host Fee & Payment Schedule. Annexure A to the Host Services
// Agreement (/host-agreement), kept as a separate page so charges can be amended
// on 30 days' notice under clause 5.6 without re-executing the Agreement.
//
// MARKETPLACE MODEL v4: the host is the seller; Meeticulous charges Meeticulous Fees
// (Platform Fee + commission) and invoices only that. GST positions are stated firmly
// per the v4 model.
//
// The worked examples are the source of truth hosts quote back at us, so they must
// stay numerically identical to docs/payment-model.md v4 and to what pricingEngine
// computes (₹1000 → guest ₹1,010.00; host ₹910.00 Starter / ₹975.16 Pro, for a host with a PAN
// who is not GST-registered; gateway 2.36% — withholding per tds_tcs_v2: TDS 0.1%, 5% without
// a PAN, TCS 0.5% only with a GSTIN). If one changes, change all three.
// Starter's 9% on appointments: state the outcome for the host, short and soft (founder,
// 25 December 2026). The selling version lives on /pricing.
// The figures stay typed here on purpose: a price change must not reword a legal page by
// itself. __tests__/legalFeeExamples.test.js fails if they stop matching lib/morPricing.js. Pricing v2: the Platform Fee is GST-INCLUSIVE and appointments-only, and
// Starter's commission is 9% (12% on digital goods).

const Mail = () => <a href="mailto:team@meeticulous.com" className="text-primary hover:underline">team@meeticulous.com</a>;

const Th = ({ children, className = '' }) => (
  <th className={`text-left p-2.5 font-semibold text-ink border-b-2 border-gray-200 ${className}`}>{children}</th>
);
const Td = ({ children, className = '' }) => (
  <td className={`p-2.5 border-b border-gray-100 ${className}`}>{children}</td>
);

const HostFees = () => (
  <LegalLayout
    title="Host Fee & Payment Schedule"
    updated="25 December 2026"
    effective="on your acceptance during host onboarding"
    current="/host-fees"
    description="What Meeticulous charges hosts — Platform Fee, platform commission, payment processing, TDS/TCS, how and when you are paid, and worked examples."
    intro={
      <>
        <p>
          This Schedule forms part of, and must be read with, the{' '}
          <Link to="/host-agreement" className="text-primary hover:underline">Host Services Agreement</Link>. Terms
          defined there have the same meaning here. It may be amended on <strong>30 days&rsquo; notice</strong> under
          clause 5.6 of that Agreement.
        </p>
        <p className="rounded-xl border-2 border-primary/20 bg-primary/5 p-4">
          <strong>The short version.</strong> You set your price. On appointments of ₹300 or more, your Guest pays that
          price plus our ₹10 Platform Fee, GST included. On {FREE_PLAN.name}, our commission on appointments is{' '}
          <strong>9%</strong>, inclusive of applicable payment charges and of taxes at standard rates. With a valid PAN on
          file, you receive your price less 9%. On {PREMIUM_PLAN.name}, appointments carry no commission; you receive your
          price, minus the payment-gateway charge and the tax we are required to deduct at source (TDS and TCS). Your
          Guest pays the same amount whichever Plan you are on and however they choose to pay. On products, courses and memberships our
          commission is all-in: it already covers the gateway charge and TDS/TCS, so you keep exactly 88%
          ({FREE_PLAN.name}) or 94% ({PREMIUM_PLAN.name}) of the price; your statement shows the full breakdown.
        </p>
      </>
    }
  >
    <Section title="1. Charges by Plan">
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-2 border-gray-200 rounded-xl overflow-hidden">
          <thead className="bg-gray-50">
            <tr>
              <Th>Plan</Th>
              <Th>Platform Fee</Th>
              <Th>Platform Commission</Th>
              <Th>Payment Processing</Th>
            </tr>
          </thead>
          <tbody className="text-gray-600">
            <tr>
              <Td><strong>{FREE_PLAN.name}</strong> (free)</Td>
              <Td>₹10 incl. GST, on appointments of ₹300+</Td>
              <Td><strong>9%</strong> of appointments, inclusive of applicable payment charges and of taxes at standard rates · <strong>12%</strong> of products, courses &amp; memberships (all-in)</Td>
              <Td>included in the commission</Td>
            </tr>
            <tr>
              <Td><strong>{PREMIUM_PLAN.name}</strong></Td>
              <Td>₹10 incl. GST, on appointments of ₹300+</Td>
              <Td><strong>0%</strong> of appointments, no monthly limit · <strong>6%</strong> of products, courses &amp; memberships (all-in)</Td>
              <Td>actual gateway charge on appointments · included on products, courses &amp; memberships</Td>
            </tr>
            <tr>
              <Td className="border-b-0"><strong>Enterprise</strong></Td>
              <Td className="border-b-0" colSpan={3}>as agreed in your Enterprise order form</Td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="pt-1">
        The <strong>Platform Fee</strong> is charged to your Guest on top of your price, on appointments only — products,
        courses and memberships carry no Platform Fee. The <strong>commission</strong> is charged to you. On{' '}
        {PREMIUM_PLAN.name}, appointments carry no commission, however much you earn. Subscription prices for {PREMIUM_PLAN.name} and Enterprise are shown
        on the <Link to="/pricing" className="text-primary hover:underline">Pricing page</Link> and are charged
        separately with GST.
      </p>
      <p>
        <strong>Free bookings.</strong> A Service priced at ₹0 attracts no Platform Fee, no commission, no payment
        processing charge, and no TDS or TCS.
      </p>
      <p>
        <strong>Appointments under ₹300.</strong> An appointment priced under ₹300 carries <strong>no Platform Fee</strong>.
      </p>
      <p>
        <strong>Minimum price.</strong> A paid Service must be priced at <strong>₹100 or more</strong> on the{' '}
        {FREE_PLAN.name} and {PREMIUM_PLAN.name} Plans. Free (₹0) Services remain available on every Plan.
      </p>
    </Section>

    <Section title="2. Payment processing charge">
      <p>
        Payments are collected through our payment gateway. On {FREE_PLAN.name} appointments, the payment charge is
        included in the 9% commission; clauses 9 and 12 of the Host Agreement continue to apply. On {PREMIUM_PLAN.name} appointments, the <strong>actual gateway charge on the
        transaction</strong> is deducted from your payout. The charge varies by the method your Guest
        uses (UPI, card, net banking, wallet); we pass through what the gateway actually charges, not a marked-up rate. Razorpay&rsquo;s standard charge is 2% plus
        18% GST on that fee, about <strong>2.36%</strong> of what your Guest pays.
        On products, courses and memberships, the gateway charge is covered by our all-in commission and is not
        deducted from your share.
      </p>
    </Section>

    <Section title="3. Tax deducted / collected at source">
      <p>
        As an e-commerce operator, we are required by law to deduct or collect tax from the sale value of your Service
        (your price, not the Platform Fee):
      </p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li><strong>TDS — 0.1%</strong> under <strong>section 194-O</strong> of the Income-tax Act, 1961, when your PAN
          is on file. If it is not, the law sets TDS at <strong>5%</strong> (section 206AA) until you add it.</li>
        <li><strong>TCS — 0.5%</strong> under <strong>section 52</strong> of the CGST Act, 2017, <strong>only if you are
          GST-registered</strong> (your GSTIN is on file). If you are not registered, no TCS is collected.</li>
      </ul>
      <p>
        Neither is a charge by Meeticulous and neither is retained by us. TDS is deposited to your credit against your
        PAN and TCS against your GSTIN, and both are claimable in your income-tax and GST returns respectively. Add
        your PAN before your first paid booking so the lower rate applies; payouts wait until your KYC is complete.
      </p>
      <p>
        On {FREE_PLAN.name} appointments, our 9% commission is inclusive of these taxes at standard rates. Tax is still
        deducted and deposited as the law requires, and credited to your PAN (or GSTIN, for TCS). Without a valid PAN on
        file, a higher deduction can apply; the extra amount is yours and comes off your payout. On {PREMIUM_PLAN.name}{' '}
        appointments, TDS and TCS are deducted from your payout.
      </p>
      <p>
        On products, courses and memberships, TDS/TCS is covered out of our all-in commission (12% on{' '}
        {FREE_PLAN.name}, 6% on {PREMIUM_PLAN.name}), so you keep exactly 88% or 94% of the price. Your statement still
        shows the full breakdown.
      </p>
    </Section>

    <Section title="4. How your payout is computed">
      <div className="rounded-xl border-2 border-gray-200 bg-white p-4 font-mono text-xs leading-relaxed">
        Guest pays&nbsp;&nbsp;=&nbsp;your price + ₹10 Platform Fee (GST included; none under ₹300)<br />
        {FREE_PLAN.name} appointments: you receive&nbsp;=&nbsp;your price &minus; 9% commission<br />
        {PREMIUM_PLAN.name} appointments: you receive&nbsp;=&nbsp;your price &minus; gateway charge &minus; TDS (0.1%) &minus; TCS (0.5%, if GST-registered)<br />
        Products, courses &amp; memberships: you receive&nbsp;=&nbsp;your price &minus; all-in commission (12% / 6%)
      </div>
      <p>For appointments, this assumes a valid PAN on file (see section 3).</p>
      <p>
        Your Guest pays your listed price plus a flat ₹10 Platform Fee. The ₹10 already includes GST — ₹8.47 is our
        fee and ₹1.53 is GST, and the Guest&rsquo;s receipt shows both lines. The Platform Fee is the same regardless of
        your Plan, so <strong>your Guest pays the same amount whichever Plan you are on</strong>.
        Commission, where it applies, is taken from your side, not added to the Guest&rsquo;s price.
      </p>
      <p>
        The commission is <strong>inclusive of GST</strong> — the percentage already contains the 18% GST on our commission
        service. We issue you a <strong>commission tax invoice</strong> for it so you can claim input credit if you are
        GST-registered.
      </p>
      <p>
        GST on your own service (your price) is your responsibility, not ours — we do not charge GST on your price. The{' '}
        {PREMIUM_PLAN.name} example below uses a payment-gateway charge of about 2.36% (Razorpay&rsquo;s 2% plus 18% GST)
        for illustration; your actual charge depends on the payment method.
      </p>
    </Section>

    <Section title="5. Worked examples — you list ₹1,000">
      <p className="font-semibold text-ink">5.1 {PREMIUM_PLAN.name} (0% on appointments)</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-2 border-gray-200 rounded-xl overflow-hidden">
          <tbody className="text-gray-600">
            <tr><Td>Your price</Td><Td className="text-right">₹1,000.00</Td></tr>
            <tr><Td>Platform Fee, GST included (₹8.47 + ₹1.53 GST) — paid by your Guest</Td><Td className="text-right">₹10.00</Td></tr>
            <tr><Td><strong>Your Guest pays</strong></Td><Td className="text-right"><strong>₹1,010.00</strong></Td></tr>
            <tr><Td>&minus; Payment gateway (2.36% of ₹1,010)</Td><Td className="text-right">₹23.84</Td></tr>
            <tr><Td>&minus; TDS (194-O, 0.1%)</Td><Td className="text-right">₹1.00</Td></tr>
            <tr><Td>&minus; TCS (§52) — not GST-registered</Td><Td className="text-right">₹0.00</Td></tr>
            <tr><Td className="border-b-0"><strong>You receive</strong></Td><Td className="border-b-0 text-right"><strong>₹975.16</strong></Td></tr>
          </tbody>
        </table>
      </div>

      <p className="font-semibold text-ink pt-3">5.2 {FREE_PLAN.name} (9% commission)</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-2 border-gray-200 rounded-xl overflow-hidden">
          <tbody className="text-gray-600">
            <tr><Td>Your price</Td><Td className="text-right">₹1,000.00</Td></tr>
            <tr><Td>Platform Fee, GST included (₹8.47 + ₹1.53 GST) — paid by your Guest</Td><Td className="text-right">₹10.00</Td></tr>
            <tr><Td><strong>Your Guest pays</strong></Td><Td className="text-right"><strong>₹1,010.00</strong></Td></tr>
            <tr><Td>&minus; Commission 9% (inclusive of applicable payment charges and of taxes at standard rates)</Td><Td className="text-right">₹90.00</Td></tr>
            <tr><Td className="border-b-0"><strong>You receive</strong></Td><Td className="border-b-0 text-right"><strong>₹910.00</strong></Td></tr>
          </tbody>
        </table>
      </div>
      <p className="text-xs pt-1">
        The Guest Price is identical in both examples — moving to a paid Plan does not make you more expensive to your
        Guest, it increases what you keep. Both examples assume your PAN is on file. Example 5.1 assumes you are not
        GST-registered; if you are, TCS of ₹5.00 (0.5%) also comes off. TDS and TCS are not charges by us; they are
        deposited to your credit and claimable in your returns.
      </p>
    </Section>

    <Section title="6. Your documents and GST">
      <ul className="list-disc pl-5 space-y-1.5">
        <li><strong>Payout statement.</strong> For each paid Booking, your dashboard records your price and the amounts deducted (commission, gateway charge, TDS, TCS). It is <strong>not</strong> a tax invoice and carries no GST — it is your record of what you earned and what was deducted.</li>
        <li><strong>Commission tax invoice.</strong> Where commission applies, we issue you a tax invoice from Meeticulous for the commission (with GST), so you may claim input credit if registered.</li>
        <li><strong>Your own invoice.</strong> The sale of your Service is your sale to your Guest. If you are GST-registered, you are responsible for issuing your own tax invoice for your price and for accounting for GST on it. If you are not registered, no GST arises on your price.</li>
        <li><strong>PAN.</strong> Add a valid PAN before your first paid booking: without one, TDS is 5% instead of 0.1%. TDS is deposited to the government against your PAN, and TCS (if you are GST-registered) against your GSTIN; your TDS/TCS totals for any period are shown on your dashboard, and the credit reflects in your Form 26AS and on the GST portal.</li>
      </ul>
    </Section>

    <Section title="7. How and when you are paid">
      <p>
        Your payout is transferred to your <strong>Razorpay Linked Account</strong> through <strong>Razorpay Route</strong>.
        The transfer is created when your Guest pays and is <strong>held</strong> until after the Service (currently the
        scheduled end plus about <strong>24 hours</strong>), then released &mdash; when the Booking is marked complete or
        automatically at the end of the hold. If the Booking is cancelled, undelivered, or disputed, the held transfer
        may be reversed. See clause 7 of the <Link to="/host-agreement" className="text-primary hover:underline">Host
        Services Agreement</Link>.
      </p>
      <ul className="list-disc pl-5 space-y-1.5 pt-2">
        <li><strong>Complete KYC first.</strong> Payouts require an <strong>activated Razorpay Linked Account</strong> (set up from your KYC). Until it is active, amounts due are held to your credit and paid once it is activated &mdash; nothing is lost.</li>
        <li><strong>Payouts are automatic.</strong> There is nothing to request, and you cannot request one. Amounts below ₹1 accrue to your credit until they can be transferred.</li>
        <li>We may defer payment while a complaint, refund, chargeback, or verification is open, or while your KYC, PAN, or bank details are incomplete. See clause 7.4 of the Agreement.</li>
        <li>Without a valid PAN on file, TDS is 5% instead of 0.1%, and payouts wait until your KYC is complete.</li>
        <li>Raise any query on a statement within <strong>30 days</strong>. After that it is treated as accepted.</li>
      </ul>
    </Section>

    <Section title="8. What we may deduct">
      <p>Under clause 9 of the Agreement we may deduct from amounts payable to you:</p>
      <ul className="list-disc pl-5 space-y-1.5">
        <li>refunds and credits given to a Guest for a Booking you supplied or failed to supply;</li>
        <li>chargebacks and payment reversals, and the fees a bank or the payment gateway charges us for them;</li>
        <li>the payment-processing and transfer-reversal cost we incur on a cancellation, refund, or dispute attributable to you;</li>
        <li>input tax credit denied or reversed because of your GST filing, with interest and penalty;</li>
        <li>tax, interest, or penalty demanded from us in respect of payments to you;</li>
        <li>subscription and Plan fees, and any other sum you owe us;</li>
        <li>overpayments and amounts paid in error;</li>
        <li>liquidated damages for off-platform dealing under clause 15.3.</li>
      </ul>
    </Section>

    <Section title="9. Cancellations and refunds">
      <ul className="list-disc pl-5 space-y-1.5">
        <li><strong>You cancel or do not attend.</strong> The Guest is refunded in full, including the Platform Fee. No payout is payable to you, and clause 12.3 applies.</li>
        <li><strong>Guest cancels in the refundable window.</strong> The Guest is refunded your price. The Platform Fee and payment processing charge are not refunded. No payout is payable to you.</li>
        <li><strong>Guest cancels late or does not attend.</strong> Handled under the <Link to="/refund" className="text-primary hover:underline">Refund &amp; Cancellation Policy</Link>. Where the Booking is treated as non-refundable, your payout remains payable.</li>
      </ul>
    </Section>

    <Section title="10. Changes to this Schedule">
      <p>
        We may amend this Schedule on <strong>30 days&rsquo; notice</strong> by email or in-Platform notification.
        Amended charges apply only to Bookings confirmed after the notice period ends. The charges applicable to a
        Booking are fixed and recorded when that Booking is confirmed. If you do not accept an amendment you may
        terminate under clause 19.1 of the Agreement before it takes effect.
      </p>
    </Section>

    <Section title="11. Questions">
      <p>
        Email <Mail /> or call +91 8637758344. For anything tax-related that affects your own returns, please take your
        own professional advice &mdash; we can explain what we charge and what we deduct, but we cannot advise you on
        your tax position.
      </p>
      <p className="pt-1"><strong>Rajmudra Media LLP</strong></p>
    </Section>
  </LegalLayout>
);

export default HostFees;
