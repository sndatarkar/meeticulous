// v2Sections — Integrations, Pricing + About sections for the v2 /for template.
//
// The bespoke /for pages (CA, architects, …) all carry a "Works with the tools
// you already use" logo grid, a two-plan pricing block and a "built for small
// businesses" about block; these bring the same sections to the v2 pages
// (ProfessionLandingV2 and the photo-studio skin), coloured from each page's
// --v2-* palette. Pass `Decor` to add a skin's card ornament (e.g. the studio
// viewfinder corners).

import { Link } from 'react-router-dom';
import Reveal from '../../components/home/Reveal';
import { ArrowRight, Lock, Landmark, ShieldCheck, BadgePercent } from 'lucide-react';
import BlogSeoPricing from '../../components/home/BlogSeoPricing';
import { PRICES } from '../../data/plans';
import ToolLogo from './toolLogos';
import { FEES_LINE } from './planFacts';
import razorpayLogo from '../enterprise-v2/assets/logo/razorpay.png';

// REAL Meeticulous integrations only — same list as the bespoke /for pages.
const TOOLS = [
  { name: 'Google Calendar', icon: 'google-calendar', sub: 'Busy times blocked, bookings added to your calendar' },
  { name: 'Google Meet', logo: '/images/logos/google-meet.svg', sub: 'Auto-add a video link to every booking' },
  { name: 'Razorpay', logo: razorpayLogo, sub: 'Payments and refunds' },
  { name: 'PhonePe (UPI)', logo: '/images/logos/phonepe.svg', sub: 'UPI payments, through Razorpay' },
  { name: 'Email', logo: '/images/logos/email.svg', sub: 'Reminder emails, sent automatically' },
  { name: 'WhatsApp', logo: '/images/logos/whatsapp.svg', sub: 'Reminders and updates on autopilot' },
  { name: 'Client CRM', logo: '/favicon.svg', sub: 'Client notes and history in one place' },
];

const TRUST = [
  { icon: Lock, value: 'Razorpay', label: 'Every payment signature-verified on our servers' },
  { icon: Landmark, value: 'Encrypted', label: 'In transit and at rest, under India’s DPDP Act 2023' },
  { icon: ShieldCheck, value: 'DPDP 2023', label: 'Operated under India’s data protection law' },
  { icon: BadgePercent, value: PRICES.proCut, label: 'Meeticulous platform commission on Pro appointments' },
];

