// AdminGstInvoices.jsx — /admin/gst/invoices — tabbed invoice view + tax detail.
// Sales invoices and credit notes are real; purchase/debit/cancelled are empty by design
// (no input GST, no debit notes) and render the server's explanatory note.
import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader, Badge, Btn, Table, Tabs, Pager, Skeleton, TableSkeleton } from '../../components/admin/ui';
import { adminGstInvoices, adminGstInvoice, adminGstInvoiceDownload } from '../../services/api';
import { inr, PeriodFilter, defaultPeriod, periodParams, SOURCE_LABEL, downloadBlob, GstTabs, TAX_COLUMNS, fmtDate } from './gstShared';
import { Empty, LoadError } from './pageBits';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { toastError } from '../../utils/toastError';

const LIMIT = 50;
const TABS = [
  ['all', 'All'], ['sales', 'Sales'], ['purchase', 'Purchase'],
  ['credit', 'Credit Notes'], ['debit', 'Debit Notes'], ['cancelled', 'Cancelled'],
];
const COLUMNS = [
  { key: 'invoice_number', label: 'Invoice', className: 'whitespace-nowrap', render: (r) => <span className="font-semibold adm-t1">{r.invoice_number}</span> },
  { key: 'issued_at', label: 'Date', className: 'whitespace-nowrap', render: (r) => fmtDate(r.issued_at) },
  ...TAX_COLUMNS,
];

export default function AdminGstInvoices() {
  const [period, setPeriod] = useState(defaultPeriod);
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ rows: [], total: 0, empty: false, note: '' });
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGstInvoices({ ...periodParams(period), tab, page, limit: LIMIT });
      setState({ rows: res.data.rows || [], total: res.data.total || 0, empty: !!res.data.empty, note: res.data.note || '' });
    } catch (e) {
      toastError(e, 'Failed to load invoices');
      setState({ rows: [], total: 0, empty: false, note: '', failed: true });
    } finally {
      setLoading(false);
    }
  }, [period, tab, page]);

  useEffect(() => { load(); }, [load]);

  const openDetail = async (id) => {
    setDetail({ loading: true });
    try {
      const res = await adminGstInvoice(id);
      setDetail({ loading: false, ...res.data });
    } catch (e) {
      toastError(e, 'Failed to load invoice');
      setDetail(null);
    }
  };

  const noun = tab === 'credit' ? 'credit notes' : 'invoices';

  return (
    <div className="space-y-5">
      <PageHeader title="GST Invoices" subtitle="Tax invoices with CGST/SGST/IGST breakdown" />
      <GstTabs />
      <PeriodFilter value={period} onChange={(v) => { setPage(1); setPeriod(v); }} />
      <Tabs label="Invoice type" options={TABS} value={tab} onChange={(key) => { setPage(1); setTab(key); }} />

      {loading ? <TableSkeleton rows={8} cols={8} />
        : state.failed ? <LoadError onRetry={load}>Could not load the {noun}.</LoadError>
          : (
            <Table columns={COLUMNS} rows={state.rows} rowKey={(r) => r.id} onRowClick={(r) => openDetail(r.id)}
              empty={<Empty>{state.empty ? state.note : `No ${noun} in this period.`}</Empty>}
              footer={!state.empty && <Pager page={page} total={state.total} pageSize={LIMIT} onPage={setPage} noun={noun} />} />
          )}

      {detail && <InvoiceDetailModal detail={detail} onClose={() => setDetail(null)} />}
    </div>
  );
}

function InvoiceDetailModal({ detail, onClose }) {
  const inv = detail.invoice;
  const [downloading, setDownloading] = useState(false);
  const download = async () => {
    if (!inv) return;
    setDownloading(true);
    try {
      const res = await adminGstInvoiceDownload(inv.id);
      downloadBlob(res, `${inv.invoice_number || 'invoice'}.html`);
    } catch (e) {
      toastError(e, 'Failed to download invoice');
    } finally {
      setDownloading(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="adm-card rounded-md p-6 w-full max-w-lg max-h-[90vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
        {detail.loading ? (
          <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-8" />)}</div>
        ) : !inv ? (
          <div className="adm-t3">Invoice not found.</div>
        ) : (
          <>
            <div className="flex items-start justify-between mb-4">
              <div>
                <div className="text-lg font-semibold">{inv.invoice_number}</div>
                <div className="text-xs adm-t3">{fmtDate(inv.issued_at)} · <span className="capitalize">{SOURCE_LABEL[inv.source_type] || inv.source_type}</span> · {detail.ratePct}% GST</div>
              </div>
              <div className="flex items-center gap-2">
                <Btn variant="outline" size="sm" onClick={download} disabled={downloading}>{downloading ? 'Downloading…' : 'Download'}</Btn>
                <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus" aria-label="Close"><Ic d={IC.x} size={18} /></button>
              </div>
            </div>

            {inv.credit_note_number && (
              <div className="text-sm mb-4">Credit note against invoice {inv.original_invoice_number} of {fmtDate(inv.original_issued_at)}</div>
            )}

            <div className="text-[12px] adm-t3 mb-1">Buyer</div>
            <div className="text-sm mb-1">{inv.buyer_name}</div>
            <div className="text-xs adm-t3 mb-4">
              {inv.buyer_gstin ? `GSTIN ${inv.buyer_gstin}` : 'No GSTIN'} · POS {inv.place_of_supply || '—'} · SAC {inv.sac_code || '—'}
            </div>

            <table className="w-full text-sm tabular-nums mb-4">
              <tbody>
                <tr className="border-b adm-border"><td className="py-2 adm-t2">Taxable value</td><td className="py-2 text-right">{inr(inv.taxable_value)}</td></tr>
                <tr className="border-b adm-border"><td className="py-2 adm-t2">CGST</td><td className="py-2 text-right">{inr(inv.cgst)}</td></tr>
                <tr className="border-b adm-border"><td className="py-2 adm-t2">SGST</td><td className="py-2 text-right">{inr(inv.sgst)}</td></tr>
                <tr className="border-b adm-border"><td className="py-2 adm-t2">IGST</td><td className="py-2 text-right">{inr(inv.igst)}</td></tr>
                <tr><td className="py-2 font-semibold">Total</td><td className="py-2 text-right font-semibold">{inr(inv.total)}</td></tr>
              </tbody>
            </table>

            {!!(detail.issues || []).length && (
              <div className="mb-4">
                <div className="text-[12px] adm-t3 mb-2">Issues</div>
                <div className="flex flex-col gap-2">
                  {detail.issues.map((i, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <Badge tone={i.severity === 'high' ? 'danger' : i.severity === 'medium' ? 'warn' : 'neutral'}>{i.type}</Badge>
                      <span className="text-xs adm-t2">{i.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="text-[12px] adm-t3 mb-1">Source record</div>
            <div className="text-xs adm-t2">{detail.source?.type} · {detail.source?.id}{detail.source?.payment_id ? ` · payment ${detail.source.payment_id}` : ''}</div>
          </>
        )}
      </div>
    </div>
  );
}
