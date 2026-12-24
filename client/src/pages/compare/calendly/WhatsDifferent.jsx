// /compare/calendly-alternative: what's different for hosts in India.

import { useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowRight, Bell, Check, Landmark, ReceiptIndianRupee, Smartphone } from 'lucide-react';
import { CALENDLY_CURRENCIES } from '../../../data/competitors';
import { FREE_PLAN, PREMIUM_PLAN } from '../../../data/plans';
import { C, inr, BOOKING_FEE, BOOKING_FEE_TAXABLE, BOOKING_FEE_GST, EXAMPLE_PRICE, EXAMPLE_TOTAL, EXAMPLE_PAYOUT, LINE, SECTION, FOCUS, Lines } from './shared';

const DIFFERENT = [
  { key: 'upi', title: 'UPI at checkout, on both plans', body: `Your client pays by UPI or card through Razorpay while booking, on ${FREE_PLAN.name} and ${PREMIUM_PLAN.name}. Calendly lists ${C.payments}, and UPI isn't one of them. ${CALENDLY_CURRENCIES}` },
  { key: 'gst', title: 'Clear GST on fees', body: "Meeticulous issues a GST invoice for its own platform fee; you invoice your own service." },
  { key: 'payout', title: 'Paid out to your Indian bank', body: "Meeticulous collects the payment and settles it to your bank account after a one-time KYC. You don't need a payment gateway account of your own." },
  { key: 'whatsapp', title: 'Reminders on WhatsApp', body: `Clients get WhatsApp reminders on ${PREMIUM_PLAN.name}. On ${FREE_PLAN.name} they're included for your first 14 days of bookings, then reminders go by email. Calendly's pricing page doesn't list WhatsApp reminders.` },
];

/* What's different: a feature explorer. The open point shows its own product moment,
   left of the list on desktop and under the text on phones. Every answer stays in the HTML. */
