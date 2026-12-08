// Grow → Badges. What the host holds, what every automatic badge needs and how
// close they are, and — if they hold Needs Improvement — what triggered it and
// how it clears. Data: GET /vendor/badges (badgeHostController); the server
// words every step, this page only lays it out.
import { useCallback, useEffect, useState } from 'react';
import { getMyBadges } from '../../services/api';
import { ErrorState, Skeleton } from '../../components/dashboard/ui';
import { useRegisterRefresh } from '../../components/dashboard/ui/refreshContext';
import { cn } from '../../components/dashboard/ui/v2';
import GrowShell, { CardHead, Empty, card } from './GrowShell';
import { badgeSummary, stepText, stepPct } from './growModel';

const Icon = ({ b, size = 'h-14 w-14' }) => (b.image_url
  ? <img src={b.image_url} alt="" aria-hidden="true" className={cn(size, 'shrink-0 object-contain', !b.earned && 'opacity-40 grayscale')} />
  : <span aria-hidden="true" className={cn(size, 'shrink-0 rounded-full bg-blush')} />);

const Step = ({ s }) => (
  <li className="text-[13px]">
    <div className="flex items-center justify-between gap-3">
      <span className={cn('min-w-0', s.met ? 'text-ink' : 'text-muted')}>{s.met ? '✓ ' : ''}{stepText(s)}</span>
    </div>
    {stepPct(s) !== null && !s.met && (
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-blush" role="progressbar"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={stepPct(s)} aria-label={stepText(s)}>
        <div className="h-full rounded-full bg-maroon" style={{ width: `${stepPct(s)}%` }} />
      </div>
    )}
  </li>
);

const BadgeRow = ({ b }) => (
  <li className="flex gap-4 px-5 py-4 sm:px-6">
    <Icon b={b} />
    <div className="min-w-0 flex-1">
      <p className="mb-0 text-[14.5px] font-semibold text-ink">{b.name}</p>
      {b.description && <p className="mb-0 mt-0.5 text-[13px] text-muted">{b.description}</p>}
      {b.manual && !b.earned && <p className="mb-0 mt-1.5 text-[13px] italic text-faint">Awarded by the Meeticulous team.</p>}
      {!b.earned && b.steps.length > 0 && <ul className="mb-0 mt-2 flex list-none flex-col gap-2 p-0">{b.steps.map((s, i) => <Step key={i} s={s} />)}</ul>}
    </div>
  </li>
);

export default function GrowBadges() {
  const [badges, setBadges] = useState(undefined); // undefined = loading, null = failed
  const load = useCallback(() => getMyBadges()
    .then(({ data }) => setBadges(Array.isArray(data?.badges) ? data.badges : []))
    .catch(() => setBadges(null)), []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);

  const warning = badges?.find((b) => b.warning);
  const earned = (badges || []).filter((b) => b.earned && !b.warning);
  const toEarn = (badges || []).filter((b) => !b.earned);

  return (
    <GrowShell sub="Badges show on your public page. Earn them automatically as you host.">
      {badges === undefined && <Skeleton className="h-64 rounded-[24px]" />}
      {badges === null && <ErrorState message="Couldn't load your badges." onRetry={load} />}

      {warning && (
        <section aria-labelledby="bd-warn" className={cn(card, 'overflow-hidden border border-error-fg/20 bg-error-bg')}>
          <div className="flex gap-4 px-5 py-5 sm:px-6">
            <Icon b={warning} />
            <div className="min-w-0">
              <h2 id="bd-warn" className="mb-0 font-display text-[18px] font-bold tracking-[-0.02em] text-error-fg">Your page shows Needs Improvement</h2>
              <p className="mb-0 mt-1 text-[13.5px] text-ink/80">Guests can see it. It clears on its own once the reason below is fixed.</p>
              <ul className="mb-0 mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[13.5px] text-ink">
                {(warning.clear || []).map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
          </div>
        </section>
      )}

      {badges && (
        <section aria-labelledby="bd-earned" className={cn(card, 'overflow-hidden')}>
          <CardHead id="bd-earned" title="Your badges" sub={badgeSummary(earned.length)} />
          {earned.length
            ? <ul className="mb-0 list-none divide-y divide-neutral-100 p-0">{earned.map((b) => <BadgeRow key={b.id} b={b} />)}</ul>
            : <Empty compact title="No badges yet" body="Your first one is closer than you think. See what each badge needs below." />}
        </section>
      )}

      {badges && toEarn.length > 0 && (
        <section aria-labelledby="bd-next" className={cn(card, 'overflow-hidden')}>
          <CardHead id="bd-next" title="Badges to earn" sub="Closest first. They update every hour." />
          <ul className="mb-0 list-none divide-y divide-neutral-100 p-0">{toEarn.map((b) => <BadgeRow key={b.id} b={b} />)}</ul>
        </section>
      )}
    </GrowShell>
  );
}
