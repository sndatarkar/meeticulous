// Section 2: the short answer. A sample booking page overlaps up into the hero,
// the verdict sits beside it, and two open lists of points say who should pick what.
import { CreditCard, Globe, Landmark, ShoppingBag, Smartphone, Users, Wallet } from 'lucide-react';
import { SELL_MORE } from '../../../data/competitors';
import { S } from './facts';

// One-line verdict + 3 short reasons per side. Detail lives in the table and FAQ below.
const SHORT_ANSWER = `Clients pay by UPI? Pick Meeticulous. A small team sharing one free plan? Pick ${S.name}.`;

const PICKS = [
  {
    title: `Pick ${S.name} if…`,
    tone: 'text-ink',
    points: [
      [Users, 'Up to 4 people share the free plan'],
      [Globe, 'Clients pay by international card'],
      [Wallet, 'You already use Square, Stripe or PayPal'],
    ],
  },
  {
    title: 'Pick Meeticulous if…',
    tone: 'text-primary',
    points: [
      [Smartphone, 'Clients pay by UPI at booking'],
      [Landmark, 'No payment gateway account to set up'],
      [ShoppingBag, SELL_MORE],
    ],
  },
];

// Sample services. The ₹800 session is the one being booked in the hero art.
const SERVICES = [
  ['CV review', '30 min', '₹500'],
  ['Coaching session', '45 min', '₹800'],
  ['Mock interview', '60 min', '₹1,200'],
];

function BookingPageArt() {
  return (
    <div className="smx-page" role="img" aria-label="Sample Meeticulous booking page for a career coach: three services, each with its length, price in rupees and a Book button">
      <div className="smx-page__window" aria-hidden="true">
        <div className="smx-page__bar"><i /><i /><i /><span>meeticulous.com/career-coaching</span></div>
        <div className="smx-page__cover"><img src="/brand/ds/02-ee/mt-ee-thread-rose.svg" alt="" width={820} height={101} /></div>
        <div className="smx-page__host">
          <img src="/images/professions/coaches.webp" alt="" width={720} height={480} decoding="async" />
          <div>
            <b>Career coaching</b>
            <span>Online sessions, one to one</span>
          </div>
          <span className="smx-page__pay"><Smartphone />UPI<CreditCard />Card</span>
        </div>
        <div className="smx-page__list">
          {SERVICES.map(([name, mins, price]) => (
            <div key={name} className="smx-page__service">
              <div><b>{name}</b><span>{mins}</span></div>
              <strong>{price}</strong>
              <em>Book</em>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Intro() {
  return (
    <section id="short-answer" aria-labelledby="short-answer-title" className="scroll-mt-32 bg-sand px-5 pb-16 sm:px-8 sm:pb-20 lg:pb-32">
      <div className="mx-auto max-w-[1160px]">
        <div className="grid items-center gap-10 md:grid-cols-2 lg:gap-20">
          <BookingPageArt />
          <div className="md:pt-8">
            <h2 id="short-answer-title" className="text-balance font-display text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em] text-primary lg:text-[40px]">
              {S.name} or Meeticulous? <span className="block">The short answer.</span>
            </h2>
            <p className="mt-5 max-w-md text-pretty text-base leading-relaxed text-ink lg:text-lg lg:leading-relaxed">{SHORT_ANSWER}</p>
            <a href="#free-plans" className="mt-btn mt-btn--l mt-btn--secondary mt-8 hover:no-underline">See which plan fits you</a>
          </div>
        </div>

        <div className="mt-16 grid divide-y divide-ink/15 md:mt-20 md:grid-cols-2 md:divide-x md:divide-y-0 lg:mt-28">
          {PICKS.map(({ title, tone, points }) => (
            <div key={title} className="py-10 first:pt-0 last:pb-0 md:py-0 md:first:pr-5 md:last:pl-5 lg:first:pr-10 lg:last:pl-10">
              <h3 className={`font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] ${tone}`}>{title}</h3>
              {/* One point per line, so a long one has room and the rest stay short. */}
              <ul className="mt-6 grid gap-5 lg:mt-7">
                {points.map(([Icon, text]) => (
                  <li key={text} className="flex items-start gap-4 text-base leading-normal text-ink lg:text-lg lg:leading-normal">
                    <Icon size={24} className={`shrink-0 ${tone}`} aria-hidden />
                    <span className="text-pretty">{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
