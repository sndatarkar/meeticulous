// Section 8: three hosts, in their own words. White cards that start on white and end on
// blush, with one hard edge behind the middle of them. Quotes come word for word from
// data/testimonials.js. No ratings or counts: we have none to show.
import { useState } from 'react';
import { TESTIMONIALS } from '../../../data/testimonials';

const QUOTES = ['Ar. Pranav Kadoo', 'Vishal Chaware', 'Mukesh Tidke']
  .map((n) => TESTIMONIALS.find((t) => t.name === n))
  .filter(Boolean);

const initials = (name) => name.replace(/^(Ar|Dr)\.\s*/, '').split(' ').map((w) => w[0]).slice(0, 2).join('');

// The name is always written beside the photo, so the photo itself is decorative.
function Photo({ name, avatar }) {
  const [failed, setFailed] = useState(false);
  const box = 'h-[72px] w-[72px] lg:max-xl:h-16 lg:max-xl:w-16 shrink-0 rounded-md bg-sand';
  if (!avatar || failed) {
    return <span aria-hidden className={`${box} flex items-center justify-center font-display text-2xl font-extrabold text-primary`}>{initials(name)}</span>;
  }
  return <img src={avatar} alt="" width={112} height={112} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`${box} object-cover`} />;
}

export default function Testimonials() {
  if (!QUOTES.length) return null;
  return (
    <section aria-labelledby="hosts-title" className="bg-white px-5 pt-16 sm:px-8 sm:pt-20 lg:pt-32">
      <div className="mx-auto max-w-[1160px]">
        <h2 id="hosts-title" className="mb-0 text-balance font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.03em] text-primary md:text-center lg:text-[56px]">
          What hosts say
        </h2>
        <ul className="smx-said mt-10 grid auto-rows-fr gap-5 pb-16 sm:pb-20 md:mt-14 lg:mt-16 lg:grid-cols-3 lg:gap-7 lg:pb-32">
          {QUOTES.map((t) => (
            <li key={t.name}>
              <figure className="smx-said__card flex h-full flex-col justify-between gap-8 rounded-xl bg-white p-6 sm:p-8 md:flex-row lg:max-xl:p-6 md:items-center md:gap-10 lg:flex-col lg:items-stretch lg:gap-16">
                <blockquote className="text-pretty text-xl font-semibold leading-[1.45] tracking-[-0.01em] text-ink md:flex-1 lg:flex-none lg:text-[22px]">
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <figcaption className="flex items-center gap-4 md:w-[264px] md:shrink-0 lg:w-auto lg:max-xl:gap-3">
                  <Photo name={t.name} avatar={t.avatar} />
                  <span>
                    <span className="block text-base font-semibold leading-snug text-ink">{t.name}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted">{t.role}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
