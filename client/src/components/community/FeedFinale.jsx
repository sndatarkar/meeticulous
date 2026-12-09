import { ArrowUp, Sparkles, SquarePen } from 'lucide-react';

const MASCOTS = [
  { src: '/about/mascot-pal.png', name: 'Pal', delay: '0s' },
  { src: '/about/mascot-tara.png', name: 'Tara', delay: '0.45s' },
  { src: '/about/mascot-ankur.png', name: 'Ankur', delay: '0.9s' },
  { src: '/about/mascot-rupy.png', name: 'Rupy', delay: '1.35s' },
];

// Full-bleed glowing burgundy finale shown once the reader reaches the end of the feed.
// Lives outside the sticky 3-column grid so the topbar, left rail, middle feed, and
// right rail all scroll up cleanly together as this canvas rises into view.
export default function FeedFinale({ onCompose }) {
  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="End of the community feed"
      className="mt-finale relative mt-14 flex min-h-[78vh] w-full flex-col items-center justify-center overflow-hidden px-6 py-20 text-center"
    >
      {/* Breathing CSS burgundy glow layers + official dark maroon loop pattern */}
      <div aria-hidden="true" className="mt-finale__horizon" />
      <div aria-hidden="true" className="mt-finale__glow mt-finale__glow--primary" />
      <div aria-hidden="true" className="mt-finale__glow mt-finale__glow--left" />
      <div aria-hidden="true" className="mt-finale__glow mt-finale__glow--right" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage: "url('/brand/ds/03-patterns/mt-pattern-loop-on-maroondark.svg')",
          backgroundRepeat: 'repeat',
          backgroundSize: '280px auto',
        }}
      />

      <div className="relative z-[2] mx-auto flex max-w-[600px] flex-col items-center">
        {/* Cozy floating mascot row */}
        <div className="mb-7 flex items-end justify-center gap-3 sm:gap-5">
          {MASCOTS.map((m) => (
            <img
              key={m.name}
              src={m.src}
              alt=""
              aria-hidden="true"
              style={{ animationDelay: m.delay }}
              className="mt-finale__mascot h-14 w-14 select-none object-contain sm:h-16 sm:w-16"
            />
          ))}
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FFE4EA]/20 bg-[#960D32]/50 px-3.5 py-1 text-[12px] font-semibold text-[#FFE4EA]">
          <Sparkles size={13} aria-hidden="true" />
          You’re all caught up
        </span>

        <h2 className="mt-5 font-display text-[32px] font-extrabold leading-[1.12] tracking-tight text-white sm:text-[42px]">
          That’s everything in the Circle.{' '}
          <span className="font-serif font-normal italic text-[#FF9FB0]">
            Your turn to spark the next thread.
          </span>
        </h2>

        <p className="mt-4 max-w-[44ch] text-[15px] leading-relaxed text-[#FFE4EA]/80">
          Share a booking win, ask a pricing question, run a poll, or drop a few open slots for the week.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {onCompose && (
            <button
              type="button"
              onClick={onCompose}
              style={{ minHeight: 0 }}
              className="mt-finale__cta inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#FFE4EA] px-6 text-[14px] font-bold text-[#960D32] transition-transform duration-200 hover:-translate-y-0.5 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9FB0]"
            >
              <SquarePen size={16} aria-hidden="true" />
              Start a conversation
            </button>
          )}
          <button
            type="button"
            onClick={scrollTop}
            style={{ minHeight: 0 }}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#FFE4EA]/25 bg-white/5 px-5 text-[14px] font-semibold text-[#FFE4EA] transition-colors hover:border-[#FFE4EA]/50 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF9FB0]"
          >
            <ArrowUp size={15} aria-hidden="true" />
            Back to top
          </button>
        </div>

        <div className="mt-14 flex items-center justify-center gap-2 text-[12px] text-[#FFE4EA]/55">
          <span>Meeticulous Circle</span>
          <span aria-hidden="true">·</span>
          <span>Built for independent hosts &amp; curious guests</span>
        </div>
      </div>
    </section>
  );
}
