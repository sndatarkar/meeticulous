// /compare/calendly-alternative: questions and answers. FAQ also feeds the JSON-LD.

import { Plus } from 'lucide-react';
import { CHECKED_LABEL, CALENDLY_UPI_REPLY } from '../../../data/competitors';
import { PRICES, FREE_PLAN, PREMIUM_PLAN, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT } from '../../../data/plans';
import { C, inr, COMMISSION, CAL_FREE, CAL_STANDARD_USD, CAL_STANDARD_INR, BOOKING_FEE, EXAMPLE_PRICE, EXAMPLE_PAYOUT, TITLE, INSET, FOCUS } from './shared';

export const FAQ = [
  { q: 'Meeticulous vs Calendly: which is better for coaches and consultants in India?', a: `Meeticulous, if your clients pay in rupees. They pay by UPI or card as they book, and your payouts reach your Indian bank account. Calendly is the better pick if you only need free scheduling, book as a team, or mostly have clients abroad who pay by international card through Stripe or PayPal.` },
  { q: 'Is Calendly free?', a: `Yes. Calendly has a free plan with ${CAL_FREE}, according to its pricing page (checked ${CHECKED_LABEL}). Taking payments isn't part of it: Calendly lists payments through Stripe or PayPal on paid plans. Meeticulous's ${FREE_PLAN.name} plan is free too, with UPI payments built in. You get unlimited paid services and bookings, and pay a ${COMMISSION.free} commission on paid appointments.` },
  { q: 'Does Calendly support UPI payments?', a: `No. Calendly takes payments through ${C.payments}. In ${CALENDLY_UPI_REPLY.date}, its community manager wrote: “${CALENDLY_UPI_REPLY.quote}” Meeticulous takes UPI and cards through Razorpay inside the booking flow on both of its plans, so your client pays when they book.` },
  { q: 'Can I use Razorpay with Calendly?', a: `Not as a built-in option. Calendly takes payments through Stripe or PayPal only. You can send a Razorpay link separately, but then a client can book without paying. On Meeticulous, Razorpay is built in: clients pay by UPI or card while they book, and you don't set up a payment gateway account of your own.` },
  { q: 'How much does Calendly cost in India?', a: `Calendly has a free plan with ${CAL_FREE}. Standard, its first paid plan, is ${CAL_STANDARD_USD}. That's about ${CAL_STANDARD_INR}, before tax and card charges. Calendly publishes its prices in ${C.currency}, not rupees. Meeticulous is priced in rupees with GST included: ${FREE_PLAN.name} is ₹0 and ${PREMIUM_PLAN.name} is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year.` },
  { q: "What's the cheapest Calendly alternative for India?", a: `Meeticulous starts at ₹0 a month. The ${FREE_PLAN.name} plan has UPI payments built in, with unlimited paid services and bookings and a ${COMMISSION.free} commission on paid appointments. ${PREMIUM_PLAN.name} costs ${inr(PREMIUM_PLAN.monthly)} a month and takes ${COMMISSION.premium} on appointments. On both plans, your client pays a flat ${inr(BOOKING_FEE)} Platform Fee, GST included, on appointments of ${PRICES.feeFloor} or more.` },
  { q: 'Can I move from Calendly to Meeticulous?', a: 'Yes. Sign in with Google, set up each Calendly event type as a service with its price and your weekly availability, then share your new booking link wherever your Calendly link was. Paid services start at ₹100. To receive payments, complete a one-time KYC so payouts reach your Indian bank account.' },
  { q: 'Does Meeticulous send GST invoices?', a: `Yes, for our own fees; you invoice your own service. On appointments of ${PRICES.feeFloor} or more, your client pays a ${inr(BOOKING_FEE)} Platform Fee, GST included, and gets a GST invoice for it. On ${FREE_PLAN.name}, you also get a tax invoice for our commission. If you're GST-registered, you can claim input credit on it. Meeticulous doesn't invoice your session for you.` },
  { q: 'Does Meeticulous take a commission?', a: `On appointments, ${FREE_PLAN.name} takes ${COMMISSION.free} and ${PREMIUM_PLAN.name} takes ${COMMISSION.premium}. On products, courses and memberships it's ${STARTER_GOODS_COMMISSION_PCT}% and ${PRO_GOODS_COMMISSION_PCT}%, with the gateway charge and TDS/TCS included. On appointments those are separate: ${PRICES.gatewayFull} for the gateway, ${PRICES.tds} TDS with your PAN on file (${PRICES.tdsNoPan} without), and ${PRICES.tcs} TCS if you're GST-registered. Your client also pays ${inr(BOOKING_FEE)}, GST included, on appointments of ${PRICES.feeFloor} or more. Indicative ${PREMIUM_PLAN.name} payout on ${inr(EXAMPLE_PRICE)}: ${EXAMPLE_PAYOUT}.` },
  { q: 'Does Calendly send WhatsApp reminders?', a: `Calendly's pricing page doesn't list WhatsApp reminders (checked ${CHECKED_LABEL}). Meeticulous sends WhatsApp reminders on ${PREMIUM_PLAN.name}. On the free ${FREE_PLAN.name} plan they're included for your first 14 days of bookings, then reminders go by email. Booking confirmations go out by email and WhatsApp on both plans.` },
];

export default function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className={`my-6 scroll-mt-20 bg-neutral-100 px-3 py-14 sm:px-8 sm:py-20 lg:my-12 lg:py-24 ${INSET}`}>
      <h2 id="faq-title" className={`mx-auto max-w-5xl text-balance text-center ${TITLE}`}>Calendly alternative questions</h2>
      <div className="mx-auto mt-10 max-w-[760px] space-y-3 lg:mt-14">
        {FAQ.map((f, i) => (
          <details key={f.q} name="faq" className="group rounded-2xl bg-white" open={i === 0}>
            <summary className={`flex min-h-[72px] cursor-pointer list-none items-center gap-4 rounded-2xl px-5 py-4 sm:px-7 [&::-webkit-details-marker]:hidden ${FOCUS}`}>
              <h3 className="mb-0 flex-1 text-balance font-display text-lg font-extrabold leading-snug tracking-[-0.02em] text-ink transition-colors duration-200 group-open:text-maroon group-hover:text-maroon motion-reduce:transition-none sm:text-xl">{f.q}</h3>
              <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blush text-maroon transition duration-200 group-open:rotate-45 group-open:bg-maroon group-open:text-white motion-reduce:transition-none"><Plus size={18} /></span>
            </summary>
            <p className="mb-0 text-pretty px-5 pb-6 pt-1.5 text-base leading-relaxed text-neutral-700 sm:pb-7 sm:pl-7 sm:pr-20">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
