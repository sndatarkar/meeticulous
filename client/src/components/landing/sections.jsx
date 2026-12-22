import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Calendar, Check, CreditCard, Eye, Plus, ShieldCheck, Sparkles } from "lucide-react";
import Reveal from "../home/Reveal";
import ClaimLinkForm from "../home/ClaimLinkForm";
import ProblemGlyph from "../home/ProblemGlyph";
import BlogSeoPricing from "../home/BlogSeoPricing";
import ToolLogo from "../../pages/for/toolLogos";

/* Sections shared by the homepage and /appointment-booking-software. The two
   pages have ONE design and different words: the homepage is for people who
   already know the name, the other page answers a search. Change a layout here
   and both pages move together; copy lives in each page file. */

export const ROUTE_START = "/become-a-host";

const inr = (n) => `₹${n.toLocaleString("en-IN")}`;

/* Two-beat section heading: `title` in maroon, `accent` in rose. */
export function SectionHead({ title, accent, children, left = false }) {
  return (
    <div className={left ? "" : "mx-auto max-w-[780px] text-center"}>
      <Reveal as="h2" className="text-3xl font-extrabold leading-tight text-maroon sm:text-5xl">
        {title} {accent && <span className="text-rose">{accent}</span>}
      </Reveal>
      {children && (
        <Reveal as="p" delay={0.05} className={`mt-4 text-base leading-relaxed text-muted sm:text-lg ${left ? "max-w-md" : "mx-auto max-w-[640px]"}`}>
          {children}
        </Reveal>
      )}
    </div>
  );
}