// `lift={false}` turns off the hover lift (the photo-studio page has none).
// `tight` (here and below) is the smaller size: less padding, smaller cards and type.
export function V2Integrations({ wrap, Decor = null, cardClass = 'rounded-[24px] border border-black/[0.08]', lift = true, tight = false }) {
  return (
    <section id="integrations" className={`px-5 sm:px-8 ${tight ? 'py-12 lg:py-16' : 'py-20 lg:py-24'}`}>
      <div className={`mx-auto ${wrap}`}>
        <div className="mx-auto max-w-2xl text-center">
          <Reveal as="h2" className="font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.02em]">
            Works with the tools you <span style={{ color: 'var(--v2-heading-accent)' }}>already use.</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-4 text-[15.5px] leading-relaxed text-black/60">
            Connect your calendar, meetings, payments and WhatsApp. Meeticulous fits how you already work, no rewiring.
          </Reveal>
        </div>
        <div className={tight ? 'mt-8 flex flex-wrap justify-center gap-3' : 'mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3'}>
          {TOOLS.map((t, i) => (
            <Reveal key={t.name} delay={(i % 3) * 0.05} className={tight ? 'w-[calc(50%-6px)] lg:w-[calc(25%-9px)]' : undefined}>
              <div className={`group relative flex h-full items-start bg-white ${tight ? 'flex-col gap-2 p-3.5 sm:flex-row sm:gap-3' : 'gap-4 p-5'} ${lift ? 'transition-transform duration-200 hover:-translate-y-0.5' : ''} ${cardClass}`}>
                {Decor && <Decor />}
                <span className={`flex flex-shrink-0 items-center justify-center rounded-full ${tight ? 'h-9 w-9' : 'h-11 w-11'}`} style={{ background: 'var(--v2-wash)' }}>
                  {t.logo
                    ? <img src={t.logo} alt={`${t.name} logo`} loading="lazy" className={`object-contain ${tight ? 'h-5 w-5' : 'h-6 w-6'}`} />
                    : <ToolLogo name={t.icon} size={tight ? 20 : 24} className={tight ? 'h-5 w-5' : 'h-6 w-6'} />}
                </span>
                <div className="min-w-0">
                  <h3 className={`font-heading font-bold ${tight ? 'text-[14px]' : 'text-[15px]'}`} style={{ margin: 0 }}>{t.name}</h3>
                  <p className={tight ? 'mt-0.5 text-[12.5px] leading-snug text-black/60' : 'mt-1 text-[13px] leading-relaxed text-black/60'}>{t.sub}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.1} className={`${tight ? 'mt-6' : 'mt-10'} text-center`}>
          <Link to="/appointment-booking-software" className="inline-flex items-center gap-2 rounded-full text-sm font-semibold hover:no-underline" style={{ color: 'var(--v2-accent-ink)' }}>
            Explore all features <ArrowRight size={16} />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

/* The shared plan cards in this page's colours. They have no hover lift, so a skin's
   `lift={false}` always holds. `wrap` (optional) widens pricing to the page's full
   content width instead of max-w-5xl. */
export function V2Pricing({ Decor = null, cardClass = 'rounded-[24px] border border-black/[0.08]', wrap = 'max-w-5xl', tight = false }) {
  return (
    <section id="pricing" className={`px-5 sm:px-8 ${tight ? 'py-12 lg:py-16' : 'py-20 lg:py-24'}`}>
      <div className={`mx-auto ${tight ? 'max-w-5xl' : wrap}`}>
        <div className="mx-auto max-w-2xl text-center">
          <Reveal as="h2" className="font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.02em]">
            Start free. <span style={{ color: 'var(--v2-accent-ink)' }}>Upgrade when you are ready.</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-4 text-[15.5px] leading-relaxed text-black/60">
            One price, GST included. No setup fee, no lock-in, cancel anytime. {FEES_LINE}
          </Reveal>
        </div>
        <Reveal delay={0.08} amount={0.05} className="mt-7">
          <BlogSeoPricing theme="var(--v2-accent-cta)" Decor={Decor} cardClass={cardClass} />
        </Reveal>
        <Reveal delay={0.1} className="mt-8 text-center">
          <Link to="/pricing" className="inline-flex items-center gap-2 rounded-full text-sm font-semibold hover:no-underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose" style={{ color: 'var(--v2-accent-ink)' }}>
            Compare every feature <ArrowRight size={16} />
          </Link>
        </Reveal>
      </div>
    </section>
  );
}

export function V2About({ wrap, label, background = 'var(--v2-wash)', Decor = null, cardClass = 'rounded-[24px] border border-black/[0.08]', compact = false, cardsOnLeft = false, tight = false }) {
  const trustCards = (
          <div className="grid gap-3 sm:grid-cols-2">
          {TRUST.map((it, i) => (
            <Reveal key={it.value} delay={i * 0.05}>
              <div className={`group relative flex h-full items-start gap-3 bg-white ${tight ? 'p-3.5' : 'p-5'} ${cardClass}`}>
                {Decor && <Decor />}
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full" style={{ background: 'var(--v2-wash)', color: 'var(--v2-accent-ink)' }}>
                  <it.icon size={18} />
                </span>
                <div>
                  <div className="text-[14px] font-bold">{it.value}</div>
                  <div className="mt-0.5 text-[12.5px] leading-snug text-black/60">{it.label}</div>
                </div>
              </div>
            </Reveal>
          ))}
          </div>
  );
  if (compact) {
    return (
      <section id="about" className="px-5 py-16 sm:px-8 lg:py-12" style={{ background }}>
        <div className={`mx-auto grid ${wrap} items-center gap-8 lg:grid-cols-2 lg:gap-12`}>
          <Reveal>
            <img src="/images/ca-about.png" alt="Meeticulous mascots with a laptop, booking calendar and checklist" loading="lazy" width={588} height={425} className="mx-auto h-auto w-full max-w-xl object-contain" />
          </Reveal>
          <div className="text-left">
            <Reveal as="h2" className="font-heading text-2xl font-extrabold leading-tight tracking-[-0.02em] sm:text-3xl">
              Small businesses deserve <span style={{ color: 'var(--v2-heading-accent)' }}>better tools.</span>
            </Reveal>
            <Reveal as="p" delay={0.06} className="mt-5 text-[15.5px] leading-relaxed text-black/60">
              Meeticulous was built to make appointment-based businesses easier to run. Instead of stitching together calendars, WhatsApp messages, spreadsheets and payment apps, {label.toLowerCase()} run bookings, payments and reminders from one clean platform.
            </Reveal>
            <Reveal delay={0.1} className="mt-6 flex flex-wrap items-center gap-2 lg:flex-nowrap">
              {TRUST.map((it) => (
                <span key={it.value} title={it.label} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-black/[0.08] bg-white px-2 py-2 text-xs font-semibold">
                  <it.icon size={15} style={{ color: 'var(--v2-accent-ink)' }} aria-hidden /> {it.value}
                </span>
              ))}
            </Reveal>
            <Reveal delay={0.14} className="mt-6">
              <Link to="/about" className="inline-flex items-center gap-2 rounded-full text-sm font-semibold hover:no-underline" style={{ color: 'var(--v2-accent-ink)' }}>
                Know more about us <ArrowRight size={16} />
              </Link>
            </Reveal>
          </div>
        </div>
      </section>
    );
  }
  return (
    <section id="about" className={`px-5 sm:px-8 ${tight ? 'py-12 lg:py-16' : 'py-20 lg:py-24'}`} style={{ background }}>
      <div className={`mx-auto grid ${wrap} items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16`}>
        <div className="text-center lg:text-left">
          <Reveal as="h2" className="font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.02em]">
            Small businesses deserve <span style={{ color: 'var(--v2-heading-accent)' }}>better tools.</span>
          </Reveal>
          <Reveal as="p" delay={0.06} className="mt-5 text-[15.5px] leading-relaxed text-black/60">
            Meeticulous was built to make appointment-based businesses easier to run. Instead of stitching together
            calendars, WhatsApp messages, spreadsheets and payment apps, {label.toLowerCase()} run bookings, payments
            and reminders from one clean platform.
          </Reveal>
          {cardsOnLeft && <div className="mt-6 text-left">{trustCards}</div>}
          <Reveal delay={0.1} className="mt-8">
            <Link to="/about" className="inline-flex items-center gap-2 rounded-full text-sm font-semibold hover:no-underline" style={{ color: 'var(--v2-accent-ink)' }}>
              Know more about us <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
        <div className="space-y-8">
          <Reveal>
            <img
              src="/images/ca-about.png"
              alt="Meeticulous mascots with a laptop, booking calendar and checklist"
              loading="lazy"
              width={588}
              height={425}
              className="mx-auto h-auto w-full max-w-xl object-contain"
            />
          </Reveal>
          {!cardsOnLeft && trustCards}
        </div>
      </div>
    </section>
  );
}
