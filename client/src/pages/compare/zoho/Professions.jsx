// "Built for people who sell their time" on /compare/zoho-bookings-alternative.
// Layout follows the industry cards on zoho.com/bookings: a centred heading over one row of picture
// cards that runs off the right edge, then one button. The row scrolls by touch, trackpad, keyboard
// (every card is a link) and, from sm up, the two arrow buttons.

import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';

const ARROW = 'hidden h-[48px] w-[48px] sm:flex items-center justify-center rounded-full border-2 border-maroon bg-white text-maroon transition-colors duration-200 hover:bg-pink-100 motion-reduce:transition-none';

// items: [{ label, to, image }]
export default function Professions({ items }) {
  const row = useRef(null);
  const move = (dir) => {
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    row.current?.scrollBy({ left: dir * 293, behavior: smooth ? 'smooth' : 'auto' });
  };
  return (
    <section className="overflow-hidden bg-blush py-16 lg:py-[90px]">
      <div className="mx-auto max-w-[800px] px-5 text-center sm:px-8">
        <h2 className="text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] [text-wrap:balance]">Built for people who sell their time</h2>
      </div>
      <ul
        ref={row}
        className="mt-10 flex snap-x scroll-px-5 gap-5 overflow-x-auto px-5 pb-2 [scrollbar-width:none] sm:scroll-px-8 sm:px-8 lg:mt-[50px] lg:gap-[30px] xl:scroll-px-[max(40px,calc((100vw-1186px)/2))] xl:px-[max(40px,calc((100vw-1186px)/2))] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((p) => (
          <li key={p.to} className="w-[240px] shrink-0 snap-start lg:w-[263px]">
            <Link to={p.to} className="block overflow-hidden rounded-lg border-2 border-white bg-white text-ink transition-colors duration-200 hover:border-pink hover:text-maroon hover:no-underline motion-reduce:transition-none">
              <img src={p.image} alt="" width="720" height="480" loading="lazy" className="h-[190px] w-full object-cover lg:h-[218px]" />
              <span className="flex min-h-[56px] items-center justify-center px-3 py-2 text-center text-[17px] font-semibold leading-snug lg:text-lg">{p.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3 px-5">
        <button type="button" onClick={() => move(-1)} aria-label="Previous professions" className={ARROW}><ArrowLeft size={20} /></button>
        <Link to="/solutions" className="mt-btn mt-btn--l hover:no-underline">See all professions</Link>
        <button type="button" onClick={() => move(1)} aria-label="More professions" className={ARROW}><ArrowRight size={20} /></button>
      </div>
    </section>
  );
}
