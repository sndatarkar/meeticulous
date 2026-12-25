import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import toast from 'react-hot-toast';
import { Trash2, Clock, Check } from '../../components/admin/MtIcons';
import {
  adminListCategories, adminCreateCategory, adminUpdateCategory, adminDeleteCategory,
} from '../../services/api';
import { groupCategories } from '../../utils/categoryUtils';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { Btn, PageHeader } from '../../components/admin/ui';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return '—'; }
};

const Dot = ({ on }) => <span className={`w-2 h-2 rounded-full ${on ? 'bg-[var(--adm-ok)]' : 'bg-[var(--adm-danger)]'}`} />;

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newLabel, setNewLabel] = useState('');
  const [newGroup, setNewGroup] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    adminListCategories()
      .then(({ data }) => setCategories(data || []))
      .catch(() => toast.error('Failed to load categories'))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const live = categories.filter((c) => c.status === 'active' || c.status === 'disabled');
  const pending = categories.filter((c) => c.status === 'pending');
  const groups = useMemo(() => groupCategories(live), [live]);
  const knownGroups = useMemo(
    () => [...new Set(categories.map((c) => c.group_label).filter(Boolean))],
    [categories]
  );

  const totals = useMemo(() => ({
    active: live.filter((c) => c.status === 'active').length,
    hosts: live.reduce((n, c) => n + (c.registered_hosts || 0), 0),
    top: [...live].sort((a, b) => (b.registered_hosts || 0) - (a.registered_hosts || 0))[0],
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

  const StatusCell = (cat) => (
    <MeetDropdown
      size="sm"
      value={cat.status}
      onChange={(v) => setStatus(cat, v)}
      ariaLabel={`Status: ${cat.label}`}
      options={[{ value: 'active', label: 'Active', icon: <Dot on /> }, { value: 'disabled', label: 'Off', icon: <Dot /> }]}
    />
  );

  const Row = (cat) => {
    const locked = (cat.registered_hosts || 0) > 0;
    return (
      <tr key={cat.id}>
        <td className="px-3 py-2.5">
          <div className="font-medium adm-t1">{cat.label}</div>
          <div className="text-[12px] adm-t3">/{cat.slug}</div>
        </td>
        <td className="px-3 py-2.5">{StatusCell(cat)}</td>
        <td className="px-3 py-2.5 text-center tabular-nums">{cat.registered_hosts || 0}</td>
        <td className="px-3 py-2.5 text-center tabular-nums">{cat.active_services || 0}</td>
        <td className="px-3 py-2.5 text-xs adm-t3 whitespace-nowrap">{fmtDate(cat.created_at)}</td>
        <td className="px-3 py-2.5 text-center">
          <button
            onClick={() => setAllowSuggest(cat, !cat.allow_subcategory_suggestions)}
            className={`text-xs font-medium rounded px-2 py-1 border ${
              cat.allow_subcategory_suggestions
                ? 'border-transparent adm-badge-ok'
                : 'border-transparent adm-badge-neutral'
            }`}
          >
            {cat.allow_subcategory_suggestions ? 'On' : 'Off'}
          </button>
        </td>
        <td className="px-3 py-2.5 text-right">
          <button
            onClick={() => remove(cat)}
            disabled={locked}
            title={locked ? `${cat.registered_hosts} hosts registered — set to Off instead` : 'Delete'}
            className="adm-t3 hover:text-maroon disabled:opacity-30 disabled:cursor-not-allowed p-1"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </td>
      </tr>
    );
  };

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Industry Categories"
        subtitle="Switch categories on/off to control what hosts can pick at onboarding. Phased rollout: turn the next set Active when ready."
      />

      {!loading && (
        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="adm-card rounded-lg p-3 sm:p-4">
            <div className="text-2xl font-bold adm-t1">{totals.active}</div>
            <div className="text-xs adm-t3">Active categories</div>
          </div>
          <div className="adm-card rounded-lg p-3 sm:p-4">
            <div className="text-2xl font-bold adm-t1">{totals.hosts}</div>
            <div className="text-xs adm-t3">Hosts categorised</div>
          </div>
          <div className="adm-card rounded-lg p-3 sm:p-4">
            <div className="text-sm font-bold adm-t1 truncate">{totals.top?.label || '—'}</div>
            <div className="text-xs adm-t3">Top category</div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        <input className="fb-input flex-1 min-w-[180px]" placeholder="New category name"
          value={newLabel} onChange={(e) => setNewLabel(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && create()} />
        <input className="fb-input flex-1 min-w-[160px]" placeholder="Group (e.g. Technology & Product)"
          value={newGroup} onChange={(e) => setNewGroup(e.target.value)} list="cat-groups" />
        <datalist id="cat-groups">{knownGroups.map((g) => <option key={g} value={g} />)}</datalist>
        <Btn icon="plus" onClick={create} disabled={creating} className="shrink-0">Add</Btn>
      </div>

      {loading ? (
        <SkeletonRows />
      ) : (
        <>
          {pending.length > 0 && (
            <div className="mb-6 adm-card rounded-lg overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-2 adm-badge-warn text-sm font-medium">
                <Clock className="w-4 h-4" /> Pending suggestions ({pending.length})
              </div>
              {pending.map((cat) => (
                <div key={cat.id} className="flex items-center gap-3 px-4 py-2.5 border-t adm-border">
                  <span className="flex-1 font-medium adm-t1">{cat.label} <span className="text-xs adm-t3">/{cat.slug}</span></span>
                  <button onClick={() => setStatus(cat, 'active')}
                    className="btn flex items-center gap-1 text-xs bg-[var(--green-600)] text-white px-3 py-1 hover:bg-[var(--green-700)]">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} /> Approve
                  </button>
                  <button onClick={() => setStatus(cat, 'rejected')}
                    className="text-xs adm-t2 px-2 py-1 rounded adm-hoverable">Reject</button>
                </div>
              ))}
            </div>
          )}

          <div className="adm-card rounded-lg overflow-x-auto">
            <table className="adm-table w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold adm-t2">
                  <th className="px-3 py-2">Category Name</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-center">Registered Hosts</th>
                  <th className="px-3 py-2 text-center">Active Services</th>
                  <th className="px-3 py-2">Date Added</th>
                  <th className="px-3 py-2 text-center">Host Suggestions</th>
                  <th className="px-3 py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g.group}>
                    <tr className="adm-th">
                      <td colSpan={7} className="px-3 py-1.5 text-xs font-semibold adm-t3">{g.group}</td>
                    </tr>
                    {g.items.map(Row)}
                  </Fragment>
                ))}
                {live.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-6 text-sm adm-t3 text-center">No categories yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export default AdminCategories;
