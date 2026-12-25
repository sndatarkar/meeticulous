// AdminGstExports.jsx — /admin/gst/exports — CA & Accounting Exports (§11–§13).
// Generate a monthly/quarterly/annual GST pack or the Full Accounting Pack for a
// period; download the zipped CSV/XLSX + summary. History is immutable; a closed
// period reuses its stored pack.
import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { PageHeader, Card, Badge, Btn, Table, Pager, usePaged, TableSkeleton } from '../../components/admin/ui';
import { adminGstExports, adminGstCreateExport, adminGstDownloadExport } from '../../services/api';
import { inr, num, PeriodFilter, defaultPeriod, periodParams, GstTabs } from './gstShared';
import { Empty, H2, LoadError } from './pageBits';

const MODE_TO_PACK = { month: 'monthly', quarter: 'quarterly', annual: 'annual' };
const TONE = { complete: 'ok', running: 'info', pending: 'neutral', failed: 'danger' };
const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

export default function AdminGstExports() {
  const [period, setPeriod] = useState(defaultPeriod);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try { setRuns((await adminGstExports()).data.exports || []); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed to load exports'); setFailed(true); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const generate = async (packType) => {
    setBusy(packType);
    try {
      const body = { pack_type: packType, ...periodParams(packType === 'full' ? { ...period, mode: 'annual' } : period) };
      const res = await adminGstCreateExport(body);
      toast.success(res.data.reused ? 'Reused the existing pack for this period' : 'Pack generated');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Generation failed');
    } finally {
      setBusy('');
    }
  };

  const download = async (id) => {
    try {
      const res = await adminGstDownloadExport(id);
      if (res.data.url) window.open(res.data.url, '_blank', 'noopener');
      else toast.error('No download URL');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Download failed');
    }
  };

  const { rows, pager } = usePaged(runs);
  const columns = [
    { key: 'name', label: 'Name', render: (r) => <span className="font-semibold adm-t1">{r.name}</span> },
    { key: 'pack_type', label: 'Type', className: 'capitalize' },
    { key: 'record_count', label: 'Records', className: 'text-right tabular-nums', render: (r) => (r.record_count != null ? num(r.record_count) : '—') },
    { key: 'taxable_total', label: 'Taxable', className: 'text-right tabular-nums', render: (r) => (r.taxable_total != null ? inr(r.taxable_total) : '—') },
    { key: 'gst_total', label: 'GST', className: 'text-right tabular-nums', render: (r) => (r.gst_total != null ? inr(r.gst_total) : '—') },
    { key: 'generated_at', label: 'Generated', className: 'whitespace-nowrap', render: (r) => fmt(r.generated_at) },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={TONE[r.status] || 'neutral'}>{r.status}</Badge> },
    { key: 'download', label: '', className: 'text-right', render: (r) => r.status === 'complete' && <Btn variant="outline" size="sm" icon="download" onClick={() => download(r.id)}>Download</Btn> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="CA & Accounting Exports" subtitle="Generate a complete GST pack for your CA — zipped registers, working papers & summary" />

      <GstTabs />

      <Card>
        <h2 className={`${H2} !mb-3`}>Generate a pack</h2>
        <div className="flex flex-wrap items-end gap-3">
          <PeriodFilter value={period} onChange={setPeriod} />
          <Btn variant="primary" size="sm" disabled={!!busy} onClick={() => generate(MODE_TO_PACK[period.mode] || 'monthly')}>
            {busy && busy !== 'full' ? 'Generating…' : `Generate ${period.mode === 'annual' ? 'Annual' : period.mode === 'quarter' ? 'Quarterly' : 'Monthly'} GST Pack`}
          </Btn>
          <Btn variant="outline" size="sm" disabled={!!busy} onClick={() => generate('full')}>
            {busy === 'full' ? 'Generating…' : 'Generate Full Accounting Pack (FY)'}
          </Btn>
        </div>
        <div className="text-[12px] adm-t3 mt-3">
          The Full Accounting Pack covers the whole financial year and adds a financial-transactions file for your accountant.
          GSTR-1/3B files are working papers, not government filing files.
        </div>
      </Card>

      <section>
        <h2 className={`${H2} !mb-3`}>Export history</h2>
        {loading ? <TableSkeleton rows={4} cols={7} />
          : failed ? <LoadError onRetry={load}>Could not load the export history.</LoadError>
            : (
              <Table columns={columns} rows={rows} rowKey={(r) => r.id} empty={<Empty>No exports yet — generate one above.</Empty>}
                footer={<Pager {...pager} noun="exports" />} />
            )}
      </section>
    </div>
  );
}
