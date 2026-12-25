import { Link } from "react-router-dom";
import { Download, Mail, Building2, MapPin } from "lucide-react";
import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import { SITE_URL, organizationJsonLd, breadcrumbJsonLd, ORG_SAME_AS, ORG_DESCRIPTION } from "../utils/seo";
import { PRICES } from '../data/plans.js';

/**
 * /press — press kit. Boilerplate, fast facts (real legal entity + registered
 * office, sourced from /privacy), brand assets and a press contact. Organization
 * + BreadcrumbList JSON-LD. All facts are the company's own published details.
 */

const CANONICAL = `${SITE_URL}/press`;
const PRESS_EMAIL = "team@meeticulous.com";
// Official brand assets, self-hosted and served at /brand/ds/ (design-system/assets).
// The old company-assets.meeticulous.in host is dead.
const BRAND_ASSETS = [
  { label: "Icon (SVG)", preview: "/brand/ds/01-logo/icon/mt-icon-color.svg", file: "/brand/ds/01-logo/icon/mt-icon-color.svg" },
  { label: "Wordmark (PNG)", preview: "/brand/ds/01-logo/wordmark/mt-wordmark-full-color.png", file: "/brand/ds/01-logo/wordmark/mt-wordmark-full-color.png" },
];

const FACTS = [
  ["Product", "Meeticulous — a booking link that gets India's professionals booked and paid"],
  ["Legal entity", "Rajmudra Media LLP"],
  ["Founded", "2026"],
  ["Headquarters", "Nagpur, Maharashtra, India"],
  ["Category", "Appointment booking infrastructure (software as a service)"],
  ["Model", `Pro is a flat subscription with ${PRICES.proCut} Meeticulous platform commission on appointments, where the host pays only the payment charge and tax (${PRICES.proGoods} on products, courses and memberships, everything included); Starter is free with a ${PRICES.starterCut} commission on appointments, payment charge and tax included (${PRICES.starterGoods} on products, courses and memberships)`],
  ["Payments", "UPI, cards, net banking & wallets via Razorpay"],
];

const BOILERPLATE =
  `${ORG_DESCRIPTION} Clients open a professional's page, pick a slot and pay upfront over UPI, and the professional gets automatic WhatsApp and email reminders and Google Calendar sync in one link. Starter is free and takes ${PRICES.starterCut} of a paid appointment, payment charge and tax included. Pro is a flat subscription with ${PRICES.proCut} Meeticulous platform commission on appointments; the professional pays only the payment charge and tax.`;

const Press = () => (
  <div className="min-h-dvh bg-canvas text-ink">
    <Seo
      title="Press & Media Kit — Meeticulous"
      description={`Meeticulous press kit: boilerplate, facts, brand assets and media contact. Appointment booking infrastructure for India, ${PRICES.proCut} appointment commission on Pro.`}
      canonical={CANONICAL}
      image={ogCard("press")}
      jsonLd={[
        organizationJsonLd(),
        breadcrumbJsonLd({ items: [{ name: "Home", path: "/" }, { name: "Press", path: "/press" }] }),
      ]}
    />

    <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
      <nav className="mb-6 text-sm text-neutral-500">
        <Link to="/" className="hover:text-ink">Home</Link> <span aria-hidden>→</span> Press
      </nav>

      <h1 className="font-heading text-3xl font-extrabold leading-tight sm:text-4xl">Press &amp; media kit</h1>
      <p className="mt-3 max-w-2xl text-neutral-600">
        Everything you need to write about Meeticulous. For interviews, data or anything not here,
        email <a href={`mailto:${PRESS_EMAIL}`} className="text-primary hover:underline">{PRESS_EMAIL}</a>.
      </p>

      <section className="mt-10">
        <h2 className="font-heading text-xl font-bold">Boilerplate</h2>
        <p className="mt-3 leading-relaxed text-neutral-700">{BOILERPLATE}</p>
      </section>

      <section className="mt-10">
        <h2 className="font-heading text-xl font-bold">Fast facts</h2>
        <dl className="mt-4 divide-y divide-black/5 rounded-[16px] border border-black/10 bg-white">
          {FACTS.map(([k, v]) => (
            <div key={k} className="flex flex-col gap-0.5 px-5 py-3.5 sm:flex-row sm:gap-6">
              <dt className="w-40 flex-shrink-0 text-sm font-semibold text-neutral-500">{k}</dt>
              <dd className="text-sm text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-10">
        <h2 className="font-heading text-xl font-bold">Brand assets</h2>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {BRAND_ASSETS.map(({ label, preview, file }) => (
            <div key={label} className="flex items-center gap-4 rounded-[16px] border border-black/10 bg-white p-5">
              <img src={preview} alt={`Meeticulous ${label}`} height={56} className="h-14 w-auto max-w-[140px] object-contain" loading="lazy" />
              <a href={file} download target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white hover:no-underline">
                <Download size={15} /> {label}
              </a>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-neutral-500">
          Please use the name <strong>Meeticulous</strong> and the crimson #960D32 as the accent.
        </p>
      </section>

      <section className="mt-10 grid gap-3 sm:grid-cols-2">
        <div className="rounded-[14px] border border-black/10 bg-white p-5">
          <Building2 size={18} className="text-primary" />
          <h3 className="mt-2 font-heading text-sm font-bold">Company</h3>
          <p className="mt-1 text-sm text-neutral-600">Rajmudra Media LLP</p>
        </div>
        <div className="rounded-[14px] border border-black/10 bg-white p-5">
          <MapPin size={18} className="text-primary" />
          <h3 className="mt-2 font-heading text-sm font-bold">Office</h3>
          <p className="mt-1 text-sm text-neutral-600">Eureka CoWorking, 2nd &amp; 4th floor, 11, Friends Colony, Mate Square, Pratap Nagar Rd, P &amp; T Colony, Kotwal Nagar, Pratap Nagar, Nagpur, Maharashtra 440022, India</p>
        </div>
      </section>

      <section className="mt-10 rounded-[16px] border border-primary/20 bg-primary/5 p-6">
        <Mail size={18} className="text-primary" />
        <h2 className="mt-2 font-heading text-lg font-bold">Media contact</h2>
        <p className="mt-1 text-neutral-700">
          <a href={`mailto:${PRESS_EMAIL}`} className="text-primary hover:underline">{PRESS_EMAIL}</a>
        </p>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {ORG_SAME_AS.map((u) => (
            <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="text-neutral-600 hover:text-primary">
              {u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
            </a>
          ))}
        </div>
      </section>

      <p className="mt-10 text-sm text-neutral-500">
        See also <Link to="/stats" className="text-primary hover:underline">Meeticulous by the numbers</Link> and the{" "}
        <Link to="/about" className="text-primary hover:underline">about page</Link>.
      </p>
    </div>
  </div>
);

export default Press;
