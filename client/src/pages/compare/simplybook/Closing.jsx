// Closing call to action on /compare/simplybook-alternative
// (docs/compare-simplybook-redesign.md, step 10).
//
// Layout follows simplybook.me's "Get started" block: a mascot on the left, then a heading, one
// line of text and two buttons on the right. Pal (bookings) is the page's only mascot.

import { Link } from 'react-router-dom';
import { FREE, commission } from './facts';
import { TITLE } from './shared';

export default function Closing() {
  // The FAQ above is on white too, so its bottom padding is the whole gap: none is added here.
  return (
    <section aria-labelledby="closing-title" className="bg-white px-5 pb-16 sm:px-8 sm:pb-20 lg:pb-[100px]">
      <div className="mx-auto grid max-w-[1160px] items-center gap-8 rounded-3xl bg-blush px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14 lg:px-14 lg:py-16 xl:gap-20 xl:px-20">
        <span aria-hidden="true" className="mx-auto grid h-[212px] w-[212px] place-items-center rounded-full bg-white lg:h-[340px] lg:w-[340px]">
          <img src="/about/mascot-pal.png" alt="" width="400" height="400" loading="lazy" className="h-[180px] w-[180px] lg:h-[300px] lg:w-[300px]" />
        </span>
        <div className="text-center lg:text-left">
          <h2 id="closing-title" className={`${TITLE} max-[359px]:text-[30px] lg:text-left`}>Start free, with <span className="whitespace-nowrap text-rose">no booking cap</span></h2>
          <p className="mx-auto mb-0 mt-5 max-w-[500px] text-balance text-base leading-relaxed text-ink sm:text-lg sm:leading-relaxed lg:mx-0">
            The {FREE} plan has no monthly fee and takes UPI and cards at booking. You pay {commission.free} per paid booking, payment charge and tax included.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <Link to="/become-a-host" className="mt-btn mt-btn--l hover:text-white hover:no-underline">Start free</Link>
            <Link to="/pricing" className="mt-btn mt-btn--l mt-btn--secondary hover:no-underline">See both plans</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
