// Section 9: questions. One white card per question on cream, one shared axis with the
// heading. Native <details>, so it works before any script and with find-in-page.
// The entries come from the page, which also feeds them to the structured data.
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { S } from './facts';

export default function Faq({ faqs, children }) {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 bg-canvas px-5 py-16 sm:px-8 sm:py-20 lg:py-32">
      <div className="mx-auto max-w-[720px]">
        <h2 id="faq-title" className="mb-0 text-balance font-display text-[38px] font-extrabold leading-[1.08] tracking-[-0.03em] text-primary md:text-center lg:text-[56px]">
          {S.name} alternative: <span className="md:block">your questions</span>
        </h2>
        <p className="mt-5 text-base leading-relaxed text-ink md:text-center lg:mt-6 lg:text-lg">
          Weighing more than two tools? See{' '}
          <Link to="/compare" className="py-3 font-semibold text-primary underline underline-offset-4">every booking tool we compare</Link>.
        </p>
        <div className="mt-10 grid gap-3 md:mt-14 lg:gap-4">
          {faqs.map((f) => (
            <details key={f.q} name="faq" className="smx-faq rounded-xl bg-white">
              <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between gap-4 rounded-xl py-4 pl-5 pr-4 text-[17px] font-semibold leading-snug text-ink sm:gap-6 sm:pl-7 sm:pr-5 sm:text-lg [&::-webkit-details-marker]:hidden">
                <span className="text-balance">{f.q}</span>
                <span aria-hidden="true" className="smx-faq__chev flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand text-primary"><ChevronDown size={20} /></span>
              </summary>
              <p className="mb-0 px-5 pb-6 text-pretty text-base leading-relaxed text-ink sm:pb-7 sm:pl-7 sm:pr-20">{f.a}</p>
            </details>
          ))}
        </div>
        {children}
      </div>
    </section>
  );
}
