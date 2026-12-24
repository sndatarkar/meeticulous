// "Who handles the payment?" on /compare/zoho-bookings-alternative.
// Layout follows "how it works" on zoho.com/bookings: one outlined panel with numbered steps on
// the left and a picture on the right that changes with the chosen step. The tint marks the steps
// the host has to do, together with a filled number and the "You" pill.
// The switch picks the product. Both panels are always in the DOM, and every step's text is always
// visible, because the last one carries the fees. Initial state is fixed, so prerender = first paint.
// Pictures are decoration (aria-hidden): they repeat what the step says.

import { useState } from 'react';
import { ArrowRight, Building2, CalendarCheck, Check, CreditCard, Landmark, Link2, Smartphone, User } from 'lucide-react';

const YOU = 'You';
const WHO_ICON = { [YOU]: User, 'Your client': Smartphone, 'Your gateway': Building2, Meeticulous: Landmark };

/* ── Pictures ─────────────────────────────────────────────────────────── */

const Card = ({ title, children }) => (
  <div className="w-full max-w-[340px] rounded-xl bg-white p-[20px] text-left sm:p-6 lg:max-w-[440px] lg:p-8">
    <p className="text-[17px] font-semibold text-ink lg:text-xl">{title}</p>
    {children}
  </div>
);
const Tick = ({ children }) => (
  <span className="flex items-center gap-3 rounded-sm border-2 border-pink-300 bg-pink-100 px-4 py-3 text-[15px] font-medium text-ink">
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-maroon text-white"><Check size={16} strokeWidth={3} /></span>{children}
  </span>
);
const Field = ({ label }) => (
  <span className="block"><span className="block text-[13px] text-muted">{label}</span><span className="mt-1 block h-10 rounded-sm border-2 border-neutral-200 bg-neutral-50" /></span>
);
const Tile = ({ icon: Icon, label }) => (
  <span className="flex w-[116px] flex-col lg:w-[170px] lg:py-10 lg:text-base items-center gap-3 rounded-lg bg-white px-3 py-6 text-center text-sm font-semibold leading-snug text-ink"><Icon size={32} className="text-neutral-600" />{label}</span>
);

const PICTURES = {
  gateways: ({ rival }) => (
    <Card title="Choose a gateway">
      <div className="mt-4 grid gap-2.5">
        {rival.gateways.map((g) => (
          <span key={g} className="flex items-center justify-between rounded-sm border-2 border-neutral-200 px-4 py-3 text-[15px] font-medium text-ink">{g}<span className="h-5 w-5 rounded-full border-2 border-neutral-300" /></span>
        ))}
      </div>
    </Card>
  ),
  signup: () => (
    <Card title="New gateway account">
      <div className="mt-4 grid gap-3"><Field label="Business name" /><Field label="Bank account" /><Field label="Documents" /></div>
    </Card>
  ),
  connect: ({ rival }) => (
    <div className="flex items-center gap-3">
      <Tile icon={CalendarCheck} label={rival.name} />
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-neutral-600 text-white"><Link2 size={24} /></span>
      <Tile icon={CreditCard} label="Your gateway" />
    </div>
  ),
  pays: ({ figures }) => (
    <Card title="Paid at booking">
      <div className="mt-4 flex items-center gap-3 rounded-sm bg-neutral-100 px-4 py-4"><Smartphone size={24} className="text-neutral-600" /><span className="text-[15px] font-medium text-ink">UPI, via Razorpay</span><Check size={20} className="ml-auto text-neutral-600" /></div>
      <p className="mt-4 flex items-baseline justify-between"><span className="text-[15px] text-muted">Session</span><span className="text-2xl font-semibold tabular-nums text-ink">{figures.price}</span></p>
    </Card>
  ),
  gatewayAccount: () => (
    <Card title="Your gateway account">
      <div className="mt-4 grid gap-2.5">
        {['Payments', 'Refunds', 'Settlements'].map((t) => (
          <span key={t} className="flex items-center justify-between rounded-sm bg-neutral-100 px-4 py-3 text-[15px] font-medium text-ink">{t}<span className="text-[13px] text-muted">You run this</span></span>
        ))}
      </div>
    </Card>
  ),
  kyc: () => (
    <Card title="Ready to be paid">
      <div className="mt-4 grid gap-2.5"><Tick>Signed in with Google</Tick><Tick>One-time KYC done</Tick></div>
      <p className="mt-4 text-[13px] text-muted">No gateway account to open</p>
    </Card>
  ),
  collected: ({ figures }) => (
    <Card title="Meeticulous collects it">
      <p className="mt-4 text-[2.5rem] font-semibold leading-none tabular-nums text-maroon">{figures.total}</p>
      <p className="mt-2 text-[15px] text-muted">{figures.price} session + {figures.platformFee} Platform Fee</p>
      <div className="mt-5"><Tick>Paid by your client</Tick></div>
    </Card>
  ),
  payout: ({ figures }) => (
    <Card title="Sent to your bank">
      <p className="mt-4 text-[2.5rem] font-semibold leading-none tabular-nums text-maroon">{figures.payout}</p>
      <p className="mt-2 text-[15px] text-muted">Indicative payout on a {figures.price} session, {figures.plan} plan</p>
      <div className="mt-5 flex items-center gap-3 rounded-sm bg-blush px-4 py-3 text-[15px] font-medium text-ink"><Landmark size={20} className="text-maroon" />Your Indian bank account</div>
    </Card>
  ),
  // The price summary of the real checkout, with a sample host (cropped from public/images/compare/checkout.webp).
  checkout: () => <img src="/images/compare/checkout-summary.webp" alt="" width="840" height="1266" loading="lazy" className="h-auto w-full max-w-[300px] rounded-xl lg:max-w-[330px]" />,
};

