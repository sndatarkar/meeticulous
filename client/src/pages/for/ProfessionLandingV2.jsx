// ProfessionLandingV2 — v2 /for/:profession marketing template.
//
// Section order (same as the bespoke /for pages): hero with a product mock →
// services ("what you get" + host-signup CTA) → 3-step flow → integrations →
// real impact (stat counters) → testimonials → before/after → pricing → about
// → guides → two-column FAQ → footer.
//
// Each page carries its OWN `design` block (palette + heroVariant + texture) in
// professionLandingV2Data.js, applied here as CSS custom properties, so pages
// look genuinely different — not just a recoloured accent.
//
// Reuses the v1 infra: Seo, the JSON-LD graph (SoftwareApplication + Service +
// FAQPage + BreadcrumbList), the plan/fee hooks, Reveal and useLenis. Marketing
// only — every CTA hands off to the real host signup funnel.

import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import Reveal from '../../components/home/Reveal';
import {
  ArrowRight, Check, X, Plus,
  CalendarCheck, Wallet, DoorOpen, BellRing, CalendarClock,
  FileCheck, Star as StarIcon, Compass,
} from 'lucide-react';
import useLenis from '../../hooks/useLenis';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import PageGuides from '../../components/common/PageGuides';
import PageByline from '../../components/common/PageByline';
import { SITE_URL, faqJsonLd } from '../../utils/seo';
import { FREE_PLAN, PAID_PLANS } from '../../data/plans';
import useFeeOnly from '../../hooks/useFeeOnly';
import { getV2Landing } from './professionLandingV2Data';
import StudioSections from './photoStudioSkin';
import CoworkingSections, { FloorPlanMock } from './coworkingSkin';
import ConferenceSections, { SeatingChartMock } from './conferenceSkin';
import DrivingSections, { LessonRouteMock } from './drivingSkin';
import FreelanceSections, { BookingAppMock } from './freelanceSkin';
import MusicSections, { SetlistMock } from './musicSkin';
import LanguageSections, { PhrasebookMock } from './languageSkin';
import EducatorSections, { TimetableMock } from './educatorSkin';
import CreatorSections, { CreatorProfileMock } from './creatorSkin';
import CoachSections, { GoalTrackerMock } from './coachSkin';
import FitnessSections, { WorkoutMock, RUBBER_FLOOR } from './fitnessSkin';
import YogaSections, { SunriseMock } from './yogaSkin';
import TherapistSections, { QuietRoomMock } from './therapistSkin';
import TutorSections, { BlackboardMock } from './tutorSkin';
import PhotographerSections from './photographerSkin';
import EventSections, { InvitationMock } from './eventSkin';
import AgencySections, { StudioBoardMock } from './agencySkin';
import { V2Integrations, V2Pricing, V2About } from './v2Sections';
import ForFaqIntro from '../../components/common/ForFaqIntro';
import { pickTestimonials } from '../../data/testimonials';
import './forTheme.css';

const ROUTE_START = '/become-a-host';
const ROUTE_DEMO = '/team/book-a-demo-for-meeticulous';
const GET_ICONS = [Wallet, CalendarClock, DoorOpen, BellRing, CalendarCheck, FileCheck, StarIcon, Compass];