function FeatureVisual({ kind }) {
  const card = 'w-full rounded-2xl bg-white p-5 pb-9 sm:p-7 sm:pb-11';
  const chip = 'flex items-center gap-2 text-sm font-semibold text-ink';
  if (kind === 'upi') {
    return (
      <div className={card}>
        <p className="text-sm text-neutral-700">Your client pays</p>
        <p className="mt-2 font-display text-5xl sm:text-6xl font-extrabold leading-none tracking-[-0.04em] tabular-nums text-maroon">{inr(EXAMPLE_TOTAL, 2)}</p>
        <ul className="mt-5 space-y-2">
          {[['UPI', true], ['Card', false]].map(([label, on]) => (
            <li key={label} className={`flex min-h-[48px] items-center justify-between rounded-md border-2 px-4 text-sm font-semibold ${on ? 'border-maroon bg-blush text-maroon' : `${LINE} text-ink`}`}>
              {label}
              <span aria-hidden className={`flex h-5 w-5 items-center justify-center rounded-full ${on ? 'bg-maroon text-white' : `border-2 ${LINE}`}`}>{on && <Check size={12} strokeWidth={3} />}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (kind === 'gst') {
    return (
      <div className={card}>
        <p className={chip}><ReceiptIndianRupee size={20} className="text-maroon" aria-hidden />Platform Fee invoice</p>
        <div className="mt-4"><Lines rows={[['Fee', inr(BOOKING_FEE_TAXABLE, 2)], ['GST (18%)', inr(BOOKING_FEE_GST, 2)]]} total={['Total', inr(BOOKING_FEE, 2)]} /></div>
      </div>
    );
  }
  if (kind === 'payout') {
    return (
      <div className={card}>
        <p className={chip}><Landmark size={20} className="text-maroon" aria-hidden />Your bank account</p>
        <p className="mt-4 font-display text-5xl sm:text-6xl font-extrabold leading-none tracking-[-0.04em] tabular-nums text-maroon">{EXAMPLE_PAYOUT}</p>
        <p className="mt-3 text-[13px] text-neutral-700">Indicative payout from a {inr(EXAMPLE_PRICE)} booking on {PREMIUM_PLAN.name}</p>
      </div>
    );
  }
  return (
    <div className={card}>
      <p className={chip}><Bell size={20} className="text-maroon" aria-hidden />Booking reminder</p>
      <p className="mt-3 rounded-md bg-cream p-4 text-sm leading-relaxed text-ink">Your 30-min consultation is on Thu 18 at 4:30 PM.</p>
      <p className="mt-3 text-[13px] text-neutral-700">Example of a reminder on WhatsApp</p>
    </div>
  );
}

const FEATURE_ICON = { upi: Smartphone, gst: ReceiptIndianRupee, payout: Landmark, whatsapp: Bell };

// The small card on the picture's corner: one fact from the open point's own text.
const FEATURE_NOTE = {
  upi: `On ${FREE_PLAN.name} and ${PREMIUM_PLAN.name}`,
  gst: 'You invoice your own service',
  payout: 'After a one-time KYC',
  whatsapp: `WhatsApp reminders on ${PREMIUM_PLAN.name}`,
};

function FeatureExplorer() {
  const [open, setOpen] = useState(DIFFERENT[0].key); // deterministic first paint (prerender-safe)
  // Below lg the open item holds its picture, so closing it would pull the tapped item off the
  // screen. Hold the tapped button where it was.
  const show = (e, key) => {
    const button = e.currentTarget;
    const before = button.getBoundingClientRect().top;
    flushSync(() => setOpen(key));
    const moved = button.getBoundingClientRect().top - before;
    if (moved && !window.matchMedia('(min-width: 1024px)').matches) window.scrollBy({ top: moved, behavior: 'instant' });
  };
  return (
    <ul className="mt-8 border-b-2 border-neutral-200 lg:mt-10 lg:border-b-0">
      {DIFFERENT.map((d) => {
        const on = open === d.key;
        const Icon = FEATURE_ICON[d.key];
        return (
          <li key={d.key} className={`border-t-2 ${on ? 'border-maroon' : 'border-neutral-200'}`}>
            <h3 className="mb-0">
              <button type="button" aria-expanded={on} aria-controls={`different-${d.key}`} onClick={(e) => show(e, d.key)} className={`flex min-h-[76px] w-full items-center gap-3.5 rounded-md py-4 text-left font-display text-xl font-extrabold leading-snug tracking-[-0.02em] transition-colors duration-150 motion-reduce:transition-none sm:text-2xl lg:text-xl xl:text-2xl ${FOCUS} ${on ? 'text-maroon' : 'text-neutral-600 hover:text-maroon'}`}>
                <Icon size={24} aria-hidden className="shrink-0" />
                <span className="flex-1 [text-wrap:balance]">{d.title}</span>
                <span aria-hidden className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md ${on ? 'bg-maroon text-white' : 'bg-neutral-100'}`}><ArrowRight size={20} className={`transition-transform duration-200 motion-reduce:transition-none ${on ? 'rotate-90 lg:rotate-180' : ''}`} /></span>
              </button>
            </h3>
            <div id={`different-${d.key}`} hidden={!on} className="pb-8">
              <p className="text-base leading-relaxed text-neutral-700 [text-wrap:pretty] lg:pl-[38px]">{d.body}</p>
              <div className="mt-6 flex min-h-[400px] items-center justify-center rounded-3xl p-5 [background:var(--look-petal)] sm:min-h-[480px] lg:absolute lg:inset-y-0 lg:left-0 lg:mt-0 lg:w-[calc(50%-1rem)] lg:p-10">
                <div className="relative w-full max-w-sm rounded-3xl lg:max-w-md bg-white/30 p-2">
                  <FeatureVisual kind={d.key} />
                  <p className="absolute -bottom-6 right-4 flex min-h-[48px] items-center gap-2.5 rounded-md bg-maroon px-4 text-sm font-semibold text-white sm:-right-4">
                    <Check size={18} aria-hidden className="shrink-0" />{FEATURE_NOTE[d.key]}
                  </p>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function WhatsDifferent() {
  return (
    <section aria-labelledby="different-title" className={SECTION}>
      {/* The picture is placed against this box, so its size never follows the open answer. */}
      <div className="relative mx-auto max-w-6xl lg:min-h-[690px] xl:min-h-[620px] lg:pl-[calc(50%+2rem)]">
        <h2 id="different-title" className="mb-0 font-display text-[clamp(2.25rem,4vw,3rem)] font-extrabold leading-[1.06] tracking-[-0.04em] text-maroon">What&rsquo;s different for hosts in India?</h2>
        <FeatureExplorer />
      </div>
    </section>
  );
}
