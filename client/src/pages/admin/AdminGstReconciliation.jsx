// AdminGstReconciliation.jsx — /admin/gst/reconciliation.
// Internal cross-check: invoices less credit notes (GST source of truth) vs the ledger's GST
// Payable control account (2100). External GST-portal/GSP source is not
// connected (framework hook only).
import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { PageHeader, Card, Badge, StatRow } from '../../components/admin/ui';
import { adminGstReconciliation } from '../../services/api';
import { inr, PeriodFilter, defaultPeriod, periodParams, GstTabs } from './gstShared';
import { H2, LoadError } from './pageBits';

export default function AdminGstReconciliation() {
  const [period, setPeriod] = useState(defaultPeriod);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGstReconciliation(periodParams(period));
      setData(res.data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load reconciliation');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const matched = data?.status === 'matched';

  return (
    <div className="space-y-5">
      <PageHeader title="GST Reconciliation" subtitle="Invoices vs ledger GST Payable (2100) — internal control check"
        actions={data && !loading && <Badge tone={matched ? 'ok' : 'danger'}>{data.status}</Badge>} />
      <GstTabs />
      <PeriodFilter value={period} onChange={setPeriod} />

      {!loading && !data && <LoadError onRetry={load}>Could not load reconciliation for this period.</LoadError>}

      <StatRow loading={loading} className="!mb-0" cards={[
        { label: 'Our GST (invoices less credit notes)', icon: 'receipt', value: data ? inr(data.ours?.gst) : '—',
          sub: data && `${data.ours?.invoices} invoices${data.ours?.creditNotes ? `, less ${data.ours.creditNotes} credit note${data.ours.creditNotes === 1 ? '' : 's'} (${inr(data.ours.creditNoteGst)})` : ''}`,
          info: 'GST on the invoices issued in this period, with credit notes taken off.' },
        { label: 'Ledger GST movement (2100)', icon: 'layers', value: data?.ledger?.found ? inr(data.ledger.gst) : '—',
          sub: data && (data.ledger?.found ? `credit ${inr(data.ledger.credit)} · debit ${inr(data.ledger.debit)}` : 'GST Payable account not found'),
          info: 'What the GST Payable account in the ledger moved by in this period.' },
        { label: 'Difference', icon: 'swap', iconColor: matched ? 'green' : 'amber', value: data ? inr(data.difference) : '—', sub: data?.status,
          info: 'The gap between the two. Zero means the invoices and the ledger agree.' },
      ]} />

      {data && !loading && (
        <>
          {data.reason && (
            <Card>
              <h2 className={H2}>Why they differ</h2>
              <p className="mt-1 text-[13px] adm-t2">{data.reason}</p>
              <p className="mt-2 text-[12px] adm-t3">A booking refund reverses GST in the ledger and issues a credit note for the same amount. Refunds from before credit notes have none, so they still show as a difference.</p>
            </Card>
          )}

          <Card>
            <h2 className={H2}>External source</h2>
            <p className="mt-1 text-[13px] adm-t3">Not connected. GST-portal / GSP / accounting-software reconciliation can be wired into this framework later — no external integration is built.</p>
          </Card>
        </>
      )}
    </div>
  );
}
