// AdminGstTransactions.jsx — /admin/gst/transactions — master GST register.
// Server-side paginated + filtered over the invoices table; CSV export.
import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { PageHeader, Badge, Btn, Table, Pager, TableSkeleton, openDetail } from '../../components/admin/ui';
import { adminGstTransactions, adminGstReportCsv } from '../../services/api';
import { inr, PeriodFilter, defaultPeriod, periodParams, downloadBlob, SOURCE_LABEL, GstTabs, TAX_COLUMNS, fmtDate } from './gstShared';
import { Empty, FIELD, Field, LoadError } from './pageBits';

const LIMIT = 50;
const stream = (r) => SOURCE_LABEL[r.source_type] || r.source_type;
const COLUMNS = [
  { key: 'issued_at', label: 'Date', className: '!px-3 whitespace-nowrap', render: (r) => fmtDate(r.issued_at) },
  { key: 'invoice_number', label: 'Invoice', className: '!px-3 whitespace-nowrap', render: (r) => <span className="font-semibold adm-t1">{r.invoice_number}</span> },
  { key: 'source_type', label: 'Stream', className: '!px-3 whitespace-nowrap', render: (r) => <Badge tone="neutral">{stream(r)}</Badge> },
  ...TAX_COLUMNS,
];
const rowPanel = (r) => ({
  title: r.invoice_number, subtitle: `${stream(r)} · ${fmtDate(r.issued_at)}`, icon: 'receipt', value: inr(r.total), caption: 'Invoice total',
  fields: [
    { label: 'Buyer', value: r.buyer_name }, { label: 'GSTIN', value: r.buyer_gstin || 'No GSTIN' }, { label: 'Place of supply', value: r.place_of_supply || '—' },
    { label: 'SAC', value: r.sac_code || '—' }, { label: 'Taxable value', value: inr(r.taxable_value) },
    { label: 'CGST', value: inr(r.cgst) }, { label: 'SGST', value: inr(r.sgst) }, { label: 'IGST', value: inr(r.igst) },
  ],
  actions: [{ label: 'All GST invoices', to: '/admin/gst/invoices' }],
});

// Seed the period from ?fy/&month/&quarter if we arrived via an overview drill-down.
function periodFromSearch(sp) {
  const fy = sp.get('fy');
  if (!fy) return defaultPeriod();
  if (sp.get('month')) return { mode: 'month', fy, month: Number(sp.get('month')), quarter: 1 };
  if (sp.get('quarter')) return { mode: 'quarter', fy, month: 1, quarter: Number(sp.get('quarter')) };
  return { mode: 'annual', fy, month: 1, quarter: 1 };
}

export default function AdminGstTransactions() {
  const [sp] = useSearchParams();
  const [period, setPeriod] = useState(() => periodFromSearch(sp));
  const [filters, setFilters] = useState({ source_type: sp.get('source_type') || '', gstin: '', pos: '' });
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useCallback(() => {
    const p = { ...periodParams(period), page, limit: LIMIT };
    if (filters.source_type) p.source_type = filters.source_type;
    if (filters.gstin) p.gstin = filters.gstin.trim();
    if (filters.pos) p.pos = filters.pos.trim();
    return p;
  }, [period, filters, page]);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const res = await adminGstTransactions(query());
      setRows(res.data.rows || []);
      setTotal(res.data.total || 0);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load GST transactions');
      setRows([]); setTotal(0); setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => { load(); }, [load]);

  const setFilter = (patch) => { setPage(1); setFilters((f) => ({ ...f, ...patch })); };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await adminGstReportCsv('transactions', query());
      downloadBlob(res, `gst-register-${period.fy}.csv`);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="GST Transactions"
        subtitle="Master GST register — every taxed supply, from the invoices ledger"
        actions={<Btn variant="outline" size="sm" icon="download" onClick={exportCsv} disabled={exporting || !rows.length}>{exporting ? 'Exporting…' : 'Export CSV'}</Btn>}
      />

      <GstTabs />

      <div className="flex flex-wrap items-end gap-3">
        <PeriodFilter value={period} onChange={(v) => { setPage(1); setPeriod(v); }} />
        <Field label="Stream">
          <MeetDropdown size="sm" ariaLabel="Source" value={filters.source_type} onChange={(v) => setFilter({ source_type: v })}
            options={[{ value: '', label: 'All' }, { value: 'booking', label: 'Booking fee' }, { value: 'subscription', label: 'Subscription' }, { value: 'commission', label: 'Commission' }]} />
        </Field>
        <Field label="Buyer GSTIN">
          <input className={FIELD} value={filters.gstin} placeholder="27ABC…" onChange={(e) => setFilter({ gstin: e.target.value })} />
        </Field>
        <Field label="Place of supply">
          <input className={`${FIELD} sm:!w-28`} value={filters.pos} placeholder="e.g. 27" onChange={(e) => setFilter({ pos: e.target.value })} />
        </Field>
      </div>

      {loading ? <TableSkeleton rows={8} cols={8} />
        : failed ? <LoadError onRetry={load}>Could not load the GST transactions.</LoadError>
          : (
            <Table columns={COLUMNS} rows={rows} rowKey={(r) => r.id} onRowClick={(r) => openDetail(rowPanel(r))}
              empty={<Empty>No GST transactions match these filters.</Empty>}
              footer={<Pager page={page} total={total} pageSize={LIMIT} onPage={setPage} noun="transactions" />} />
          )}
    </div>
  );
}
