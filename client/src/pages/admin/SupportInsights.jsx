// Support Insights — turns resolved conversations into product intelligence:
// why people needed us, and what share was product/UX-caused (preventable).
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminSupportInsights } from '../../services/api';
import { PageHeader, Card, Btn, Tabs, StatRow, HistoryChart, useHistory, SkeletonRows, openDetail } from '../../components/admin/ui';

const RANGES = [[7, '7d'], [30, '30d'], [90, '90d']];
const SERIES = [{ key: 'opened', label: 'Opened' }, { key: 'resolved', label: 'Resolved' }];
const fmtMin = (m) => (m == null ? '—' : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
const pctOrDash = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);
const pct = (x) => `${Math.round((x || 0) * 100)}%`;
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const isProduct = (r) => ['product', 'ux'].includes(r.type);
const INBOX = [{ label: 'Open support inbox', to: '/admin/support/chat' }];

const mainCards = (d, history) => {
  const caused = d.by_reason.filter(isProduct).reduce((t, r) => t + r.count, 0);
  const reasons = d.by_reason.map((r) => ({ label: r.label, value: r.count }));
  const panel = (more) => ({ subtitle: `Support insights, last ${d.window_days} days`, icon: 'bars', actions: INBOX, ...more });
  return [
    { label: 'Resolved', value: d.total_resolved, icon: 'checkCircle', sub: `in the last ${d.window_days} days`, info: 'Conversations closed in this period.',
      onClick: () => openDetail(panel({ title: 'Resolved', icon: 'checkCircle', value: d.total_resolved, caption: `in the last ${d.window_days} days`, trend: history.rows ? { rows: history.rows, series: SERIES } : undefined,
        fields: [{ label: 'Given a reason', value: d.tagged }, { label: 'No reason, or closed by itself', value: Math.max(0, d.total_resolved - d.tagged) }],
        share: { title: 'Resolved conversations', items: [{ label: 'Given a reason', value: d.tagged }, { label: 'No reason, or closed by itself', value: Math.max(0, d.total_resolved - d.tagged) }] } })) },
    { label: 'Product-caused', value: pct(d.product_caused_rate), icon: 'alert', iconColor: d.product_caused_rate > 0.4 ? 'red' : 'amber', sub: 'share we could have prevented (product/UX)', info: 'Of the conversations given a reason, the share caused by the product or its design.',
      onClick: () => openDetail(panel({ title: 'Product-caused', icon: 'alert', value: pct(d.product_caused_rate), caption: 'of conversations given a reason',
        fields: d.by_reason.map((r) => ({ label: r.label, value: r.count, tone: isProduct(r) ? 'danger' : undefined })),
        share: { title: 'Cause', items: [{ label: 'Product or design', value: caused }, { label: 'Expected or outside us', value: Math.max(0, d.tagged - caused) }] } })) },
    { label: 'CSAT', value: d.csat != null ? `${d.csat}/5` : '—', icon: 'star', iconColor: d.csat == null ? 'gray' : d.csat >= 4 ? 'green' : d.csat < 3 ? 'red' : 'amber',
      sub: d.csat_responses ? plural(d.csat_responses, 'rating') : 'no ratings yet', info: 'The average rating people gave after their conversation was closed.',
      onClick: () => openDetail(panel({ title: 'CSAT', icon: 'star', value: d.csat != null ? `${d.csat}/5` : '—', caption: 'average rating', fields: [{ label: 'Ratings', value: d.csat_responses || 0 }, { label: 'Resolved', value: d.total_resolved }] })) },
    { label: 'Tagged', value: pct(d.coverage_rate), icon: 'tag', iconColor: 'gray', sub: `${d.tagged} of ${d.total_resolved} given a reason`, info: 'How many closed conversations were given a reason. The more we tag, the more the reasons below can be trusted.',
      onClick: () => openDetail(panel({ title: 'Tagged', icon: 'tag', value: pct(d.coverage_rate), caption: `${d.tagged} of ${d.total_resolved} given a reason`, share: { title: 'Contact reasons', items: reasons }, fields: d.by_reason.map((r) => ({ label: r.label, value: r.count })), notes: ['Pick a reason each time you close a conversation.'] })) },
  ];
};

