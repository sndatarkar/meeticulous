// "What's different for hosts in India?" on /compare/zoho-bookings-alternative (redesign step 4a, 2026-12-23).
// Layout follows the dark accordion band on zoho.com/bookings: heading and rows on the left,
// a product picture on the right that runs off the edge of the page.
// The pictures are drawings of our own screens in markup, one per row. Each sits inside its
// row, so phones get it under the text; from lg it is placed at the right of the band.

import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, CreditCard, Landmark, Lock, Smartphone, User, Video } from 'lucide-react';

/* ── Drawings (aria-hidden: the row's text says the same thing) ── */

function Screen({ label, icon: Icon, fade, children }) {
  return (
    <div
      aria-hidden
      className={`mb-7 mt-5 flex flex-col overflow-hidden bg-cream text-ink max-lg:rounded-xl lg:absolute lg:inset-y-0 lg:left-[416px] lg:right-[calc(50%-50vw)] lg:my-0 lg:rounded-l-xl xl:left-[521px] ${fade ? 'mt-pop' : ''}`}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-4 bg-white px-5 sm:px-8 lg:h-16">
        <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="" width="113" height="18" loading="lazy" className="h-[18px] w-auto" />
        <span className="flex items-center gap-1.5 text-[13px] text-muted">{Icon && <Icon size={16} />}{label}</span>
      </div>
      <div className="flex flex-1 items-center justify-center p-[16px] sm:p-8 xl:px-12">{children}</div>
    </div>
  );
}

function Line({ label, note, value, strong }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={strong ? 'text-[15px] font-semibold xl:text-base' : 'text-sm xl:text-[15px]'}>
        {label}{note && <span className="block text-xs text-muted">{note}</span>}
      </span>
      <span className={`shrink-0 tabular-nums ${strong ? 'text-2xl font-semibold text-maroon xl:text-[28px]' : 'text-sm font-medium xl:text-[15px]'}`}>{value}</span>
    </div>
  );
}

function CheckoutScreen({ f }) {
  return (
    <div className="grid w-full grid-cols-1 max-w-[680px] gap-4 sm:grid-cols-2 lg:max-w-[440px] lg:grid-cols-1 xl:max-w-[720px] xl:grid-cols-2 xl:gap-5">
      <div className="rounded-lg bg-white p-[20px] xl:p-7">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blush text-maroon"><User size={20} /></span>
          <span>
            <span className="block text-[15px] font-semibold leading-snug">1-hour session</span>
            <span className="flex items-center gap-1.5 text-[13px] text-muted"><Video size={16} />Video call, 11 am</span>
          </span>
        </div>
        <div className="mt-5 grid gap-3 border-t border-neutral-200 pt-5">
          <Line label="Session" value={f.price} />
          <Line label="Platform Fee" note="GST included" value={f.platformFee} />
        </div>
        <div className="mt-4 border-t border-neutral-200 pt-4"><Line label="Total" value={f.total} strong /></div>
      </div>
      <div className="flex flex-col rounded-lg bg-white p-[20px] xl:p-7">
        <p className="text-[15px] font-semibold">Pay with</p>
        <div className="mt-3 grid gap-2.5">
          <span className="flex h-12 items-center gap-3 rounded-sm xl:h-14 border-2 border-maroon bg-pink-100 px-4 text-sm font-semibold">
            <Smartphone size={20} className="text-maroon" />UPI
            <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-maroon text-white"><Check size={14} strokeWidth={3} /></span>
          </span>
          <span className="flex h-12 items-center gap-3 rounded-sm xl:h-14 border-2 border-neutral-200 px-4 text-sm font-medium">
            <CreditCard size={20} className="text-neutral-500" />Card
            <span className="ml-auto h-5 w-5 rounded-full border-2 border-neutral-300" />
          </span>
        </div>
        <span className="mt-4 flex h-12 items-center justify-center rounded-full bg-maroon text-[15px] font-semibold text-white xl:mt-auto">Pay {f.total}</span>
      </div>
      <div className="flex items-center gap-3 rounded-lg bg-blush px-5 py-4 sm:col-span-2 lg:hidden xl:col-span-2 xl:flex">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-maroon"><Landmark size={20} /></span>
        <span>
          <span className="block text-[15px] font-semibold leading-snug">Meeticulous collects it for you</span>
          <span className="block text-[13px] text-muted">Then settles it to your Indian bank account</span>
        </span>
      </div>
    </div>
  );
}