function Picture({ pic, ours, ...data }) {
  const Body = PICTURES[pic];
  return (
    <div aria-hidden className={`relative flex min-h-[320px] w-full items-center justify-center overflow-hidden rounded-lg p-[16px] sm:min-h-[380px] lg:min-h-[540px] ${ours ? 'bg-maroon' : 'bg-neutral-200'}`}>
      <Body {...data} />
    </div>
  );
}

/* ── Section ──────────────────────────────────────────────────────────── */

const mineOf = (lane) => lane.steps.filter((s) => s.who === YOU).length;

function Lane({ lane, other, ours, shown, data }) {
  const [step, setStep] = useState(0);
  const picture = (i) => <Picture pic={lane.steps[i].pic} ours={ours} {...data} />;
  return (
    <div className={shown ? '' : 'hidden'}>
      <h3 className="mb-0 text-center text-[21px] font-semibold leading-[1.3] text-ink [text-wrap:balance] lg:text-[27px]">{lane.name}: {mineOf(lane)} of {lane.steps.length} steps on you</h3>
      <p className="mt-1.5 text-center text-[15px] text-muted">{other.name}: {mineOf(other)} of {other.steps.length}</p>
      <div className="mt-6 grid gap-10 rounded-xl border-2 border-neutral-200 bg-white p-[12px] sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-[40px] lg:p-[30px]">
        <ol className="grid content-center divide-y divide-neutral-200">
          {lane.steps.map((s, i) => {
            const mine = s.who === YOU;
            const on = step === i;
            const Icon = WHO_ICON[s.who];
            return (
              <li key={s.title} className="py-1.5 first:pt-0 last:pb-0">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setStep(i)}
                  className={`flex w-full gap-[16px] rounded-md p-[12px] text-left transition-colors duration-200 motion-reduce:transition-none sm:px-[16px] ${on ? 'bg-blush' : 'hover:bg-pink-50'}`}
                >
                  <span aria-hidden className={`flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-full border-2 text-base font-semibold tabular-nums ${mine ? 'border-maroon bg-maroon text-white' : 'border-neutral-300 bg-white text-muted'}`}>{i + 1}</span>
                  <span className="min-w-0 flex-1 break-words">
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[13px] font-semibold leading-normal ${mine ? 'bg-maroon text-white' : 'bg-neutral-100 text-ink'}`}><Icon size={16} aria-hidden />{s.who}</span>
                    <span className="mt-1.5 block text-lg font-semibold leading-snug text-ink [text-wrap:balance] lg:text-xl">{s.title}</span>
                    <span className="mt-1 block text-[15px] font-normal leading-relaxed text-ink">{s.body}</span>
                  </span>
                  <ArrowRight size={20} aria-hidden className={`mt-2.5 hidden shrink-0 lg:block ${on ? 'text-maroon' : 'text-neutral-500'}`} />
                </button>
                {on && <div className="mt-3 lg:hidden">{picture(i)}</div>}
              </li>
            );
          })}
        </ol>
        <div className="hidden lg:flex">{picture(step)}</div>
      </div>
    </div>
  );
}

// lanes: { key: { name, summary, steps: [{ who, title, body, pic }] } } · ours: the key of the Meeticulous lane
export default function PaymentLanes({ lanes, ours, figures, gateways }) {
  const keys = Object.keys(lanes);
  const [active, setActive] = useState(keys[0]);
  const data = { figures, rival: { name: lanes[keys.find((k) => k !== ours)].name, gateways } };
  return (
    <section id="who-handles-payment" className="scroll-mt-20 bg-cream px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[1280px]">
        <div className="mx-auto max-w-[760px] text-center">
          <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em]">Who handles the payment?</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-ink [text-wrap:balance] lg:text-xl lg:leading-[1.6]">
            The same paid booking, traced on both. Switch between them to see whose job each step is.
          </p>
          <div role="group" aria-label="Choose a product" className="mt-8 inline-flex max-w-full flex-wrap justify-center rounded-full border-2 border-neutral-200 bg-white p-1">
            {keys.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={active === k}
                onClick={() => setActive(k)}
                className={`min-h-[48px] rounded-full px-[14px] text-[15px] font-semibold transition-colors duration-200 motion-reduce:transition-none sm:px-6 ${active === k ? 'bg-maroon text-white' : 'text-ink hover:bg-pink-100'}`}
              >
                {lanes[k].name}
              </button>
            ))}
          </div>
          {/* Both summaries share one grid cell, so the box keeps the taller height: no layout shift. */}
          <div className="mt-5 grid" aria-live="polite">
            {keys.map((k) => (
              <p key={k} aria-hidden={active !== k} className={`text-base leading-relaxed text-ink [grid-area:1/1] [text-wrap:balance] lg:text-[17px] ${active === k ? '' : 'invisible'}`}>
                {lanes[k].summary}
              </p>
            ))}
          </div>
        </div>
        <div className="mt-8 lg:mt-10">
          {keys.map((k) => <Lane key={k} lane={lanes[k]} other={lanes[keys.find((x) => x !== k)]} ours={k === ours} shown={active === k} data={data} />)}
        </div>
      </div>
    </section>
  );
}
