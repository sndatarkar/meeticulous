import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  adminListServiceCategories,
  adminCreateServiceCategory,
  adminUpdateServiceCategory,
  adminDeleteServiceCategory,
  adminListCategories,
} from '../../services/api';
import { categoryLabel } from '../../utils/categoryUtils';
import { Badge, Btn, Card, FilterBar, PageHeader, Pager, SearchBox, StatRow, Table, TableSkeleton, openDetail, usePaged } from '../../components/admin/ui';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';

// ── Status badge ───────────────────────────────────────────────────────────────
function StatusBadge({ active }) {
  return <Badge tone={active ? 'ok' : 'neutral'}>{active ? 'Active' : 'Inactive'}</Badge>;
}

// ── Create / edit modal ─────────────────────────────────────────────────────────
function CategoryModal({ open, onClose, onSaved, editing, primary, professions, labelFor }) {
  const [name, setName] = useState('');
  const [profession, setProfession] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setProfession(editing?.primary_category ?? primary);
    setDescription(editing?.description ?? '');
    setIcon(editing?.icon ?? '');
    setDisplayOrder(editing?.display_order ?? 0);
    setIsActive(editing?.is_active ?? true);
  }, [open, editing, primary]);

  const save = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) { toast.error('Name must be at least 2 characters'); return; }
    if (!profession) { toast.error('Choose a profession'); return; }
    setSaving(true);
    try {
      const payload = { name: trimmed, description: description.trim(), icon: icon.trim(), display_order: Number(displayOrder) || 0, is_active: isActive };
      if (editing) {
        await adminUpdateServiceCategory(editing.id, payload);
        toast.success('Service category updated');
      } else {
        await adminCreateServiceCategory({ ...payload, primary_category: profession });
        toast.success('Service category created');
      }
      onSaved();
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || (editing ? 'Update failed' : 'Create failed'));
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="adm-card rounded-md w-full max-w-md max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b adm-border">
          <h2 className="!mb-0 text-base font-bold adm-t1">
            {editing ? 'Edit Service Category' : 'New Service Category'}
          </h2>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-sm adm-t3 adm-hoverable">
            <Ic d={IC.x} size={18} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="block text-xs font-medium adm-t2 mb-1">Profession</label>
            {/* A page showing one profession adds to it; from "All professions" you choose here. */}
            {editing || primary ? (
              <div className="text-sm adm-t1 bg-[var(--adm-hover)] rounded-sm px-3 py-2">{labelFor(profession)}</div>
            ) : (
              <MeetDropdown ariaLabel="Profession" placeholder="Choose a profession" value={profession} onChange={setProfession}
                options={professions.map((slug) => ({ value: slug, label: labelFor(slug) }))} />
            )}
          </div>
          <div>
            <label className="block text-xs font-medium adm-t2 mb-1">
              Service name <span className="text-[color:var(--adm-danger)]">*</span>
            </label>
            <input
              className="fb-input w-full"
              placeholder="e.g. Wedding Photography"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div>
            <label className="block text-xs font-medium adm-t2 mb-1">
              SEO description (shown on /services pages; empty = auto template)
            </label>
            <textarea
              rows={2}
              maxLength={200}
              className="fb-input w-full"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-medium adm-t2 mb-1">
              Icon key (optional, e.g. camera)
            </label>
            <input
              type="text"
              className="fb-input w-full"
              value={icon}
              onChange={(e) => setIcon(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium adm-t2 mb-1">Display order</label>
              <input
                type="number"
                className="fb-input w-full"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                min={0}
              />
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-sm adm-t2">Active</span>
              <button
                type="button"
                role="switch"
                aria-checked={isActive}
                aria-label="Active"
                onClick={() => setIsActive((v) => !v)}
                className={`relative inline-flex h-5 !min-h-0 w-9 items-center rounded-full transition-colors ${isActive ? 'bg-maroon' : 'bg-[var(--adm-text-3)]'}`}
              >
                <span className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${isActive ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-4 border-t adm-border">
          <button onClick={onClose} className="btn text-sm adm-t2 adm-hoverable px-4">Cancel</button>
          <button
            onClick={save}
            disabled={saving}
            className="btn bg-maroon text-white px-5 text-sm font-medium hover:bg-maroon-700 disabled:opacity-50"
          >
            {saving ? 'Saving…' : (editing ? 'Save Changes' : 'Create')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
const AdminServiceCategories = () => {
  const [cats, setCats] = useState([]);          // all service_categories rows
  const [professions, setProfessions] = useState([]); // [{ slug, label }]
  const [selected, setSelected] = useState('');  // primary_category slug, '' = all professions
  const [query, setQuery] = useState('');
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(() => {
    setLoading(true);
    adminListServiceCategories()
      .then(({ data }) => { setCats(data?.categories || []); setFailed(false); })
      .catch(() => { setFailed(true); toast.error('Failed to load service categories'); })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  // Full profession list (any status) for labels + the picker.
  useEffect(() => {
    adminListCategories()
      .then(({ data }) => setProfessions((data || []).map((c) => ({ slug: c.slug, label: c.label }))))
      .catch(() => {});
  }, []);

  const labelFor = useCallback(
    (slug) => professions.find((p) => p.slug === slug)?.label || categoryLabel(slug, professions),
    [professions]
  );

  // Counts per profession from the loaded rows.
  const countByPrimary = useMemo(() => {
    const m = {};
    for (const c of cats) m[c.primary_category] = (m[c.primary_category] || 0) + 1;
    return m;
  }, [cats]);

  // Professions to offer in the dropdown: all known professions, plus any that
  // already have categories (covers slugs no longer in the taxonomy).
  const professionOptions = useMemo(() => {
    const slugs = new Set(professions.map((p) => p.slug));
    Object.keys(countByPrimary).forEach((s) => slugs.add(s));
    return [...slugs].sort((a, b) => labelFor(a).localeCompare(labelFor(b)));
  }, [professions, countByPrimary, labelFor]);

  const listed = useMemo(
    () =>
      cats
        .filter((c) => (!selected || c.primary_category === selected) && c.name.toLowerCase().includes(query.trim().toLowerCase()) && c.status !== 'pending' && c.status !== 'rejected')
        .sort((a, b) => labelFor(a.primary_category).localeCompare(labelFor(b.primary_category)) || (a.display_order ?? 0) - (b.display_order ?? 0) || a.name.localeCompare(b.name)),
    [cats, selected, query, labelFor]
  );
  const { rows, pager } = usePaged(listed, 10, `${selected}|${query}`);

  const pending = useMemo(
    () => cats.filter((c) => c.status === 'pending')
      .sort((a, b) => (a.primary_category || '').localeCompare(b.primary_category || '')),
    [cats]
  );

  const moderate = async (cat, status) => {
    try {
      await adminUpdateServiceCategory(cat.id, { status });
      toast.success(status === 'active' ? 'Approved' : 'Rejected');
      load();
    } catch { toast.error('Update failed'); }
  };

  const openCreate = () => { setEditing(null); setModalOpen(true); };
  const openEdit = (cat) => { setEditing(cat); setModalOpen(true); };

  const handleToggle = async (cat) => {
    try {
      await adminUpdateServiceCategory(cat.id, { is_active: !cat.is_active });
      toast.success(cat.is_active ? 'Deactivated' : 'Activated');
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed');
    }
  };

  const handleDelete = async (cat) => {
    const inUse = (cat.serviceCount ?? 0) > 0;
    if (inUse) {
      toast.error(`"${cat.name}" is used by ${cat.serviceCount} service${cat.serviceCount === 1 ? '' : 's'}. Deactivate it instead.`);
      return;
    }
    if (!await confirmDialog(`Delete "${cat.name}"? This cannot be undone.`)) return;
    try {
      await adminDeleteServiceCategory(cat.id);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed');
    }
  };

  const decided = cats.filter((c) => c.status !== 'pending' && c.status !== 'rejected');
  const totalActive = decided.filter((c) => c.is_active).length;

  const used = cats.reduce((n, c) => n + (c.serviceCount || 0), 0);
  const perProfession = decided.reduce((m, c) => ({ ...m, [c.primary_category]: (m[c.primary_category] || 0) + 1 }), {});
  const covered = Object.keys(perProfession).length;
  const num = (v) => (failed ? '—' : v);
  const sub = (v) => (failed ? undefined : v);
  const cards = [
    { label: 'Total services', value: num(decided.length), sub: sub(pending.length ? `${pending.length} more waiting for a decision` : 'Across all professions'), icon: 'tag', info: 'Every service on the lists hosts pick from. Suggestions still waiting are not counted.',
      onClick: failed ? undefined : () => openDetail({ title: 'Total services', subtitle: 'On the lists hosts pick from', icon: 'tag', value: decided.length, caption: `${covered} professions`,
        share: { title: 'Active and inactive', items: [{ label: 'Active', value: totalActive }, { label: 'Inactive', value: decided.length - totalActive }] } }) },
    { label: 'Active', value: num(totalActive), sub: sub('Hosts can pick these'), icon: 'checkCircle', iconColor: 'green', info: 'Services switched on, so hosts of that profession can choose them.' },
    { label: 'Professions covered', value: num(covered), sub: sub(`${used.toLocaleString('en-IN')} host services use a category`), icon: 'briefcase', info: 'Professions with at least one service on their list.',
      onClick: failed ? undefined : () => openDetail({ title: 'Professions covered', subtitle: 'Professions with at least one service', icon: 'briefcase', value: covered, caption: 'Professions',
        fields: Object.entries(perProfession).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([slug, n]) => ({ label: labelFor(slug), value: n })), notes: covered > 12 ? ['Showing the 12 professions with the most services.'] : undefined }) },
  ];

  const panel = (cat) => ({
    title: cat.name, subtitle: `/${cat.slug}`, icon: 'tag', badge: cat.is_active ? 'Active' : 'Inactive', badgeTone: cat.is_active ? 'ok' : 'neutral', value: cat.serviceCount ?? 0, caption: 'Host services use it',
    description: cat.description || undefined,
    fields: [{ label: 'Profession', value: labelFor(cat.primary_category) }, { label: 'Order in the list', value: cat.display_order ?? 0 }, { label: 'Description for search', value: cat.description ? 'Written' : 'Made from a template' }],
    actions: [{ label: cat.is_active ? 'Deactivate' : 'Activate', variant: 'outline', onClick: () => handleToggle(cat) }, { label: 'Edit', onClick: () => openEdit(cat) }],
  });

  const ICON_BTN = 'grid h-8 w-8 sm:!min-h-0 place-items-center rounded-sm adm-hoverable adm-focus';
  const columns = [
    { key: 'name', label: 'Service', render: (cat) => <><span className="block font-semibold adm-t1">{cat.name}</span><span className="block text-[12px] adm-t3">/{cat.slug}</span></> },
    { key: 'profession', label: 'Profession', render: (cat) => labelFor(cat.primary_category) },
    { key: 'status', label: 'Status', render: (cat) => <StatusBadge active={cat.is_active} /> },
    { key: 'used', label: 'In use', className: 'text-right tabular-nums', render: (cat) => cat.serviceCount ?? 0 },
    { key: 'order', label: 'Order', className: 'text-right tabular-nums', render: (cat) => cat.display_order ?? 0 },
    { key: 'actions', label: <span className="sr-only">Actions</span>, render: (cat) => (
      <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => handleToggle(cat)}
          className={`rounded-sm px-2 py-1.5 text-[12px] font-semibold sm:!min-h-0 adm-hoverable adm-focus ${cat.is_active ? 'text-maroon' : 'text-[color:var(--adm-ok)]'}`}>
          {cat.is_active ? 'Deactivate' : 'Activate'}
        </button>
        <button type="button" onClick={() => openEdit(cat)} title="Edit" aria-label={`Edit ${cat.name}`} className={`${ICON_BTN} adm-t3`}><Ic d={IC.pencil} size={15} /></button>
        <button type="button" onClick={() => handleDelete(cat)} title="Delete" aria-label={`Delete ${cat.name}`} className={`${ICON_BTN} text-maroon`}><Ic d={IC.trash} size={15} /></button>
      </div>) },
  ];

  return (
    <>
      <div className="space-y-5">
        <PageHeader
          title="Service Categories"
          subtitle="The bookable services each profession offers. Hosts pick from their own profession's list."
          actions={<Btn size="sm" icon="plus" onClick={openCreate} disabled={!professionOptions.length}>New category</Btn>}
        />
        {failed && (
          <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
            The service categories did not load. <Btn size="sm" variant="outline" onClick={load}>Try again</Btn>
          </p>
        )}
        <StatRow className="!mb-0" loading={loading} cards={cards} />

        {pending.length > 0 && (
          <Card className="!bg-[var(--adm-warn-bg)]">
            <h2 className="!mb-2 flex items-center gap-2 text-[13px] font-bold text-[color:var(--adm-warn)]"><Ic d={IC.clock} size={14} />Pending subcategory suggestions ({pending.length})</h2>
            {pending.map((cat) => (
              <div key={cat.id} className="flex flex-wrap items-center gap-2 border-t adm-border py-2.5 first-of-type:border-t-0">
                <span className="min-w-0 flex-1 text-[13px]">
                  <span className="font-semibold adm-t1">{cat.name}</span>
                  <span className="text-[12px] adm-t3"> · {labelFor(cat.primary_category)}</span>
                </span>
                <button type="button" onClick={() => moderate(cat, 'active')}
                  className="inline-flex items-center gap-1.5 rounded-sm bg-[var(--green-600)] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[var(--green-700)] sm:!min-h-[34px] adm-focus"><Ic d={IC.check} size={13} />Approve</button>
                <Btn size="sm" variant="outline" onClick={() => moderate(cat, 'rejected')}>Reject</Btn>
              </div>
            ))}
          </Card>
        )}

        <div>
          <FilterBar>
            <SearchBox value={query} onChange={setQuery} placeholder="Find a service" className="w-full sm:w-64" />
            <MeetDropdown
              size="sm"
              className="w-full sm:w-72"
              ariaLabel="Profession"
              value={selected}
              onChange={setSelected}
              options={[{ value: '', label: 'All professions' }, ...professionOptions.map((slug) => ({ value: slug, label: `${labelFor(slug)} (${countByPrimary[slug] || 0})` }))]}
            />
          </FilterBar>
          {loading ? <TableSkeleton rows={10} cols={6} /> : failed ? null : (
            <Table columns={columns} rows={rows} rowKey={(cat) => cat.id} onRowClick={(cat) => openDetail(panel(cat))} footer={<Pager {...pager} noun="services" />}
              empty={<AdminEmptyState icon={IC.tag} title={query ? 'No services match' : 'No services here yet'} description={query ? 'Try another word or profession.' : 'Add the first one so hosts can pick it.'}
                ctaLabel={query ? undefined : 'Add one'} ctaOnClick={openCreate} />} />
          )}
        </div>
      </div>

      <CategoryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={load}
        editing={editing}
        primary={selected}
        professions={professionOptions}
        labelFor={labelFor}
      />
    </>
  );
};

export default AdminServiceCategories;
