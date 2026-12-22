import { Link } from "react-router-dom";
import { ArrowDown } from "lucide-react";
import Reveal from "./Reveal";
import ClaimLinkForm from "./ClaimLinkForm";

/* First screen of the homepage and /appointment-booking-software (same design,
   different words: pass the copy as props). Homepage hero — owner reference (2026-11-02): full-screen crimson block, copy
   + "Claim my link" box on the left, the silhouette art on the right, and the
   thick pink ribbon that runs in from the left edge, loops into a cursive "ee"
   and exits right across both. Sizing lives in `.home-hero` (index.css) so the
   art, ribbon, padding and full-screen height stay in one place.

   "Claim my link" stashes the typed slug and sends the visitor to the /become-a-host
   signup page (which carries the slug through and lets them pick Google / LinkedIn /
   email), rather than firing the Google OAuth popup straight from the hero.
   Onboarding's SlugClaim step pre-fills the slug and does the real availability check
   (there is no public slug-check endpoint, so the hero doesn't claim to know). */

// The ee is drawn in a 560×220 box: band centred at y=130 (stroke 34) loops
// twice and the tail runs flat at y=150. The straight runs are part of the SAME
// stroke, extended far past the box (svg overflow: visible; the section clips
// them), so the band and the loop can never drift apart by a sub-pixel seam.
const EE_PATH =
  "M-4000,130 L0,130 C40,130 70,128 95,110 C125,88 135,50 105,40 C70,30 40,75 45,120 " +
  "C50,175 95,195 140,170 C170,150 200,110 225,95 C255,72 265,40 235,35 " +
  "C200,30 172,75 178,120 C185,170 230,195 280,175 C320,160 360,150 400,150 L4000,150";
const RIBBON = "var(--mt-pink)"; // the pink ee from the app icon
export default function HomeHero({ label, title, accent, sub, cta, note, more, long = false }) {
  return (
    <section className="home-hero relative overflow-hidden bg-primary px-5 pt-14 text-white sm:px-8 sm:pt-20">
      {/* Silhouette: small desktop-only art just above the pink "ee".
          Lives behind the copy and the ribbon (see .home-hero-figure). */}
      <div aria-hidden className="home-hero-figure">
        {/* On desktop this image is the LCP element, so it loads eagerly at high priority.
            The <source> only matches at 1024px+ (where the figure shows); phones get the
            1x1 placeholder instead, so they still never download the art. */}
        <picture>
          <source
            media="(min-width: 1024px)" type="image/webp" sizes="min(50vw, 600px)"
            srcSet="/home/hero-mascots-600.webp 600w, /home/hero-mascots.webp 1200w"
          />
          <img
            src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="
            alt="" loading="eager" fetchPriority="high" decoding="async" width="1200" height="800"
          />
        </picture>
      </div>

      {/* Ribbon: one pink stroke in from the left edge, through the ee, out right. */}
      <svg
        aria-hidden
        viewBox="0 0 560 220"
        className="pointer-events-none absolute z-[1] overflow-visible"
        style={{
          right: "var(--ee-r, 0px)",
          width: "calc(var(--ee-w, 200px) * 1.4)",
          bottom: "var(--ee-b, 0px)",
        }}
      >
        <path d={EE_PATH} fill="none" stroke={RIBBON} strokeWidth="34" strokeLinecap="butt" strokeLinejoin="round" />
      </svg>

      {/* Very light rose loop pattern (official DS file), densest at the top-right
          corner and fading out toward the bottom-middle — tone-on-tone, behind
          content, masked so it never sits under the left-column copy. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0"
        style={{
          backgroundImage: "url(/brand/ds/03-patterns/mt-pattern-loop-rose.svg)",
          backgroundRepeat: "repeat",
          backgroundSize: "150px",
          opacity: 0.08,
          WebkitMaskImage: "radial-gradient(130% 115% at 100% 0%, #000 0%, transparent 58%)",
          maskImage: "radial-gradient(130% 115% at 100% 0%, #000 0%, transparent 58%)",
        }}
      />

      {/* Brand camera+calendar illustration (official DS file, untouched) in the
          top-right of the hero. */}
      <img
        src="/brand/ds/04-illustrations/mt-camcal-white.svg"
        alt=""
        aria-hidden
        className="pointer-events-none absolute right-5 top-20 z-[1] hidden w-24 opacity-90 sm:right-8 sm:top-24 sm:block lg:right-12 lg:top-28 lg:w-32"
      />

      <div className="home-hero-grid relative z-10 mx-auto w-full max-w-6xl">
        <div>
          <p className="mb-3 text-sm font-semibold text-[var(--fg-on-brand-2)]">{label}</p>
          <Reveal instant as="h1" delay={0.05} className={`home-hero-h1 ${long ? "home-hero-h1--long" : ""} font-display font-extrabold leading-[1.02] tracking-[-0.035em] text-white`}>
            {title}{" "}
            <span className={`font-serif font-normal italic tracking-[-0.02em] ${long ? "" : "block"}`} style={{ color: RIBBON }}>
              {accent}
            </span>
          </Reveal>

          <Reveal instant as="p" delay={0.12} className="home-hero-sub mt-5 max-w-[36rem] leading-relaxed text-[var(--fg-on-brand-2)]">
            {sub}
          </Reveal>

          {/* Claim my link → /become-a-host, carrying the slug */}
          <Reveal instant delay={0.18} className="home-hero-cta mt-6">
            <ClaimLinkForm id="hero-slug" cta={cta} />
            <p className="mt-3 max-w-[36rem] text-sm leading-normal text-white">{note}</p>
            <a
              href={more.href}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-white underline decoration-white/50 underline-offset-4 hover:text-white hover:decoration-white focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose"
            >
              {more.label} <ArrowDown size={15} aria-hidden />
            </a>
            <p className="mt-3 flex max-w-[34rem] items-start gap-2 text-xs leading-relaxed text-[var(--fg-on-brand-2)]">
              <span aria-hidden className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full" style={{ background: RIBBON }} />
              <span>
                By continuing, you agree to our{" "}
                <Link to="/terms" className="text-white underline underline-offset-2 hover:text-[var(--fg-on-brand-2)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">Terms</Link> and{" "}
                <Link to="/privacy" className="text-white underline underline-offset-2 hover:text-[var(--fg-on-brand-2)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">Privacy Policy</Link>.
              </span>
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
