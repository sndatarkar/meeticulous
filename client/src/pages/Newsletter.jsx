import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Sparkles, Heart, ArrowRight } from "lucide-react";
import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import { subscribeNewsletter } from "../services/api";
import { SITE_URL, organizationJsonLd, breadcrumbJsonLd, faqJsonLd } from "../utils/seo";

/**
 * /newsletter — sample newsletter page (founder 2026-12-18: "make sample pages
 * along the way, we'll improve them later"). Linked from the site footer.
 * Sign-up goes to the existing public endpoint POST /email/subscribe
 * (subscribeNewsletter), which opts the address into campaigns and sends the
 * one-time welcome email. Copy makes no promise we don't keep: no fixed send
 * day, no subscriber count.
 */

const CANONICAL = `${SITE_URL}/newsletter`;

const INSIDE = [
  { Icon: BookOpen, title: "Guides that get you booked", body: "Practical how-tos on pricing, booking pages, payments and getting your first clients.", to: "/blog", cta: "Read the blog" },
  { Icon: Sparkles, title: "What's new in Meeticulous", body: "New features and fixes, explained in plain words, so you can use them the day they ship.", to: "/changelog", cta: "See the changelog" },
  { Icon: Heart, title: "Stories from hosts", body: "How coaches, consultants, clinics and studios run their bookings on Meeticulous.", to: "/wall-of-love", cta: "Wall of love" },
];

const FAQS = [
  { q: "What is the Meeticulous newsletter?", a: "An email from the Meeticulous team with booking and payment guides for people who sell their time, product updates, and stories from hosts." },
  { q: "How often will I get it?", a: "Only when we have something worth sending. We don't send daily emails." },
  { q: "Is it free?", a: "Yes. The newsletter is free, and you don't need a Meeticulous account to get it." },
  { q: "Can I unsubscribe?", a: "Yes. Every email has an unsubscribe link, and one click takes you off the list." },
];

function SignupForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle"); // idle | sending | done | error
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    setError("");
    try {
      await subscribeNewsletter(email.trim(), { interest: "newsletter-page" });
      setState("done");
    } catch (err) {
      setError(err?.response?.data?.message || "Could not subscribe right now. Please try again.");
      setState("error");
    }
  };

  if (state === "done") {
    return (
      <p role="status" className="mt-8 rounded-lg bg-blush px-5 py-4 text-ink">
        You're subscribed. Look out for a welcome email from us.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 flex max-w-xl flex-col gap-3 sm:flex-row" noValidate>
      <label htmlFor="newsletter-email" className="sr-only">Email address</label>
      <div className="mt-input flex-1">
        <input
          id="newsletter-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          placeholder="you@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full bg-transparent text-base outline-none"
          aria-invalid={state === "error" || undefined}
          aria-describedby={state === "error" ? "newsletter-error" : undefined}
        />
      </div>
      <button type="submit" className="mt-btn" disabled={state === "sending" || !email.trim()}>
        {state === "sending" ? "Subscribing…" : "Subscribe"}
      </button>
      {state === "error" && (
        <p id="newsletter-error" role="alert" className="text-sm text-error-fg sm:basis-full">{error}</p>
      )}
    </form>
  );
}

const Newsletter = () => (
  <div className="min-h-dvh bg-canvas text-ink">
    <Seo
      title="Newsletter — Booking tips & product news | Meeticulous"
      description="The Meeticulous newsletter: booking and payment guides for people who sell their time, new features explained, and host stories. Free, unsubscribe anytime."
      canonical={CANONICAL}
      image={ogCard("newsletter")}
      jsonLd={[
        organizationJsonLd(),
        breadcrumbJsonLd({ items: [{ name: "Home", path: "/" }, { name: "Newsletter", path: "/newsletter" }] }),
        faqJsonLd({ faqs: FAQS }),
      ]}
    />

    <section className="px-5 pb-12 pt-14 sm:px-8 sm:pt-20">
      <div className="mx-auto max-w-5xl">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-neutral-600">
        <Link to="/" className="hover:text-ink">Home</Link> <span aria-hidden>→</span> Newsletter
      </nav>
      <h1 className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-[-0.035em] text-maroon sm:text-6xl">
        Booking tips and product news, <span className="font-serif font-normal italic tracking-normal">not too often.</span>
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-neutral-700">
        The Meeticulous newsletter is for coaches, consultants, clinics, studios and anyone who sells their time.
        Guides that help you get booked and paid, new features as they ship, and stories from hosts.
      </p>
      <SignupForm />
      <p className="mt-3 text-sm text-neutral-600">
        Free. Unsubscribe anytime. Read our <Link to="/privacy" className="text-maroon underline">privacy policy</Link>.
      </p>
      </div>
    </section>

    <section aria-labelledby="inside" className="bg-blush/60 px-5 py-14 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <h2 id="inside" className="font-display text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">What's inside</h2>
        <ul className="mt-8 grid gap-5 sm:grid-cols-3">
          {INSIDE.map(({ Icon, title, body, to, cta }) => (
            <li key={title} className="flex flex-col rounded-xl bg-white p-6">
              <Icon size={24} className="text-maroon" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-2 flex-1 text-neutral-700">{body}</p>
              <Link to={to} className="mt-4 inline-flex items-center gap-1.5 font-semibold text-maroon hover:no-underline">
                {cta} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>

    <section aria-labelledby="faq" className="px-5 py-14 sm:px-8">
      <div className="mx-auto max-w-5xl">
      <h2 id="faq" className="font-display text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-3xl">Questions</h2>
      <dl className="mt-6 max-w-3xl divide-y divide-ink/10 border-y border-ink/10">
        {FAQS.map((f) => (
          <div key={f.q} className="py-5">
            <dt className="font-semibold text-ink">{f.q}</dt>
            <dd className="mt-2 text-neutral-700">{f.a}</dd>
          </div>
        ))}
      </dl>
      </div>
    </section>
  </div>
);

export default Newsletter;