const kpiCards = (k, days) => {
  const off = !k.available;
  const hint = off ? 'needs v3.240' : null;
  const b = k.backlog;
  const waiting = off ? '—' : b.lt1 + b.d1to3 + b.gt3;
  const open = (title, icon, value, more) => (off ? undefined : () => openDetail({ title, icon, value, subtitle: `Support insights, last ${days} days`, actions: INBOX, ...more }));
  return [
    { label: 'First reply (median)', value: off ? '—' : fmtMin(k.fhrt?.median_min), icon: 'clock', sub: hint || `p90 ${fmtMin(k.fhrt?.p90_min)} · ${k.fhrt?.n || 0} threads`, info: 'Counted in business hours. Half of all first replies were quicker than this. p90 means nine in ten were quicker than that.',
      onClick: open('First reply', 'clock', fmtMin(k.fhrt?.median_min), { fields: [{ label: 'Half were quicker than', value: fmtMin(k.fhrt?.median_min) }, { label: 'Nine in ten were quicker than', value: fmtMin(k.fhrt?.p90_min) }, { label: 'Conversations measured', value: k.fhrt?.n || 0 }] }) },
    { label: 'Within 2 business hours', value: off ? '—' : pctOrDash(k.sla_attainment?.pct), icon: 'zap', sub: hint || `${k.sla_attainment?.n || 0} threads`, info: 'Conversations that got their first reply within 2 business hours.',
      onClick: open('Within 2 business hours', 'zap', pctOrDash(k.sla_attainment?.pct), { fields: [{ label: 'Replied in time', value: pctOrDash(k.sla_attainment?.pct) }, { label: 'Conversations measured', value: k.sla_attainment?.n || 0 }] }) },
    { label: 'Waiting now', value: waiting, icon: 'inbox', iconColor: b?.gt3 ? 'amber' : undefined, sub: hint || `<1d ${b.lt1} · 1–3d ${b.d1to3} · >3d ${b.gt3}`, info: 'Conversations waiting for our reply right now, by how long they have waited.',
      onClick: open('Waiting now', 'inbox', waiting, { subtitle: 'Conversations waiting for our reply', fields: off ? [] : [{ label: 'Under 1 day', value: b.lt1 }, { label: '1 to 3 days', value: b.d1to3 }, { label: 'Over 3 days', value: b.gt3, tone: b.gt3 ? 'danger' : undefined }], share: { title: 'How long they have waited', items: off ? [] : [{ label: 'Under 1 day', value: b.lt1 }, { label: '1 to 3 days', value: b.d1to3 }, { label: 'Over 3 days', value: b.gt3 }] } }) },
    { label: 'Reopen rate', value: off ? '—' : pctOrDash(k.reopen_rate?.pct), icon: 'refresh', iconColor: 'gray', sub: hint || `${k.reopen_rate?.n || 0} resolved`, info: 'Closed conversations that were opened again.',
      onClick: open('Reopen rate', 'refresh', pctOrDash(k.reopen_rate?.pct), { fields: [{ label: 'Opened again', value: pctOrDash(k.reopen_rate?.pct) }, { label: 'Resolved', value: k.reopen_rate?.n || 0 }] }) },
  ];
};

const LOADING = ['Resolved', 'Product-caused', 'CSAT', 'Tagged', 'First reply', 'Within 2 business hours', 'Waiting now', 'Reopen rate'].map((label) => ({ label }));
const Section = ({ title, children }) => <Card><h2 className="!mb-3 text-base leading-6 font-bold adm-t1">{title}</h2>{children}</Card>;

export default function SupportInsights() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    adminSupportInsights(days)
      .then(({ data }) => { if (active) { setData(data); setFailed(false); } })
      .catch(() => { if (active) { setData(null); setFailed(true); } toast.error('Could not load insights'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [days, attempt]);

  const history = useHistory('support');
  const maxReason = data?.by_reason?.[0]?.count || 1;

  return (
    <div className="space-y-5">
      <PageHeader title="Support Insights" subtitle="Every resolved conversation, tagged — so support becomes product signal."
        actions={<Tabs label="Period" options={RANGES} value={days} onChange={setDays} />} />

      {loading ? <StatRow loading cards={LOADING} />
        : failed ? (
          <Card role="alert" className="flex flex-wrap items-center justify-between gap-3 text-[13px] adm-t2">
            Could not load these numbers. <Btn size="sm" variant="outline" icon="refresh" onClick={() => setAttempt((n) => n + 1)}>Try again</Btn>
          </Card>
        ) : data && <StatRow cards={[...mainCards(data, history), ...(data.kpis ? kpiCards(data.kpis, data.window_days) : [])]} />}

      <HistoryChart area="support" history={history} title="Conversations over time" subtitle="Opened and resolved each day" series={SERIES}
        note="Chats only. Questions Tithi passed on are counted in the cards, not in this chart." />

      {loading && <Section title="Top contact reasons"><SkeletonRows rows={4} /></Section>}
      {!loading && data && (
        <>
          <Section title="Top contact reasons">
            {data.by_reason.length === 0
              ? <p className="text-[13px] adm-t3">No tagged conversations yet — pick a reason when resolving to build this.</p>
              : (
                <ul className="space-y-2.5">
                  {data.by_reason.map((r) => (
                    <li key={r.code} className="flex items-center gap-3 text-[13px]">
                      <span className="w-32 shrink-0 truncate adm-t2 sm:w-56" title={r.label}>{r.label}</span>
                      <span className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--adm-hover)]">
                        <span className={`block h-full rounded-full ${isProduct(r) ? 'bg-[var(--adm-accent)]' : 'bg-[var(--adm-text-3)]'}`} style={{ width: `${Math.max(4, (r.count / maxReason) * 100)}%` }} />
                      </span>
                      <span className="w-8 shrink-0 text-right font-semibold adm-t1 tabular-nums">{r.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] adm-t3">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--adm-accent)]" />product/UX-caused</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[var(--adm-text-3)]" />expected / external</span>
            </p>
          </Section>

          {data.by_category.length > 0 && (
            <Section title="By area">
              <div className="flex flex-wrap gap-2">
                {data.by_category.map((c) => (
                  <span key={c.category} className="rounded-sm border adm-border bg-[var(--adm-bg)] px-3 py-1.5 text-[12px] adm-t2">
                    <span className="capitalize">{c.category}</span> <strong className="ml-1 adm-t1 tabular-nums">{c.count}</strong>
                  </span>
                ))}
              </div>
            </Section>
          )}
        </>
      )}
    </div>
  );
}
