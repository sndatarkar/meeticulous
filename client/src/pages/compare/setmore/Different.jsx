// Section 4: what's different. Four alternating picture and text rows, then the full cost
// line. Each picture is its own drawing, and our costs and limits are drawn in too: the
// Platform Fee, every payout deduction, each plan's commission and the 14-day WhatsApp limit.
import { Link } from 'react-router-dom';
import { BellRing, Check, CreditCard, Landmark, Mail, Smartphone, Video } from 'lucide-react';
import { STRIPE_INDIA } from '../../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN, PLATFORM_FEE_INR, PLATFORM_FEE_LABEL } from '../../../data/plans';
import { EXAMPLE_PAYOUTS, CALC_PLANS, TDS_RATE, computeMorBreakdown } from '../../../lib/morPricing';
import { commission, inr } from './facts';

// The same ₹800 session as the hero and the intro.
const SESSION = 800;
const TOTAL = inr(SESSION + PLATFORM_FEE_INR);

// The Starter worked example on /host-fees, from the site's one payout calculation. Its
// defaults are a host with a PAN and no GST registration, so the card says so.
const PRICE = 1000;
const paise = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
const { charge } = CALC_PLANS.find((p) => p.key === FREE_PLAN.slug);
const CUT = computeMorBreakdown({ targetEarning: PRICE, ...charge });
const PAYOUT = paise(CUT.hostConsideration);
const CONDITIONS = 'Indicative. PAN on file, not GST-registered.';

function CheckoutArt() {
  return (
    <div className="smx-pic__stage">
      <div className="smx-pay">
        <p>Coaching session</p>
        <strong>{TOTAL}</strong>
        <p>{inr(SESSION)} session + {inr(PLATFORM_FEE_INR)} {PLATFORM_FEE_LABEL}</p>
        <div className="smx-pay__switch"><span className="is-on"><Smartphone />UPI</span><span><CreditCard />Card</span></div>
        <div className="smx-pay__go"><span>Pay by UPI</span></div>
      </div>
      <div className="smx-booked">
        <b>Booked</b>
        <span>Tue, 12 Jan, 11:00 am</span>
        <span>{TOTAL} paid by UPI</span>
      </div>
    </div>
  );
}

function PayoutArt() {
  return (
    <div className="smx-pic__stage">
      <div className="smx-payout">
        <p className="smx-payout__title">Your {FREE_PLAN.name} payout on {inr(PRICE)}</p>
        {/* The column is to scale: each slice is its share of ₹1,000 (TDS is a hairline). */}
        <div className="smx-payout__split">
          <div className="smx-payout__column"><i /><i /><i /><i><Landmark /></i></div>
          <svg viewBox="0 0 30 204" preserveAspectRatio="none"><path d="M0 9.2H30M0 20.4H8V41H30M0 22.5H4V71.5H30M0 140H30" /></svg>
          <ul>
            <li><span>Commission, {commission.free}</span><b>−{paise(CUT.commission)}</b></li>
            <li><span>Gateway, ~{charge.pgRate * 100}%</span><b>−{paise(CUT.pgCharge)}</b></li>
            <li><span>TDS, {TDS_RATE * 100}%</span><b>−{paise(CUT.tds)}</b></li>
            <li><span>To your Indian bank</span><strong>{PAYOUT}</strong><p>{CONDITIONS}</p></li>
          </ul>
        </div>
      </div>
      <div className="smx-kyc"><Check /><span>One-time KYC done</span></div>
    </div>
  );
}

const TAGS = [
  { plan: FREE_PLAN, rate: commission.free },
  { plan: PREMIUM_PLAN, rate: commission.premium },
];

