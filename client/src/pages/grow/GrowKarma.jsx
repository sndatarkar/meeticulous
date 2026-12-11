// Grow → Karma (flag `karma`). Level, season rank, every karma change with its
// reason, and how karma is earned. Data: GET /vendor/karma (karmaController).
// Spec: docs/superpowers/specs/2026-12-11-karma-leaderboard-design.md §10.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getMyKarma, setLeaderboardListing } from '../../services/api';
import { ErrorState, Skeleton } from '../../components/dashboard/ui';
import { useRegisterRefresh } from '../../components/dashboard/ui/refreshContext';
import { cn } from '../../components/dashboard/ui/v2';
import GrowShell, { CardHead, Empty, card } from './GrowShell';

const fmt = (n) => Number(n || 0).toLocaleString('en-IN');
const signed = (n) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(Math.abs(n))}` : '0');
const when = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Level({ k }) {
  const { level, lifetime } = k;
  const next = level.next;
  const span = next ? next.min - level.min : 1;
  const pct = next ? Math.min(100, Math.round(((lifetime - level.min) / span) * 100)) : 100;
  return (
    <section aria-labelledby="k-level" className={cn(card, 'p-5 sm:p-6')}>
      <p className="mb-0 text-[13px] text-muted">Level {level.level} of 7</p>
      <h2 id="k-level" className="mb-0 mt-1 font-display text-[28px] font-extrabold tracking-[-0.03em] text-maroon">{level.name}</h2>
      <p className="mb-0 mt-1 text-[15px] text-ink">{fmt(lifetime)} karma, all time</p>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-blush" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}
        aria-label={next ? `${pct}% of the way to ${next.name}` : 'Top level'}>
        <div className="h-full rounded-full bg-maroon" style={{ width: `${pct}%` }} />
      </div>
      <p className="mb-0 mt-2 text-[13px] text-muted">{next ? `${fmt(next.needed)} karma to ${next.name}` : 'You reached the top level.'}</p>
    </section>
  );
}

const Tile = ({ label, value, hint }) => (
  <div className="rounded-lg bg-white p-5">
    <p className="mb-0 text-[13px] text-muted">{label}</p>
    <p className="mb-0 mt-1 font-display text-[26px] font-extrabold tracking-[-0.03em] text-ink">{value}</p>
    {hint && <p className="mb-0 mt-1 text-[12.5px] text-muted">{hint}</p>}
  </div>
);

export default function GrowKarma() {
  const [k, setK] = useState(undefined); // undefined = loading, null = failed
  const load = useCallback(() => getMyKarma().then(({ data }) => setK(data)).catch(() => setK(null)), []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);

  const toggleListed = async () => {
    const listed = !k.listed;
    setK((cur) => ({ ...cur, listed }));
    try { await setLeaderboardListing(listed); toast.success(listed ? 'You are back on the leaderboard' : 'Hidden from public leaderboards'); }
    catch { setK((cur) => ({ ...cur, listed: !listed })); toast.error("Couldn't save. Try again."); }
  };

  const earn = (k?.rules || []).filter((r) => r.points > 0).sort((a, b) => b.points - a.points);
  const lose = (k?.rules || []).filter((r) => r.points < 0).sort((a, b) => a.points - b.points);

  return (
    <GrowShell sub="Karma grows with every guest you serve well. It decides your level and your place on the leaderboard.">
      {k === undefined && <Skeleton className="h-64 rounded-xl" />}
      {k === null && <ErrorState message="Couldn't load your karma." onRetry={load} />}

      {k && (
        <>
          <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
            <Level k={k} />
            <div className="grid grid-cols-2 gap-5">
              <Tile label="This season" value={signed(k.season)} hint="Last 90 days" />
              <Tile label="This month" value={signed(k.month)} />
              <div className="col-span-2 rounded-lg bg-white p-5">
                <p className="mb-0 text-[13px] text-muted">Leaderboard{k.rank?.profession ? ` · ${k.rank.profession.label}` : ''}</p>
                {k.rank ? (
                  <p className="mb-0 mt-1 text-[15px] text-ink">
                    <span className="font-display text-[26px] font-extrabold tracking-[-0.03em]">#{k.rank.position}</span> of {k.rank.of}
                    {k.rank.position > 1 && <span className="text-muted"> · {fmt(k.rank.toNext)} karma to #{k.rank.position - 1}</span>}
                  </p>
                ) : (
                  <p className="mb-0 mt-1 text-[14px] text-ink">Not ranked yet. 3 completed bookings this season puts you on the board.</p>
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <Link to={k.rank?.profession ? `/leaderboard/${k.rank.profession.slug}` : '/leaderboard'} className="text-[13.5px] font-semibold text-maroon hover:text-maroon-dark">
                    See the leaderboard
                  </Link>
                  <label className="flex cursor-pointer items-center gap-2 text-[13px] text-muted">
                    <input type="checkbox" className="h-4 w-4 accent-maroon" checked={!!k.listed} onChange={toggleListed} />
                    Show me on public leaderboards
                  </label>
                </div>
              </div>
            </div>
          </div>

          <section aria-labelledby="k-history" className={cn(card, 'overflow-hidden')}>
            <CardHead id="k-history" title="Your karma history" sub="Every change and why. Updates every hour." />
            {k.events.length ? (
              <ul className="mb-0 list-none divide-y divide-neutral-100 p-0">
                {k.events.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-6">
                    <div className="min-w-0">
                      <p className="mb-0 truncate text-[14.5px] text-ink">{e.reason}</p>
                      <p className="mb-0 text-[12.5px] text-muted">{when(e.at)}{e.capped ? ' · daily limit reached' : ''}</p>
                    </div>
                    <span className={cn('shrink-0 font-display text-[18px] font-extrabold tracking-[-0.02em]',
                      e.points > 0 ? 'text-success-fg' : e.points < 0 ? 'text-error-fg' : 'text-muted')}>
                      {signed(e.points)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty compact title="No karma yet" body="Your first completed booking earns your first karma." />
            )}
          </section>

          <section aria-labelledby="k-how" className={cn(card, 'overflow-hidden')}>
            <CardHead id="k-how" title="How karma works" sub="Plans and payments never earn karma. Only how you treat guests does." />
            <div className="grid gap-0 sm:grid-cols-2 sm:divide-x sm:divide-neutral-100">
              {[['Earn', earn], ['Lose', lose]].map(([title, list]) => (
                <div key={title} className="px-5 py-4 sm:px-6">
                  <h3 className="mb-2 text-[14px] font-semibold text-ink">{title}</h3>
                  <ul className="mb-0 flex list-none flex-col gap-2 p-0">
                    {list.map((r) => (
                      <li key={r.id} className="flex justify-between gap-3 text-[13.5px]">
                        <span className="text-ink/80">{r.label}{r.cap ? ` (up to ${r.cap} a day)` : ''}</span>
                        <span className={cn('shrink-0 font-semibold', r.points > 0 ? 'text-success-fg' : 'text-error-fg')}>{signed(r.points)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </GrowShell>
  );
}