// Only our own invoice is drawn as a document. Hosts invoice their service themselves: we have no tool for it.
function InvoiceScreen({ f }) {
  const row = 'flex flex-wrap justify-between gap-x-3';
  return (
    <div className="grid w-full grid-cols-1 max-w-[480px] gap-4 xl:gap-5">
      <div className="rounded-lg border-2 border-pink-300 bg-white p-[20px] sm:p-7 xl:p-8">
        <p className="text-lg font-semibold xl:text-xl">GST invoice</p>
        <div className="mt-4 grid gap-2.5 text-sm xl:text-[15px]">
          <span className={row}><span className="text-muted">From</span><span className="font-medium">Meeticulous</span></span>
          <span className={row}><span className="text-muted">To</span><span className="font-medium">Your client</span></span>
        </div>
        <div className="mt-6 hidden gap-2.5 sm:grid">
          <span className="h-2 w-full rounded-full bg-neutral-100" /><span className="h-2 w-4/5 rounded-full bg-neutral-100" /><span className="h-2 w-3/5 rounded-full bg-neutral-100" />
        </div>
        <div className="mt-6 rounded-sm bg-blush px-[16px] py-3.5"><Line label="Platform Fee" note="GST included" value={f.platformFee} /></div>
      </div>
      <div className="rounded-lg border-2 border-dashed border-neutral-300 px-[20px] py-4 sm:px-7 xl:px-8">
        <p className="text-[15px] font-semibold">Your service</p>
        <p className="mt-0.5 text-sm text-muted">You invoice this yourself, outside Meeticulous</p>
      </div>
    </div>
  );
}

