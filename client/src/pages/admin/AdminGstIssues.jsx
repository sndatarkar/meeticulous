// AdminGstIssues.jsx — /admin/gst/issues — the GST Action Center (§4).
// Exceptions are computed server-side from real data; this page shows them and
// lets finance set a resolution status (open/under_review/resolved/ignored),
// which is persisted in gst_issue_status and audited.
import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { PageHeader, Badge, Table, StatRow, Pager, usePaged, TableSkeleton, openDetail } from '../../components/admin/ui';
import { adminGstIssues, adminGstSetIssueStatus } from '../../services/api';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { inr, num, PeriodFilter, defaultPeriod, periodParams, GstTabs, SOURCE_LABEL } from './gstShared';
import { Empty, Field, LoadError } from './pageBits';

const STATUSES = ['open', 'under_review', 'resolved', 'ignored'];
const SEV_TONE = { high: 'danger', medium: 'warn', low: 'neutral' };
const STATUS_TONE = { open: 'warn', under_review: 'info', resolved: 'ok', ignored: 'neutral' };
const sevRank = { high: 0, medium: 1, low: 2 };
const words = (st) => (st || 'open').replace('_', ' ');
const keyOf = (i) => `${i.type}:${i.sourceType}:${i.sourceId}`;
const money = (i) => (i.amount != null ? inr(i.amount) : '—');

const issuePanel = (i) => ({
  title: i.type, subtitle: 'GST issue', icon: 'alert', badge: i.severity, badgeTone: SEV_TONE[i.severity], value: money(i), caption: 'Amount', description: i.message,
  fields: [
    { label: 'Status', value: words(i.status) }, { label: 'Severity', value: i.severity },
    { label: 'Source', value: SOURCE_LABEL[i.sourceType] || i.sourceType }, { label: 'Source ID', value: i.sourceId },
  ],
  notes: ['Set the status from the list. The change is kept in the audit log.'],
  actions: [{ label: 'View transactions', to: '/admin/gst/transactions' }],
});

export default function AdminGstIssues() {
  const [period, setPeriod] = useState(defaultPeriod);
  const [statusFilter, setStatusFilter] = useState('');
  const [data, setData] = useState({ issues: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminGstIssues({ ...periodParams(period), ...(statusFilter ? { status: statusFilter } : {}) });
      const issues = (res.data.issues || []).slice().sort((a, b) => (sevRank[a.severity] - sevRank[b.severity]));
      setData({ issues, summary: res.data.summary });
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load GST issues');
      setData({ issues: [], summary: null, failed: true });
    } finally {
      setLoading(false);
    }
  }, [period, statusFilter]);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (issue, status) => {
    const rowKey = keyOf(issue);
    setSaving(rowKey);
    try {
      await adminGstSetIssueStatus({ issue_type: issue.type, source_type: issue.sourceType, source_id: issue.sourceId, status });
      toast.success('Status updated');
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not update status');
    } finally {
      setSaving(null);
    }
  };

  const s = data.summary;
  const { rows, pager } = usePaged(data.issues, 10, statusFilter);
  const count = (key) => (s ? num(s[key]) : '—');
  const columns = [
    { key: 'severity', label: 'Severity', render: (i) => <Badge tone={SEV_TONE[i.severity]}>{i.severity}</Badge> },
    { key: 'type', label: 'Issue', className: 'whitespace-nowrap', render: (i) => <span className="font-semibold adm-t1">{i.type}</span> },
    { key: 'message', label: 'Detail', render: (i) => <span className="line-clamp-2 min-w-52 max-w-[320px]">{i.message}</span> },
    { key: 'amount', label: 'Amount', className: 'text-right tabular-nums', render: money },
    { key: 'source', label: 'Source', className: 'whitespace-nowrap', render: (i) => `${i.sourceType} · ${String(i.sourceId).slice(0, 8)}…` },
    { key: 'status', label: 'Status', render: (i) => <Badge tone={STATUS_TONE[i.status] || 'neutral'}>{words(i.status)}</Badge> },
    { key: 'set', label: 'Set', render: (i) => (
      <div onClick={(e) => e.stopPropagation()}>
        <MeetDropdown size="sm" ariaLabel="Set status" value={i.status || 'open'} disabled={saving === keyOf(i)} onChange={(v) => setStatus(i, v)}
          options={STATUSES.map((st) => ({ value: st, label: words(st) }))} />
      </div>
    ) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="GST Action Center" subtitle="Transactions that need attention — resolve, review or mark not-applicable" />
      <GstTabs />

      <div className="flex flex-wrap items-end gap-3">
        <PeriodFilter value={period} onChange={setPeriod} />
        <Field label="Status">
          <MeetDropdown size="sm" ariaLabel="Status" value={statusFilter} onChange={setStatusFilter}
            options={[{ value: '', label: 'All' }, ...STATUSES.map((st) => ({ value: st, label: words(st) }))]} />
        </Field>
      </div>

      <StatRow loading={loading && !s} className="!mb-0" cards={[
        { label: 'Open + reviewing', icon: 'alert', value: count('total'), sub: 'Still to settle', info: 'Issues in this period that are open or under review. Resolved and ignored ones are not counted.' },
        { label: 'High', icon: 'flag', iconColor: 'red', value: count('high'), sub: 'Fix before filing', info: 'Issues that can make a return wrong, such as a tax mismatch.' },
        { label: 'Medium', icon: 'clock', iconColor: 'amber', value: count('medium'), sub: 'Check when you can', info: 'Issues worth checking that may not change the tax.' },
        { label: 'Low', icon: 'info', iconColor: 'gray', value: count('low'), sub: 'For information', info: 'Small gaps in the records.' },
      ]} />

      {loading ? <TableSkeleton rows={6} cols={7} />
        : data.failed ? <LoadError onRetry={load}>Could not load the GST issues.</LoadError>
          : (
            <Table columns={columns} rows={rows} rowKey={keyOf} onRowClick={(i) => openDetail(issuePanel(i))}
              empty={<Empty>{statusFilter ? `No issues marked ${words(statusFilter)} in this period.` : 'No issues for this period — records look clean.'}</Empty>}
              footer={<Pager {...pager} noun="issues" />} />
          )}
    </div>
  );
}
