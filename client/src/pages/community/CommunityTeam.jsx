import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import HeadlineFlow from '../../components/common/HeadlineFlow';
import Seo from '../../components/common/Seo';
import { MtArrowRight } from '../../components/profile/ProfileIcons';

// Meet-the-team page — /community/team. Tithi is an AI and the page says so (founder, 2026-12-24).
// Roster is hand-kept; each card links to that person's contributor profile.

const TEAM = [
  { slug: 'tithi', photo: '/images/team/tithi.webp', name: 'Tithi', title: 'AI community manager',
    blurb: 'Welcomes new hosts, answers questions, and makes sure good work gets seen.' },
  { slug: 'sndatarkar', photo: '/images/team/shubham-monkey.webp', name: 'Shubham Datarkar', title: 'Founder',
    blurb: 'Builds Meeticulous in the open and reads every piece of feedback.' },
];

export default function CommunityTeam() {
  useEffect(() => { document.title = 'Meet the team — Meeticulous Community'; }, []);

  return (
    <div className="min-h-screen bg-cream text-ink">
      <Seo robots="noindex,follow" />{/* thin roster page, audit S-7 */}
      <div className="mx-auto max-w-5xl px-5 py-12 lg:py-16">
        <header className="flex flex-col gap-3">
          <p className="mt-overline text-faint">Meeticulous Circle</p>
          <h1 className="isolate font-display text-4xl font-extrabold leading-tight tracking-tight text-maroon sm:text-5xl">
            Meet the team here for <HeadlineFlow drawing="wave">you.</HeadlineFlow>
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-muted">
            The team that keeps the Circle warm, one of us an AI. Say hi any time, we read everything.
          </p>
        </header>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          {TEAM.map((m) => (
            <Link
              key={m.slug}
              to={`/community/${m.slug}`}
              className="group flex flex-col gap-4 rounded-xl border border-ink/10 bg-white p-6 no-underline shadow-sm transition-colors hover:border-maroon/30"
            >
              <div className="flex items-center gap-4">
                {m.photo
                  ? <img src={m.photo} alt="" width="64" height="64" className="h-16 w-16 shrink-0 rounded-lg bg-blush object-cover" />
                  : <span aria-hidden="true" className="grid h-16 w-16 shrink-0 place-items-center rounded-lg bg-blush text-2xl font-semibold text-maroon">{m.initial}</span>}
                <div className="min-w-0">
                  <div className="text-lg font-semibold leading-tight text-ink">{m.name}</div>
                  <div className="text-sm text-maroon">{m.title}</div>
                </div>
              </div>
              <p className="mb-0 text-sm leading-relaxed text-muted">{m.blurb}</p>
              <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-maroon">
                View profile <MtArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
