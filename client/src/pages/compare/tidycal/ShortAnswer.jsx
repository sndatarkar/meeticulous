// /compare/tidycal-alternative, section 3: the short answer, one card for each tool.

import { ArrowRight } from 'lucide-react';
import { C, DS, GUTTER, INTRO, TITLE } from './shared';

// A slot-sized tile at the top of each card, echoing the hero.
const TILE = 'grid h-24 w-24 place-items-center overflow-hidden rounded-lg lg:h-28 lg:w-28';

const ANSWERS = [
  {
    title: 'Pick Meeticulous if your clients are in India',
    text: 'They pay by UPI or card when they book, and your plan is billed in rupees with GST included.',
    href: '#comparison',
    link: 'See it side by side',
    card: 'border-blush bg-blush',
    visual: (
      <div className={`${TILE} bg-[var(--bg-surface)]`}>
        <img src={`${DS}/04-illustrations/mt-illo-payment-light.svg`} alt="" width="240" height="160" loading="lazy" className="w-[132%] max-w-none" />
      </div>
    ),
  },
  {
    title: `Pick ${C.name} if you would rather pay once`,
    text: 'Its lifetime plans are a one-time payment in US\u00a0dollars, and clients pay through Stripe or PayPal.',
    href: '#pricing',
    link: 'See every price',
    card: 'border-[color:var(--border-1)] bg-[var(--bg-surface)]',
    visual: <div className={`${TILE} bg-neutral-100 text-base font-semibold text-ink lg:text-lg`}>One-time</div>,
  },
];

export default function ShortAnswer() {
  return (
    // No bottom padding: the section that follows brings its own space above.
    <section className={`pt-16 sm:pt-20 lg:pt-24 ${GUTTER}`} aria-labelledby="short-answer-heading">
      <div className="mx-auto max-w-[62rem]">
        <h2 id="short-answer-heading" className={TITLE}>{C.name} or Meeticulous: the short answer</h2>
        <p className={INTRO}>
          <span className="sm:block">Both tools let clients book and pay online. </span>
          <span className="sm:block">The difference is where your clients are and how they pay.</span>
        </p>
        <div className="mt-9 grid gap-5 sm:mt-12 md:grid-cols-2 md:gap-6">
          {ANSWERS.map(({ title, text, href, link, card, visual }) => (
            <div key={href} className={`flex flex-col items-start rounded-xl border-2 p-6 lg:p-8 ${card}`}>
              <div aria-hidden="true">{visual}</div>
              <h3 className="mb-0 mt-6 text-balance font-display text-[1.375rem] font-extrabold leading-tight tracking-[-0.02em] text-maroon lg:text-2xl">{title}</h3>
              <p className="mb-0 mt-3 text-pretty leading-relaxed text-[color:var(--fg-2)]">{text}</p>
              <div className="mt-auto pt-4">
                <a href={href} className="inline-flex min-h-11 items-center gap-2 font-semibold text-maroon underline-offset-4 hover:underline">
                  {link}<ArrowRight size={18} aria-hidden="true" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
