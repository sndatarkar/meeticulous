import { useEffect, useState } from 'react';
import { PageHeader, Card, Btn, StatRow, Table, Pager, usePaged, HistoryChart, useHistory, openDetail, TableSkeleton, SkeletonRows } from '../../../components/admin/ui';
import { crmReports } from '../../../services/api';
import { rupees, count, STATUS_LABEL } from './salesConstants';

const pct = (n) => (n == null ? '—' : `${Number(n).toFixed(1)}%`);
const H2 = '!mb-0 text-base leading-6 font-bold adm-t1';

const SERIES = [
  { key: 'leads', label: 'New leads' },
  { key: 'replies', label: 'Replies' },
  { key: 'qualified', label: 'Qualified' },
];

const COLUMNS = [
  { key: 'key', label: 'Source', render: (r) => <span className="font-semibold adm-t1">{r.key}</span> },
  { key: 'leads', label: 'Leads', className: 'text-right tabular-nums', render: (r) => count(r.leads) },
  { key: 'paying', label: 'Paying', className: 'text-right tabular-nums', render: (r) => count(r.paying) },
  { key: 'conv', label: 'Conv.', className: 'text-right tabular-nums', render: (r) => pct(r.conversion_rate) },
  { key: 'revenue', label: 'Revenue', className: 'text-right tabular-nums', render: (r) => rupees(r.revenue_paise) },
];

const sourcePanel = (r, title) => ({
  title: r.key, subtitle: title, icon: 'filter', value: count(r.leads), caption: 'Leads',
  share: { title: 'Paying or not yet', unit: 'count', items: [{ label: 'Paying', value: r.paying }, { label: 'Not yet', value: r.leads - r.paying }] },
  fields: [{ label: 'Paying customers', value: count(r.paying), tone: r.paying ? 'ok' : undefined }, { label: 'Conversion', value: pct(r.conversion_rate) }, { label: 'Revenue', value: rupees(r.revenue_paise) }],
  actions: [{ label: 'Open leads', to: '/admin/sales/leads' }],
});

// Source / campaign attribution table: which channel produced paying customers.
function BreakdownTable({ title, rows = [], empty = 'Nothing here yet.' }) {
  const { rows: shown, pager } = usePaged(rows, 10);
  return (
    <section className="min-w-0">
      <h2 className={`${H2} pb-3`}>{title}</h2>
      <Table columns={COLUMNS} rows={shown} rowKey={(r) => r.key} onRowClick={(r) => openDetail(sourcePanel(r, title))}
        footer={<Pager {...pager} noun="sources" />} empty={<p className="p-6 text-center text-[13px] adm-t3">{empty}</p>} />
    </section>
  );
}

const reportCards = (r, history) => {
  const t = r?.totals || {};
  const has = t.total != null;
  const stages = (r?.funnel || []).map((f) => ({ label: STATUS_LABEL[f.status] || f.status, value: f.count }));
  const rest = (t.total || 0) - stages.reduce((a, s) => a + s.value, 0);
  const trend = (keys) => (history.rows ? { rows: history.rows, series: SERIES.filter((s) => keys.includes(s.key)) } : undefined);
  const open = (d) => (has ? () => openDetail({ subtitle: 'Sales reports, all time', ...d }) : undefined);
  const leads = [{ label: 'Open leads', to: '/admin/sales/leads' }];
  return [
    { label: 'Total leads', icon: 'users', value: count(t.total), sub: 'All time, cold lists left out',
      info: 'Every lead your team is working or has worked. People who are only on a cold list are not counted.',
      onClick: open({ title: 'Total leads', icon: 'users', value: count(t.total), caption: 'All time', trend: trend(['leads']),
        share: { title: 'Where they are now', unit: 'count', items: rest > 0 ? [...stages, { label: 'Other stages', value: rest }] : stages }, actions: leads }) },
    { label: 'Paying customers', icon: 'userCheck', iconColor: 'green', value: count(t.paying), sub: 'Subscribed or further along',
      info: 'Leads at Subscribed or any later stage. A free host is not counted, even if they are active.',
      onClick: open({ title: 'Paying customers', icon: 'userCheck', value: count(t.paying), caption: 'Subscribed or further along',
        share: { title: 'Where they came from', unit: 'count', items: (r?.by_source || []).map((s) => ({ label: s.key, value: s.paying })) },
        fields: [{ label: 'All leads', value: count(t.total) }, { label: 'Conversion', value: pct(t.conversion_rate) }], actions: leads }) },
    { label: 'Conversion', icon: 'trendUp', value: pct(t.conversion_rate), sub: 'Paying ÷ total leads',
      info: 'How many of all leads became paying customers.',
      onClick: open({ title: 'Conversion', icon: 'trendUp', value: pct(t.conversion_rate), caption: 'Paying ÷ total leads', trend: trend(['leads', 'qualified']),
        share: { title: 'Paying or not yet', unit: 'count', items: [{ label: 'Paying', value: t.paying }, { label: 'Not yet', value: t.total - t.paying }] },
        fields: (r?.funnel || []).map((f) => ({ label: STATUS_LABEL[f.status] || f.status, value: count(f.count) })), actions: leads }) },
    { label: 'Revenue', icon: 'rupee', iconColor: 'amber', value: has ? rupees(t.revenue_paise) : '—', sub: 'From sales leads, all time',
      info: 'Money from leads who became customers, after refunds.',
      onClick: open({ title: 'Revenue from leads', icon: 'rupee', value: rupees(t.revenue_paise), caption: 'All time, after refunds',
        share: { title: 'By source', unit: 'currency', items: (r?.by_source || []).map((s) => ({ label: s.key, value: s.revenue_paise / 100 })) },
        fields: [{ label: 'Paying customers', value: count(t.paying) }], actions: [{ label: 'Open revenue', to: '/super-dashboard/revenue' }] }) },
  ];
};

