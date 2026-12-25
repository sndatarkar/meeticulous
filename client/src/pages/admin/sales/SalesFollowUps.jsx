import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader, Card, Btn, Badge, StatRow, Tabs, Table, Pager, usePaged, openDetail, TableSkeleton } from '../../../components/admin/ui';
import { crmListFollowUps, crmCompleteFollowUp, crmGetLead } from '../../../services/api';
import { count, STATUS_LABEL } from './salesConstants';
import toast from 'react-hot-toast';
import { toastError } from '../../../utils/toastError';

// The server sends at most this many open follow-ups, the oldest due first.
const LIMIT = 200;
const when = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const BUCKET = { overdue: ['Overdue', 'danger'], today: ['Due today', 'warn'], upcoming: ['Upcoming', 'info'] };

const bucketOf = (due, now, dayEnd) => {
  const t = new Date(due).getTime();
  return t < now ? 'overdue' : t <= dayEnd ? 'today' : 'upcoming';
};
const lateBy = (due) => {
  const h = Math.floor((Date.now() - new Date(due).getTime()) / 3600000);
  return h < 1 ? 'Less than an hour late' : h < 24 ? `${h}h late` : `${Math.floor(h / 24)}d late`;
};

export default function SalesFollowUps() {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);   // null = not loaded
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all');

  const load = () => crmListFollowUps({})
    .then(({ data }) => setItems(Array.isArray(data) ? data : []))
    .catch(() => setItems(null))
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const done = async (id) => { try { await crmCompleteFollowUp(id); toast.success('Done'); load(); } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); } };

  const now = Date.now();
  const dayEnd = new Date(new Date().setHours(23, 59, 59)).getTime();
  const all = (items || []).map((f) => ({ ...f, bucket: bucketOf(f.due_at, now, dayEnd) }));
  const inTab = (k) => (k === 'all' ? all : all.filter((f) => f.bucket === k));
  const number = (k) => (items ? inTab(k).length : null);
  const capped = all.length >= LIMIT;
  const { rows, pager } = usePaged(inTab(tab), 10, tab);

  const openRow = (f) => {
    const base = [
      { label: 'Due', value: when(f.due_at), tone: f.bucket === 'overdue' ? 'danger' : undefined },
      { label: 'Reminder email', value: f.remind == null ? '—' : f.remind ? 'On' : 'Off' },
      { label: 'Set on', value: f.created_at ? when(f.created_at) : '—' },
    ];
    openDetail({
      title: f.title || 'Follow-up', subtitle: 'Follow-up', icon: 'calendar', badge: BUCKET[f.bucket][0], badgeTone: BUCKET[f.bucket][1], fields: base,
      load: async () => {
        const { data } = await crmGetLead(f.lead_id);
        const l = data?.lead || {};
        return { subtitle: l.business_name || l.name || 'Follow-up', fields: [...base, { label: 'Lead', value: l.name || '—' }, { label: 'Phone', value: l.phone || '—' }, { label: 'Email', value: l.email || '—' }, { label: 'Stage', value: STATUS_LABEL[l.status] || l.status || '—' }] };
      },
      actions: [{ label: 'Mark as done', onClick: () => done(f.id) }, { label: 'Open lead', to: `/admin/sales/leads/${f.lead_id}` }],
    });
  };

  const card = (key, label, icon, iconColor, sub, info) => ({
    label, icon, iconColor, info, value: count(number(key)), sub: capped ? `From the first ${LIMIT} loaded` : sub, highlight: key === 'overdue' && number(key) > 0,
    onClick: items ? () => openDetail({
      title: label, subtitle: 'Follow-ups', icon, value: count(number(key)), caption: 'Open follow-ups', description: info,
      share: { title: 'All open follow-ups', unit: 'count', items: Object.keys(BUCKET).map((k) => ({ label: BUCKET[k][0], value: number(k) })) },
      actions: [{ label: 'Show these', onClick: () => setTab(key) }],
    }) : undefined,
  });

  const columns = [
    { key: 'title', label: 'Follow-up', render: (f) => <span className="font-semibold adm-t1">{f.title || '—'}</span> },
    { key: 'due', label: 'Due', className: 'whitespace-nowrap', render: (f) => <><span className="block adm-t1">{when(f.due_at)}</span>{f.bucket === 'overdue' && <span className="block text-[12px] text-[color:var(--adm-danger)]">{lateBy(f.due_at)}</span>}</> },
    { key: 'state', label: 'State', render: (f) => <Badge tone={BUCKET[f.bucket][1]}>{BUCKET[f.bucket][0]}</Badge> },
    { key: 'go', label: <span className="sr-only">Actions</span>, className: 'text-right whitespace-nowrap', render: (f) => (
      <span className="inline-flex items-center gap-3" onClick={(e) => e.stopPropagation()}>
        <Link to={`/admin/sales/leads/${f.lead_id}`} className="text-[13px] font-semibold text-maroon hover:underline">Open lead</Link>
        <Btn variant="outline" size="sm" icon="check" onClick={() => done(f.id)}>Done</Btn>
      </span>
    ) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Follow-ups" subtitle={items ? `${all.length}${capped ? '+' : ''} open` : 'Calls and messages you said you would make'}
        // A follow-up belongs to a lead, so it is set from the lead's own panel.
        actions={<Btn size="sm" icon="plus" onClick={() => navigate('/admin/sales/leads')}>Schedule from a lead</Btn>} />

      <StatRow loading={loading} cards={[
        card('today', 'Due today', 'calendar', 'green', 'Later today', 'Open follow-ups due between now and the end of today.'),
        card('overdue', 'Overdue', 'alert', 'red', 'Do these first', 'Open follow-ups whose time has already passed.'),
        card('upcoming', 'Upcoming', 'clock', undefined, 'From tomorrow', 'Open follow-ups due tomorrow or later.'),
      ]} />

      {loading ? <TableSkeleton rows={5} cols={4} /> : !items ? (
        <Card className="text-center">
          <p role="alert" className="text-[13px] adm-t2">Could not load follow-ups.</p>
          <Btn size="sm" variant="outline" className="mt-3" onClick={() => { setLoading(true); load(); }}>Try again</Btn>
        </Card>
      ) : (
        <>
          <Tabs label="Follow-ups by time" value={tab} onChange={setTab} options={[['all', 'All', all.length], ['overdue', 'Overdue', number('overdue')], ['today', 'Due today', number('today')], ['upcoming', 'Upcoming', number('upcoming')]]} />
          <Table columns={columns} rows={rows} rowKey={(f) => f.id} onRowClick={openRow} footer={<Pager {...pager} noun="follow-ups" />}
            empty={<div className="px-4 py-12 text-center"><p className="text-sm font-semibold adm-t1">All clear</p><p className="mt-1 text-[13px] adm-t3">{all.length ? 'Nothing in this group.' : 'No open follow-ups.'}</p></div>} />
        </>
      )}
    </div>
  );
}
