import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import {
  adminListCategories, adminCreateCategory, adminUpdateCategory, adminDeleteCategory,
} from '../../services/api';
import { groupCategories } from '../../utils/categoryUtils';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { Btn, Card, FilterBar, PageHeader, Pager, SearchBox, StatRow, Table, TableSkeleton, openDetail, usePaged } from '../../components/admin/ui';
import AdminEmptyState from '../../components/admin/AdminEmptyState';

const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return '—'; }
};

const Dot = ({ on }) => <span className={`w-2 h-2 rounded-full ${on ? 'bg-[var(--adm-ok)]' : 'bg-[var(--adm-danger)]'}`} />;

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newGroup, setNewGroup] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    adminListCategories()
      .then(({ data }) => { setCategories(data || []); setFailed(false); })
      .catch(() => { setFailed(true); toast.error('Failed to load categories'); })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const live = categories.filter((c) => c.status === 'active' || c.status === 'disabled');
  const pending = categories.filter((c) => c.status === 'pending');
  // Grouped order (a group's professions stay together), as one list so it can be paged.
  const word = query.trim().toLowerCase();
  const listed = groupCategories(live).flatMap((g) => g.items.map((c) => ({ ...c, group: g.group })))
    .filter((c) => `${c.label} ${c.slug} ${c.group}`.toLowerCase().includes(word));
  const { rows, pager } = usePaged(listed);
  const { onPage } = pager;
  useEffect(() => { onPage(1); }, [query]); // eslint-disable-line react-hooks/exhaustive-deps
  const knownGroups = useMemo(
    () => [...new Set(categories.map((c) => c.group_label).filter(Boolean))],
    [categories]
  );

  const totals = useMemo(() => ({
    active: live.filter((c) => c.status === 'active').length,
    hosts: live.reduce((n, c) => n + (c.registered_hosts || 0), 0),
  }), [live]);

  const create = async () => {
    const label = newLabel.trim();
    if (label.length < 2) return toast.error('Enter a category name');
    setCreating(true);
    try {
      await adminCreateCategory({ label, group_label: newGroup.trim() || null, status: 'active' });
      setNewLabel(''); setNewGroup('');
      toast.success('Category created');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not create');
    } finally { setCreating(false); }
  };

  const setStatus = async (cat, status) => {
    try {
      await adminUpdateCategory(cat.id, { status });
      toast.success(status === 'active' ? 'Set live' : status === 'disabled' ? 'Turned off' : 'Updated');
      load();
    } catch { toast.error('Update failed'); }
  };

  const setAllowSuggest = async (cat, value) => {
    try {
      await adminUpdateCategory(cat.id, { allow_subcategory_suggestions: value });
      toast.success(value ? 'Suggestions on' : 'Suggestions off');
      load();
    } catch { toast.error('Update failed'); }
  };

  const remove = async (cat) => {
    if ((cat.registered_hosts || 0) > 0) return;
    if (!await confirmDialog(`Delete "${cat.label}"? This cannot be undone.`)) return;
    try {
      await adminDeleteCategory(cat.id);
      toast.success('Deleted');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Delete failed');
    }
  };

  const byHosts = [...live].filter((c) => c.registered_hosts).sort((a, b) => b.registered_hosts - a.registered_hosts);
  const rest = byHosts.slice(5).reduce((n, c) => n + c.registered_hosts, 0);
  const num = (v) => (failed ? '—' : v);
  const sub = (v) => (failed ? undefined : v);
  const panel = (cat) => ({
    title: cat.label, subtitle: `/${cat.slug} · ${cat.group}`, icon: 'briefcase', badge: cat.status === 'active' ? 'Active' : 'Off', badgeTone: cat.status === 'active' ? 'ok' : 'neutral',
    value: cat.registered_hosts || 0, caption: 'Hosts registered',
    fields: [{ label: 'Active services', value: cat.active_services || 0 }, { label: 'Date added', value: fmtDate(cat.created_at) }, { label: 'Hosts can suggest services', value: cat.allow_subcategory_suggestions ? 'Yes' : 'No' }],
    notes: cat.registered_hosts ? ['It has hosts, so it can be turned off but not deleted.'] : undefined,
    actions: [{ label: cat.status === 'active' ? 'Turn off' : 'Set live', onClick: () => setStatus(cat, cat.status === 'active' ? 'disabled' : 'active') }],
  });
  const cards = [
    { label: 'Active categories', value: num(totals.active), sub: sub(`${live.length - totals.active} turned off`), icon: 'tag', info: 'Professions a new host can pick when they sign up.',
      onClick: failed ? undefined : () => openDetail({ title: 'Active categories', subtitle: 'Professions a new host can pick', icon: 'tag', value: totals.active, caption: `of ${live.length} categories`,
        share: { title: 'Active and off', items: [{ label: 'Active', value: totals.active }, { label: 'Off', value: live.length - totals.active }] }, fields: [{ label: 'Suggestions waiting', value: pending.length, tone: pending.length ? 'warn' : undefined }] }) },
    { label: 'Hosts categorised', value: num(totals.hosts), sub: sub(`In ${byHosts.length} categories`), icon: 'users', info: 'Hosts who have picked one of these professions.',
      onClick: failed ? undefined : () => openDetail({ title: 'Hosts categorised', subtitle: 'Hosts by profession', icon: 'users', value: totals.hosts, caption: 'Hosts',
        share: { title: 'Top professions', items: [...byHosts.slice(0, 5).map((c) => ({ label: c.label, value: c.registered_hosts })), ...(rest ? [{ label: 'All others', value: rest }] : [])] } }) },
    { label: 'Top category', value: num(byHosts[0]?.label || '—'), sub: sub(byHosts[0] ? `${byHosts[0].registered_hosts} hosts · ${byHosts[0].active_services || 0} services` : 'No hosts yet'), icon: 'star', iconColor: 'green', info: 'The profession with the most hosts.',
      onClick: failed || !byHosts[0] ? undefined : () => openDetail(panel({ ...byHosts[0], group: byHosts[0].group_label || 'No group' })) },
  ];

  const columns = [
    { key: 'label', label: 'Category Name', render: (cat) => <><span className="block font-semibold adm-t1">{cat.label}</span><span className="block text-[12px] adm-t3">/{cat.slug} · {cat.group}</span></> },
    { key: 'status', label: 'Status', render: (cat) => (
      <div className="w-32" onClick={(e) => e.stopPropagation()}>
        <MeetDropdown
          size="sm"
          value={cat.status}
          onChange={(v) => setStatus(cat, v)}
          ariaLabel={`Status: ${cat.label}`}
          // The table scrolls sideways, which would cut off a menu opening below the last rows.
          placement={rows.length > 3 && rows.indexOf(cat) >= rows.length - 2 ? 'top-end' : undefined}
          options={[{ value: 'active', label: 'Active', icon: <Dot on /> }, { value: 'disabled', label: 'Off', icon: <Dot /> }]}
        />
      </div>) },
    { key: 'hosts', label: 'Registered Hosts', className: 'text-right tabular-nums', render: (cat) => cat.registered_hosts || 0 },
    { key: 'services', label: 'Active Services', className: 'text-right tabular-nums', render: (cat) => cat.active_services || 0 },
    { key: 'added', label: 'Date Added', className: 'whitespace-nowrap', render: (cat) => fmtDate(cat.created_at) },
    { key: 'suggest', label: 'Host Suggestions', render: (cat) => (
      <button type="button" aria-pressed={!!cat.allow_subcategory_suggestions} aria-label={`Host suggestions: ${cat.label}`}
        onClick={(e) => { e.stopPropagation(); setAllowSuggest(cat, !cat.allow_subcategory_suggestions); }}
        className={`rounded-sm px-2.5 py-1 text-[12px] font-semibold sm:!min-h-0 adm-focus ${cat.allow_subcategory_suggestions ? 'adm-badge-ok' : 'adm-badge-neutral'}`}>
        {cat.allow_subcategory_suggestions ? 'On' : 'Off'}
      </button>) },
    { key: 'actions', label: <span className="sr-only">Actions</span>, className: 'text-right', render: (cat) => {
      const locked = (cat.registered_hosts || 0) > 0;
      return (
        <button type="button" onClick={(e) => { e.stopPropagation(); remove(cat); }} disabled={locked}
          title={locked ? `${cat.registered_hosts} hosts registered — set to Off instead` : 'Delete'}
          className="inline-grid h-8 w-8 place-items-center rounded-sm text-maroon sm:!min-h-0 adm-hoverable adm-focus disabled:cursor-not-allowed disabled:opacity-30">
          <Ic d={IC.trash} size={15} />
        </button>
      );
    } },
  ];

  const FIELD = 'h-9 min-w-0 flex-1 basis-48 rounded-[var(--radius-input)] border adm-border bg-[var(--adm-bg)] px-3 text-[13px] adm-t1 sm:!min-h-0 adm-focus';
  return (
    <div className="space-y-5">
      <PageHeader
        title="Industry Categories"
        subtitle="Switch categories on/off to control what hosts can pick at onboarding. Phased rollout: turn the next set Active when ready."
      />
      {failed && (
        <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
          The categories did not load. <Btn size="sm" variant="outline" onClick={load}>Try again</Btn>
        </p>
      )}
      <StatRow className="!mb-0" loading={loading} cards={cards} />

      <FilterBar className="!mb-0">
        <input className={FIELD} placeholder="New category name" aria-label="New category name"
          value={newLabel} onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && create()} />
        <input className={FIELD} placeholder="Group (e.g. Technology & Product)" aria-label="Group"
          value={newGroup} onChange={(e) => setNewGroup(e.target.value)} list="cat-groups" />
        <datalist id="cat-groups">{knownGroups.map((g) => <option key={g} value={g} />)}</datalist>
        <Btn size="sm" icon="plus" onClick={create} disabled={creating} className="shrink-0">Add</Btn>
      </FilterBar>

      {!loading && pending.length > 0 && (
        <Card className="!bg-[var(--adm-warn-bg)]">
          <h2 className="!mb-2 flex items-center gap-2 text-[13px] font-bold text-[color:var(--adm-warn)]"><Ic d={IC.clock} size={14} />Pending suggestions ({pending.length})</h2>
          {pending.map((cat) => (
            <div key={cat.id} className="flex flex-wrap items-center gap-2 border-t adm-border py-2.5 first-of-type:border-t-0">
              <span className="min-w-0 flex-1 text-[13px] font-semibold adm-t1">{cat.label} <span className="text-[12px] font-normal adm-t3">/{cat.slug}</span></span>
              <button type="button" onClick={() => setStatus(cat, 'active')}
                className="inline-flex items-center gap-1.5 rounded-[12px] bg-[var(--green-600)] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[var(--green-700)] sm:!min-h-[34px] adm-focus"><Ic d={IC.check} size={13} />Approve</button>
              <Btn size="sm" variant="outline" onClick={() => setStatus(cat, 'rejected')}>Reject</Btn>
            </div>
          ))}
        </Card>
      )}

      <div>
        <FilterBar><SearchBox value={query} onChange={setQuery} placeholder="Find a category or group" className="w-full sm:w-72" /></FilterBar>
        {loading ? <TableSkeleton rows={10} cols={7} /> : failed ? null : (
          <Table columns={columns} rows={rows} rowKey={(cat) => cat.id} onRowClick={(cat) => openDetail(panel(cat))} footer={<Pager {...pager} noun="categories" />}
            empty={<AdminEmptyState icon={IC.tag} title={word ? 'No categories match' : 'No categories yet'} description={word ? 'Try another word.' : 'Add the first one above.'} />} />
        )}
      </div>
    </div>
  );
};

export default AdminCategories;