/* ── Two-column FAQ accordion (single open) — same layout as the dedicated /for pages ── */
function FaqAccordion({ faq }) {
  const [open, setOpen] = useState(-1);
  const renderItem = (f, i) => {
    const isOpen = open === i;
    return (
      <div key={f.q} className="overflow-hidden rounded-[16px] border bg-white transition-colors" style={{ borderColor: isOpen ? 'var(--v2-accent)' : 'rgba(0,0,0,0.08)' }}>
        <button
          type="button"
          onClick={() => setOpen(isOpen ? -1 : i)}
          aria-expanded={isOpen}
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left font-heading text-[15px] font-bold text-[color:var(--v2-ink)]"
        >
          {f.q}
          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full transition-transform duration-300" style={{ background: 'var(--v2-wash)', color: 'var(--v2-accent-ink)', transform: isOpen ? 'rotate(45deg)' : 'none' }}>
            <Plus size={15} />
          </span>
        </button>
        <AnimatePresence initial={false}>
          {isOpen && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
              <p className="px-5 pb-4 text-[14.5px] leading-relaxed text-black/60">{f.a}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };
  return (
    <div className="space-y-3">{faq.map((f, i) => renderItem(f, i))}</div>
  );
}

/* ── Count-up number, triggered when scrolled into view ──
 * Renders the FINAL value until the count-up actually starts, so the prerendered
 * HTML (and any no-JS crawler) reads the real stat ("24/7"), never "0/7" or "~₹0/day".
 * The prerender's headless browser (navigator.webdriver) never animates, so a
 * snapshot can't catch a mid-count value either. */
export function Counter({ to, prefix = '', suffix = '', duration = 1400 }) {
  const ref = useRef(null);
  const [v, setV] = useState(to);
  const decimals = (String(to).split('.')[1] || '').length; // ₹3.28 counts in paise, 24/7 in whole numbers
  useEffect(() => {
    const el = ref.current;
    setV(to);
    if (!el) return undefined;
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || to === 0 || navigator.webdriver || typeof IntersectionObserver === 'undefined') return undefined;
    let raf;
    let started = false;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && !started) {
          started = true;
          const t0 = performance.now();
          const tick = (now) => {
            const p = Math.min(1, (now - t0) / duration);
            setV(Number((to * (1 - Math.pow(1 - p, 3))).toFixed(decimals)));
            if (p < 1) raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        }
      });
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); if (raf) cancelAnimationFrame(raf); };
  }, [to, duration, decimals]);
  return <span ref={ref}>{prefix}{v}{suffix}</span>;
}

