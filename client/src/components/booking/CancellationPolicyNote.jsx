import { Link } from 'react-router-dom';
import { cancellationSegments } from '../../lib/cancellationPolicy';

/**
 * CancellationPolicyNote — discloses the cancellation/refund policy on the booking
 * page BEFORE payment (closes the disclosure gap Refund.jsx flags). Shows the tiers
 * that will apply to this booking; defaults to the standard policy, and once
 * per-host policies go live (P3) it renders the service's resolved `tiers`.
 * `plain` drops the card and the heading, for a sheet that already has a title.
 */
export default function CancellationPolicyNote({ tiers, className = '', plain = false }) {
  const segments = cancellationSegments(tiers);
  if (plain) {
    return (
      <div className={className}>
        <ul className="m-0 list-none divide-y divide-neutral-200 p-0">
          {segments.map((s) => (
            <li key={s.when} className="flex items-baseline justify-between gap-3 py-2.5 text-sm">
              <span className="text-muted">Cancel {s.when}</span>
              <span className="shrink-0 font-semibold text-ink">{s.pct}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">
          Refunds are on the service price; the Platform Fee is non-refundable.{' '}
          <Link to="/refund" target="_blank" rel="noreferrer" className="underline">Full policy</Link>
        </p>
      </div>
    );
  }
  return (
    <div className={`rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-3 ${className}`}>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
        Cancellation policy
      </div>
      <ul className="space-y-1">
        {segments.map((s) => (
          <li key={s.when} className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-gray-600">Cancel {s.when}</span>
            <span className="shrink-0 font-semibold text-gray-900">{s.pct}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10.5px] leading-snug text-gray-400">
        Refunds are on the service price; the Platform Fee is non-refundable.{' '}
        <Link to="/refund" target="_blank" rel="noreferrer" className="underline hover:text-gray-600">Full policy</Link>
      </p>
    </div>
  );
}