export function Section({ id, tone = "plain", children }) {
  return (
    <section id={id} className={`scroll-mt-24 px-5 py-16 sm:px-8 lg:py-24 ${tone === "cream" ? "bg-cream" : ""}`}>
      <div className="mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

const Upi = () => (
  <span aria-hidden className="flex h-7 items-center rounded-xs bg-ink px-2 text-xs font-extrabold italic text-white">UPI</span>
);
const TOOLS = [
  { name: "UPI, cards and netbanking", mark: <Upi /> },
  { name: "WhatsApp reminders", mark: <ToolLogo name="whatsapp-icon" size={26} /> },
  { name: "Google Calendar", mark: <ToolLogo name="google-calendar" size={26} /> },
  { name: "Google Meet", mark: <ToolLogo name="google-meet" size={26} /> },
];

/* Slot 2: what is built in. `extra` is one plain fact per page. */
export function BuiltInStrip({ extra }) {
  return (
    <section aria-label="What is built in" className="border-b border-black/5 bg-white px-5 py-6 sm:px-8">
      <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-4 lg:flex lg:items-center lg:justify-between">
        {TOOLS.map((t) => (
          <li key={t.name} className="flex items-center gap-3 text-sm font-semibold text-ink">
            <span className="flex w-10 flex-shrink-0 justify-center">{t.mark}</span> {t.name}
          </li>
        ))}
        <li className="flex items-center gap-3 text-sm font-semibold text-ink max-lg:col-span-2">
          <span className="flex w-10 flex-shrink-0 justify-center text-maroon"><Check size={22} aria-hidden /></span> {extra}
        </li>
      </ul>
    </section>
  );
}

/* Slot 3: sticky text on the left, cards on the right.
   cards: [{ glyph, title, body, to?, link? }] */
export function StickyCards({ title, accent, body, cards }) {
  return (
    <Section>
      <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHead left title={title} accent={accent} />
          {body.map((p) => (
            <Reveal as="p" key={p} delay={0.05} className="mt-5 max-w-md text-base leading-relaxed text-muted sm:text-lg">{p}</Reveal>
          ))}
        </div>
        <ul className="grid gap-5 sm:grid-cols-2">
          {cards.map((c, i) => (
            <Reveal as="li" key={c.title} delay={(i % 2) * 0.06} className="flex flex-col overflow-hidden rounded-2xl border border-black/5 bg-white">
              <h3 className="flex min-h-[7rem] items-center gap-4 bg-maroon-dark px-6 py-5 font-heading text-lg font-bold leading-snug text-white">
                <ProblemGlyph name={c.glyph} size={34} className="flex-shrink-0 text-pink" />
                {c.title}
              </h3>
              <p className="flex-1 px-6 py-5 text-[15px] leading-relaxed text-ink">{c.body}</p>
              {c.to && (
                <Link to={c.to} className="mx-6 inline-flex items-center gap-1.5 border-t border-black/5 py-4 text-sm font-semibold text-primary-cta hover:no-underline">
                  {c.link} <ArrowRight size={15} aria-hidden />
                </Link>
              )}
            </Reveal>
          ))}
        </ul>
      </div>
    </Section>
  );
}

/* What the AI writer does (server/services/ai/generateListing.js): title in,
   description + inclusions + FAQs + suggested length out. The host sets the price. */
export function AiDraft({ title, accent, body, note }) {
  return (
    <Reveal className="mt-14 grid items-center gap-8 rounded-3xl bg-blush p-6 sm:p-10 lg:grid-cols-2 lg:gap-14">
      <div>
        <h3 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-maroon sm:text-4xl">
          {title} {accent}
        </h3>
        <p className="mt-4 max-w-md text-base leading-relaxed text-ink">{body}</p>
        {note && <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">{note}</p>}
      </div>
      <figure className="rounded-2xl bg-white p-5 sm:p-6">
        <figcaption className="text-xs font-medium text-muted">Example draft</figcaption>
        <p className="mt-2 flex items-center justify-between gap-3 rounded-sm border-2 border-neutral-200 px-4 py-3 text-base font-semibold text-ink">
          Diet consultation
          <span className="inline-flex items-center gap-1.5 text-sm text-primary-cta"><Sparkles size={16} aria-hidden /> AI draft</span>
        </p>
        <p className="mt-4 text-[15px] leading-relaxed text-ink">
          A diet consultation is a one-to-one session where you talk through what you eat, your routine and your goal, and leave with a plan you can follow.
        </p>
        <ul className="mt-4 space-y-2 text-sm text-ink">
          {["Review of your current meals", "A written meal plan", "Time for your questions"].map((x) => (
            <li key={x} className="flex items-start gap-2"><Check size={16} className="mt-0.5 flex-shrink-0 text-maroon" aria-hidden /> {x}</li>
          ))}
        </ul>
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-black/5 pt-4 text-sm text-muted">
          <span>Suggested length: <b className="font-semibold text-ink">45 min</b></span>
          <span>Price: <b className="font-semibold text-ink">you decide</b></span>
        </p>
      </figure>
    </Reveal>
  );
}

/* A table that turns into stacked blocks on phones. First column = row header.
   `highlight` = index of the column to tint (our own column). */
export function DataTable({ caption, head, rows, highlight }) {
  return (
    <div className="mt-10 overflow-hidden rounded-2xl border border-black/5 bg-white">
      <table className="w-full border-collapse text-left text-[15px] max-md:block">
        <caption className="sr-only">{caption}</caption>
        <thead className="max-md:sr-only">
          <tr className="bg-maroon-dark text-white">
            {head.map((h) => <th key={h} scope="col" className="px-5 py-4 text-sm font-semibold">{h}</th>)}
          </tr>
        </thead>
        <tbody className="max-md:block">
          {rows.map((r) => (
            <tr key={r.key ?? r[0]} className="border-t border-black/5 align-top max-md:block max-md:px-5 max-md:py-4">
              {r.map((cell, i) => {
                const Cell = i === 0 ? "th" : "td";
                return (
                  <Cell
                    key={head[i]}
                    scope={i === 0 ? "row" : undefined}
                    className={`leading-relaxed text-ink max-md:block max-md:py-1 md:px-5 md:py-4 ${i === 0 ? "font-semibold max-md:text-base" : "font-normal"} ${i === highlight ? "md:bg-blush" : ""}`}
                  >
                    {i > 0 && <span className="mr-1.5 text-sm font-semibold text-muted md:hidden">{head[i]}:</span>}
                    {cell}
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* Slot 5 on the homepage: a year of commission next to the Pro price, to scale. */
export function CostBars({ monthly, ratePct, planYearly }) {
  const cut = (monthly * 12 * ratePct) / 100;
  const bars = [
    { label: `A platform that takes ${ratePct}%`, value: cut, bar: "bg-neutral-300" },
    { label: "Meeticulous Pro", value: planYearly, bar: "bg-maroon" },
  ];
  return (
    <Reveal className="mx-auto mt-6 max-w-3xl rounded-2xl bg-white p-6 sm:p-10">
      <p className="text-base text-ink">You earn <b className="font-semibold">{inr(monthly)} a month</b> from sessions. In a year you pay:</p>
      <dl className="mt-7 space-y-7">
        {bars.map((b) => (
          <div key={b.label}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <dt className="text-base font-semibold text-ink">{b.label}</dt>
              <dd className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{inr(b.value)}</dd>
            </div>
            <div aria-hidden className={`mt-2 h-4 rounded-full ${b.bar}`} style={{ width: `${Math.max((b.value / cut) * 100, 2)}%` }} />
          </div>
        ))}
      </dl>
    </Reveal>
  );
}

/* Slot 8. Same plan cards on both pages. */
export function PricingSection({ title, accent, body, children }) {
  return (
    <Section id="pricing">
      <SectionHead title={title} accent={accent}>{body}</SectionHead>
      <Reveal delay={0.08} className="mt-10"><BlogSeoPricing startLabel="Start free" /></Reveal>
      <p className="mt-8 text-center">
        <Link to="/pricing" className="text-sm font-semibold text-primary-cta hover:text-primary-dark hover:underline">See everything in each plan →</Link>
      </p>
      <p className="mx-auto mt-3 max-w-4xl text-center text-xs leading-relaxed text-muted">
        0% Meeticulous platform commission on Pro appointments · All prices include GST · Guest Platform Fee (₹10 incl. GST on appointments ₹300+); on appointments, payment gateway charges &amp; statutory TDS/TCS apply separately · Products, courses &amp; memberships: 12% / 6%, everything included · Cancel anytime
      </p>
      {children}
    </Section>
  );
}

/* ── Google integration: keep aligned with the consent-screen scopes in
   server/config/google.js (3 sensitive scopes, nothing more). Part of the
   Google OAuth verification story, so it stays on the homepage. */
const GOOGLE_SCOPES = [
  { name: "Calendar events", scope: "calendar.events", desc: "Creates, reschedules and cancels booking events on your calendar — with Google Meet links attached." },
  { name: "Free/busy times", scope: "calendar.freebusy", desc: "Reads when you're busy so already-taken slots are hidden from your public booking page." },
  { name: "Calendar settings", scope: "calendar.settings.readonly", desc: "Reads your calendar's timezone once, to set your availability correctly." },
];
const TRUST = [
  { icon: CreditCard, title: "Payments by Razorpay", desc: "Your clients pay on a checkout they already know." },
  { icon: ShieldCheck, title: "Clear refund rules", desc: "Clients see the cancellation policy before they pay." },
  { icon: Eye, title: "Your data stays yours", desc: "We don't sell it, and we don't use Google data for ads." },
];

export function TrustSection() {
  return (
    <Section id="trust">
      <SectionHead title="Your clients. Your calendar." accent="Handled with care." />
      <ul className="mt-10 grid gap-5 sm:grid-cols-3">
        {TRUST.map((t) => (
          <Reveal as="li" key={t.title} className="rounded-2xl border border-black/5 bg-white p-6">
            <t.icon size={26} className="text-maroon" aria-hidden />
            <h3 className="mt-4 font-heading text-lg font-semibold text-ink">{t.title}</h3>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{t.desc}</p>
          </Reveal>
        ))}
      </ul>
      <Reveal className="mt-5">
        <div id="how-google" className="scroll-mt-24 rounded-2xl border border-black/5 bg-white p-6 sm:p-8">
          <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
            <div className="flex items-start gap-4">
              <Calendar size={26} className="mt-0.5 hidden flex-shrink-0 text-maroon sm:block" aria-hidden />
              <div>
                <h3 className="font-heading text-xl font-semibold text-ink">How Meeticulous uses Google</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  Hosts sign in with Google — no passwords to remember or leak. With your permission,
                  Meeticulous connects to your Google Calendar so your availability and bookings stay
                  in sync. We request only the minimum permissions needed:
                </p>
              </div>
            </div>
            <ul className="space-y-3">
              {GOOGLE_SCOPES.map((s) => (
                <li key={s.scope} className="flex items-start gap-2.5">
                  <Check size={16} className="mt-0.5 shrink-0 text-maroon" aria-hidden />
                  <p className="text-sm leading-relaxed text-muted">
                    <span className="font-semibold text-ink">{s.name}</span>{" "}
                    <code className="rounded-xs bg-cream px-1.5 py-0.5 text-xs text-ink">{s.scope}</code>{" "}
                    — {s.desc}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-6 border-t border-black/10 pt-5 text-sm leading-relaxed text-muted">
            Your Google data is used only to provide these scheduling features — never for advertising,
            never sold. You can revoke access at any time from your{" "}
            <a href="https://myaccount.google.com/permissions" target="_blank" rel="noopener noreferrer" className="font-medium text-primary-cta hover:underline">
              Google Account settings
            </a>
            . Meeticulous's use of information received from Google APIs adheres to the{" "}
            <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noopener noreferrer" className="font-medium text-primary-cta hover:underline">
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements. Read more in our{" "}
            <Link to="/privacy" className="font-medium text-primary-cta hover:underline">Privacy Policy</Link>.
          </p>
        </div>
      </Reveal>
    </Section>
  );
}

/* Slot 10. Answers stay mounted (crawlable) and open with grid-rows 0fr→1fr. */
export function FaqSection({ title, accent, faqs }) {
  const [openFaq, setOpenFaq] = useState(null);
  return (
    <Section id="faq">
      <div className="grid gap-10 lg:grid-cols-[2fr_3fr] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <SectionHead left title={title} accent={accent} />
          <p className="mt-5 max-w-sm text-base leading-relaxed text-muted">
            Still stuck? Write to{" "}
            <a href="mailto:team@meeticulous.com" className="font-semibold text-primary-cta">team@meeticulous.com</a>{" "}
            or <Link to="/contact" className="font-semibold text-primary-cta">contact us</Link>.
          </p>
        </div>
        <ul className="border-t-2 border-ink">
          {faqs.map((f, i) => {
            const open = openFaq === i;
            return (
              <li key={f.q} className="border-b-2 border-neutral-200">
                <h3>
                  <button
                    type="button"
                    id={`faq-q-${i}`}
                    onClick={() => setOpenFaq(open ? null : i)}
                    aria-expanded={open}
                    aria-controls={`faq-a-${i}`}
                    className="flex w-full cursor-pointer items-center justify-between gap-6 rounded-md py-5 text-left font-sans text-base font-semibold tracking-normal text-ink transition-colors hover:text-maroon focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose/40 sm:text-lg"
                  >
                    {f.q}
                    <Plus size={20} aria-hidden className={`flex-shrink-0 text-primary transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-45" : ""}`} />
                  </button>
                </h3>
                <div
                  id={`faq-a-${i}`}
                  role="region"
                  aria-labelledby={`faq-q-${i}`}
                  aria-hidden={!open}
                  inert={open ? undefined : ""}
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}
                >
                  <div className="overflow-hidden">
                    <p className="pb-6 pr-10 text-[15px] leading-relaxed text-muted">{f.a}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Section>
  );
}

/* FAQPage schema from the same list the page renders, so the two can't drift. */
export const faqJsonLd = (faqs) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

/* Slot 11. Runs into the maroon footer (App.jsx hides the footer's own CTA here). */
export function CloseBand({ title, body, cta }) {
  return (
    <section className="bg-maroon px-5 py-16 text-center text-white sm:px-8 lg:py-24">
      <h2 className="mx-auto max-w-4xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl">{title}</h2>
      <p className="mt-4 text-base text-[var(--fg-on-brand-2)] sm:text-lg">{body}</p>
      <div className="mt-8 flex justify-center"><ClaimLinkForm id="close-slug" cta={cta} /></div>
    </section>
  );
}
