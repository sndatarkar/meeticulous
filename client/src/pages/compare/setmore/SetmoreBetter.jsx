// Section 5: when Setmore is the better choice. A blush panel with the page's one mascot,
// who sits on the panel's hairline and rises through its top edge.
import { Globe, MessageSquare, Users } from 'lucide-react';
import { NOT_YET } from '../../../data/competitors';
import { S, SET_FREE, PAY_OR } from './facts';

const BETTER = [
  { Icon: Users, title: 'A free plan for a small team', body: `${S.name}'s free plan covers ${SET_FREE.join(' and ')}. Meeticulous has no team seats: each account is one host.` },
  { Icon: Globe, title: `Pro from ${S.paidFrom.split(' (')[0]}`, body: `Paid plans start at ${S.paidFrom}, in ${S.currency}. If your clients pay by card from abroad through ${PAY_OR}, that can be all you need.` },
  { Icon: MessageSquare, title: 'SMS reminders outside India', body: `${S.name}'s Pro plan includes SMS reminders. It can't text Indian numbers, so this helps only if your clients are in a country it covers. Meeticulous sends reminders by WhatsApp and email, not SMS.` },
];

export default function SetmoreBetter() {
  return (
    <section aria-labelledby="better-title" className="bg-white px-5 pb-16 pt-20 sm:px-8 sm:pb-20 md:pt-20 lg:pb-32 lg:pt-16">
      <div className="mx-auto max-w-[1160px] rounded-3xl bg-sand px-6 pb-10 md:px-10 md:pb-12 lg:px-14 lg:pb-16">
        <div className="smx-better border-ink/15 max-md:border-b lg:border-b">
          <img
            src="/home/book.webp"
            srcSet="/home/book-180.webp 180w, /home/book-280.webp 280w, /home/book.webp 360w"
            sizes="(min-width: 768px) 340px, 200px"
            alt=""
            width={360}
            height={342}
            loading="lazy"
            decoding="async"
          />
          <h2 id="better-title" className="mb-0 text-balance font-display text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em] text-primary xl:text-[40px]">
            When is {S.name} the better choice?
          </h2>
          <p className="mt-3 text-pretty text-base leading-relaxed text-ink md:max-lg:mt-0 md:max-lg:border-t md:max-lg:border-ink/15 md:max-lg:pt-7 xl:mt-4">
            {NOT_YET} Here&rsquo;s when {S.name} is the better fit.
          </p>
        </div>

        <div className="mt-8 grid gap-9 md:mt-10 md:grid-cols-3 md:gap-8 lg:mt-12 lg:gap-14">
          {BETTER.map(({ Icon, title, body }) => (
            <div key={title}>
              <Icon size={28} className="text-ink" aria-hidden />
              <h3 className="mb-0 mt-4 text-balance font-display text-xl font-extrabold leading-snug tracking-[-0.02em] text-ink">{title}</h3>
              <p className="mt-2 text-pretty text-base leading-relaxed text-ink">{body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
