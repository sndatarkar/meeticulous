// Grow → Badges (badges_v2): the trophy shelf. Three to a row on every screen,
// earned medals glint, locked ones show a progress ring, and every card opens
// the badge's own page (/dashboard/grow/badges/:slug) where the Earn flow runs.
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, Skeleton } from '../../../components/dashboard/ui';
import { cn } from '../../../components/dashboard/ui/v2';
import GrowShell, { card } from '../GrowShell';
import Medallion from './Medallion';
import useMyBadges from './useMyBadges';
import {
  FILTERS, badgePath, earnActionOf, matchesFilter, nextUp, progressOf, shelfBadges, sortShelf, statusLine, teamBadges,
} from './badgeModel';
import './badges.css';

const Tally = ({ earned, total }) => (
  <div className="flex items-center gap-4">
    <p className="mb-0 font-display text-[34px] font-extrabold leading-none tracking-[-0.03em] text-maroon">
      {earned}<span className="text-[20px] text-faint">/{total}</span>
    </p>
    <div className="min-w-0">
      <div className="h-2 w-36 overflow-hidden rounded-full bg-blush" role="progressbar" aria-valuemin={0} aria-valuemax={total}
        aria-valuenow={earned} aria-label="Badges earned">
        <div className="h-full rounded-full bg-maroon transition-[width] duration-500" style={{ width: `${total ? (earned / total) * 100 : 0}%` }} />
      </div>
      <p className="mb-0 mt-1.5 text-[13px] text-muted">earned · they show on your page</p>
    </div>
  </div>
);

const NextUp = ({ b }) => {
  const a = earnActionOf(b);
  return (
    <Link to={badgePath(b.slug)} className="bdg-next flex items-center gap-4 p-4 text-left no-underline sm:gap-5 sm:px-5">
      <Medallion badge={b} size={64} />
      <div className="min-w-0 flex-1">
        <p className="mb-0 text-[15px] font-semibold leading-tight text-ink">Next up: {b.name}</p>
        <p className="mb-0 mt-0.5 text-[13px] text-muted">{statusLine(b)}</p>
      </div>
      <span className="bdg-btn hidden sm:inline-flex">{a.label}</span>
    </Link>
  );
};

const Card = ({ b, i }) => {
  const a = earnActionOf(b);
  return (
    <Link to={badgePath(b.slug)} aria-label={`${b.name}. ${statusLine(b)}`}
      className={cn('bdg-card gap-2 px-2 pb-3 pt-4 sm:gap-2.5 sm:px-4 sm:pb-4 sm:pt-6', b.earned && 'bdg-card--earned')}
      style={{ '--bdg-delay': `${((i * 0.9) % 6).toFixed(1)}s` }}>
      <Medallion badge={b} size={null} className="h-[72px] w-[72px] sm:h-[120px] sm:w-[120px]" />
      <p className="mb-0 mt-1 line-clamp-2 min-h-[2.5em] text-[13px] font-semibold leading-tight text-ink sm:text-[15px]">{b.name}</p>
      <p className="mb-0 hidden text-[13px] text-muted sm:block">{statusLine(b)}</p>
      {!b.earned && progressOf(b) > 0 && (
        <span aria-hidden="true" className="block h-1 w-3/5 overflow-hidden rounded-full bg-blush">
          <span className="block h-full rounded-full bg-maroon" style={{ width: `${progressOf(b)}%` }} />
        </span>
      )}
      <span className="mt-auto flex w-full justify-center pt-1 sm:mt-1">
        {b.earned
          ? <span className="bdg-tag">On your page</span>
          : a
            ? <span className="bdg-btn bdg-btn--sm">{a.short}</span>
            : <span className="bdg-tag">Earns itself</span>}
      </span>
    </Link>
  );
};

export default function BadgeShelf() {
  const { badges, reload } = useMyBadges();
  const [filter, setFilter] = useState('All');

  const shelf = useMemo(() => sortShelf(shelfBadges(badges || [])), [badges]);
  const team = useMemo(() => teamBadges(badges || []), [badges]);
  const warning = badges?.find((b) => b.warning);
  const next = useMemo(() => nextUp(badges || []), [badges]);
  const shown = shelf.filter((b) => matchesFilter(b, filter));
  const earned = shelf.filter((b) => b.earned).length;

  return (
    <GrowShell sub="Earn them as you host. Each one shows on your page.">
      {badges === undefined && <Skeleton className="h-96 rounded-xl" />}
      {badges === null && <ErrorState message="Couldn't load your badges." onRetry={reload} />}

      {warning && (
        <Link to={badgePath(warning.slug)} className={cn(card, 'bdg-card flex-row items-center gap-4 p-4 text-left sm:p-5')}>
          <Medallion badge={{ ...warning, earned: false }} size={56} />
          <div className="min-w-0 flex-1">
            <p className="mb-0 text-[15px] font-semibold text-error-fg">Your page shows Needs Improvement</p>
            <p className="mb-0 mt-0.5 text-[13.5px] text-muted">Guests can see it. Open it to see why and how it clears.</p>
          </div>
        </Link>
      )}

      {badges && (
        <>
          <section aria-labelledby="bdg-title" className={cn(card, 'p-5 sm:p-6')}>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 id="bdg-title" className="mb-0 font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink">Your badges</h2>
              <Tally earned={earned} total={shelf.length} />
            </div>
          </section>

          {next && <NextUp b={next} />}

          <div role="group" aria-label="Filter badges" className="dash-noscrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {FILTERS.map((f) => (
              <button key={f} type="button" className="bdg-chip" aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}</button>
            ))}
          </div>

          {shown.length
            ? <div className="grid grid-cols-3 gap-2 sm:gap-4">{shown.map((b, i) => <Card key={b.id} b={b} i={i} />)}</div>
            : <p className="mb-0 rounded-xl bg-white px-5 py-8 text-center text-[14px] text-muted">Nothing here yet.</p>}

          {team.length > 0 && (
            <section aria-labelledby="bdg-team" className={cn(card, 'p-5 sm:p-6')}>
              <h2 id="bdg-team" className="mb-0 font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink">Awarded by the Meeticulous team</h2>
              <p className="mb-0 mt-1 text-[13.5px] text-muted">You can't apply for these. The team gives them to hosts who stand out.</p>
              <ul className="mb-0 mt-4 grid list-none grid-cols-3 gap-3 p-0 sm:grid-cols-5 lg:grid-cols-9">
                {team.map((b) => (
                  <li key={b.id} className="flex flex-col items-center gap-1.5 text-center">
                    <Medallion badge={b} size={48} />
                    <span className="text-[12px] leading-tight text-muted">{b.name}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </GrowShell>
  );
}
