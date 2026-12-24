// /compare/cal-com-alternative: "What our hosts say".
//
// Layout follows cal.com's testimonial wall (left heading and lead, then three columns of bordered
// cards), with one maroon quote taking two columns and two rows so it leads the wall.
//
// Quotes, names, roles and avatars come unchanged from data/testimonials.js (read its compliance
// header). Arjun Ravikumar is left out: that quote says we take no cut, which is true only on Pro.

import { Quote } from 'lucide-react';
import { TESTIMONIALS } from '../../../data/testimonials';
import { TITLE, LEAD, SECTION, COLUMN } from './shared';

const HOSTS = ['Vishal Chaware', 'Ar. Pranav Kadoo', 'Mukesh Tidke', 'Happy Singh', 'Sangharata Somkuvar', 'Tushar Malvi']
  .map((name) => TESTIMONIALS.find((t) => t.name === name));

// The first card leads. At two columns it and the last card run full width, so no row has a gap.
function Card({ host: { quote, name, role, avatar }, lead, last }) {
  return (
    <figure
      className={`m-0 flex flex-col justify-between rounded-xl ${lead
        ? 'gap-8 bg-maroon p-6 text-white sm:p-10 md:col-span-2 lg:row-span-2 lg:p-12'
        : `gap-5 border-2 border-neutral-200 bg-white p-5 ${last ? 'md:col-span-2 lg:col-span-1' : ''}`}`}
    >
      {lead && <Quote size={24} className="rotate-180 text-blush" aria-hidden="true" />}
      <blockquote className="m-0 border-0 p-0">
        <p className={`m-0 text-pretty ${lead
          ? 'font-display text-[clamp(1.75rem,3.6vw,3rem)] font-extrabold leading-[1.15] tracking-[-0.03em] text-white'
          : 'text-base leading-relaxed text-ink'}`}
        >
          {quote}
        </p>
      </blockquote>
      <figcaption className="flex items-center gap-3">
        <img
          src={avatar}
          alt=""
          width={lead ? 48 : 40}
          height={lead ? 48 : 40}
          loading="lazy"
          className={`shrink-0 rounded-full object-cover ${lead ? 'h-12 w-12' : 'h-10 w-10'}`}
        />
        <span className="min-w-0 leading-snug">
          <span className={`block font-semibold ${lead ? 'text-white' : 'text-ink'}`}>{name}</span>
          <span className={`block text-sm ${lead ? 'text-blush' : 'text-neutral-600'}`}>{role}</span>
        </span>
      </figcaption>
    </figure>
  );
}

export default function Testimonials() {
  return (
    <section aria-labelledby="hosts-heading" className={SECTION}>
      <div className={COLUMN}>
        <h2 id="hosts-heading" className={TITLE}>What our hosts say</h2>
        <p className={`mb-0 mt-4 ${LEAD}`}>In their own words, from people who take bookings with Meeticulous.</p>
        <div className="mt-8 grid gap-3 sm:mt-12 md:grid-cols-2 lg:grid-cols-3 lg:gap-4">
          {HOSTS.map((host, i) => (
            <Card key={host.name} host={host} lead={i === 0} last={i === HOSTS.length - 1} />
          ))}
        </div>
      </div>
    </section>
  );
}