/* ── Themed product mock — a booking page for this profession ── */
function BookingMock({ mock }) {
  const [active, setActive] = useState(0);
  if (!mock) return null;
  return (
    <div className="mx-auto w-full max-w-md rounded-[20px] border border-black/10 bg-white shadow-[0_30px_70px_-30px_rgba(23,21,58,0.45)]">
      {/* browser chrome */}
      <div className="flex items-center gap-1.5 border-b border-black/5 px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-black/10" />
        <span className="h-2.5 w-2.5 rounded-full bg-black/10" />
        <span className="h-2.5 w-2.5 rounded-full bg-black/10" />
        <span className="ml-3 truncate text-[11px] text-black/60">meeticulous.com/{mock.brand ? mock.brand.toLowerCase().replace(/\s+/g, '') : 'book'}</span>
      </div>
      <div className="p-5">
        <div className="flex items-center gap-3">
          <span className="h-11 w-11 flex-shrink-0 rounded-[16px]" style={{ background: 'linear-gradient(135deg, var(--v2-accent), var(--v2-accent-ink))' }} />
          <div className="min-w-0">
            <div className="truncate text-[15px] font-bold text-[color:var(--v2-ink)]">{mock.brand}</div>
            <div className="truncate text-[12px] text-black/60">{mock.tag}</div>
          </div>
        </div>
        <div className="mt-4 text-[10px] font-bold uppercase tracking-[0.12em] text-black/60">Choose a service</div>
        <div className="mt-2 space-y-2">
          {mock.services.map((s, i) => (
            <button
              type="button"
              key={s.name}
              onClick={() => setActive(i)}
              className="flex w-full items-center justify-between gap-2 rounded-[16px] border px-3 py-2.5 text-left transition-colors"
              style={active === i
                ? { borderColor: 'var(--v2-accent)', background: 'var(--v2-wash)' }
                : { borderColor: 'rgba(0,0,0,0.08)', background: 'transparent' }}
            >
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold text-[color:var(--v2-ink)]">{s.name}</span>
                <span className="block truncate text-[11px] text-black/60">{s.meta}</span>
              </span>
              <span className="whitespace-nowrap text-[14px] font-extrabold text-[color:var(--v2-ink)]">{s.price}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-center gap-2 rounded-[16px] py-3 text-[13px] font-semibold text-white" style={{ background: 'var(--v2-accent-cta)' }}>
          Confirm &amp; pay <ArrowRight size={15} />
        </div>
      </div>
    </div>
  );
}

/* ── Hero copy block — alignment adapts to the hero variant ── */
function HeroCopy({ hero, centered = false, lift = true, dark = false }) {
  return (
    <div className={centered ? 'text-center' : 'text-center lg:text-left'}>
      {hero.eyebrow && <Reveal as="p" className="font-heading text-xs font-bold uppercase tracking-[0.18em]" style={{ color: 'var(--v2-accent-ink)' }}>{hero.eyebrow}</Reveal>}
      <Reveal instant as="h1" delay={0.05} className="mt-4 font-heading text-[clamp(1.75rem,4.2vw,3rem)] font-extrabold leading-[1.08] tracking-[-0.02em]">
        {hero.headline}{' '}<span style={{ color: dark ? 'var(--v2-accent)' : 'var(--v2-heading-accent)' }}>{hero.headlineAccent}</span>{hero.headlineTail ? ` ${hero.headlineTail}` : ''}
      </Reveal>
      <Reveal as="p" delay={0.12} style={hero.narrowText ? { maxWidth: '30rem' } : undefined} className={`mt-5 max-w-xl text-[15.5px] leading-relaxed ${dark ? 'text-white/80' : 'text-black/60'} sm:text-base ${centered ? 'mx-auto' : 'mx-auto lg:mx-0'}`}>{hero.subline}</Reveal>
      <Reveal delay={0.18} className={`mt-8 flex flex-col items-center gap-3 sm:flex-row ${centered ? 'justify-center' : 'lg:justify-start'}`}>
        <Link to={ROUTE_START} className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-7 py-3.5 text-sm font-semibold text-white shadow-lg hover:no-underline sm:w-auto ${dark ? 'sm:flex-shrink-0 sm:whitespace-nowrap' : ''} ${lift ? 'transition-transform hover:-translate-y-0.5' : ''}`} style={{ background: 'var(--v2-accent-cta)' }}>
          {hero.ctaText} <ArrowRight size={16} />
        </Link>
        <Link to={ROUTE_DEMO} className={`group inline-flex items-center gap-1.5 text-sm font-semibold transition-opacity hover:no-underline hover:opacity-80 sm:ml-1 ${dark ? 'text-white' : 'text-[color:var(--v2-ink)]'}`}>
          Book A Demo <ArrowRight size={15} />
        </Link>
      </Reveal>
      {hero.microcopy && (
        <Reveal delay={0.21} className={`mt-6 hidden flex-wrap items-center gap-x-5 gap-y-2 lg:flex ${centered ? 'justify-center' : ''}`}>
          {hero.microcopy.split(' · ').map((t) => (
            <span key={t} className={`flex items-center gap-1.5 text-[13px] font-medium ${dark ? 'text-white/80' : 'text-black/60'}`}><Check size={14} style={{ color: 'var(--v2-accent)' }} />{t}</span>
          ))}
        </Reveal>
      )}
      {hero.audiences && (
        <Reveal delay={0.24} className={`mt-6 flex flex-wrap gap-2 ${centered ? 'justify-center' : 'justify-center lg:justify-start'}`}>
          {hero.audiences.map((a) => (
            <span key={a} className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold" style={dark ? { borderColor: 'color-mix(in srgb, var(--mt-white) 28%, transparent)', color: 'var(--mt-white)' } : { borderColor: 'var(--v2-wash)', background: 'var(--mt-white)', color: 'var(--v2-accent-ink)' }}>{a}</span>
          ))}
        </Reveal>
      )}
    </div>
  );
}

/* ForHeroFit (components/common) shrinks a /for hero with CSS `zoom` so it fits
   one screen. Zoom also scales the hero's 80vw max-width, leaving it narrower
   than the sections below — so track the zoom and divide it back out. */
function useHeroZoom(ref) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = () => setZoom(parseFloat(el.style.zoom) || 1);
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ['style'] });
    return () => mo.disconnect();
  }, [ref]);
  return zoom;
}

export default function ProfessionLandingV2() {
  useLenis();
  const heroGridRef = useRef(null);
  const heroZoom = useHeroZoom(heroGridRef);
  const { profession } = useParams();
  const data = getV2Landing(profession);
  const feeOnly = useFeeOnly();
  if (!data) return null; // dispatcher only sends real v2 slugs here

  const { design, seo, hero, stats, flow, whatYouGet, beforeAfter, testimonials, faq, madeFor, label } = data;
  // Real, consented hosts only (data/testimonials.js); invented per-profession quotes removed 2026-12-10.
  const shownTestimonials = testimonials?.length ? testimonials : pickTestimonials(data.testimonialRoles || [], 3);
  const canonical = `${SITE_URL}/for/${data.slug}`;

  const styleVars = {
    '--v2-ink': design.ink,
    '--v2-accent': design.accent,
    '--v2-accent-ink': design.accentInk,
    // Accent words inside headings; a page can pin them to its ink (headingAccent).
    '--v2-heading-accent': design.headingAccent || design.accentInk,
    '--v2-accent-cta': design.accentCta,
    '--v2-wash': design.wash,
    '--v2-dark': design.surfaceDark,
    '--v2-canvas': design.canvas,
    '--v2-footer-accent': design.footerAccent, // optional: accent that reads on the dark footer
  };
  const texture = {
    grid: 'linear-gradient(var(--v2-wash) 1px, transparent 1px), linear-gradient(90deg, var(--v2-wash) 1px, transparent 1px)',
    dots: 'radial-gradient(var(--v2-wash) 1.4px, transparent 1.4px)',
    lines: 'repeating-linear-gradient(135deg, var(--v2-wash) 0 1px, transparent 1px 14px)',
    none: 'none',
  }[design.texture || 'none'];
  const textureSize = design.texture === 'grid' ? '26px 26px' : design.texture === 'dots' ? '22px 22px' : 'auto';
  const heroVariant = design.heroVariant || 'split';
  // Page skins (design.skin) swap the body sections for a bespoke design; skinned
  // pages have no hover lift anywhere. All skins except studio also swap the hero card.
  const Skin = { studio: StudioSections, coworking: CoworkingSections, conference: ConferenceSections, driving: DrivingSections, freelance: FreelanceSections, language: LanguageSections, music: MusicSections, educator: EducatorSections, creator: CreatorSections, coach: CoachSections, fitness: FitnessSections, yoga: YogaSections, therapist: TherapistSections, tutor: TutorSections, photographer: PhotographerSections, event: EventSections, agency: AgencySections }[design.skin] || null;
  const skinned = !!Skin;
  const HeroMock = { coworking: FloorPlanMock, conference: SeatingChartMock, driving: LessonRouteMock, freelance: BookingAppMock, language: PhrasebookMock, music: SetlistMock, educator: TimetableMock, creator: CreatorProfileMock, coach: GoalTrackerMock, fitness: WorkoutMock, yoga: SunriseMock, therapist: QuietRoomMock, tutor: BlackboardMock, event: InvitationMock, agency: StudioBoardMock }[design.skin] || BookingMock;
  // Long headlines (conference, language): give the copy more room so the hero isn't shrunk to fit.
  const heroCols = ['conference', 'language'].includes(design.skin) ? 'lg:grid-cols-[1.3fr_0.9fr]' : 'lg:grid-cols-[1.05fr_0.95fr]';
  // Section width — design.wideLayout uses max-w-7xl + the homepage's `home-wide` (80vw on lg+).
  const wrap = design.wideLayout ? 'max-w-7xl' : 'max-w-6xl';

  // ── JSON-LD graph — SEO + AEO + GEO (mirrors v1) ──────────────────────────
  const jsonLd = [
    {
      '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Meeticulous',
      applicationCategory: 'BusinessApplication', applicationSubCategory: 'Appointment Scheduling Software',
      operatingSystem: 'Web', url: canonical, description: seo.description,
      offers: feeOnly
        ? [{ '@type': 'Offer', price: String(PAID_PLANS[0].yearly), priceCurrency: 'INR', name: `${PAID_PLANS[0].name} plan (yearly)` }]
        : [
            { '@type': 'Offer', price: '0', priceCurrency: 'INR', name: `${FREE_PLAN.name} plan` },
            { '@type': 'Offer', price: String(PAID_PLANS[0].yearly), priceCurrency: 'INR', name: `${PAID_PLANS[0].name} plan (yearly)` },
          ],
    },
    {
      '@context': 'https://schema.org', '@type': 'Service',
      serviceType: `Appointment booking software for ${label.toLowerCase()}`,
      provider: { '@type': 'Organization', name: 'Meeticulous', url: SITE_URL },
      areaServed: 'IN', description: seo.description, url: canonical,
    },
    // FAQPage carries the founder byline (M-1); <PageByline /> shows it on the page.
    faqJsonLd({ faqs: faq, reviewedUrl: canonical }),
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: label, item: canonical },
      ],
    },
  ];

  return (
    <div className={`for-theme overflow-x-clip font-sans text-[color:var(--v2-ink)] ${design.wideLayout ? 'home-wide' : ''}`} style={{ ...styleVars, background: 'var(--v2-canvas)' }}>
      <Seo
        title={seo.title} description={seo.description} keywords={seo.keywords} canonical={canonical}
        robots="index, follow, max-image-preview:large, max-snippet:-1" siteName="Meeticulous" locale="en_IN"
        themeColor={design.ink} ogTitle={seo.ogTitle} ogDescription={seo.ogDescription} image={seo.ogImage || ogCard(`for-${data.slug}`)} jsonLd={jsonLd}
      />

      {/* ════════ HERO (light, textured; layout per design.heroVariant) ════════ */}
      {hero.image ? (
        /* Photo-led variant: full-width scene, text over the white area, fills the fold. */
        <section id="top" className="relative nav-bleed bg-white lg:flex lg:flex-col lg:min-h-[calc(100svh_-_var(--public-nav-h))]">
          <div className="relative lg:flex lg:flex-1 lg:flex-col">
            <img
              src={hero.image}
              alt={hero.imageAlt}
              className={`pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover ${hero.imagePosition || 'object-bottom'} lg:block`}
            />
            <div className="relative z-10 flex items-center px-5 sm:px-8 lg:flex-1 lg:py-6 lg:pl-[max(2rem,calc((100vw_-_80rem)/2))] lg:pr-8">
              <div className={`w-full py-14 sm:py-16 ${hero.copyWidth || 'lg:max-w-[42rem]'} lg:py-0`}><HeroCopy hero={hero} lift={false} /></div>
            </div>

          </div>
        </section>
      ) : (
      <section className={`relative overflow-hidden px-5 sm:px-8 ${design.heroDark ? 'text-white' : ''} ${design.heroFill ? 'for-hero-fill' : ''}`} style={design.heroDark && design.skin !== 'fitness' ? { backgroundImage: design.heroDark } : design.heroDark ? { backgroundImage: `${RUBBER_FLOOR.backgroundImage}, ${design.heroDark}`, backgroundSize: `${RUBBER_FLOOR.backgroundSize}, auto` } : hero.sideImage ? { backgroundColor: 'var(--mt-white)' } : { backgroundColor: 'var(--v2-canvas)', backgroundImage: texture, backgroundSize: textureSize }}>
        {hero.sideImage ? (
          /* Full-bleed photo covering the whole hero; text sits over the white left half. */
          <img
            src={hero.sideImage}
            alt={hero.imageAlt}
            className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full object-cover object-right-bottom lg:block"
          />
        ) : !design.heroDark && (
          <div className="pointer-events-none absolute inset-x-0 top-0 h-full" style={{ background: 'linear-gradient(180deg, transparent, var(--v2-canvas) 92%)' }} />
        )}
        {heroVariant === 'stage' ? (
          <div className="relative mx-auto max-w-4xl py-16 sm:py-20">
            <HeroCopy hero={hero} centered lift={!skinned} />
            <Reveal delay={0.12} className="mx-auto mt-12 max-w-lg"><HeroMock mock={hero.mock} /></Reveal>
          </div>
        ) : (
          <div
            ref={heroGridRef}
            className={`relative z-10 mx-auto grid ${wrap} w-full items-center gap-12 py-16 sm:py-20 ${hero.sideImage ? 'lg:py-32' : design.heroFill ? 'lg:py-10' : ''} ${heroCols}`}
            style={design.wideLayout && heroZoom < 1 ? { maxWidth: `calc(80vw / ${heroZoom})` } : undefined}
          >
            <div className={heroVariant === 'mirror' ? 'lg:order-2' : ''}><HeroCopy hero={hero} lift={!skinned} dark={!!design.heroDark} /></div>
            {hero.sideImage ? (
              <div aria-hidden className="hidden lg:block" />
            ) : (
              <Reveal delay={0.1} className={`hidden lg:block ${heroVariant === 'mirror' ? 'lg:order-1' : ''}`}><HeroMock mock={hero.mock} /></Reveal>
            )}
          </div>
        )}

      </section>
      )}

      {/* Body sections: a page skin (design.skin) or the shared template. */}
      {Skin ? (
        <Skin data={{ ...data, testimonials: shownTestimonials }} wrap={wrap} Counter={Counter} icons={{ get: GET_ICONS }} routeStart={ROUTE_START} />
      ) : (
        <>
          {/* ════════ SERVICES (what you get + host-signup CTA) ════════ */}
          <section className="px-5 py-20 sm:px-8 lg:py-24">
            <div className={`mx-auto ${wrap}`}>
              <div className="max-w-xl">
                {whatYouGet.eyebrow && <p className="font-heading text-xs font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--v2-accent-ink)' }}>{whatYouGet.eyebrow}</p>}
                <h2 className="mt-3 font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.01em]">{whatYouGet.title}</h2>
                <p className="mt-4 text-[15.5px] leading-relaxed text-black/60">{whatYouGet.lead}</p>
              </div>
              <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {whatYouGet.items.map((it, i) => {
                  const Icon = GET_ICONS[i % GET_ICONS.length];
                  return (
                    <Reveal key={it.title} delay={(i % 4) * 0.05} className="rounded-[14px] border border-black/5 bg-white p-5 shadow-[0_8px_30px_rgba(23,21,58,0.04)]">
                      <span className="flex h-10 w-10 items-center justify-center rounded-[11px]" style={{ background: 'var(--v2-wash)', color: 'var(--v2-accent-ink)' }}><Icon size={18} /></span>
                      <h3 className="mt-4 font-heading text-[15px] font-bold">{it.title}</h3>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-black/60">{it.desc}</p>
                    </Reveal>
                  );
                })}
              </div>
              {whatYouGet.addons && (
                <div className="mt-6 flex flex-wrap items-center gap-2.5">
                  <span className="text-[12px] font-bold uppercase tracking-[0.12em] text-black/60">Also available</span>
                  {whatYouGet.addons.map((a) => (
                    <span key={a} className="rounded-full border border-black/10 px-3 py-1.5 text-[12.5px] font-medium text-black/60">{a}</span>
                  ))}
                </div>
              )}
              <Reveal delay={0.1} className="mt-10">
                <Link to={ROUTE_START} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5 hover:no-underline" style={{ background: 'var(--v2-accent-cta)' }}>
                  List your services <ArrowRight size={16} />
                </Link>
              </Reveal>
            </div>
          </section>

          {/* ════════ FLOW — 3 steps (wash band) ════════ */}
          <section className="px-5 py-20 sm:px-8 lg:py-24" style={{ background: 'var(--v2-wash)' }}>
            <div className={`mx-auto ${wrap}`}>
              <div className="max-w-xl">
                {flow.eyebrow && <p className="font-heading text-xs font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--v2-accent-ink)' }}>{flow.eyebrow}</p>}
                <h2 className="mt-3 font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.01em]">{flow.title}</h2>
              </div>
              <div className="mt-12 grid gap-5 sm:grid-cols-3">
                {flow.steps.map((st, i) => (
                  <Reveal key={st.title} delay={i * 0.07} className="relative rounded-[14px] border border-black/5 bg-white p-6">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full font-heading text-sm font-extrabold text-white" style={{ background: 'var(--v2-accent)' }}>{i + 1}</div>
                    <h3 className="mt-4 font-heading text-[17px] font-bold">{st.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-black/60">{st.desc}</p>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* ════════ INTEGRATIONS ════════ */}
          <V2Integrations wrap={wrap} />

          {/* ════════ REAL IMPACT (stat counters, dark band) ════════ */}
          <section className="px-5 py-14 sm:px-8" style={{ background: 'var(--v2-dark)' }}>
            <div className={`mx-auto grid ${wrap} grid-cols-2 gap-6 lg:grid-cols-4`}>
              {stats.map((s) => (
                <Reveal key={s.label} className="text-center lg:text-left">
                  <div className="font-heading text-[clamp(2rem,4vw,3rem)] font-extrabold leading-none text-white">
                    <Counter to={s.to} prefix={s.prefix || ''} suffix={s.suffix || ''} />
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-snug text-white/70">{s.label}</p>
                </Reveal>
              ))}
            </div>
          </section>

          {/* ════════ TESTIMONIALS (wash band) ════════ */}
          <section className="px-5 py-20 sm:px-8 lg:py-24" style={{ background: 'var(--v2-wash)' }}>
            <div className={`mx-auto ${wrap}`}>
              <div className="flex items-center gap-1.5">
                <span className="font-heading text-sm font-bold">What hosts say</span>
              </div>
              <div className="mt-8 grid gap-5 md:grid-cols-3">
                {shownTestimonials.map((t, i) => (
                  <Reveal key={t.name} delay={i * 0.06} className="flex flex-col rounded-[14px] border border-black/5 bg-white p-6">
                    <p className="text-[14.5px] leading-relaxed text-black/70">“{t.quote}”</p>
                    <div className="mt-5 flex items-center gap-3">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full font-heading text-xs font-bold text-white" style={{ background: 'var(--v2-accent)' }}>{t.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                      <div>
                        <div className="text-[13px] font-bold">{t.name}</div>
                        <div className="text-[12px] text-black/60">{t.role}</div>
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          {/* ════════ BEFORE / AFTER ════════ */}
          <section className="px-5 py-20 sm:px-8 lg:py-24" style={{ background: 'var(--v2-dark)' }}>
            <div className={`mx-auto ${wrap}`}>
              <div className={`max-w-xl ${design.wideLayout ? 'lg:max-w-none' : ''}`}>
                {beforeAfter.eyebrow && <p className="font-heading text-xs font-bold uppercase tracking-[0.16em]" style={{ color: 'var(--v2-accent)' }}>{beforeAfter.eyebrow}</p>}
                <h2 className="mt-3 font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold leading-tight tracking-[-0.01em] text-white">{beforeAfter.title}</h2>
                <p className="mt-4 text-[15.5px] leading-relaxed text-white/70">{beforeAfter.lead}</p>
              </div>
              <div className="mt-12 grid gap-5 md:grid-cols-2">
                <Reveal className="rounded-[14px] border border-white/10 bg-white/[0.04] p-7">
                  <div className="text-[12px] font-bold uppercase tracking-[0.14em] text-white/70">Before</div>
                  <ul className="mt-5 space-y-3.5">
                    {beforeAfter.before.map((b) => (
                      <li key={b} className="flex items-start gap-3 text-[14px] text-white/60"><X size={17} className="mt-0.5 flex-shrink-0 text-white/30" />{b}</li>
                    ))}
                  </ul>
                </Reveal>
                <Reveal delay={0.08} className="rounded-[14px] border p-7" style={{ borderColor: 'var(--v2-accent)', background: 'color-mix(in srgb, var(--mt-white) 3%, transparent)' }}>
                  <div className="text-[12px] font-bold uppercase tracking-[0.14em]" style={{ color: 'var(--v2-accent)' }}>After</div>
                  <ul className="mt-5 space-y-3.5">
                    {beforeAfter.after.map((a) => (
                      <li key={a} className="flex items-start gap-3 text-[14px] text-white/85"><Check size={17} className="mt-0.5 flex-shrink-0" style={{ color: 'var(--v2-accent)' }} />{a}</li>
                    ))}
                  </ul>
                </Reveal>
              </div>
            </div>
          </section>

          {/* ════════ PRICING ════════ */}
          <V2Pricing routeStart={ROUTE_START} />

          {/* ════════ ABOUT ════════ */}
          <V2About wrap={wrap} label={label} background="transparent" />

          {/* Guides sit directly above the FAQ, as on the bespoke /for pages. */}
          <PageByline />
          <PageGuides />

          {/* ════════ FAQ (two-column accordion) ════════ */}
          <section id="faq" className="scroll-mt-20 px-5 py-20 sm:px-8 lg:py-24">
            <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
              <div className="text-center lg:sticky lg:top-28 lg:text-left lg:[&_.text-center]:text-left lg:[&_.mx-auto]:mx-0">
                <h2 className="text-center font-heading text-[clamp(1.7rem,3.3vw,2.4rem)] font-extrabold tracking-[-0.01em]">Frequently asked questions.</h2>
                <ForFaqIntro accent="var(--v2-accent-ink)" />
              </div>
              <div className="min-w-0"><FaqAccordion faq={faq} /></div>
            </div>
          </section>
        </>
      )}

    </div>
  );
}
