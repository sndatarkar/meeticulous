// Section 10: every other comparison, as compact link cards. It shares the cream ground
// of the questions above, so a hairline the width of the page's content opens it.
import { Link } from 'react-router-dom';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { COMPETITOR_LIST } from '../../../data/competitors';

const OTHERS = COMPETITOR_LIST.filter((c) => c.key !== 'setmore');
const favicon = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

const CARD = 'smx-more flex h-full min-h-[72px] items-center gap-3 rounded-xl py-3 pl-3.5 pr-5 text-[15px] font-semibold leading-snug hover:no-underline';
const CHIP = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full';

export default function Related() {
  return (
    <section aria-labelledby="related-title" className="bg-canvas px-5 pb-16 sm:px-8 sm:pb-20 lg:pb-32">
      <div className="mx-auto max-w-[1160px] border-t border-ink/10 pt-12 sm:pt-16 lg:pt-20">
        <h2 id="related-title" className="mb-0 text-balance font-display text-[32px] font-extrabold leading-[1.12] tracking-[-0.03em] text-primary lg:text-[40px]">
          More comparisons
        </h2>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:mt-10 lg:grid-cols-3 lg:gap-4">
          {OTHERS.map((c) => (
            <li key={c.key}>
              <Link to={c.path} className={`${CARD} bg-white text-ink hover:text-ink`}>
                <span className={`${CHIP} bg-canvas`}>
                  <img src={favicon(c.domain)} alt="" width={20} height={20} loading="lazy" decoding="async" className="h-5 w-5" />
                </span>
                {/* A long name moves to the second line whole. */}
                <span>Meeticulous vs <span className="whitespace-nowrap">{c.name}</span></span>
                <ArrowRight size={18} className="smx-more__go ml-auto shrink-0 text-primary" aria-hidden />
              </Link>
            </li>
          ))}
          {/* An odd last card fills its row when there are two columns. */}
          <li className="sm:max-lg:odd:col-span-2">
            <Link to="/compare" className={`${CARD} bg-sand text-primary hover:text-primary`}>
              <span className={`${CHIP} bg-white`}><LayoutGrid size={20} aria-hidden /></span>
              All booking tool comparisons
              <ArrowRight size={18} className="smx-more__go ml-auto shrink-0" aria-hidden />
            </Link>
          </li>
        </ul>
      </div>
    </section>
  );
}
