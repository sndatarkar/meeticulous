// /features/digital-products — bespoke feature page (Oct feature-page rebuild).
//
// STANDALONE page, not the data-driven FeaturePage template. Its static route
// precedes /features/:slug in App.jsx; the featureData.js "digital-products"
// entry stays for prerender's slug list and the other pages' "related" cards.
//
// Section order (shared by all 10 bespoke feature pages, each its own design):
//   1 Hero + live demo · 2 Proof strip · 3 Without vs with · 4 How it works ·
//   5 Capabilities · 6 The difference · 7 Testimonials · 8 FAQ · 9 Final CTA
//
// Design system F "Dark SaaS": solid maroon-dark feature sections (no gradients),
// rose accents, glassy translucent panels, two light cream sections for contrast.
// Mechanics unique to this page: clickable product shelf with checkout and
// "download ready" states (hero) · glass fact chips · chat-thread vs product-page
// mock pair · horizontal maroon-numbered timeline · glass card grid ·
// interactive plan slot counter · glass quote cards · dark accordion FAQ.
//
// HONESTY: every claim is verified in code (Oct 2026):
//   formats + 2 MB cap ......... server/controllers/uploadController.js (PRODUCT_EXT_ALLOWLIST, MAX_SIZE_BYTES, content sniff)
//   buyer flow ................. client/src/pages/ProductPurchase.jsx (name/email/WhatsApp, 6-digit WhatsApp code, no account)
//   delivery ................... productController + paymentController.materializeProductPurchase (24h token, 3 downloads,
//                                60s signed file URL, emailed via sendProductDownloadEmail, OTP-gated resend-link)
//   no booking fee ............. createProductOrder (pricing v2: buyer pays exactly the price)
//   commission ................. subscription_plans.commission_rates.products: Starter 12% / Pro 6% all-in (founder 2026-12-11),
//                                fixed at checkout, snapshotted on product_purchases (v3.231)
//   no product cap ............. limits.digital_products -1 on both plans (v3.230)
//   refunds .................... Refund.jsx §5: not refundable once a download link has been issued
//   live flags ................. feature_flags digital_products + product_purchase enabled on prod
// No usage stats, no ratings. Testimonials are the real, consented quotes from data/testimonials.js.
//
// IMAGES: /features/digital-products.png in the capabilities section.
// Global Navbar + Footer come from App.jsx. No hover uplift anywhere.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, Check, X, CheckCircle2, Lock, Download, FileText, LayoutTemplate,
  ListChecks, Mail, ShieldCheck, Smartphone, Infinity as InfinityIcon, Store, Gift,
  RefreshCw, Plus, Minus, ChevronDown, QrCode, Link2, Upload, IndianRupee,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, professionGraphJsonLd } from '../../utils/seo';
import { PRICES, FREE_PLAN, PREMIUM_PLAN,
  STARTER_GOODS_COMMISSION_PCT as STARTER_PRODUCT_PCT, PRO_GOODS_COMMISSION_PCT as PRO_PRODUCT_PCT,
} from '../../data/plans';
import { TESTIMONIALS as ALL_TESTIMONIALS } from '../../data/testimonials';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import FeatureFaq from '../../components/features/FeatureFaq';

const START = '/become-a-host';
const NAVY = '#122A4D';          // Pal deep navy — page dark base
const DEEP = '#15396B';          // Pal deep blue for the feature sections (solid, no gradient)
const VIOLET = '#2F7DD1';        // Pal primary blue — decorative + accent fills (solid)
const VIOLET_SOFT = '#F5A3C0';   // soft light-pink accent text on dark
const VIOLET_INK = '#2F7DD1';    // Pal blue: CTA/button fill (AA with white)
const HEAD_ACCENT = '#E9578A';   // Pal pink — heading accents on the light sections
const MIST = '#F6E3C6';          // cream body text on dark
const LILAC = '#F6E3C6';         // cream light section background

const SAMPLE_PRODUCT_PRICE = 499;

