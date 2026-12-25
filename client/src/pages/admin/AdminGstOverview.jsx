// AdminGstOverview.jsx — /admin/gst command center.
// Answers: how much GST, net liability, what needs attention, what's due — every
// number derived server-side from invoices and credit notes (source of truth). KPIs
// drill into the filtered transaction view.
import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PageHeader, Card, StatRow, Badge, Skeleton, HistoryChart, openDetail } from '../../components/admin/ui';
import { adminGstOverview } from '../../services/api';
import { inr, num, PeriodFilter, defaultPeriod, periodParams, GstTabs, SOURCE_LABEL } from './gstShared';
import { H2, LoadError } from './pageBits';

const pct = (v) => (v == null ? '—' : `${v}%`);

const SERIES = [
  { key: 'taxable', label: 'Taxable value', unit: 'currency' },
  { key: 'gst', label: 'GST', unit: 'currency' },
];
const LINE = 'border-b adm-border';

export default function AdminGstOverview() {
  const [period, setPeriod] = useState(defaultPeriod);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGstOverview(periodParams(period));
      setData(res.data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load GST overview');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  // Preserve the selected period when drilling into the transactions view.
  const txnLink = (extra = {}) => {
    const p = { ...periodParams(period), ...extra };
    return `/admin/gst/transactions?${new URLSearchParams(p).toString()}`;
  };

  const k = data?.kpis || {};
  const h = data?.health || {};
  const lia = data?.liability;

  const money = (v) => (data ? inr(v) : '—');
  const openNet = () => openDetail({
    title: 'Net GST Liability', subtitle: `${data.gstin} · ${data.period?.label || ''}`, icon: 'rupee', value: inr(k.netLiability), caption: 'Output GST − credit notes − ITC',
    share: { title: 'Output GST by head', unit: 'currency', items: ['cgst', 'sgst', 'igst'].map((x) => ({ label: `Output ${x.toUpperCase()}`, value: Number(lia?.output[x]) || 0 })) },
    fields: [
      { label: 'Output CGST', value: inr(lia?.output.cgst) },
      { label: 'Output SGST', value: inr(lia?.output.sgst) },
      { label: 'Output IGST', value: inr(lia?.output.igst) },
      { label: 'Total Output GST', value: inr(lia?.output.total) },
      { label: 'Less: Credit notes', value: `−${inr(lia?.creditNotes?.total)}` },
      { label: 'Less: Eligible ITC', value: inr(k.itcAvailable) },
      { label: 'Net GST Liability', value: inr(lia?.netLiability) },
    ],
    notes: data.itcNote ? [data.itcNote] : [],
    actions: [{ label: 'View transactions', to: txnLink() }],
  });

  return (
    <div className="space-y-5">
      <PageHeader title="GST" subtitle={data ? `${data.gstin} · ${data.period?.label || ''}` : 'GST for the period you pick'} />
      <GstTabs />
      <PeriodFilter value={period} onChange={setPeriod} />

      {!loading && !data && <LoadError onRetry={load}>Could not load GST data for this period.</LoadError>}

      <StatRow loading={loading} className="!mb-0" cards={[
        { label: 'Net GST Liability', icon: 'rupee', value: money(k.netLiability), sub: 'Output GST − credit notes − ITC', onClick: data ? openNet : undefined,
          info: 'GST to pay for this period: GST charged, less credit notes, less input tax credit. No input GST is recorded, so the credit is zero.' },
        { label: 'GST Collected', icon: 'receipt', iconColor: 'green', value: money(k.gstCollected), sub: 'Total output GST', to: txnLink(),
          info: 'GST charged on invoices in this period, before credit notes are taken off.' },
        { label: 'Taxable Value', icon: 'layers', value: money(k.taxableValue), sub: data ? `${num(k.invoiceCount)} invoices` : undefined, to: txnLink(),
          info: 'The invoice value that GST was worked out on, without the GST itself.' },
        { label: 'ITC Available', icon: 'shieldOk', iconColor: 'gray', value: money(k.itcAvailable), sub: data ? `No input GST captured · ITC at risk ${inr(k.itcAtRisk)}` : undefined,
          info: 'Input tax credit: GST paid on purchases that can be set against GST collected. Purchase invoices are not recorded here yet.' },
      ]} />

      <HistoryChart area="gst" title="GST and taxable value" subtitle="Per day, after credit notes. These dates are separate from the period above." series={SERIES} parts={['taxable', 'gst']} />

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className={`!rounded-md ${i < 2 ? 'h-80' : 'h-52'}`} />)}
        </div>
      ) : data && (
        <>
          {/* Liability breakdown + health */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 className={H2}>Liability breakdown</h2>
                <Link to={txnLink()} className="text-[12px] font-semibold text-maroon hover:underline">View transactions</Link>
              </div>
              <table className="w-full text-[13px] adm-t1">
                <tbody className="tabular-nums">
                  <tr className={LINE}><td className="py-2 adm-t2">Output CGST</td><td className="py-2 text-right">{inr(lia?.output.cgst)}</td></tr>
                  <tr className={LINE}><td className="py-2 adm-t2">Output SGST</td><td className="py-2 text-right">{inr(lia?.output.sgst)}</td></tr>
                  <tr className={LINE}><td className="py-2 adm-t2">Output IGST</td><td className="py-2 text-right">{inr(lia?.output.igst)}</td></tr>
                  <tr className={LINE}><td className="py-2 font-medium">Total Output GST</td><td className="py-2 text-right font-medium">{inr(lia?.output.total)}</td></tr>
                  <tr className={LINE}><td className="py-2 adm-t2">Less: Credit notes</td><td className="py-2 text-right">−{inr(lia?.creditNotes?.total)}</td></tr>
                  <tr className={LINE}><td className="py-2 adm-t3">Less: Eligible ITC</td><td className="py-2 text-right adm-t3">{inr(k.itcAvailable)}</td></tr>
                  <tr><td className="py-2 font-semibold">Net GST Liability</td><td className="py-2 text-right font-semibold">{inr(lia?.netLiability)}</td></tr>
                </tbody>
              </table>
              <p className="text-[12px] adm-t3 mt-2">{data.itcNote}</p>
            </Card>

            <Card>
              <h2 className={`${H2} !mb-3`}>GST health</h2>
              <div className="text-[13px]">
                <HealthRow label="Sales invoices reconciled" value={pct(h.sales_invoices_reconciled_pct)} tone={h.sales_invoices_reconciled_pct == null ? 'neutral' : h.sales_invoices_reconciled_pct >= 98 ? 'ok' : h.sales_invoices_reconciled_pct >= 90 ? 'warn' : 'danger'} />
                <HealthRow label="ITC reconciliation" value={h.itc_reconciliation_pct == null ? 'n/a' : pct(h.itc_reconciliation_pct)} tone="neutral" />
                <HealthRow label="Return preparation" value={pct(h.return_preparation_pct)} tone={h.return_preparation_pct == null ? 'neutral' : h.return_preparation_pct >= 100 ? 'ok' : 'warn'} />
                <HealthRow label="Invoices requiring attention" value={num(h.invoices_requiring_attention)} tone={h.invoices_requiring_attention ? 'warn' : 'ok'} />
                <HealthRow label="Tax mismatches" value={num(h.tax_mismatches)} tone={h.tax_mismatches ? 'danger' : 'ok'} />
                <HealthRow label="Missing GST information" value={num(h.missing_gst_information)} tone={h.missing_gst_information ? 'warn' : 'ok'} />
              </div>
              <Link to="/admin/gst/issues" className="mt-3 inline-block text-[12px] font-semibold text-maroon hover:underline">Open the Action Center</Link>
            </Card>
          </div>

          {/* By source + next filing */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <h2 className={`${H2} !mb-3`}>By supply stream</h2>
              <table className="w-full text-[13px] tabular-nums adm-t1">
                <thead><tr className="text-[12px] adm-t3 border-b adm-border">
                  <th className="text-left py-2">Stream</th><th className="text-right py-2">Taxable</th><th className="text-right py-2">GST</th><th className="text-right py-2">Count</th>
                </tr></thead>
                <tbody>
                  {(data.bySource || []).map((s) => (
                    <tr key={s.sourceType} className="border-b adm-border last:border-0">
                      <td className="py-2 capitalize">{SOURCE_LABEL[s.sourceType] || s.sourceType}</td>
                      <td className="py-2 text-right">{inr(s.taxable)}</td>
                      <td className="py-2 text-right">{inr(s.gst)}</td>
                      <td className="py-2 text-right">{num(s.count)}</td>
                    </tr>
                  ))}
                  {!(data.bySource || []).length && <tr><td colSpan={4} className="py-6 text-center adm-t3">No invoices in this period.</td></tr>}
                </tbody>
              </table>
            </Card>
            <Card>
              <h2 className={H2}>Next filing</h2>
              <p className="text-[12px] adm-t3">Period: {data.nextFiling?.period || '—'}</p>
              <div className="mt-3 text-[13px] adm-t1">
                {['gstr1', 'gstr3b'].map((r) => data.nextFiling?.[r] && (
                  <div key={r} className="flex items-center justify-between gap-3 border-b adm-border py-2 last:border-0">
                    <span>{data.nextFiling[r].return_type}</span>
                    <span className="text-[12px] adm-t3">{data.nextFiling[r].due}</span>
                  </div>
                ))}
              </div>
              <Link to="/admin/gst/returns" className="mt-3 inline-block text-[12px] font-semibold text-maroon hover:underline">Open Returns</Link>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function HealthRow({ label, value, tone }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b adm-border py-2 last:border-0">
      <span className="adm-t2">{label}</span>
      <Badge tone={tone}>{value}</Badge>
    </div>
  );
}
