import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { getMembershipReceipt } from '../services/api';
import { KeptError } from './catalog/KeptKit';
import { btnSoft } from './guest/GuestKit';
import { fmtDate } from './guest/membershipActions';
import { rupees } from '../utils/membershipPricing';

// /user/memberships/receipts/:id — proof of one membership payment. Not a tax invoice: the host
// sells the membership, and this only records that the money was collected.
const Row = ({ label, children }) => (children ? (
  <div className="flex items-baseline justify-between gap-6 border-t border-neutral-200 py-3">
    <dt className="text-[14px] text-muted">{label}</dt>
    <dd className="m-0 break-words text-right text-[14px] font-semibold text-ink">{children}</dd>
  </div>
) : null);

export default function MembershipReceipt() {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => getMembershipReceipt(id).then(({ data }) => { setR(data.receipt); setError(false); }).catch(() => setError(true)), [id]);
  useEffect(() => { load(); }, [load]);

  if (error) return <KeptError what="this receipt" onRetry={load} />;
  if (!r) return <div aria-hidden="true" className="h-96 animate-pulse rounded-xl bg-white" />;
  const period = r.period_start && r.period_end ? `${fmtDate(r.period_start)} to ${fmtDate(r.period_end)}` : r.period_end ? `Until ${fmtDate(r.period_end)}` : null;
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div className="flex items-center justify-between print:hidden">
        <Link to={r.host?.username ? `/user/memberships/${r.host.username}` : '/user/memberships'} className="inline-flex items-center gap-2 text-[14px] font-semibold text-muted hover:text-maroon hover:no-underline">
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </Link>
        <button type="button" onClick={() => window.print()} className={btnSoft}><Printer size={16} aria-hidden="true" /> Print or save</button>
      </div>
      <article className="rounded-xl bg-white p-6 sm:p-8">
        <h1 className="mb-1 font-display text-[28px] font-bold tracking-[-0.03em] text-ink">Payment receipt</h1>
        <p className="mb-6 text-[14px] text-muted">{r.number}</p>
        <p className="mb-6 font-display text-[34px] font-bold tracking-[-0.03em] text-ink">{rupees(r.amount)}</p>
        <dl className="m-0">
          <Row label="Status">{r.status === 'refunded' ? 'Refunded' : 'Paid'}</Row>
          <Row label="Date">{fmtDate(r.paid_at)}</Row>
          <Row label="For">{`${r.tier_name || 'Membership'}${r.kind === 'upgrade' ? ' (upgrade, for the days left)' : ' membership'}`}</Row>
          <Row label="Period">{period}</Row>
          <Row label="Provided by">{r.host?.name}</Row>
          <Row label="Payment collected by">{r.collected_by}</Row>
          <Row label="Payment ID">{r.payment_id}</Row>
        </dl>
        <p className="mb-0 mt-6 text-[13px] leading-relaxed text-muted">This is a payment receipt, not a tax invoice. The price includes all taxes.</p>
      </article>
    </div>
  );
}