function PlansScreen({ plans }) {
  return (
    <div className="grid w-full grid-cols-1 max-w-[640px] gap-4 sm:grid-cols-2 lg:max-w-[400px] lg:grid-cols-1 xl:max-w-[720px] xl:grid-cols-2 xl:gap-5">
      {plans.map((p) => (
        <div key={p.name} className={`rounded-xl p-[20px] xl:p-7 ${p.featured ? 'bg-maroon text-white' : 'bg-white'}`}>
          <p className="flex min-h-[28px] items-center justify-between gap-3 text-lg font-semibold">
            {p.name}
            {p.tag && <span className="rounded-full bg-pink px-3 py-1 text-xs font-semibold text-maroon-dark">{p.tag}</span>}
          </p>
          <p className="mt-3 flex items-baseline gap-2 xl:mt-6">
            <span className={`font-display text-[2.75rem] font-extrabold leading-none tracking-[-0.03em] xl:text-[3.5rem] ${p.featured ? 'text-white' : 'text-maroon'}`}>{p.price}</span>
            <span className={`text-sm ${p.featured ? 'text-blush' : 'text-muted'}`}>a month</span>
          </p>
          <p className={`mt-2 text-sm xl:min-h-[21px] ${p.featured ? 'text-blush' : 'text-muted'}`}>{p.sub}</p>
          <ul className={`mt-4 grid gap-2.5 border-t pt-4 text-sm xl:mt-6 xl:gap-3 xl:pt-6 ${p.featured ? 'border-maroon-500' : 'border-neutral-200'}`}>
            {p.points.map((t) => (
              <li key={t} className="flex items-start gap-2"><Check size={16} className={`mt-[3px] shrink-0 ${p.featured ? 'text-pink' : 'text-maroon'}`} />{t}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function PayoutScreen({ f }) {
  return (
    <div className="grid w-full grid-cols-1 max-w-[640px] overflow-hidden rounded-xl bg-white lg:max-w-[440px] xl:max-w-[720px]">
      <div className="px-[20px] pb-3 pt-5 sm:px-7 sm:pt-7 xl:px-9 xl:pb-4 xl:pt-8">
        <p className="text-lg font-semibold">One paid booking</p>
        <p className="text-sm text-muted">A {f.price} session on {f.plan}</p>
        <div className="mt-5 grid divide-y divide-neutral-200 [&>*]:py-3 xl:[&>*]:py-3.5">
          <Line label="Your client pays" value={f.total} />
          <Line label="Platform Fee" note="Paid by your client, GST included" value={f.platformFee} />
          <Line label="Gateway charge" note="Indicative, deducted on payout" value={f.gateway} />
          <Line label="TDS" note="Statutory, deducted on payout" value={f.tds} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-maroon px-[20px] py-5 text-white sm:px-7 xl:px-9 xl:py-8">
        <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-dark text-pink sm:flex"><Landmark size={24} /></span>
        <span>
          <span className="block text-[15px] font-semibold leading-snug">Indicative payout</span>
          <span className="block whitespace-nowrap text-[13px] text-blush">To your bank account</span>
        </span>
        <span className="font-display text-[1.75rem] min-[360px]:ml-auto sm:text-[2rem] font-extrabold leading-none tracking-[-0.03em] tabular-nums xl:text-[2.75rem]">{f.payout}</span>
      </div>
    </div>
  );
}

const SCREENS = {
  upi: { label: 'Checkout', icon: Lock, Body: CheckoutScreen },
  gst: { label: 'Fee invoice', Body: InvoiceScreen },
  price: { label: 'Pricing', Body: PlansScreen },
  fees: { label: 'Payouts', Body: PayoutScreen },
};

/* ── Section ── */

// items: [{ id: a key of SCREENS, title, body, link? }]
export default function WhatsDifferent({ items, figures, plans }) {
  const [open, setOpen] = useState(0);
  const [touched, setTouched] = useState(false); // no entrance on first paint
  const rows = useRef([]);
  const tappedAt = useRef(0);

  // The row above closes as this one opens. Below lg that pulls the tapped row up by a whole picture, so
  // scroll by the same amount and it stays under the finger. On desktop the picture is beside the rows:
  // the shift is small, so only make sure the row isn't under the nav.
  useLayoutEffect(() => {
    const row = rows.current[open];
    if (!touched || !row) return;
    if (window.innerWidth < 1024) window.scrollBy({ top: row.getBoundingClientRect().top - tappedAt.current, behavior: 'instant' });
    else row.scrollIntoView?.({ block: 'nearest', behavior: 'instant' });
  }, [open, touched]);

  return (
    <section className="overflow-hidden bg-maroon px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="relative mx-auto max-w-[1280px] lg:min-h-[660px]">
        <div className="lg:w-[372px] xl:w-[449px]">
          <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white [text-wrap:balance]">What&rsquo;s different for hosts in India?</h2>
          <div className="mt-8 lg:mt-10">
            {items.map((d, i) => {
              const on = open === i;
              const { label, icon, Body } = SCREENS[d.id];
              return (
                <div key={d.id} className="border-b border-maroon-500 first:border-t">
                  <h3 className="mb-0">
                    {/* One row is always open, so the open one is marked as not collapsible. */}
                    <button
                      ref={(el) => { rows.current[i] = el; }}
                      type="button"
                      id={`diff-${d.id}`}
                      aria-expanded={on}
                      aria-controls={`diff-${d.id}-panel`}
                      aria-disabled={on || undefined}
                      onClick={(e) => { tappedAt.current = e.currentTarget.getBoundingClientRect().top; setTouched(true); setOpen(i); }}
                      className={`flex min-h-[67px] w-full scroll-mb-4 scroll-mt-[calc(var(--public-nav-h)+8px)] items-center justify-between gap-4 rounded-xs py-4 text-left focus-visible:outline-pink text-lg font-semibold leading-snug transition-colors duration-200 motion-reduce:transition-none xl:text-xl ${on ? 'cursor-default text-white' : 'text-white hover:text-pink'}`}
                    >
                      <span className="[text-wrap:balance]">{d.title}</span>
                      <ChevronDown size={24} aria-hidden className={`shrink-0 text-pink transition-transform duration-200 motion-reduce:transition-none ${on ? 'rotate-180' : ''}`} />
                    </button>
                  </h3>
                  <div id={`diff-${d.id}-panel`} role="region" aria-labelledby={`diff-${d.id}`} hidden={!on}>
                    <p className="pb-2 text-[15px] leading-relaxed text-blush xl:text-base xl:leading-[1.65]">{d.body}</p>
                    {d.link && (
                      <Link to={d.link.to} className="mb-3 inline-flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-white underline decoration-pink underline-offset-4 hover:text-pink focus-visible:outline-pink">
                        {d.link.label}<ArrowRight size={16} aria-hidden />
                      </Link>
                    )}
                    {!d.link && <span className="block h-3" />}
                    <Screen label={label} icon={icon} fade={touched}><Body f={figures} plans={plans} /></Screen>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
