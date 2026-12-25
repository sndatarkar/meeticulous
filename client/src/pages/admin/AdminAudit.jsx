import { useState, useEffect, useCallback } from 'react';
import { adminAuditLogs, adminAuditActions } from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Btn, FilterBar, SearchBox, StatRow, Table, TableSkeleton, Pager, openDetail } from '../../components/admin/ui';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { Empty, FIELD, Field, LoadError, matches } from './pageBits';

// Read-only viewer for the append-only admin action trail (admin_audit_logs).
// Filter by action + date range; paginated. Every mutating admin endpoint writes
// here, so this is the single place to answer "who did what, when".

const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const DAY = 24 * 3600 * 1000;
const NO_FILTERS = { action: '', from: '', to: '' };
const resourceOf = (l) => [l.resource_type, l.resource_id].filter(Boolean).join(' · ') || '—';

// These three count the loaded page only; the API returns one total, for the whole filter.
const PAGE_CARDS = [
  { label: '2FA Events', icon: 'shieldOk', iconColor: 'green', info: 'Two-step sign-in records, such as a new setup, a failed code or a recovery code used.', test: (l) => l.action?.startsWith('admin.2fa') },
  { label: 'Staff Updates', icon: 'users', info: 'Changes to staff accounts, such as a new account, a role change or a password reset.', test: (l) => l.action?.startsWith('staff.') },
  { label: 'Last 24 Hours', icon: 'clock', iconColor: 'amber', info: 'Actions taken in the last 24 hours.', test: (l) => Date.now() - new Date(l.created_at).getTime() < DAY },
];

const openLog = (l) => openDetail({
  title: l.action, subtitle: `Audit log · ${fmt(l.created_at)}`, icon: 'shieldOk', badge: 'Permanent record', badgeTone: 'neutral',
  fields: [
    { label: 'Admin', value: l.admin_email || '—' },
    { label: 'Role', value: l.admin_role || '—' },
    { label: 'Resource type', value: l.resource_type || '—' },
    { label: 'Resource ID', value: l.resource_id || '—' },
    { label: 'When', value: fmt(l.created_at) },
  ],
  notes: ['Records are only ever added. They cannot be edited or deleted here.'],
  actions: l.resource_id ? [{ label: 'Copy resource ID', onClick: () => {
    Promise.resolve(navigator.clipboard?.writeText(l.resource_id)).then(() => toast.success('Resource ID copied'), () => toast.error('Could not copy'));
  } }] : [],
});

const COLUMNS = [
  { key: 'created_at', label: 'When', className: 'whitespace-nowrap', render: (l) => fmt(l.created_at) },
  { key: 'admin', label: 'Admin', render: (l) => (
    <>
      <p className="adm-t1">{l.admin_email || '—'}</p>
      {l.admin_role && <p className="text-[12px] adm-t3">{l.admin_role}</p>}
    </>
  ) },
  { key: 'action', label: 'Action', render: (l) => <span className="rounded-sm px-2 py-1 font-mono text-[12px] font-semibold adm-chip adm-t2">{l.action}</span> },
  { key: 'resource', label: 'Resource', className: 'hidden md:table-cell', render: (l) => <span className="block max-w-[420px] truncate" title={resourceOf(l)}>{resourceOf(l)}</span> },
];

const AdminAudit = () => {
  const [logs, setLogs]       = useState([]);
  const [actions, setActions] = useState([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [search, setSearch]   = useState('');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed]   = useState(false);
  const limit = 25;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const params = { page, limit };
      if (filters.action) params.action = filters.action;
      if (filters.from) params.from = new Date(filters.from).toISOString();
      if (filters.to) params.to = new Date(filters.to).toISOString();
      const { data } = await adminAuditLogs(params);
      setLogs(data.logs || []);
      setTotal(data.total || 0);
    } catch (e) {
      setFailed(true);
      toast.error(e.response?.data?.message || 'Failed to load audit log');
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useEffect(() => { adminAuditActions().then((r) => setActions(r.data.actions || [])).catch(() => {}); }, []);

  const filtered = !!(filters.action || filters.from || filters.to);
  const setFilter = (patch) => { setPage(1); setFilters((f) => ({ ...f, ...patch })); };
  const shown = logs.filter((l) => matches(l, search, ['admin_email', 'admin_role', 'action', 'resource_type', 'resource_id']));

  const cards = [
    { label: 'Total Records', icon: 'list', value: failed ? '—' : total.toLocaleString('en-IN'), sub: filtered ? 'Match these filters' : 'In the whole log', info: 'Every admin action on record that fits the filters below.' },
    ...PAGE_CARDS.map(({ test, ...card }) => {
      const hits = logs.filter(test);
      return {
        ...card, value: failed ? '—' : hits.length, sub: `Of the ${logs.length} on this page`, info: `${card.info} Counts only the page you are on.`,
        onClick: failed ? undefined : () => openDetail({
          title: card.label, subtitle: 'On this page', icon: card.icon, value: hits.length, caption: `of the ${logs.length} records on this page`, description: card.info,
          fields: hits.map((l) => ({ label: fmt(l.created_at), value: `${l.action} · ${l.admin_email || '—'}` })),
          notes: hits.length ? undefined : ['None on this page. Use the action and date filters to look further back.'],
        }),
      };
    }),
  ];

  return (
    <div>
      <PageHeader title="Audit Logs" subtitle="Append-only trail of every admin action." />
      <StatRow cards={cards} loading={loading} />

      <FilterBar className="!items-end">
        <Field label="Search this page" className="w-full sm:w-auto sm:flex-1">
          <SearchBox value={search} onChange={setSearch} placeholder="Email, action or resource ID" />
        </Field>
        <div className="flex flex-col gap-1 text-[12px] adm-t3">Action
          <MeetDropdown size="sm" ariaLabel="Action" value={filters.action} placeholder="All actions"
            options={actions.map((a) => ({ value: a, label: a }))} onChange={(v) => setFilter({ action: v })} />
        </div>
        <Field label="From"><input type="date" className={FIELD} value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} /></Field>
        <Field label="To"><input type="date" className={FIELD} value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} /></Field>
        {(filtered || search) && (
          <Btn variant="outline" size="sm" onClick={() => { setSearch(''); if (filtered) setFilter(NO_FILTERS); }}>Clear</Btn>
        )}
      </FilterBar>

      {loading ? <TableSkeleton rows={8} cols={4} /> : failed ? (
        <LoadError onRetry={fetchLogs}>Could not load the audit log.</LoadError>
      ) : (
        <Table columns={COLUMNS} rows={shown} rowKey={(l) => l.id} onRowClick={openLog}
          empty={!total && <Empty>{filtered ? 'No audit records match these filters.' : 'No admin actions recorded yet.'}</Empty>}
          footer={<>
            {total > 0 && !shown.length && <Empty>Nothing on this page matches that search. Other pages may.</Empty>}
            <Pager page={page} total={total} pageSize={limit} onPage={setPage} noun="records" />
          </>} />
      )}
    </div>
  );
};

export default AdminAudit;
