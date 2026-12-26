// /features/courses — bespoke feature page (2026-12-22).
//
// Same section order as the other feature pages: hero + live demo · fact chips ·
// without vs with · how it works · capabilities · delivery modes · plan maths ·
// testimonials · FAQ · closing CTA. Tokens only (BRAND_RULES), so no hex here.
//
// HONESTY: every claim checked in code on 2026-12-22.
//   lessons are links ........ CourseEditor.jsx ("YouTube, Vimeo or Drive"), utils/embedUrl.js; no video upload
//   one flat lesson list ..... v3.214_video_courses.sql (no modules); duration per lesson 1-1440 min (courseDetails.js)
//   free preview lessons ..... v3.247 is_preview; only previews are public (courseController getPublic)
//   two delivery modes ....... v3.247: 'watch' (in-app player) | 'online' (Drive folder shared to buyer's Google email)
//   price, free, compare-at .. v3.214 price >= 0; v3.248 compare_at_price shown only when above price
//   promo codes .............. coupons flag ON live (2026-12-22); host bears the discount
//   buyer sign-in ............ CourseCheckout.jsx: details, 6-digit code by WhatsApp or email, then Razorpay
//   no Platform Fee .......... courseController createOrder: buyer pays price minus promo
//   commission ............... plans.js goods rate, all-in (v3.252)
//   access ................... no expiry column; a full refund ends access; sold courses cannot be deleted
//   reviews .................. v3.270, review_submission flag ON live
//   KYC for paid sales ....... payoutEligibility.js (PAN, plus GSTIN if registered); free courses need none
//   refunds .................. Refund.jsx: case by case
// NOT claimed: progress tracking, certificates, DRM or download blocking, drip or
// cohort scheduling, live classes. None exist.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight, Check, CheckCircle2, Clock, Eye, FolderOpen, Gift, IndianRupee, Link2,
  Lock, MessageSquareText, PlayCircle, QrCode, ShieldCheck, Smartphone, Star, Tag, X,
} from 'lucide-react';
import Reveal from '../../components/home/Reveal';
import Seo from '../../components/common/Seo';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, professionGraphJsonLd } from '../../utils/seo';
import { FREE_PLAN, PREMIUM_PLAN, STARTER_GOODS_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT } from '../../data/plans';
import { FaqSection, FinalCta, PlanKeep, PrimaryCta, QuoteGrid, glass, inr } from './goodsFeatureKit';

const SAMPLE_PRICE = 1999;
const SAMPLE_COMPARE = 2999;

const CHIPS = [
  { icon: PlayCircle, label: 'Lessons from YouTube, Vimeo or Drive' },
  { icon: Eye, label: 'Free preview lessons' },
  { icon: IndianRupee, label: 'UPI and card checkout' },
  { icon: Gift, label: 'Free courses allowed' },
  { icon: Tag, label: 'Original price and promo codes' },
  { icon: Star, label: 'Reviews from enrolled buyers' },
];

const STEPS = [
  { title: 'Add your lessons', desc: 'Paste a YouTube, Vimeo or Google Drive link for each lesson, with a title and its length in minutes. Mark any lesson as a free preview.' },
  { title: 'Fill in the course page', desc: 'Price (or ₹0), an optional original price, an overview, what learners will achieve, who it is for and up to 15 FAQs. Then switch it on.' },
  { title: 'Learners sign in and pay', desc: 'They confirm a 6-digit code sent by WhatsApp or email, then pay by UPI or card through Razorpay. No separate app.' },
  { title: 'They start watching', desc: 'Every lesson unlocks on your course page straight away, and the course stays in their My courses list.' },
];

