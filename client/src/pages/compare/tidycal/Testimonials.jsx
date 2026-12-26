// /compare/tidycal-alternative, section 9: three host quotes on a blush band.
// Quotes come from data/testimonials.js word for word; read its consent note first.

import { Quote } from 'lucide-react';
import { TESTIMONIALS } from '../../../data/testimonials';
import { GUTTER, TITLE } from './shared';

// Picked by name. Anyone removed from the data (consent withdrawn) simply drops out.
const HOSTS = ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Happy Singh']
  .map((name) => TESTIMONIALS.find((t) => t.name === name))
  .filter(Boolean);

export default function Testimonials() {
  if (!HOSTS.length) return null;

  return (
    // Margin keeps cream between the section above and the band; padding is the band's own.
    <section className={`mt-16 bg-blush py-16 sm:mt-20 sm:py-20 lg:mt-24 lg:py-24 ${GUTTER}`} aria-labelledby="testimonials-heading">
      <div className="mx-auto max-w-[67.5rem]">
        <h2 id="testimonials-heading" className={TITLE}>What hosts say about getting paid</h2>
        {/* Flex, not fixed columns, so two cards stay centred if a host drops out. */}
        <div className="mx-auto mt-10 flex max-w-[28rem] flex-col gap-5 md:max-w-none md:flex-row md:justify-center lg:mt-12 lg:gap-6">
          {HOSTS.map(({ quote, name, role, avatar }) => (
            <figure key={name} className="m-0 flex flex-col rounded-xl bg-[var(--bg-surface)] p-6 [box-shadow:var(--shadow-md)] md:max-w-[22rem] md:flex-1 md:p-5 lg:p-6 xl:p-8">
              <Quote size={28} strokeWidth={2} aria-hidden="true" className="shrink-0 text-maroon" />
              <blockquote className="m-0 mt-4 border-0 p-0">
                <p className="mb-0 text-pretty text-base leading-relaxed text-ink lg:text-lg">&ldquo;{quote}&rdquo;</p>
              </blockquote>
              {/* Stacked between 768 and 1023: a third of the row is too narrow for avatar beside name. */}
              <figcaption className="mt-auto flex items-center gap-3 pt-6 md:flex-col md:items-start lg:flex-row lg:items-center">
                <img src={avatar} alt="" width="56" height="56" loading="lazy" className="h-14 w-14 shrink-0 rounded-full object-cover" />
                <div>
                  <p className="mb-0 font-semibold leading-snug text-ink">{name}</p>
                  <p className="mb-0 mt-0.5 text-sm leading-snug text-[color:var(--fg-2)]">{role}</p>
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
