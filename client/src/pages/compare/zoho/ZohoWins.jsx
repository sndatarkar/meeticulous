// "When is Zoho Bookings the better choice?" on /compare/zoho-bookings-alternative (redesign
// step 4c, 2026-12-23). Layout follows the customer cards on zoho.com/bookings: four pale cards in
// a row, a title and copy on top and a picture filling the bottom edge. The pictures are icon
// tiles. The fill is the neutral that stands for Zoho Bookings in the sections above.

function Tiles({ icons: [Left, Main, Right] }) {
  const tile = 'flex shrink-0 items-center justify-center';
  const side = `${tile} h-16 w-16 rounded-md sm:h-[72px] sm:w-[72px] bg-neutral-100 text-neutral-600`;
  return (
    <div aria-hidden className="mt-auto flex h-[152px] items-center justify-center gap-2 bg-neutral-200 sm:gap-3">
      <span className={side}><Left size={24} /></span>
      <span className={`${tile} h-24 w-24 rounded-lg bg-white text-maroon`}><Main size={32} /></span>
      <span className={side}><Right size={24} /></span>
    </div>
  );
}

// items: [{ icons: [left, main, right], title, body }]
export default function ZohoWins({ rival, notYet, items }) {
  return (
    <section className="bg-white px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[1280px]">
        <div className="mx-auto max-w-[760px] text-center">
          <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] [text-wrap:balance]">When is Zoho Bookings the better choice?</h2>
          <p className="mt-4 text-[17px] leading-relaxed text-ink [text-wrap:pretty]">
            {notYet} Here is where {rival} has the edge.
          </p>
        </div>
        <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:mt-[50px] xl:grid-cols-4">
          {items.map((w) => (
            <li key={w.title} className="flex flex-col overflow-hidden rounded-lg bg-neutral-100">
              <div className="p-6 sm:p-[30px]">
                <h3 className="mb-0 text-[21px] font-semibold leading-[1.3] text-ink [text-wrap:pretty] lg:text-2xl lg:leading-[1.3] xl:min-h-[63px] xl:[text-wrap:balance]">{w.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-ink">{w.body}</p>
              </div>
              <Tiles icons={w.icons} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
