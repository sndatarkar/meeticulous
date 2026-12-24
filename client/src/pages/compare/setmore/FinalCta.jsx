// Section 11: the closing call to action, directly above the site footer. The footer is
// a darker maroon, so the band ends in round corners on a strip of cream: two areas, not one.
import { Link } from 'react-router-dom';
import { FREE_PLAN } from '../../../data/plans';

export default function FinalCta() {
  return (
    <section aria-labelledby="start-title" className="bg-canvas pb-5 lg:pb-7">
      <div className="smx-final relative flex items-center overflow-hidden bg-primary px-5 py-16 sm:px-8">
        <div className="relative mx-auto w-full max-w-[760px] md:text-center">
          <h2 id="start-title" className="mb-0 font-display text-[32px] font-extrabold leading-[1.1] tracking-[-0.03em] text-white md:text-[40px] lg:text-[48px]">
            <span className="block text-balance">Your clients already pay by UPI.</span>{' '}
            <span className="block text-balance">Let them book that way too.</span>
          </h2>
          <p className="mb-0 mt-5 text-pretty text-base leading-relaxed text-sand lg:text-lg">
            Start on the free {FREE_PLAN.name} plan and share your booking link.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row md:justify-center lg:mt-10">
            <Link to="/become-a-host" className="mt-btn mt-btn--l mt-btn--onbrand hover:no-underline">Start free</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
