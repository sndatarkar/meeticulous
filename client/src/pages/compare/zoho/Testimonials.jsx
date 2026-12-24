// "What hosts say" on /compare/zoho-bookings-alternative (redesign step 6, 2026-12-23).
// Layout follows the customer story cards on zoho.com/bookings: tall pale cards with the
// words in large type, the name under them, and a portrait on a coloured shape cut by the card's
// bottom edge.
// The portraits are 112px files, so they are shown at 112px and the shape behind gives them size.
// They stand under an arch: every head is near the middle, clear of its corners.
// Between sm and lg each card turns sideways, with the portrait on the right.

// quotes: [{ quote, name, role, avatar }] from data/testimonials.js, shown word for word
export default function Testimonials({ quotes }) {
  return (
    <section className="bg-white px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[980px]">
        <h2 className="text-center text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em]">What hosts say</h2>
        <div className="mt-10 grid gap-5 lg:mt-[50px] lg:grid-cols-3">
          {quotes.map((t) => (
            <figure key={t.name} className="flex flex-col overflow-hidden rounded-lg bg-blush sm:flex-row lg:flex-col">
              <div className="flex flex-1 flex-col p-6 sm:p-[30px]">
                <blockquote className="text-xl font-medium leading-[1.45] text-ink [text-wrap:pretty] lg:text-[22px] lg:leading-[1.45]">&ldquo;{t.quote}&rdquo;</blockquote>
                <figcaption className="mt-auto pt-5">
                  <span className="block text-base font-semibold text-maroon">{t.name}</span>
                  <span className="block text-sm text-muted">{t.role}</span>
                </figcaption>
              </div>
              <div className="mx-auto flex h-[148px] w-[184px] shrink-0 items-end justify-center self-end rounded-t-full bg-pink-300 sm:mx-[30px] lg:mx-auto lg:self-center">
                <img src={t.avatar} alt="" width="112" height="112" loading="lazy" className="h-28 w-28 rounded-t-full object-cover" />
              </div>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