// Buyer-side money (pricing v2): products carry no booking fee — the buyer pays
// exactly the price.
const round2 = (n) => Math.round(n * 100) / 100;
export const buyerTotal = (price) => (price > 0 ? round2(price) : 0);
const inr = (n) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/* ─────────────────────────────  CONTENT  ────────────────────────────── */


const CHIPS = [
  { icon: FileText, label: '12 file formats, up to 2 MB' },
  { icon: Smartphone, label: 'Buyers need no account' },
  { icon: Mail, label: 'Download link on screen and by email' },
  { icon: IndianRupee, label: 'UPI, card and wallet checkout' },
  { icon: Gift, label: 'Free products allowed' },
  { icon: InfinityIcon, label: 'Unlimited on every plan' },
];

const STEPS = [
  { title: 'Upload your file', desc: 'PDF, DOC, PPT, XLS, ZIP, EPUB, MP3, PNG or JPG, up to 2 MB. We check the file content, not just its name.' },
  { title: 'Set a price, or make it free', desc: 'Give it a title, a type and a cover. It appears in the Digital Products section of your booking page, with its own page.' },
  { title: 'The buyer verifies and pays', desc: 'Name, email and a 6-digit code on WhatsApp. Then a Razorpay checkout by UPI, card or wallet. No password, no app.' },
  { title: 'The download arrives', desc: 'A secure link shows on screen and a copy goes to their email. It works for 24 hours and up to 3 downloads.' },
];

const CAPS = [
  { icon: Store, title: 'On the page you already share', body: 'Products sit beside your services on your booking page, and each one gets its own shareable product page.' },
  { icon: ShieldCheck, title: 'Files checked on upload', body: 'The extension and the actual file content must match, so a renamed file is rejected before it reaches a buyer.' },
  { icon: Lock, title: 'No public file links', body: 'Uploaded files are never handed out as a permanent URL. Each download opens a link that expires within a minute.' },
  { icon: RefreshCw, title: 'Lost links, restored', body: 'If a buyer misses the 24 hour window, they verify their email with a code and get a fresh link on their own.' },
  { icon: Gift, title: 'Free downloads, same delivery', body: 'Set a price of ₹0 for a checklist or a sample chapter. There is no Platform Fee, and the buyer gets the same secure link.' },
  { icon: Smartphone, title: 'No account to buy', body: 'Buyers give their name, email and WhatsApp number and confirm with a 6-digit WhatsApp code. No password, no app.' },
  { icon: IndianRupee, title: 'UPI, card or wallet', body: 'Paid products use the same Razorpay checkout as your bookings, with no Platform Fee added for the buyer.' },
];

const PICKED = ['Happy Singh', 'Vishal Chaware', 'Sangharata Somkuvar'];
const QUOTES = PICKED.map((n) => ALL_TESTIMONIALS.find((t) => t.name === n)).filter(Boolean);

const FAQ = [
  { q: 'What kind of digital products can I sell?', a: 'Downloadable files such as PDF guides, eBooks, templates, prompt packs, worksheets and audio. Uploads can be PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, ZIP, EPUB, MP3, PNG or JPG. You can also point to a file hosted elsewhere, but that link is public and does not expire.' },
  { q: 'How big can a file be?', a: 'Up to 2 MB per uploaded file. For anything bigger, compress it into a ZIP or link to where it is hosted.' },
  { q: 'How does the buyer get the file?', a: 'Right after payment, a download link appears on screen and a copy is emailed to them. The link works for 24 hours and up to 3 downloads. If it lapses, the buyer verifies their email with a code and gets a new one.' },
  { q: 'Do buyers need an account?', a: 'No. They enter their name, email and WhatsApp number, confirm a 6-digit code sent on WhatsApp, and pay. No password and no app.' },
  { q: 'What does the buyer pay?', a: 'Exactly your price. Digital products carry no Platform Fee, on either plan.' },
  { q: 'Do you take a commission on product sales?', a: `Yes: ${STARTER_PRODUCT_PCT}% on ${FREE_PLAN.name} and ${PRO_PRODUCT_PCT}% on ${PREMIUM_PLAN.name}, everything included. The gateway fee and taxes are included in the commission, so you keep exactly ${PRICES.starterGoodsKept} or ${PRICES.proGoodsKept} of each sale. Your invoice shows the full breakdown.` },
  { q: 'When do I get paid?', a: 'Each sale is held for 7 days after the buyer pays, then sent to your bank automatically. Your KYC needs to be approved and your payout account active first.' },
  { q: 'Do I need KYC?', a: 'For paid products, yes: approved KYC with your PAN, plus your GSTIN if you are GST registered. Free products work without it.' },
  { q: 'How many products can I sell?', a: `As many as you like, on ${FREE_PLAN.name} and ${PREMIUM_PLAN.name}. There is no product cap on either plan.` },
  { q: 'Is there a GST invoice?', a: 'Digital products carry no buyer Platform Fee. Where GST applies to platform commission or host subscriptions, tax invoices are issued accordingly, and buyers receive a payment receipt from Razorpay.' },
  { q: 'Can a buyer get a refund?', a: 'Digital products are not refundable once a download link has been issued, as set out in our refund policy.' },
];

