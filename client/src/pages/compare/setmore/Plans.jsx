// Section 7: free plan against free plan. The "How do your clients pay?" picker says which
// tool fits, and both plan cards answer to it. It always starts on UPI. Our own costs are
// set in the same ink and nearly the same size as what the plan includes.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CreditCard, Globe, Minus, Smartphone } from 'lucide-react';
import { PRICES, FREE_PLAN, PREMIUM_PLAN, PLAN_MATRIX } from '../../../data/plans';
import { S, SET_FREE, PAY_OR, commission, inr, cap } from './facts';

const BOOKINGS = PLAN_MATRIX.flatMap((g) => g.rows).find((r) => r.label === 'Paid services, bookings & digital products').free;

// `ours` / `setmore` = [badge, fits?].
const PAYS = [
  {
    id: 'upi', label: 'UPI', Icon: Smartphone, verdict: 'Meeticulous fits',
    body: `Clients pay by UPI at checkout, through Razorpay, on both Meeticulous plans. UPI isn't one of ${S.name}'s listed payment options (${S.payments}).`,
    ours: ['Fits', true], setmore: ['No UPI listed', false],
  },
  {
    id: 'card', label: 'Indian card', Icon: CreditCard, verdict: 'Either can work',
    body: `Both take card payments. ${S.name} uses ${PAY_OR}. Meeticulous uses Razorpay and settles to your Indian bank account after a one-time KYC, so there's no gateway account to open.`,
    ours: ['Works', true], setmore: ['Works', true],
  },
  {
    id: 'intl', label: 'International card', Icon: Globe, verdict: `${S.name} works fine`,
    body: `${S.name} takes payments through ${PAY_OR} and bills in ${S.currency}, which suits clients paying by card from abroad. Meeticulous is built around Indian payments: UPI and cards through Razorpay, paid out to an Indian bank.`,
    ours: ['Built for India', false], setmore: ['Fits', true],
  },
];

const OURS = {
  name: 'Meeticulous',
  plan: `${FREE_PLAN.name} plan`,
  price: inr(FREE_PLAN.monthly),
  lines: [
    ['Bookings', BOOKINGS],
    ['Payments', 'UPI + cards via Razorpay'],
    ['Payouts', 'To your Indian bank (KYC)'],
    ['Team seats', 'Just you'],
    ['Commission', `${commission.free}, payment charge and tax included`],
  ],
  notes: [
    <>Clients pay a <b>flat {PRICES.platformFee} Platform Fee</b> (GST included, appointments of {PRICES.feeFloor}+) per paid booking.</>,
    <>The <b>{commission.free}</b> covers the payment charge, GST, TDS and TCS, with your PAN on file.</>,
    <>{PREMIUM_PLAN.name}: {inr(PREMIUM_PLAN.monthly)} / month, {commission.premium} commission on appointments. You pay the payment charge of {PRICES.gatewayFull} and TDS of {PRICES.tds} (plus {PRICES.tcs} TCS if <span className="whitespace-nowrap">GST-registered</span>).</>,
  ],
};

const SETMORE = {
  name: S.name,
  plan: 'Free plan',
  price: 'Free',
  lines: [
    ...SET_FREE.map((s) => ['Included', cap(s)]),
    ['Billed in', S.currency],
    ['Commission', S.commission],
  ],
  notes: [
    `Payment tools on its pricing page: ${S.payments}, on Free and Pro.`,
    `Paid plans from ${S.paidFrom}.`,
    `SMS reminders: ${S.sms}. ${cap(S.trial)}.`,
  ],
};

function PlanCard({ card, badge: [label, fits], ours = false }) {
  const Mark = fits ? Check : Minus;
  return (
    <div className={`smx-plan rounded-xl bg-white p-5 sm:p-7 ${ours ? 'smx-plan--ours' : ''}`}>
      <h3 className={`mb-0 font-display text-[28px] font-extrabold leading-tight tracking-[-0.03em] ${ours ? 'text-primary' : 'text-ink'}`}>{card.name}</h3>
      <p className="mt-1 text-[15px] text-muted">{card.plan}</p>
      <dl className="mt-6">
        <div className="flex flex-row-reverse items-baseline justify-end gap-3">
          <dt className="text-[15px] text-muted">Monthly price</dt>
          <dd className="font-display text-[64px] font-extrabold leading-none tracking-[-0.04em] text-ink">{card.price}</dd>
        </div>
      </dl>
      <div className="mt-6 flex min-h-[44px] items-center gap-4">
        {ours && <Link to="/become-a-host" className="mt-btn hover:no-underline">Start free</Link>}
        <p className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-ink">
          <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${fits ? 'bg-primary text-white' : 'bg-[var(--bg-sunken)] text-ink'}`}><Mark size={14} strokeWidth={3} /></span>
          {label}
        </p>
      </div>
      <dl className="mt-6 border-t border-ink/15 pt-2 text-[15px]">
        {card.lines.map(([k, v]) => (
          <div key={v} className="flex justify-between gap-4 border-b border-ink/10 py-3">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right font-medium text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-5 space-y-3 text-sm leading-relaxed text-ink">
        {card.notes.map((n, i) => <li key={i}>{n}</li>)}
      </ul>
    </div>
  );
}

export default function Plans() {
  const [pay, setPay] = useState('upi');
  const cur = PAYS.find((p) => p.id === pay);
  return (
    <section id="free-plans" aria-labelledby="free-plans-title" className="bg-canvas px-5 py-16 sm:px-8 sm:py-20 lg:py-32">
      <div className="mx-auto grid max-w-[1160px] gap-12 xl:grid-cols-[348px_1fr] xl:gap-14">
        <div className="xl:pt-7">
          <h2 id="free-plans-title" className="mb-0 text-balance font-display text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em] text-primary lg:text-[40px]">
            What do the free plans include?
          </h2>
          <p className="mt-4 max-w-[60ch] text-pretty text-base leading-relaxed text-ink">
            Free plan vs free plan, line by line. Pick how your clients pay and we&rsquo;ll tell you, honestly, which one fits.
          </p>
          <fieldset className="mt-10 min-w-0">
            <legend className="font-display text-xl font-extrabold tracking-[-0.02em] text-ink">How do your clients pay?</legend>
            <div className="mt-3 grid md:grid-cols-3 xl:grid-cols-1">
              {PAYS.map(({ id, label, Icon }) => (
                <label key={id} className="smx-pick mt-check mt-check--radio">
                  <input type="radio" name="smx-pay" value={id} checked={id === pay} onChange={() => setPay(id)} />
                  <span className="mt-check__box" aria-hidden />
                  <span>{label}</span>
                  <Icon size={20} aria-hidden />
                </label>
              ))}
            </div>
            {/* All answers share one grid cell, so nothing below them moves. */}
            <div className="mt-6 grid" aria-live="polite">
              {PAYS.map((p) => (
                <div key={p.id} className={`[grid-area:1/1] ${p.id === pay ? '' : 'invisible'}`} aria-hidden={p.id !== pay}>
                  <p className="font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] text-primary">{p.verdict}</p>
                  <p className="mt-2 max-w-[70ch] text-pretty text-[15px] leading-relaxed text-ink">{p.body}</p>
                </div>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <PlanCard card={OURS} badge={cur.ours} ours />
          <PlanCard card={SETMORE} badge={cur.setmore} />
        </div>
      </div>
    </section>
  );
}
