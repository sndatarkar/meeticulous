// The four pictures of the "What's different" section: product screens drawn with our own
// tokens and icons. Decorative (the caller hides them from assistive tech), so nothing here is a
// real control, and every figure comes from facts.js, plans.js or the item's own text.

import { Check, CreditCard, IndianRupee, Infinity as Unlimited, Landmark, Smartphone, UserRound } from 'lucide-react';
import { PLATFORM_FEE_INR } from '../../../data/plans';
import { FREE, MONTHLY, PREM, YEARLY, commission, inr } from './facts';
import { PRICES } from '../../../data/plans.js';
import { EXAMPLE_PAYOUTS } from '../../../lib/morPricing.js';

// The worked example in "Every fee, written down": the text and the receipt read the same figures.
export const EXAMPLE = { price: '₹1,000', gateway: `About ${PRICES.gateway}`, tds: PRICES.tds, tcs: PRICES.tcs, payout: EXAMPLE_PAYOUTS.pro, starter: EXAMPLE_PAYOUTS.starter };

const PRICE = 'block whitespace-nowrap font-display font-extrabold leading-none tracking-[-0.03em]';

function Radio({ on }) {
  return (
    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 bg-white ${on ? 'border-maroon' : 'border-neutral-300'}`}>
      {on && <span className="h-2.5 w-2.5 rounded-full bg-maroon" />}
    </span>
  );
}

/* One screen, and a small card cut into its lower corner. */
function Scene({ id, children, icon: Icon, note, sub }) {
  return (
    <div data-art={id} className="sbx-art__scene">
      <div className="sbx-art__card">{children}</div>
      <div className="sbx-art__note">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-blush text-maroon"><Icon size={20} /></span>
        <span className="text-[13px] leading-5 text-muted">
          <span className="block text-sm font-semibold leading-5 text-ink">{note}</span>{sub}
        </span>
      </div>
    </div>
  );
}

function Upi() {
  return (
    <Scene id="upi" icon={Landmark} note="Settled to your bank account" sub="After a one-time KYC">
      <span className="block text-lg font-semibold text-ink">Pay for your booking</span>
      <span className="mt-4 block rounded-md border-2 border-maroon bg-pink-50 p-4">
        <span className="flex items-center gap-3 text-base font-semibold text-ink"><Radio on />UPI<Smartphone size={20} className="ml-auto text-maroon" /></span>
        <span className="sbx-art__field mt-3">yourname@upi<Check size={20} className="ml-auto text-maroon" /></span>
      </span>
      <span className="mt-3 flex items-center gap-3 rounded-md border-2 border-[color:var(--border-1)] p-4 text-base font-medium text-ink">
        <Radio />Card<CreditCard size={20} className="ml-auto text-muted" />
      </span>
      <span className="mt-5 grid h-12 place-items-center rounded-full bg-maroon text-base font-medium text-white">Pay and book</span>
      <span className="mt-3 block text-center text-[13px] leading-5 text-muted">Payments through Razorpay</span>
    </Scene>
  );
}

function PlanPrice({ label, price, per, on }) {
  return (
    <span className={`block rounded-md border-2 p-3 max-[359px]:p-2 sm:p-4 ${on ? 'border-maroon bg-pink-50' : 'border-[color:var(--border-1)]'}`}>
      <span className="flex items-center justify-between gap-1 text-sm font-medium text-ink">{label}<Radio on={on} /></span>
      <span className={`${PRICE} mt-5 text-[26px] sm:text-[34px] ${on ? 'text-maroon' : 'text-ink'}`}>{price}</span>
      <span className="mt-1.5 block text-[13px] leading-5 text-muted">{per}</span>
    </span>
  );
}

function Pricing() {
  return (
    <Scene id="pricing" icon={IndianRupee} note="Billed in rupees" sub="GST included">
      <span className="block text-lg font-semibold text-ink">{PREM}</span>
      <span className="mt-4 grid grid-cols-2 gap-3">
        <PlanPrice label="Monthly" price={MONTHLY} per="a month" />
        <PlanPrice label="Yearly" price={YEARLY} per="a year" on />
      </span>
      <span className="mt-4 block divide-y divide-[color:var(--border-1)] text-sm leading-6 text-ink sm:text-[15px] sm:leading-6">
        {['Unlimited bookings', `${commission.premium} commission on appointments`].map((t) => (
          <span key={t} className="flex items-start gap-2 py-3 sm:gap-3"><Check size={20} className="mt-0.5 shrink-0 text-maroon" />{t}</span>
        ))}
      </span>
      <span className="mt-2 grid h-12 place-items-center rounded-full bg-maroon text-base font-medium text-white">Choose {PREM}</span>
    </Scene>
  );
}

// A 30-day month that starts on a Wednesday, Monday first. Weekends are days off.
const MONTH = Array.from({ length: 35 }, (_, i) => {
  if (i < 2 || i > 31) return 'none';
  return i % 7 > 4 ? 'off' : 'booked';
});

function Cap() {
  return (
    <Scene id="cap" icon={Unlimited} note="Unlimited bookings" sub={`On ${FREE} and ${PREM}`}>
      <span className="flex items-center justify-between gap-3 text-lg font-semibold text-ink">
        This month<span className="rounded-full bg-blush px-3 py-1 text-sm font-medium text-maroon">No cap</span>
      </span>
      <span className="sbx-month mt-4 text-center text-[13px] font-medium leading-5 text-muted">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}
        {MONTH.map((day, i) => <span key={i} className={`sbx-month__day sbx-month__day--${day}`} />)}
      </span>
      <span className="mt-4 flex items-center gap-2 text-[13px] leading-5 text-muted">
        <span className="h-2.5 w-2.5 rounded-full bg-pink" />Booked
      </span>
    </Scene>
  );
}

function Line({ label, sub, value }) {
  return (
    <span className="flex items-start justify-between gap-4 py-2.5 text-[15px] leading-6 text-ink">
      <span>{label}{sub && <span className="block text-[13px] leading-5 text-muted">{sub}</span>}</span>
      <span className="whitespace-nowrap font-medium tabular-nums">{value}</span>
    </span>
  );
}

function Fees() {
  return (
    <Scene id="fees" icon={UserRound} note={`Client pays ${inr(PLATFORM_FEE_INR)} on top`} sub="Platform Fee, GST included">
      <span className="block text-lg font-semibold text-ink">Payout on {PREM}</span>
      <span className="mt-2 block divide-y divide-[color:var(--border-1)]">
        <Line label="Your price" value={EXAMPLE.price} />
        <Line label="Commission" value={commission.premium} />
        <Line label="Payment charge" sub="On what the client pays" value={EXAMPLE.gateway} />
        <Line label="TDS" sub={`Plus ${EXAMPLE.tcs} TCS if GST-registered`} value={EXAMPLE.tds} />
      </span>
      <span className="sbx-art__tear" />
      <span className="flex flex-wrap justify-between gap-x-3 text-sm leading-5 text-muted"><span>Indicative payout</span><span>TCS not included</span></span>
      <span className={`${PRICE} mt-1.5 text-[34px] text-maroon sm:text-[40px]`}>{EXAMPLE.payout}</span>
    </Scene>
  );
}

const ART = { upi: Upi, pricing: Pricing, cap: Cap, fees: Fees };

export default function DifferentArt({ id }) {
  const Art = ART[id];
  return <Art />;
}