const CAPS = [
  { icon: Lock, title: 'Lessons stay hidden until purchase', body: 'Visitors see the course page and your free previews. The other lesson links are only sent to people who enrolled.' },
  { icon: Eye, title: 'Free previews that sell', body: 'Tick Free preview on any lesson and anyone can watch it on the course page before they decide.' },
  { icon: Tag, title: 'Original price and promo codes', body: 'Show a struck-through original price when your price is lower, and hand out promo codes for a launch or a cohort of students.' },
  { icon: Star, title: 'Reviews from real learners', body: 'Only people who enrolled can review a course, one review each, and the newest show on its page.' },
  { icon: Gift, title: 'Free courses, same page', body: 'Set the price to ₹0 for a mini course or a lead magnet. Learners sign in and enrol with no payment, and you need no KYC for it.' },
  { icon: ShieldCheck, title: 'Buyers keep their access', body: 'There is no expiry on a course. Once someone has paid, the course cannot be deleted; you hide it instead and they keep watching.' },
];

const FAQ = [
  { q: 'Where are my course videos hosted?', a: 'Wherever you already keep them. Each lesson is a link to a YouTube, Vimeo or Google Drive video, played inside your course page. Meeticulous does not store the video files, so there is no upload size limit to worry about. Use unlisted or private-link videos so they do not show up elsewhere.' },
  { q: 'Can I sell a course as a Google Drive folder instead?', a: 'Yes. Choose Online access (Google Drive) and add one folder link. After someone enrols, you share the folder with the Google email they gave at checkout.' },
  { q: 'How do learners buy?', a: 'They open your course page, sign in with a 6-digit code sent by WhatsApp or email, and pay by UPI or card through Razorpay. Free courses skip the payment step.' },
  { q: 'What does the learner pay?', a: 'Exactly your price, or less with a promo code. Courses carry no Platform Fee.' },
  { q: 'How much commission do you take?', a: `${STARTER_GOODS_COMMISSION_PCT}% on ${FREE_PLAN.name} and ${PRO_GOODS_COMMISSION_PCT}% on ${PREMIUM_PLAN.name}, everything included. The gateway fee and TDS/TCS are included in the commission, so you keep exactly ${100 - STARTER_GOODS_COMMISSION_PCT}% or ${100 - PRO_GOODS_COMMISSION_PCT}% of what the learner pays.` },
  { q: 'Do I need a paid plan or KYC?', a: `Courses are on both plans, with no limit on how many you create. To sell a paid course you need approved KYC (PAN, plus your GSTIN if you are GST registered). Free courses work without it.` },
  { q: 'When do I get paid?', a: 'Each sale is held for 7 days after the learner pays, then sent to your bank automatically. Your KYC needs to be approved and your payout account active first.' },
  { q: 'How long do learners keep access?', a: 'There is no expiry. Access ends only if a purchase is fully refunded. A course that has sold cannot be deleted; hide it instead and existing learners keep watching.' },
  { q: 'Is there progress tracking or a certificate?', a: 'Not yet. Learners see the lesson list with each lesson’s length and watch at their own pace, but Meeticulous does not track completion or issue certificates.' },
  { q: 'Can a learner get a refund?', a: 'Course refunds are reviewed case by case, as set out in our refund policy. A full refund removes access to the course.' },
];

/* Hero demo: a course page. Free preview plays; enrolling unlocks the rest. */
const LESSONS = [
  { title: 'Welcome and how this course works', min: 6, preview: true },
  { title: 'Pricing your first offer', min: 18 },
  { title: 'Writing a page that sells', min: 22 },
  { title: 'Your first ten clients', min: 25 },
];

