import ServiceCard from '../guest/FindServiceCard';
import HostCard from './HostCard';
import { TYPES } from '../../config/exploreTypes';

const base = 'grid grid-cols-1 gap-x-[var(--space-5)] gap-y-[var(--space-6)] sm:grid-cols-2';
// Four a row. Host cards need about 280px each, so small laptops get three.
const columns = type => `${base} ${type === 'hosts' ? 'lg:grid-cols-3 xl:grid-cols-4' : 'lg:grid-cols-4'}`;

// Cards of one type, or their placeholders while the first answer is on its way.
// `dim` keeps the previous results readable while the next ones load.
export default function CardGrid({ type, items, loading = false, dim = false, count = 8, rankOffset = 0 }) {
  if (loading) {
    return (
      <div className={columns(type)} aria-busy="true">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} aria-hidden="true" className="rounded-xl border border-[var(--border-1)] p-[var(--space-4)] motion-safe:animate-pulse">
            <div className="aspect-[4/3] rounded-md bg-[var(--bg-sunken)]" />
            <div className="mt-[var(--space-6)] h-5 w-3/4 rounded bg-[var(--bg-sunken)]" />
            <div className="mt-[var(--space-3)] h-3 w-full rounded bg-[var(--bg-sunken)]" />
            <div className="mt-[var(--space-6)] h-[var(--space-9)] w-1/2 rounded-full bg-[var(--bg-sunken)]" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className={`${columns(type)} xs-results transition-opacity duration-150 ${dim ? 'opacity-60' : ''}`}>
      {items.map((item, index) => (type === 'hosts'
        ? <HostCard key={item.id} host={item} />
        : <ServiceCard key={item.id || index} type={type} service={item} rank={rankOffset + index + 1} />
      ))}
    </div>
  );
}

// data-load-error: scripts/prerender.mjs must never save this state as the page.
export function LoadError({ type, onRetry }) {
  return (
    <div role="alert" data-load-error className="rounded-xl border border-[var(--border-1)] bg-[var(--bg-page)] px-[var(--space-6)] py-[var(--space-11)] text-center">
      <p className="m-0 font-heading text-lg font-bold text-[var(--fg-heading)]">We couldn’t load the {TYPES[type].many}</p>
      <p className="m-0 mt-[var(--space-2)] text-sm text-[var(--fg-2)]">They may be unavailable for a moment. Please try again.</p>
      <button type="button" onClick={onRetry} className="mt-btn mt-btn--primary mt-[var(--space-5)]">Try again</button>
    </div>
  );
}