function PricingArt() {
  return (
    <div className="smx-pic__stage smx-pic__stage--clip">
      {TAGS.map(({ plan, rate }) => (
        <div key={plan.slug} className={`smx-tag smx-tag--${plan.slug}`}>
          <div className="smx-tag__card">
            <b>{plan.name}</b>
            <strong>{inr(plan.monthly)}</strong>
            <span>a month,<br />GST included</span>
            <p><b>{rate}</b> commission on appointments</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function ReminderArt() {
  return (
    <div className="smx-pic__stage">
      <div className="smx-chat">
        <p className="smx-chat__from"><BellRing />Booking reminder<span>Mon, 11:00 am</span></p>
        <p className="smx-chat__text">Your coaching session is tomorrow, Tue 12 Jan, at 11:00 am.</p>
        <p className="smx-chat__meet"><Video /><span>Join on Google Meet</span></p>
      </div>
      <div className="smx-plans">
        <b>{PREMIUM_PLAN.name}</b>
        <div><span className="is-on">WhatsApp on every booking</span></div>
        <b>{FREE_PLAN.name}</b>
        <div><span className="is-on">WhatsApp, first 14 days</span><span><Mail />Then email</span></div>
      </div>
    </div>
  );
}

const ROWS = [
  {
    Art: CheckoutArt,
    alt: `Sample checkout: a ${inr(SESSION)} coaching session plus the ${inr(PLATFORM_FEE_INR)} ${PLATFORM_FEE_LABEL}, ${TOTAL} in total, paid by UPI and booked for Tuesday 12 January at 11:00 am`,
    title: 'UPI at checkout, on both plans',
    body: `Clients pay by UPI or card through Razorpay when they book, on the free ${FREE_PLAN.name} plan too.`,
    link: { to: '/features/payments', label: 'How payments work' },
  },
  {
    Art: PayoutArt,
    alt: `Sample payout on a ${inr(PRICE)} session on ${FREE_PLAN.name}: less ${paise(CUT.commission)} commission, ${paise(CUT.pgCharge)} gateway charge and ${paise(CUT.tds)} TDS, ${PAYOUT} goes to your Indian bank after a one-time KYC. ${CONDITIONS}`,
    title: 'No gateway account to set up',
    body: `Meeticulous collects the payment and settles it to your Indian bank account after a one-time KYC. You never open a payment gateway account of your own. ${STRIPE_INDIA}`,
  },
  {
    Art: PricingArt,
    alt: `Two price tags. ${TAGS.map(({ plan, rate }) => `${plan.name}: ${inr(plan.monthly)} a month, ${rate} commission on appointments`).join('. ')}. GST included`,
    title: 'Rupee pricing, GST included',
    body: `Plans are priced in rupees with GST included: ${inr(FREE_PLAN.monthly)}\u00a0or\u00a0${inr(PREMIUM_PLAN.monthly)} a month.`,
    link: { to: '/pricing', label: 'See pricing' },
  },
  {
    Art: ReminderArt,
    alt: `Sample WhatsApp reminder for a coaching session tomorrow at 11:00 am. ${PREMIUM_PLAN.name} sends WhatsApp reminders on every booking, ${FREE_PLAN.name} for your first 14 days of bookings, then email`,
    title: 'WhatsApp reminders',
    body: `${PREMIUM_PLAN.name} sends WhatsApp reminders. ${FREE_PLAN.name} gets them for your first 14 days of bookings, then switches to email. Google Calendar and Meet work on both plans.`,
  },
];

export default function Different() {
  return (
    <section aria-labelledby="different-title" className="bg-white px-5 py-16 sm:px-8 sm:py-20 lg:py-32">
      <div className="mx-auto max-w-[1160px]">
        <h2 id="different-title" className="mb-0 text-balance font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.03em] text-primary md:text-center lg:text-[56px]">
          What&rsquo;s different for <span className="md:block">Indian businesses?</span>
        </h2>

        <div className="mt-12 grid gap-16 md:mt-16 md:gap-20 lg:mt-20 lg:gap-[100px]">
          {ROWS.map(({ Art, alt, title, body, link }, i) => {
            // Picture first in the DOM, so phones always get picture then text.
            const flip = i % 2 === 1;
            return (
              <div key={title} className={`grid items-center gap-7 md:gap-12 lg:gap-24 ${flip ? 'md:grid-cols-[1fr_48%]' : 'md:grid-cols-[48%_1fr]'}`}>
                <div role="img" aria-label={alt} className={`smx-pic ${flip ? 'md:order-2' : ''}`}><div aria-hidden="true"><Art /></div></div>
                <div>
                  <h3 className="mb-0 text-balance font-display text-[28px] font-extrabold leading-[1.15] tracking-[-0.03em] text-primary lg:text-[36px]">{title}</h3>
                  <p className="mt-4 max-w-md text-pretty text-base leading-relaxed text-ink lg:mt-5 lg:text-lg lg:leading-relaxed">{body}</p>
                  {link && <Link to={link.to} className="mt-btn mt-btn--l mt-btn--secondary mt-6 hover:no-underline lg:mt-8">{link.label}</Link>}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-16 border-t border-ink/15 pt-8 md:mt-20 lg:mt-[100px] lg:pt-10">
          <p className="text-base leading-relaxed text-ink md:grid md:grid-cols-[48%_1fr] md:gap-12 lg:gap-24">
            <b className="mb-3 block font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] md:mb-0">What it costs, in full:</b>{' '}
            <span className="block max-w-[58ch] text-pretty first-letter:uppercase">clients pay a flat {PRICES.platformFee} Platform Fee (GST included, appointments of {PRICES.feeFloor}+) per paid booking. Separately, the indicative payment gateway charge of {PRICES.gatewayFull} and statutory TDS {PRICES.tds} (plus {PRICES.tcs} TCS if GST-registered) are deducted on payout, so on ₹1,000 on {PREMIUM_PLAN.name}, indicative payout is {EXAMPLE_PAYOUTS.pro}.{' '}
            <Link to="/host-fees" className="py-3 font-semibold text-primary underline underline-offset-4">See every fee on the host fees page</Link>.</span>
          </p>
        </div>
      </div>
    </section>
  );
}
