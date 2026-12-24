// /compare/calendly-alternative: moving over in three steps.

import { CalendarDays, Landmark, Link2 } from 'lucide-react';
import { inr, favicon, EXAMPLE_PRICE, INSET, StartFree, TITLE } from './shared';

const STEPS = [
  { title: 'Sign in with Google', body: 'Create your host account with Google. Google Calendar and Meet work on both plans.' },
  { title: 'Add your services and availability', body: 'Set up each Calendly event type as a service, with its price and your weekly hours. Paid services start at ₹100.' },
  { title: 'Share your link', body: 'Put your Meeticulous link wherever your Calendly link was. Complete a one-time KYC to receive payouts.' },
];

/* Each step's small product moment, on a white card inside a soft frame. */
function StepVisual({ n }) {
  const chip = 'flex min-h-[52px] border-2 items-center gap-2.5 rounded-md px-3 text-sm font-semibold leading-snug';
  if (n === 0) {
    return (
      <div className="space-y-2 rounded-2xl bg-white p-4 lg:p-3 xl:p-4">
        <p className={`${chip} border-neutral-200 text-ink`}><img src={favicon('google.com')} alt="" width="20" height="20" loading="lazy" className="h-5 w-5 shrink-0" />Continue with Google</p>
        <p className={`${chip} border-transparent bg-blush text-maroon`}><CalendarDays size={20} aria-hidden className="shrink-0" />Calendar and Meet</p>
      </div>
    );
  }
  if (n === 1) {
    return (
      <div className="rounded-2xl bg-white p-5">
        <p className="text-base font-semibold leading-snug text-ink">30-min consultation</p>
        <p className="mt-1 text-sm text-neutral-700">One-on-one, weekly hours</p>
        <p className="mt-4 flex min-h-[44px] items-center justify-center rounded-md bg-blush px-3 text-center text-sm font-semibold text-maroon">{inr(EXAMPLE_PRICE)}, by UPI or card</p>
      </div>
    );
  }
  return (
    <div className="space-y-2 rounded-2xl bg-white p-4 lg:p-3 xl:p-4">
      <p className={`${chip} border-transparent bg-maroon text-white`}><Link2 size={20} aria-hidden className="shrink-0" />Your booking link</p>
      <p className={`${chip} border-transparent bg-blush text-maroon`}><Landmark size={20} aria-hidden className="shrink-0" />Payouts to your bank</p>
    </div>
  );
}

/* Cards joined by a bridge. Phone: stacked. Tablet: text beside picture, still stacked,
   because three columns are too narrow there; petal gives the picture a full edge beside the
   white half. Desktop: three across. */
function LinkedSteps() {
  return (
    <ol className="mt-10 grid gap-6 lg:mt-14 lg:grid-cols-3">
      {STEPS.map((s, i) => (
        <li key={s.title} className="relative flex">
          {i > 0 && <span aria-hidden className="absolute -top-6 left-1/2 h-6 w-4 -translate-x-1/2 bg-white md:left-1/4 lg:-left-6 lg:top-12 lg:h-4 lg:w-6 lg:translate-x-0" />}
          <div className="flex w-full flex-col overflow-hidden rounded-3xl bg-white md:grid md:grid-cols-2 lg:flex">
            <div className="flex-1 p-6 sm:p-8 md:self-center lg:self-auto lg:p-6 xl:p-8">
              <p className="text-sm font-semibold text-maroon">Step {i + 1}</p>
              <h3 className="mb-0 mt-2 font-display text-[clamp(1.6rem,2.3vw,1.85rem)] font-extrabold leading-tight tracking-[-0.03em] text-maroon [text-wrap:balance]">{s.title}</h3>
              <p className="mt-3 text-base leading-relaxed text-neutral-700 [text-wrap:pretty]">{s.body}</p>
            </div>
            <div className="flex min-h-[250px] items-center justify-center p-5 [background:var(--look-blossom)] sm:p-8 md:max-lg:[background:var(--look-petal)] lg:p-4 xl:p-6">
              <div className="w-full max-w-sm rounded-3xl bg-white/40 p-2"><StepVisual n={i} /></div>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function SwitchSteps() {
  return (
    <section aria-labelledby="switch-title" className={`bg-blush px-3 py-14 sm:px-8 sm:py-20 lg:py-24 ${INSET}`}>
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-[720px] px-2 text-center">
          <h2 id="switch-title" className={`${TITLE} [text-wrap:balance]`}>How do you switch from Calendly?</h2>
          <div className="mt-8"><StartFree /></div>
        </div>
        <LinkedSteps />
      </div>
    </section>
  );
}