/* ─────────────────────────────  PIECES  ────────────────────────────── */

function PrimaryCta({ to = START, children }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-opacity hover:no-underline hover:opacity-90"
      style={{ background: VIOLET_INK }}
    >
      {children}
    </Link>
  );
}

const glass = 'border border-white/10 bg-white/5 backdrop-blur';

/* Hero demo — a product shelf. Pick one → checkout → "download ready". */
const SHELF = [
  { title: 'Freelance pricing guide', kind: 'PDF guide', meta: 'PDF · 1.4 MB', price: 499, icon: FileText },
  { title: 'Client onboarding template', kind: 'Template', meta: 'DOCX · 220 KB', price: 299, icon: LayoutTemplate },
  { title: 'Launch week checklist', kind: 'Checklist', meta: 'PDF · 380 KB', price: 0, icon: ListChecks },
];
const nextDemo = ({ k, stage }) => {
  if (stage === 'shelf') return { k, stage: 'checkout' };
  if (stage === 'checkout') return { k, stage: 'done' };
  return { k: (k + 1) % SHELF.length, stage: 'shelf' };
};

function ShelfDemo() {
  const reduce = useReducedMotion();
  const [demo, setDemo] = useState({ k: 0, stage: 'shelf' });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduce || paused) return undefined;
    const id = setInterval(() => setDemo(nextDemo), 2800);
    return () => clearInterval(id);
  }, [reduce, paused]);

  const go = (d) => { setPaused(true); setDemo(d); };
  const p = SHELF[demo.k];
  const free = p.price === 0;
  const slide = reduce
    ? {}
    : { initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] } };

  return (
    <div className="relative mx-auto w-full max-w-[26rem]">
      <div className={`overflow-hidden rounded-[16px] ${glass} shadow-[0_40px_90px_-30px_rgba(13,35,70,0.9)]`}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="font-heading text-sm font-bold text-[#F6E3C6]">Digital products</div>
          <span className="text-[11px] text-[#F6E3C6]/55">meeticulous.com/you</span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 p-4" role="group" aria-label="Sample products">
          {SHELF.map((item, i) => {
            const on = demo.k === i && demo.stage !== 'shelf';
            return (
              <button
                key={item.title}
                type="button"
                aria-pressed={on}
                onClick={() => go({ k: i, stage: 'checkout' })}
                className={`flex flex-col items-start rounded-[6px] border p-2.5 text-left transition-colors ${on ? 'border-[#2F7DD1] bg-[#2F7DD1]/15' : 'border-white/10 bg-white/[0.03] hover:border-white/25'}`}
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-[16px]" style={{ background: 'rgba(47,125,209,0.18)', color: VIOLET_SOFT }}>
                  <item.icon size={16} aria-hidden />
                </span>
                <span className="mt-2 text-[10px] uppercase tracking-[0.12em] text-[#F6E3C6]/50">{item.kind}</span>
                <span className="mt-0.5 line-clamp-2 text-[12px] font-semibold leading-snug text-[#F6E3C6]">{item.title}</span>
                <span className="mt-1.5 font-heading text-[13px] font-bold" style={{ color: VIOLET_SOFT }}>{item.price ? `₹${item.price}` : 'Free'}</span>
              </button>
            );
          })}
        </div>

        <div className="min-h-[15rem] border-t border-white/10 bg-black/10 px-5 py-5" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {demo.stage === 'shelf' && (
              <motion.div key="shelf" {...slide} className="flex h-[12.5rem] flex-col items-center justify-center text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5"><Download size={18} style={{ color: VIOLET_SOFT }} aria-hidden /></span>
                <p className="mt-3 text-sm text-[#F6E3C6]/70">Pick a product to see the buyer&rsquo;s checkout.</p>
              </motion.div>
            )}
            {demo.stage === 'checkout' && (
              <motion.div key={`checkout-${demo.k}`} {...slide}>
                <div className="font-heading text-[15px] font-bold text-[#F6E3C6]">{p.title}</div>
                <div className="text-xs text-[#F6E3C6]/50">{p.meta}</div>
                <dl className="mt-4 space-y-2 text-sm text-[#F6E3C6]/70">
                  <div className="flex justify-between"><dt>Price</dt><dd className="tabular-nums">{free ? 'Free' : inr(p.price)}</dd></div>
                  <div className="flex justify-between border-t border-white/10 pt-2 font-heading font-bold text-[#F6E3C6]"><dt>Total</dt><dd className="tabular-nums">{inr(buyerTotal(p.price))}</dd></div>
                </dl>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#F6E3C6]/55">
                  <Smartphone size={12} aria-hidden /> Verified with a WhatsApp code{free ? '' : ' · UPI, card or wallet'}
                </div>
                <button
                  type="button"
                  onClick={() => go({ k: demo.k, stage: 'done' })}
                  className="mt-4 w-full rounded-[16px] py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ background: VIOLET_INK }}
                >
                  {free ? 'Get it free' : `Buy for ${inr(buyerTotal(p.price))}`}
                </button>
              </motion.div>
            )}
            {demo.stage === 'done' && (
              <motion.div key={`done-${demo.k}`} {...slide} className="flex flex-col items-center pt-1 text-center">
                <CheckCircle2 size={40} style={{ color: VIOLET_SOFT }} aria-hidden />
                <div className="mt-2.5 font-heading text-lg font-extrabold text-[#F6E3C6]">{free ? 'Done.' : 'Purchased.'} Your download is ready.</div>
                <div className="mt-1 text-xs text-[#F6E3C6]/55">{p.title}</div>
                <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-[#F6E3C6]">
                  <Download size={15} aria-hidden /> Download
                </span>
                <div className="mt-3 text-[11px] text-[#F6E3C6]/50">Link valid 24 hours · up to 3 downloads · a copy sent to email</div>
                <button type="button" onClick={() => go({ k: demo.k, stage: 'shelf' })} className="mt-3 text-[11px] font-semibold underline underline-offset-4 transition-opacity hover:opacity-80" style={{ color: VIOLET_SOFT }}>
                  Back to the shelf
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-[#F6E3C6]/45">Illustration of a buyer&rsquo;s purchase, sample products</p>
    </div>
  );
}

/* The difference — what each plan keeps from a month of product sales
   (pricing v2: products are unlimited on both plans; commission is the gap). */
export const keepOnPlan = (sales, commissionPct) => round2(sales * (1 - commissionPct / 100));

function PlanKeep() {
  const [n, setN] = useState(10);
  const sales = n * SAMPLE_PRODUCT_PRICE;
  const Card = ({ name, note, pct, dark }) => (
    <div
      className={`rounded-[24px] p-6 sm:p-7 ${dark ? 'text-[#F6E3C6] shadow-[0_24px_60px_-28px_rgba(13,35,70,0.7)]' : 'border border-black/5 bg-white shadow-[0_8px_30px_rgba(26,26,26,0.04)]'}`}
      style={dark ? { background: DEEP } : undefined}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={`font-heading text-lg font-bold ${dark ? 'text-[#F6E3C6]' : 'text-ink'}`}>{name}</h3>
        <span className={`text-xs ${dark ? 'text-[#F6E3C6]/60' : 'text-neutral-500'}`}>{note}</span>
      </div>
      <p className={`mt-5 font-heading text-3xl font-extrabold tabular-nums ${dark ? 'text-[#F6E3C6]' : 'text-ink'}`}>{inr(keepOnPlan(sales, pct))}</p>
      <p className={`mt-2 text-sm leading-relaxed ${dark ? 'text-[#F6E3C6]/75' : 'text-neutral-600'}`}>
        You keep {100 - pct}% of {inr(sales)} in sales — {pct}% commission, everything included.
      </p>
    </div>
  );

  return (
    <div className="mt-12">
      <div className="mx-auto flex max-w-md items-center justify-between gap-4 rounded-[16px] border border-black/5 bg-white px-5 py-4 shadow-[0_8px_30px_rgba(26,26,26,0.04)]">
        <span className="text-sm text-neutral-600" id="dp-count-label">Products sold this month at ₹{SAMPLE_PRODUCT_PRICE}</span>
        <div className="flex items-center gap-3" role="group" aria-labelledby="dp-count-label">
          <button type="button" aria-label="Fewer sales" onClick={() => setN((v) => Math.max(1, v - 1))} className="flex h-9 w-9 items-center justify-center rounded-[16px] border border-black/10 text-neutral-700 transition-colors hover:border-black/25 disabled:opacity-40" disabled={n <= 1}>
            <Minus size={15} aria-hidden />
          </button>
          <output aria-live="polite" className="w-8 text-center font-heading text-3xl font-extrabold tabular-nums" style={{ color: VIOLET_INK }}>{n}</output>
          <button type="button" aria-label="More sales" onClick={() => setN((v) => Math.min(100, v + 1))} className="flex h-9 w-9 items-center justify-center rounded-[16px] border border-black/10 text-neutral-700 transition-colors hover:border-black/25 disabled:opacity-40" disabled={n >= 100}>
            <Plus size={15} aria-hidden />
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-5 sm:gap-6 md:grid-cols-2">
        <Card name={FREE_PLAN.name} note="₹0 / month" pct={STARTER_PRODUCT_PCT} />
        <Card name={PREMIUM_PLAN.name} note={`₹${PREMIUM_PLAN.monthly} / month or ₹${PREMIUM_PLAN.yearly.toLocaleString('en-IN')} / year`} pct={PRO_PRODUCT_PCT} dark />
      </div>
      <p className="mx-auto mt-8 max-w-2xl text-center text-sm leading-relaxed text-neutral-600">
        Buyers pay exactly your price on both plans, and both plans sell unlimited products. Gateway fees and taxes are included in the commission; your invoice shows the full breakdown.
        {' '}<Link to="/pricing" className="font-semibold underline underline-offset-4" style={{ color: VIOLET_INK }}>Compare plans</Link>
      </p>
    </div>
  );
}

/* ─────────────────────────────  PAGE  ────────────────────────────── */

export default function DigitalProductsFeature() {
  const canonical = `${SITE_URL}/features/digital-products`;
  const seo = {
    title: 'Sell Digital Products Online in India | Meeticulous',
    description: 'Sell PDFs, eBooks, templates and checklists from your booking page. Buyers pay by UPI or card and get a secure download link. No product limit.',
  };
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'Digital Products',
    serviceType: 'Selling downloadable digital products with secure delivery',
    image: ogCard('features-digital-products'),
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  return (
    <div className="feature-page-dark overflow-x-clip bg-[#122A4D] text-[#F6E3C6]">
      <Seo
        title={seo.title}
        description={seo.description}
        canonical={canonical}
        robots="index, follow, max-image-preview:large, max-snippet:-1"
        siteName="Meeticulous"
        locale="en_IN"
        themeColor={NAVY}
        ogTitle="Sell your guides and templates where clients already book you."
        ogDescription={seo.description}
        image={ogCard('features-digital-products')}
        jsonLd={jsonLd}
      />

      {/* ═══════════════ 1 · HERO (solid deep-indigo + product shelf demo) ═══════════════ */}
      <section className="relative nav-bleed px-5 pb-16 pt-8 sm:px-8 lg:pb-24 lg:pt-6 lg:flex lg:min-h-[calc(100svh-57px)] lg:flex-col lg:justify-center" style={{ background: DEEP}}>
        <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[34rem] w-[34rem] rounded-full blur-3xl" style={{ background: 'rgba(47,125,209,0.16)' }} />
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 h-[28rem] w-[28rem] rounded-full blur-3xl" style={{ background: 'rgba(30,86,145,0.14)' }} />
        <div className="relative mx-auto grid w-full max-w-6xl items-start gap-10 lg:items-center lg:gap-14 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-[#F6E3C6]/55">
              <Link to="/" className="text-[#F6E3C6]/55 hover:text-[#F6E3C6] hover:no-underline">Home</Link>
              <span aria-hidden className="mx-2">/</span>
              <Link to="/features" className="text-inherit hover:no-underline hover:opacity-80">Features</Link>
              <span aria-hidden className="mx-2">/</span>
              <span aria-current="page" className="text-[#F6E3C6]/85">Digital products</span>
            </nav>
            <Reveal as="h1" instant className="mt-4 font-heading text-[clamp(2.1rem,3.7vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em] text-white">
              Sell digital products online, <span style={{ color: VIOLET_SOFT }}>right beside your bookings.</span>
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mt-4 max-w-xl text-base leading-relaxed text-[#F6E3C6]/75 lg:text-[17px]">
              Sell PDF guides, templates and checklists from the page clients already book you on. Buyers pay by UPI or card and get a secure download link.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <PrimaryCta>Start free <ArrowRight size={16} /></PrimaryCta>
              <a href="#plans" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F6E3C6] hover:no-underline hover:opacity-80">
                See what each plan keeps <ArrowRight size={15} />
              </a>
            </Reveal>
          </div>
          <Reveal instant delay={0.12}>
            <ShelfDemo />
          </Reveal>
        </div>
      </section>

      {/* ═══════════════ 2 · PROOF (glass fact chips) ═══════════════ */}
      <section className="border-y border-white/10 px-5 py-8 sm:px-8" style={{ background: NAVY }}>
        <ul className="mx-auto flex max-w-6xl flex-wrap justify-center gap-2.5">
          {CHIPS.map((c) => (
            <li key={c.label} className={`flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-[#F6E3C6]/85 ${glass}`}>
              <c.icon size={14} style={{ color: VIOLET_SOFT }} aria-hidden /> {c.label}
            </li>
          ))}
        </ul>
      </section>

      {/* ═══════════════ 3 · WITHOUT vs WITH (chat thread vs product page) ═══════════════ */}
      <section className="px-5 py-20 text-ink sm:px-8 lg:py-28" style={{ background: LILAC }}>
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="font-heading text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-ink lg:whitespace-nowrap">
            A Drive link and a UPI QR <span style={{ color: HEAD_ACCENT }}>is not a shop.</span>
          </Reveal>
          <Reveal as="p" delay={0.05} className="mt-5 max-w-2xl text-base leading-relaxed text-neutral-600">
            Selling a guide over DMs works until you are checking screenshots at midnight. Here is the same sale, both ways.
          </Reveal>

          <div className="mt-14 grid gap-5 sm:gap-6 md:grid-cols-2">
            <Reveal className="rounded-[24px] border border-black/5 bg-white p-6 shadow-[0_8px_30px_rgba(26,26,26,0.04)] sm:p-7">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-neutral-400"><QrCode size={14} aria-hidden /> A Drive link + a UPI QR</div>
              <div className="mt-5 space-y-2.5 rounded-[24px] bg-neutral-50 p-4 text-[13px]" aria-hidden>
                <p className="ml-auto w-fit max-w-[80%] rounded-[16px] bg-neutral-200 px-3 py-2 text-neutral-700">Hi, is the pricing guide still ₹499?</p>
                <p className="w-fit max-w-[80%] rounded-[16px] border border-black/5 bg-white px-3 py-2 text-neutral-600">Yes! Scan this QR and send a screenshot</p>
                <p className="ml-auto w-fit max-w-[80%] rounded-[16px] bg-neutral-200 px-3 py-2 text-neutral-700">Sent. Where do I download?</p>
                <p className="flex w-fit max-w-[85%] items-center gap-1.5 rounded-[16px] border border-black/5 bg-white px-3 py-2 text-neutral-500"><Link2 size={13} /> drive.google.com/… anyone with the link</p>
              </div>
              <ul className="mt-6 space-y-3">
                {['You match every UPI screenshot to a buyer by hand', 'The Drive link works for anyone it is forwarded to', 'Every sale is a chat you have to answer yourself'].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] text-neutral-500"><X size={16} className="mt-0.5 shrink-0" aria-hidden /><span><span className="sr-only">Without: </span>{t}</span></li>
                ))}
              </ul>
            </Reveal>

            <Reveal delay={0.06} className="rounded-[24px] border p-6 shadow-[0_24px_60px_-30px_rgba(30,86,145,0.35)] sm:p-7" style={{ borderColor: `${VIOLET_INK}4d`, background: '#FFFFFF' }}>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: VIOLET_INK }}><Store size={14} aria-hidden /> A product page with checkout</div>
              <div className="mt-5 overflow-hidden rounded-[16px] border border-black/5" aria-hidden>
                <div className="flex h-20 items-center justify-center" style={{ background: DEEP}}><FileText size={26} style={{ color: VIOLET_SOFT }} /></div>
                <div className="p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">PDF guide</div>
                  <div className="font-heading text-[15px] font-bold">Freelance pricing guide</div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-heading text-lg font-extrabold" style={{ color: VIOLET_INK }}>₹499</span>
                    <span className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-white" style={{ background: VIOLET_INK }}>Buy now</span>
                  </div>
                </div>
              </div>
              <ul className="mt-6 space-y-3">
                {['Buyers pay at a Razorpay checkout, no screenshots', 'The file arrives on its own, on screen and by email', 'Each link expires after 24 hours or 3 downloads'].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] font-medium text-ink"><Check size={16} className="mt-0.5 shrink-0" style={{ color: VIOLET_INK }} aria-hidden /><span><span className="sr-only">With Meeticulous: </span>{t}</span></li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ═══════════════ 4 · HOW IT WORKS (horizontal violet-numbered timeline) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: NAVY }}>
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="font-heading text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-white lg:whitespace-nowrap">
            List it once. <span style={{ color: VIOLET_SOFT }}>Every sale delivers itself.</span>
          </Reveal>
          <ol className="relative mt-16 grid gap-10 md:grid-cols-4 md:gap-6">
            <span aria-hidden className="absolute left-6 right-6 top-6 hidden h-px md:block" style={{ background: 'rgba(47,125,209,0.35)' }} />
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.06} className="relative flex gap-5 md:block">
                <span
                  className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full font-heading text-lg font-extrabold text-white shadow-[0_10px_30px_rgba(47,125,209,0.45)]"
                  style={{ background: VIOLET}}
                >
                  {i + 1}
                </span>
                <div className="md:mt-6">
                  <h3 className="font-heading text-lg font-bold text-[#F6E3C6]">{s.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-[#F6E3C6]/65">{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ═══════════════ 5 · CAPABILITIES (glass card grid) ═══════════════ */}
      <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: DEEP}}>
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="max-w-3xl font-heading text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">
            A small shop, <span style={{ color: VIOLET_SOFT }}>built into your page.</span>
          </Reveal>
          <div className="mt-14 grid gap-5 sm:gap-6 md:grid-cols-3">
            <Reveal className={`rounded-[24px] p-7 md:col-span-2 ${glass}`}>
              <div className="flex items-start gap-3.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[16px]" style={{ background: 'rgba(47,125,209,0.18)', color: VIOLET_SOFT }}><Upload size={19} aria-hidden /></span>
                <div>
                  <h3 className="font-heading text-xl font-bold leading-tight text-[#F6E3C6]">Your products, on your booking page</h3>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#F6E3C6]/65">Visitors see your services and your products together, with how many people have already bought each one.</p>
                </div>
              </div>
              <img
                src="/features/digital-products.png"
                alt="A host's Meeticulous booking page showing the Digital Products section beside their services"
                loading="lazy"
                decoding="async"
                className="mx-auto mt-6 w-full max-w-md"
              />
            </Reveal>
            {CAPS.map((c, i) => (
              <Reveal key={c.title} delay={(i % 3) * 0.05} className={`rounded-[24px] p-7 ${glass}`}>
                <div className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[16px]" style={{ background: 'rgba(47,125,209,0.18)', color: VIOLET_SOFT }}><c.icon size={19} aria-hidden /></span>
                  <div>
                    <h3 className="font-heading text-lg font-bold leading-tight text-[#F6E3C6]">{c.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#F6E3C6]/65">{c.body}</p>
                  </div>
                </div>
                {c.img && (
                  <img
                    src={c.img}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="mx-auto mt-5 w-full max-w-[14rem] rounded-[16px]"
                  />
                )}
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ 6 · THE DIFFERENCE (what each plan keeps) ═══════════════ */}
      <section id="plans" className="scroll-mt-20 px-5 py-20 text-ink sm:px-8 lg:py-28" style={{ background: LILAC }}>
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <Reveal as="h2" className="font-heading text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
              Unlimited on both. <span style={{ color: HEAD_ACCENT }}>Keep more on {PREMIUM_PLAN.name}.</span>
            </Reveal>
            <Reveal as="p" delay={0.05} className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-neutral-600">
              Pick how many products you sell in a month and see what each plan keeps.
            </Reveal>
          </div>
          <PlanKeep />
        </div>
      </section>

      {/* ═══════════════ 7 · TESTIMONIALS (glass quote cards) ═══════════════ */}
      {QUOTES.length > 0 && (
        <section className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: DEEP}}>
          <div className="mx-auto max-w-6xl">
            <Reveal as="h2" className="font-heading text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-white lg:whitespace-nowrap">
              From hosts already <span style={{ color: VIOLET_SOFT }}>booked through Meeticulous.</span>
            </Reveal>
            <div className="mt-14 grid gap-5 sm:gap-6 md:grid-cols-3">
              {QUOTES.map((t, i) => (
                <Reveal as="figure" key={t.name} delay={i * 0.06} className={`flex flex-col justify-between rounded-[24px] p-7 ${glass}`}>
                  <blockquote className="text-[15px] leading-relaxed text-[#F6E3C6]/85">
                    <span aria-hidden className="mb-3 block font-heading text-4xl leading-none" style={{ color: VIOLET_SOFT }}>&ldquo;</span>
                    {t.quote}
                  </blockquote>
                  <figcaption className="mt-7 flex items-center gap-3 border-t border-white/10 pt-5">
                    <img src={t.avatar} alt="" loading="lazy" className="h-10 w-10 rounded-full object-cover" />
                    <div>
                      <div className="text-sm font-semibold text-[#F6E3C6]">{t.name}</div>
                      <div className="text-xs text-[#F6E3C6]/55">{t.role}</div>
                    </div>
                  </figcaption>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ═══════════════ 8 · FAQ (accordion on dark) ═══════════════ */}
      <PageByline />
      <PageGuides />

      <section id="faq" className="px-5 py-20 sm:px-8 lg:py-28" style={{ background: NAVY }}>
        <FeatureFaq
          heading={(
            <Reveal as="h2" className="font-heading text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">
              Selling questions, <span style={{ color: VIOLET_SOFT }}>answered.</span>
            </Reveal>
          )}
          items={FAQ}
          itemClassName={`rounded-[6px] ${glass}`}
          openItemClassName="border-[#2F7DD1]/40"
          summaryClassName="flex items-center justify-between gap-4 px-5 py-4 font-heading text-[16px] font-bold text-[#F6E3C6] transition-colors hover:text-white"
          answerClassName="px-5 pb-5 text-[15px] leading-relaxed text-[#F6E3C6]/70"
          renderSummary={(f, i, open) => (
            <>
              {f.q}
              <ChevronDown size={18} className={`shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} style={{ color: VIOLET_SOFT }} aria-hidden />
            </>
          )}
        />
      </section>

    </div>
  );
}