export default function SalesReports() {
  const [r, setR] = useState(null);
  const [loading, setLoading] = useState(true);
  const history = useHistory('sales');

  const load = () => {
    setLoading(true);
    crmReports().then(({ data }) => setR(data)).catch(() => setR(null)).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const funnel = r?.funnel || [];
  const maxFunnel = Math.max(1, ...funnel.map((f) => f.count));
  const ttc = r?.time_to_convert;

  return (
    <div className="space-y-5">
      <PageHeader title="Reports" subtitle="Where leads, customers and revenue come from" />

      {!loading && !r && (
        <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3 text-[13px]">
          Could not load reports.
          <Btn size="sm" variant="outline" onClick={load}>Try again</Btn>
        </div>
      )}

      <StatRow loading={loading} cards={reportCards(r, history)} />

      <HistoryChart history={history} title="Leads and replies over time" subtitle="New leads, replies and leads marked qualified, by day" series={SERIES} />

      {loading && <><Card><SkeletonRows rows={6} /></Card><TableSkeleton rows={4} cols={5} /></>}
      {r && !loading && (
        <>
          <Card>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={H2}>Funnel</h2>
              <span className="text-[12px] adm-t3">{funnel.length} stages. The last figure compares each stage with the one before it.</span>
            </div>
            <div className="space-y-2.5">
              {funnel.map((f) => (
                <div key={f.status} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-[13px] adm-t2 sm:w-24">{STATUS_LABEL[f.status] || f.status}</span>
                  <div className="h-4 flex-1 overflow-hidden rounded-xs bg-[var(--adm-hover)]">
                    <div className="h-full rounded-xs bg-[var(--mt-rose)]" style={{ width: `${(f.count / maxFunnel) * 100}%` }} />
                  </div>
                  <span className="w-12 text-right text-[13px] font-semibold adm-t1 tabular-nums">{count(f.count)}</span>
                  <span className="w-14 text-right text-[12px] adm-t3 tabular-nums">{f.step_rate == null ? '' : pct(f.step_rate)}</span>
                </div>
              ))}
            </div>
          </Card>

          <div className={r.has_utm ? 'grid gap-5 xl:grid-cols-2' : 'space-y-5'}>
            <BreakdownTable title="By source" rows={r.by_source} />
            {r.has_utm ? (
              <>
                <BreakdownTable title="By UTM source" rows={r.by_utm_source} empty="No UTM-tagged leads yet." />
                <BreakdownTable title="By campaign" rows={r.by_utm_campaign} empty="No campaign-tagged leads yet." />
              </>
            ) : (
              <Card className="text-[13px] adm-t3">UTM / campaign attribution appears here once the attribution-capture release is live.</Card>
            )}
          </div>

          <Card>
            <h2 className={`${H2} pb-3`}>Lead → customer time</h2>
            {!ttc ? (
              <p className="text-[13px] adm-t3">No converted leads with timestamps yet.</p>
            ) : (
              <dl className="grid grid-cols-3 gap-3">
                {[['Median', ttc.median_days], ['Average', ttc.avg_days], ['9 in 10 within', ttc.p90_days]].map(([label, days]) => (
                  <div key={label} className="rounded-sm border adm-border bg-[var(--adm-bg)] p-3">
                    <dt className="text-[12px] adm-t3">{label}</dt>
                    <dd className="mt-1 text-lg font-bold adm-t1 tabular-nums">{days}d</dd>
                  </div>
                ))}
              </dl>
            )}
            {ttc && <p className="mt-3 text-[12px] adm-t3">Worked out from {count(ttc.count)} converted leads.</p>}
          </Card>
        </>
      )}
    </div>
  );
}