function CourseDemo() {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState('page'); // page → checkout → enrolled
  const [playing, setPlaying] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduce || paused) return undefined;
    const id = setInterval(() => setStage((s) => (s === 'page' ? 'checkout' : s === 'checkout' ? 'enrolled' : 'page')), 3200);
    return () => clearInterval(id);
  }, [reduce, paused]);

  const go = (s) => { setPaused(true); setStage(s); };
  const enrolled = stage === 'enrolled';
  const fade = reduce ? {} : { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -6 }, transition: { duration: 0.22, ease: [0.23, 1, 0.32, 1] } };
  const total = LESSONS.reduce((a, l) => a + l.min, 0);

  return (
    <div className="mx-auto w-full max-w-[26rem]">
      <div className={`overflow-hidden rounded-xl ${glass}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <span className="font-display text-sm font-bold text-white">Freelance pricing, start to finish</span>
          <span className="text-[11px] text-white/75">{LESSONS.length} lessons · {total} min</span>
        </div>
        <div className="flex aspect-video items-center justify-center bg-maroon-900/60" aria-hidden>
          <div className="text-center">
            <PlayCircle size={40} className="mx-auto text-pink-300" />
            <p className="mt-2 text-xs text-white/80">{LESSONS[playing].title}</p>
          </div>
        </div>
        <ol className="divide-y divide-white/10" aria-label="Lessons">
          {LESSONS.map((l, i) => {
            const open = enrolled || l.preview;
            return (
              <li key={l.title}>
                <button type="button" disabled={!open} onClick={() => { setPaused(true); setPlaying(i); }}
                  className={`flex w-full items-center gap-3 px-5 py-2.5 text-left text-[13px] transition-colors ${playing === i ? 'bg-white/10' : ''} disabled:cursor-not-allowed`}>
                  {open ? <PlayCircle size={15} className="shrink-0 text-pink-300" aria-hidden /> : <Lock size={15} className="shrink-0 text-white/70" aria-hidden />}
                  <span className={`flex-1 ${open ? 'text-white' : 'text-white/70'}`}>{l.title}</span>
                  {l.preview && !enrolled && <span className="rounded-full bg-pink-300/20 px-2 py-0.5 text-[10px] font-semibold text-pink-200">Preview</span>}
                  <span className="text-[11px] tabular-nums text-white/70">{l.min} min</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="min-h-[7.5rem] border-t border-white/10 px-5 py-4" aria-live="polite">
          <AnimatePresence mode="wait" initial={false}>
            {stage === 'page' && (
              <motion.div key="page" {...fade}>
                <div className="flex items-baseline gap-2">
                  <span className="font-display text-2xl font-extrabold text-white">{inr(SAMPLE_PRICE)}</span>
                  <span className="text-sm text-white/70 line-through">{inr(SAMPLE_COMPARE)}</span>
                </div>
                <button type="button" onClick={() => go('checkout')} className="mt-3 w-full rounded-full bg-pink-300 py-2.5 text-sm font-semibold text-maroon-900 transition-transform active:scale-[0.97]">
                  Enrol for {inr(SAMPLE_PRICE)}
                </button>
              </motion.div>
            )}
            {stage === 'checkout' && (
              <motion.div key="checkout" {...fade}>
                <div className="flex items-center gap-1.5 text-[12px] text-white/80"><Smartphone size={13} aria-hidden /> Signed in with a 6-digit code</div>
                <dl className="mt-2 flex justify-between font-display text-[15px] font-bold text-white"><dt>Total</dt><dd className="tabular-nums">{inr(SAMPLE_PRICE)}</dd></dl>
                <button type="button" onClick={() => go('enrolled')} className="mt-3 w-full rounded-full bg-pink-300 py-2.5 text-sm font-semibold text-maroon-900 transition-transform active:scale-[0.97]">
                  Pay by UPI or card
                </button>
              </motion.div>
            )}
            {enrolled && (
              <motion.div key="enrolled" {...fade} className="flex items-center gap-3">
                <CheckCircle2 size={32} className="shrink-0 text-pink-300" aria-hidden />
                <div>
                  <div className="font-display text-base font-extrabold text-white">You&rsquo;re enrolled.</div>
                  <button type="button" onClick={() => go('page')} className="text-[12px] font-semibold text-pink-200 underline underline-offset-4">Back to the course page</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <p className="mt-3 text-center text-[11px] text-white/70">Illustration with a sample course</p>
    </div>
  );
}

/* Delivery modes: the two ways a course can reach learners. */
const MODES = {
  watch: {
    label: 'Watch on Meeticulous',
    icon: PlayCircle,
    points: ['One video link per lesson: YouTube, Vimeo or Google Drive', 'Lessons play on your course page in the order you set', 'Mark any lesson as a free preview'],
  },
  online: {
    label: 'Online access (Google Drive)',
    icon: FolderOpen,
    points: ['One Google Drive folder link for the whole course', 'Checkout asks for the learner’s Google email', 'You share the folder with that email after they enrol'],
  },
};

function DeliveryModes() {
  const [mode, setMode] = useState('watch');
  const m = MODES[mode];
  return (
    <div className="mt-12">
      <div role="group" aria-label="Delivery mode" className="mx-auto flex w-fit gap-1 rounded-full border border-maroon-100 bg-white p-1">
        {Object.entries(MODES).map(([k, v]) => (
          <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${mode === k ? 'bg-maroon text-white' : 'text-ink/75'}`}>
            {v.label}
          </button>
        ))}
      </div>
      <div className="mx-auto mt-8 max-w-xl rounded-xl border border-maroon-100 bg-white p-7" aria-live="polite">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-md bg-blush text-maroon"><m.icon size={19} aria-hidden /></span>
          <h3 className="font-display text-lg font-bold text-ink">{m.label}</h3>
        </div>
        <ul className="mt-5 space-y-3">
          {m.points.map((p) => (
            <li key={p} className="flex items-start gap-2.5 text-[15px] text-ink"><Check size={16} className="mt-0.5 shrink-0 text-maroon" aria-hidden />{p}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function CoursesFeature() {
  const canonical = `${SITE_URL}/features/courses`;
  const seo = {
    title: 'Sell Online Courses in India | Meeticulous',
    description: 'Sell video courses from your booking page. Lessons from YouTube, Vimeo or Drive, free previews, UPI checkout and no Platform Fee for learners.',
  };
  const jsonLd = professionGraphJsonLd({
    canonical,
    name: seo.title,
    description: seo.description,
    breadcrumbName: 'Courses',
    serviceType: 'Selling video courses online',
    image: ogCard('features-courses'),
    steps: STEPS,
    faqs: FAQ,
    appOffers: [
      { price: 0, name: `${FREE_PLAN.name} plan` },
      { price: PREMIUM_PLAN.yearly, name: `${PREMIUM_PLAN.name} plan (yearly)` },
    ],
  });

  return (
    <div className="feature-page-dark overflow-x-clip bg-maroon-800 text-white">
      <Seo title={seo.title} description={seo.description} canonical={canonical}
        robots="index, follow, max-image-preview:large, max-snippet:-1" siteName="Meeticulous" locale="en_IN"
        ogTitle="Sell your course where clients already book you." ogDescription={seo.description}
        image={ogCard('features-courses')} jsonLd={jsonLd} />

      {/* 1 · HERO + course page demo */}
      <section className="bg-maroon-dark px-5 pb-16 pt-8 sm:px-8 lg:flex lg:min-h-[calc(100svh-57px)] lg:flex-col lg:justify-center lg:pb-24">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <nav aria-label="Breadcrumb" className="text-xs text-white/75">
              <Link to="/" className="text-white/75 hover:text-white hover:no-underline">Home</Link>
              <span aria-hidden className="mx-2">/</span><Link to="/features" className="text-inherit hover:no-underline hover:opacity-80">Features</Link>
              <span aria-hidden className="mx-2">/</span><span aria-current="page" className="text-white">Courses</span>
            </nav>
            <Reveal as="h1" instant className="mt-4 font-display text-[clamp(2.1rem,3.7vw,3.2rem)] font-extrabold leading-[1] tracking-[-0.035em] text-white">
              Sell online courses <span className="text-pink-300">from the page clients already book.</span>
            </Reveal>
            <Reveal as="p" instant delay={0.05} className="mt-4 max-w-xl text-base leading-relaxed text-white/80 lg:text-[17px]">
              Turn what you teach in sessions into a video course. Lessons come from YouTube, Vimeo or Drive, learners pay by UPI or card, and they start watching straight away.
            </Reveal>
            <Reveal instant delay={0.1} className="mt-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
              <PrimaryCta onBrand>Start free <ArrowRight size={16} aria-hidden /></PrimaryCta>
              <a href="#plans" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:no-underline">See what each plan keeps <ArrowRight size={15} aria-hidden /></a>
            </Reveal>
          </div>
          <Reveal instant delay={0.12}><CourseDemo /></Reveal>
        </div>
      </section>

      {/* 2 · FACT CHIPS */}
      <section className="border-y border-white/10 bg-maroon-800 px-5 py-8 sm:px-8">
        <ul className="mx-auto flex max-w-6xl flex-wrap justify-center gap-2.5">
          {CHIPS.map((c) => (
            <li key={c.label} className={`flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-white/90 ${glass}`}>
              <c.icon size={14} className="text-pink-300" aria-hidden /> {c.label}
            </li>
          ))}
        </ul>
      </section>

      {/* 3 · WITHOUT vs WITH */}
      <section className="bg-cream px-5 py-20 text-ink sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="font-display text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-ink">
            A playlist and a payment screenshot <span className="text-maroon">is not a course.</span>
          </Reveal>
          <Reveal as="p" delay={0.05} className="mt-5 max-w-2xl text-base leading-relaxed text-ink/75">
            Selling recordings over DMs means checking payments and sharing links one learner at a time. Here is the same sale, both ways.
          </Reveal>
          <div className="mt-14 grid gap-5 md:grid-cols-2">
            <Reveal className="rounded-xl border border-maroon-100 bg-white p-6 sm:p-7">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-faint"><QrCode size={14} aria-hidden /> A playlist + a UPI QR</div>
              <div className="mt-5 space-y-2.5 rounded-xl bg-cream p-4 text-[13px]" aria-hidden>
                <p className="ml-auto w-fit max-w-[80%] rounded-md bg-blush px-3 py-2 text-ink">Paid ₹1,999, sending the screenshot</p>
                <p className="w-fit max-w-[80%] rounded-md border border-maroon-100 bg-white px-3 py-2 text-ink/75">Thanks! Here is the link</p>
                <p className="flex w-fit max-w-[85%] items-center gap-1.5 rounded-md border border-maroon-100 bg-white px-3 py-2 text-ink/75"><Link2 size={13} /> youtube.com/playlist?… unlisted</p>
              </div>
              <ul className="mt-6 space-y-3">
                {['You match each payment to a learner by hand', 'Anyone with the playlist link can watch without paying', 'No course page to show what is inside before they pay'].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] text-ink/75"><X size={16} className="mt-0.5 shrink-0" aria-hidden /><span><span className="sr-only">Without: </span>{t}</span></li>
                ))}
              </ul>
            </Reveal>
            <Reveal delay={0.06} className="rounded-xl border-2 border-maroon bg-white p-6 sm:p-7">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-maroon"><PlayCircle size={14} aria-hidden /> A course page with checkout</div>
              <div className="mt-5 overflow-hidden rounded-md border border-maroon-100" aria-hidden>
                <div className="flex h-20 items-center justify-center bg-maroon-dark"><PlayCircle size={26} className="text-pink-300" /></div>
                <div className="p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-faint">4 lessons · 71 min</div>
                  <div className="font-display text-[15px] font-bold">Freelance pricing, start to finish</div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-display text-lg font-extrabold text-maroon">₹1,999 <span className="text-sm font-normal text-faint line-through">₹2,999</span></span>
                    <span className="rounded-full bg-maroon px-3.5 py-1.5 text-xs font-semibold text-white">Enrol</span>
                  </div>
                </div>
              </div>
              <ul className="mt-6 space-y-3">
                {['Learners pay at a Razorpay checkout, no screenshots', 'Paid lessons unlock only for people who enrolled', 'Free previews show what they are buying'].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-[15px] font-medium text-ink"><Check size={16} className="mt-0.5 shrink-0 text-maroon" aria-hidden /><span><span className="sr-only">With Meeticulous: </span>{t}</span></li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 4 · HOW IT WORKS */}
      <section className="bg-maroon-800 px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="font-display text-[clamp(1.7rem,3vw,2.5rem)] font-extrabold leading-[1.1] tracking-tight text-white">
            Record once. <span className="text-pink-300">Teach every learner who enrols.</span>
          </Reveal>
          <ol className="mt-16 grid gap-10 md:grid-cols-4 md:gap-6">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 0.06} className="flex gap-5 md:block">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-pink-300 font-display text-lg font-extrabold text-maroon-900">{i + 1}</span>
                <div className="md:mt-6">
                  <h3 className="font-display text-lg font-bold text-white">{s.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-white/80">{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* 5 · CAPABILITIES */}
      <section className="bg-maroon-dark px-5 py-20 sm:px-8 lg:py-28">
        <div className="mx-auto max-w-6xl">
          <Reveal as="h2" className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">
            A course shop, <span className="text-pink-300">built into your page.</span>
          </Reveal>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {CAPS.map((c, i) => (
              <Reveal key={c.title} delay={(i % 3) * 0.05} className={`rounded-xl p-7 ${glass}`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-pink-300/20 text-pink-300"><c.icon size={19} aria-hidden /></span>
                <h3 className="mt-4 font-display text-lg font-bold leading-tight text-white">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">{c.body}</p>
              </Reveal>
            ))}
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[[Clock, 'Lengths shown up front', 'Each lesson carries its length, and the course page adds them up for learners.'],
              [MessageSquareText, 'A page that answers questions', 'Overview, outcomes, what is included, who it is for, prerequisites and up to 15 FAQs.'],
              [IndianRupee, 'On every plan', `Courses are on ${FREE_PLAN.name} and ${PREMIUM_PLAN.name}, with no limit on how many you create.`]].map(([Icon, t, b]) => (
              <div key={t} className="flex items-start gap-3.5 rounded-xl border border-white/10 p-6">
                <Icon size={18} className="mt-0.5 shrink-0 text-pink-300" aria-hidden />
                <div><h3 className="font-display text-base font-bold text-white">{t}</h3><p className="mt-1 text-sm leading-relaxed text-white/80">{b}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 · DELIVERY MODES */}
      <section className="bg-blush px-5 py-20 text-ink sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl text-center">
          <Reveal as="h2" className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
            Two ways to deliver <span className="text-maroon">the same course.</span>
          </Reveal>
          <Reveal as="p" delay={0.05} className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink/75">
            Play lessons on your course page, or hand over a Google Drive folder. Pick one per course.
          </Reveal>
        </div>
        <DeliveryModes />
      </section>

      {/* 7 · PLAN MATHS */}
      <section id="plans" className="scroll-mt-20 bg-cream px-5 py-20 text-ink sm:px-8 lg:py-28">
        <div className="mx-auto max-w-4xl">
          <div className="text-center">
            <Reveal as="h2" className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
              Same course on both plans. <span className="text-maroon">Keep more on {PREMIUM_PLAN.name}.</span>
            </Reveal>
            <Reveal as="p" delay={0.05} className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink/75">
              Pick how many learners enrol in a month and see what each plan keeps.
            </Reveal>
          </div>
          <PlanKeep unitPrice={SAMPLE_PRICE} unitLabel="enrolments" countLabel="Enrolments this month" />
        </div>
      </section>

      {/* 8 · TESTIMONIALS */}
      <QuoteGrid names={['Sangharata Somkuvar', 'Tushar Malvi', 'Happy Singh']}
        heading={<>From hosts already <span className="text-pink-300">booked through Meeticulous.</span></>} />

      <PageByline />
      <PageGuides />

      {/* 9 · FAQ */}
      <FaqSection heading={<>Course questions, <span className="text-pink-300">answered.</span></>} items={FAQ} />

      <FinalCta
        title="Your next course, on your own page."
        body="Start free, add a few lessons and switch the course on when it is ready."
        related={[['/features/memberships', 'Memberships'], ['/features/digital-products', 'Digital products'], ['/help/docs/selling-video-courses', 'Selling video courses (help)']]}
      />
    </div>
  );
}
