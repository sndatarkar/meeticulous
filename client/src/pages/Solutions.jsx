// /solutions — the by-profession hub for professionals (guests use /explore).
//
// The category grid and the "More for clinics" line below it link every
// /for/:profession page in static HTML, so those pages aren't orphaned in the
// SEO audit (its original job). CATEGORIES is hand-mapped to the /for/* profession
// pages — keep it in sync with scripts/prerender.mjs when a profession is added.
//
// Styling follows the homepage house style (pages/Home.jsx): canvas/ink/primary
// tokens, soft rounded cards, orange uppercase eyebrows, Reveal scroll-ins.
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
} from 'lucide-react';
import Seo from '../components/common/Seo';
import Reveal from '../components/home/Reveal';
import { ogCard } from '../config/ogImages';
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, marketingEntityJsonLd } from '../utils/seo';
import { CATEGORIES, MORE_CATEGORIES } from '../data/solutionProfessions';
import ProfessionCategories from '../components/solutions/ProfessionCategories';
import SolutionsHeroVisual from '../components/solutions/SolutionsHeroVisual';
import WhyMeeticulous from '../components/solutions/WhyMeeticulous';

const TITLE = 'Booking Software by Profession | Meeticulous';
const DESCRIPTION =
  'Online booking built for your profession, from coaches and consultants to clinics and studios. See how your clients book a slot and pay you by UPI or card.';

const CHIPS = [
  { label: 'Coaches', to: '/for/coaches' },
  { label: 'Consultants', to: '/for/business-consultant' },
  { label: 'Clinics', to: '/for/doctors' },
  { label: 'Tutors', to: '/for/tutors' },
];

// The page for what someone typed, by label, subtitle or tag.
const findProfession = (q) => {
  const s = q.trim().toLowerCase();
  if (!s) return undefined;
  return [...CATEGORIES, ...MORE_CATEGORIES].find((c) => [c.label, c.sub, ...(c.tags || [])].join(' ').toLowerCase().includes(s));
};

// Unverified marketing figures (50K+ sessions, 4.9/5, 10K+ experts) removed
// 2026-12-08, brand audit: only state numbers we can source.



export default function Solutions() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const goSearch = (e) => {
    e.preventDefault();
    const match = findProfession(query);
    if (match) navigate(match.to);
    else document.getElementById('professions')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const jsonLdItems = [...CATEGORIES, ...MORE_CATEGORIES].map((c) => ({ name: c.label, url: c.to }));

  return (
    <div className="overflow-x-clip bg-canvas text-ink">
      <Seo
        title={TITLE}
        description={DESCRIPTION}
        image={ogCard('solutions')}
        canonical={`${SITE_URL}/solutions`}
        jsonLd={[
          collectionPageJsonLd({ name: TITLE, description: DESCRIPTION, url: '/solutions', items: jsonLdItems }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Solutions', path: '/solutions' }] }),
          // Directory page: brand entity only, no reviewed-by byline.
          marketingEntityJsonLd('/solutions', { byline: false }),
        ]}
      />

      {/* ════════════════ HERO ════════════════ */}
      <section className="solutions-hero px-5 py-12 sm:px-8 lg:py-14">
        <div className="solutions-hero__layout">
          <div>
            <Reveal instant as="p" className="solutions-hero__eyebrow">
              Your work. Your terms.
            </Reveal>
            <Reveal instant as="h1" delay={0.05} className="">
              Booking software for the work you do.
            </Reveal>
            <Reveal instant as="p" delay={0.12} className="solutions-hero__description">
              Pick your profession and see how clients book and pay you, from one link that
              is yours.
            </Reveal>

            <Reveal instant delay={0.18}>
              <form
                onSubmit={goSearch}
                role="search"
                className="solutions-hero__search"
              >
                <Search size={20} className="shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your profession..."
                  aria-label="What do you do?"
                  className="flex-1"
                />
                <button
                  type="submit"
                  className="transition-opacity hover:opacity-90"
                >
                  Find my page
                </button>
              </form>
            </Reveal>

            <Reveal instant delay={0.24} className="solutions-hero__chips">
              {CHIPS.map((chip) => (
                <Link
                  key={chip.to}
                  to={chip.to}
                  className="transition-colors"
                >
                  {chip.label}
                </Link>
              ))}
            </Reveal>
          </div>

          <Reveal instant delay={0.1}>
            <SolutionsHeroVisual />
          </Reveal>
        </div>
      </section>

      {/* Profession directory — illustrated category browser. */}
      <section id="professions" className="solutions-directory scroll-mt-20 px-5 py-16 sm:px-8 lg:py-24">
        <div className="mx-auto max-w-6xl">
          <ProfessionCategories />

          {/* Professions with a page but no illustrated card yet. */}
          <p className="mt-6 text-sm text-neutral-500">
            More professions:{' '}
            {MORE_CATEGORIES.map((c, i) => (
              <span key={c.to}>
                {i > 0 && ', '}
                <Link to={c.to} className="font-semibold text-ink underline underline-offset-2 hover:text-primary">{c.label}</Link>
              </span>
            ))}.
          </p>

          {/* Keep related discovery hubs reachable from the profession directory. */}
          <p className="mt-6 text-sm text-neutral-500">
            Comparing tools?{' '}
            <Link to="/compare" className="font-semibold text-ink underline underline-offset-2 hover:text-primary">
              See how Meeticulous stacks up
            </Link>, or read about our{' '}
            <Link to="/appointment-booking-software" className="font-semibold text-ink underline underline-offset-2 hover:text-primary">
              appointment booking software
            </Link>. Looking for someone to book?{' '}
            <Link to="/explore" className="font-semibold text-ink underline underline-offset-2 hover:text-primary">
              Explore professionals
            </Link>{' '}
            or browse{' '}
            <Link to="/services" className="font-semibold text-ink underline underline-offset-2 hover:text-primary">
              services by profession
            </Link>.
          </p>
        </div>
      </section>

      <WhyMeeticulous />

    </div>
  );
}
