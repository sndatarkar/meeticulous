// The Explore hero logo. The ee is redrawn over the official wordmark in one accent
// colour after another (founder call 2026-12-16, BRAND_RULES → Logo). With reduced
// motion the plain official file shows instead. Styles: common/exploreNavbarLogo.css.
export default function Wordmark() {
  return (
    <div className="relative mx-auto w-full max-w-3xl">
      <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" width={5104} height={814}
        fetchpriority="high" className="explore-wordmark-image block h-auto w-full" />
      <svg viewBox="0 0 5104.24 814.24" aria-hidden="true" fill="none" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round"
        className="explore-wordmark-ee pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <defs>
          {/* Matches the ee's position and scale in the bundled wordmark. */}
          <path id="explore-wordmark-ee-path" pathLength="1"
            transform="translate(864.62 216.62) scale(6.180556) translate(-4 -10) translate(-4.8 0) skewX(5)"
            d="M14 63 C30 62 55 56 62 44 C68 30 55 18 42 22 C25 27 18 50 22 68 C26 86 50 92 72 78 C90 66 110 58 122 46 C130 34 118 18 104 22 C88 27 80 50 84 68 C88 86 112 92 138 74" />
        </defs>
        <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__base" />
        <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__trace explore-wordmark-ee__glow" />
        <use href="#explore-wordmark-ee-path" className="explore-wordmark-ee__trace" />
      </svg>
    </div>
  );
}
