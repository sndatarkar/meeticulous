import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Check, Copy } from "lucide-react";
import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import PageByline from "../components/common/PageByline";
import { TEMPLATE_SECTIONS, TEMPLATE_FAQS } from "../data/messageTemplates";
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, faqJsonLd, marketingEntityJsonLd } from "../utils/seo";

/**
 * /templates — copy-ready messages and policies, written out on the page. They used to
 * be links to blog posts; those posts were retired, so the text lives here now
 * (data/messageTemplates.js). Section ids are linked from other pages.
 */

const CANONICAL = `${SITE_URL}/templates`;
const DESCRIPTION = "Copy-paste WhatsApp, SMS and email templates for Indian service businesses: confirmations, reminders, payment follow-ups, cancellations and policies.";

function TemplateCard({ title, text }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return; // clipboard blocked: the text is on the page to select by hand
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };
  return (
    <li className="flex flex-col rounded-xl bg-white p-5 sm:p-6">
      <h3 className="font-display text-lg font-extrabold text-ink">{title}</h3>
      <p className="mt-3 flex-1 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{text}</p>
      <button type="button" onClick={copy} aria-label={`Copy: ${title}`} className="mt-btn mt-btn--secondary mt-btn--s mt-5 self-start">
        {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
        <span aria-live="polite">{copied ? "Copied" : "Copy message"}</span>
      </button>
    </li>
  );
}

export default function TemplatesIndex() {
  // Most visits here are /templates#section from another page. This page loads lazily, so
  // ScrollToTop looks for the section before it exists; look again once it does.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
  <div className="min-h-dvh bg-canvas text-ink">
    <Seo
      title="Free Message & Policy Templates for Businesses — Meeticulous"
      description={DESCRIPTION}
      canonical={CANONICAL}
      image={ogCard("templates")}
      jsonLd={[
        collectionPageJsonLd({
          name: "Message and policy templates",
          description: "Free WhatsApp, SMS and email templates for Indian professionals and small service businesses.",
          url: CANONICAL,
          items: TEMPLATE_SECTIONS.map((s) => ({ url: `/templates#${s.id}`, name: s.title })),
        }),
        breadcrumbJsonLd({ items: [{ name: "Home", path: "/" }, { name: "Templates", path: "/templates" }] }),
        faqJsonLd({ faqs: TEMPLATE_FAQS }),
        marketingEntityJsonLd("/templates"),
      ]}
    />

    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8 sm:py-20">
      <h1 className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-maroon sm:text-5xl">Free message and policy templates</h1>
      <p className="mt-5 max-w-2xl text-lg leading-relaxed">
        These are ready-to-send messages for people who work by appointment: confirm, remind,
        reschedule and get paid. Copy one, change the words in square brackets, and send it on
        WhatsApp, SMS or email.
      </p>
      <PageByline inline />

      <nav aria-label="Template types" className="mt-8">
        <ul className="flex flex-wrap gap-2">
          {TEMPLATE_SECTIONS.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`} className="inline-flex min-h-[44px] items-center rounded-full bg-blush px-4 text-sm font-semibold text-maroon transition-colors hover:bg-pink hover:no-underline">{s.short}</a>
            </li>
          ))}
        </ul>
      </nav>

      {TEMPLATE_SECTIONS.map((s) => (
        <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`} className="scroll-mt-24 pt-16">
          <h2 id={`${s.id}-title`} className="max-w-3xl font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{s.title}</h2>
          <p className="mt-3 max-w-2xl leading-relaxed">{s.answer}</p>
          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {s.items.map((t) => <TemplateCard key={t.title} {...t} />)}
          </ul>
        </section>
      ))}

      <section aria-labelledby="templates-faq" className="pt-16">
        <h2 id="templates-faq" className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Questions about these templates</h2>
        <dl className="mt-6 max-w-3xl space-y-6">
          {TEMPLATE_FAQS.map((f) => (
            <div key={f.q}>
              <dt className="font-semibold">{f.q}</dt>
              <dd className="mt-1.5 leading-relaxed">{f.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="templates-next" className="mt-16 rounded-xl bg-blush p-6 sm:p-8">
        <h2 id="templates-next" className="font-display text-2xl font-extrabold tracking-tight text-maroon">Tired of sending these by hand?</h2>
        <p className="mt-3 max-w-2xl leading-relaxed">
          A <Link to="/features/booking-pages" className="font-semibold text-maroon underline underline-offset-4">booking page</Link> sends
          confirmations and <Link to="/features/notifications" className="font-semibold text-maroon underline underline-offset-4">WhatsApp reminders</Link> for
          you, and <Link to="/features/payments" className="font-semibold text-maroon underline underline-offset-4">takes payment</Link> before
          the session. To see what missed bookings cost, try the <Link to="/tools/no-show-cost-calculator" className="font-semibold text-maroon underline underline-offset-4">no-show
          cost calculator</Link>. For messages after the session, read how to <Link to="/blog/how-to-ask-customers-for-reviews" className="font-semibold text-maroon underline underline-offset-4">ask
          for reviews</Link> and how to <Link to="/blog/how-to-thank-customers-for-feedback" className="font-semibold text-maroon underline underline-offset-4">thank
          customers for feedback</Link>.
        </p>
      </section>
    </div>
  </div>
  );
}
