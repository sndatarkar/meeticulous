import ServiceCard from '../guest/FindServiceCard';

const grid = 'grid grid-cols-1 gap-x-[var(--space-5)] gap-y-[var(--space-6)] sm:grid-cols-2 lg:grid-cols-4';

// Service cards, or their placeholders while the first answer is on its way.
// `dim` keeps the previous results readable while the next ones load.
export default function ServiceGrid({ services, loading = false, dim = false, count = 8, rankOffset = 0 }) {
  if (loading) {
    return (
      <div className={grid} aria-busy="true">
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
    <div className={`${grid} transition-opacity duration-150 ${dim ? 'opacity-60' : ''}`}>
      {services.map((service, index) => (
        <ServiceCard key={service.id || index} service={service} rank={rankOffset + index + 1} />
      ))}
    </div>
  );
}

export function LoadError({ onRetry }) {
  return (
    <div role="alert" className="rounded-xl border border-[var(--border-1)] bg-[var(--bg-page)] px-[var(--space-6)] py-[var(--space-11)] text-center">
      <p className="m-0 font-heading text-lg font-bold text-[var(--fg-heading)]">We couldn’t load the services</p>
      <p className="m-0 mt-[var(--space-2)] text-sm text-[var(--fg-2)]">They may be unavailable for a moment. Please try again.</p>
      <button type="button" onClick={onRetry} className="mt-btn mt-btn--primary mt-[var(--space-5)]">Try again</button>
    </div>
  );
}
