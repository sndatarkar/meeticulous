import { useState, useEffect, useCallback } from 'react';
import MeetDropdown from '../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import {
  adminGetBadgeMeta, adminListBadges, adminGetBadge, adminCreateBadge, adminUpdateBadge,
  adminBadgeStatus, adminPreviewRules, adminRunBadgeEval,
  adminVendorBadges, adminAssignBadge, adminRevokeBadge, adminGetUsers, adminUploadImage,
} from '../../services/api';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { PageHeader, Card, Btn, Badge, StatRow, Tabs, FilterBar, SearchBox, Table, TableSkeleton, Pager, usePaged, openDetail } from '../../components/admin/ui';

const STATUS_TONE = {
  draft: 'neutral',
  active: 'ok',
  archived: 'warn',
};

const BUILTIN_BADGE_ICONS = [
  'email-verified', 'first-year-medal', 'five-stars-ring', 'google-verified', 'heart-chat',
  'hundred-bookings-club', 'linkedin-verified', 'loved-by-regulars', 'needs-improvement',
  'reliable-host', 'second-anniversary-cake', 'star-rosette', 'team-member', 'verified-seal', 'winged-star',
];

const EMPTY_FORM = {
  name: '', description: '', image_url: '', category_id: '',
  badge_type: 'automatic', is_negative: false, is_bas_team: false,
  status: 'draft', rule_logic: 'AND', rarity: 'common',
  rules: [{ field: 'completed_bookings', operator: '>=', value: '', group_id: 0 }],
};

const NO_FILTERS = { search: '', type: '', status: '' };
const CHECK = 'h-4 !min-h-0 !w-4 accent-[var(--mt-maroon)]';
const LINK = 'text-[13px] font-semibold text-maroon hover:underline adm-focus sm:!min-h-0';
const count = (n) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : '—');
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const earned = (list) => list.reduce((a, b) => a + (Number(b.earned_count) || 0), 0);

const hostRows = (data) => (Array.isArray(data) ? data : data?.users || []).filter((u) => u.role === 'host');

const AdminBadges = () => {
  const [badges, setBadges] = useState([]);
  const [meta, setMeta] = useState({ categories: [], fields: [], operators: [] });
  const [filters, setFilters] = useState(NO_FILTERS);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(null);          // every badge, for the cards and tab counts

  // create/edit wizard
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState(EMPTY_FORM);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const handleImageUpload = async (file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Use a JPG, PNG or WEBP image');
      return;
    }
    if (file.size > 2 * 1024 * 1024) { toast.error('Image must be under 2MB'); return; }
    setUploadingImg(true);
    try {
      const { data } = await adminUploadImage(file, 'badges');
      setForm((f) => ({ ...f, image_url: data.url }));
      toast.success('Image uploaded');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Upload failed');
    } finally {
      setUploadingImg(false);
    }
  };

  // vendor badge management
  const [vendorPanel, setVendorPanel] = useState(null); // { vendor, awards }
  const [vendorQuery, setVendorQuery] = useState('');
  const [hosts, setHosts] = useState(null);
  const [searched, setSearched] = useState(false);
  const [assignForm, setAssignForm] = useState({ badge_id: '', reason: '' });

  const filtered = !!(filters.search || filters.type || filters.status);
  const load = useCallback(() => {
    setLoading(true);
    const params = {};
    if (filters.search) params.search = filters.search;
    if (filters.type)   params.type = filters.type;
    if (filters.status) params.status = filters.status;
    adminListBadges(params).then((r) => {
      setBadges(r.data); setFailed(false);
      if (!Object.keys(params).length) setAll(r.data);
    }).catch(() => { setFailed(true); toast.error('Failed to load badges'); })
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => { adminGetBadgeMeta().then((r) => setMeta(r.data)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  // After a change: refresh the list, and the totals too when the list is filtered.
  const reload = () => {
    load();
    if (filtered) adminListBadges({}).then((r) => setAll(r.data)).catch(() => {});
  };
  // The newest hosts, so the section is not empty before a search.
  useEffect(() => { adminGetUsers({ role: 'host' }).then((r) => setHosts((h) => h ?? hostRows(r.data))).catch(() => setHosts((h) => h ?? [])); }, []); // a search that finished first wins

  const openCreate = () => { setEditingId(null); setForm(EMPTY_FORM); setStep(1); setPreview(null); setShowForm(true); };

  const openEdit = async (badge) => {
    try {
      const r = await adminGetBadge(badge.id);
      setEditingId(badge.id);
      setForm({
        name: r.data.name, description: r.data.description || '', image_url: r.data.image_url || '',
        category_id: r.data.category_id || '', badge_type: r.data.badge_type,
        is_negative: r.data.is_negative, is_bas_team: r.data.is_bas_team,
        status: r.data.status, rule_logic: r.data.rule_logic, rarity: r.data.rarity || 'common',
        rules: r.data.rules.length ? r.data.rules : EMPTY_FORM.rules,
      });
      setStep(1); setPreview(null); setShowForm(true);
    } catch { toast.error('Failed to load badge'); }
  };

  const runPreview = async () => {
    try {
      const r = await adminPreviewRules({ rule_logic: form.rule_logic, rules: form.rules.filter((x) => x.value !== '') });
      setPreview(r.data.count);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Preview failed');
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form, rules: form.badge_type === 'automatic' ? form.rules.filter((r) => r.value !== '') : [] };
      if (editingId) {
        await adminUpdateBadge(editingId, payload);
        if (payload.status) await adminBadgeStatus(editingId, payload.status);
        toast.success('Badge updated');
      } else {
        await adminCreateBadge(payload);
        toast.success('Badge created');
      }
      setShowForm(false); reload();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (badge, status) => {
    try {
      await adminBadgeStatus(badge.id, status);
      toast.success(`${badge.name} → ${status}`);
      reload();
    } catch (e) { toast.error(e?.response?.data?.message || 'Status change failed'); }
  };

  const searchVendors = async () => {
    if (!vendorQuery.trim()) return;
    try {
      const r = await adminGetUsers({ search: vendorQuery, role: 'host' });
      setHosts(hostRows(r.data)); setSearched(true);
    } catch { toast.error('Host search failed'); }
  };

  const openVendor = async (vendor) => {
    try {
      const r = await adminVendorBadges(vendor.id);
      setVendorPanel({ vendor, awards: r.data });
      setAssignForm({ badge_id: '', reason: '' });
    } catch { toast.error('Failed to load host badges'); }
  };

  const assign = async () => {
    if (!assignForm.badge_id) return toast.error('Pick a badge');
    if (!assignForm.reason.trim()) return toast.error('A reason is required');
    try {
      await adminAssignBadge(vendorPanel.vendor.id, assignForm);
      toast.success('Badge assigned');
      openVendor(vendorPanel.vendor); reload();
    } catch (e) { toast.error(e?.response?.data?.message || 'Assignment failed'); }
  };

  const revoke = async (award) => {
    const reason = window.prompt(`Reason for revoking "${award.badges?.name}" (required):`);
    if (!reason || !reason.trim()) return;
    try {
      await adminRevokeBadge(vendorPanel.vendor.id, award.badge_id, reason.trim());
      toast.success('Badge revoked');
      openVendor(vendorPanel.vendor); reload();
    } catch (e) { toast.error(e?.response?.data?.message || 'Revoke failed'); }
  };

  const manualBadges = (all || badges).filter((b) => b.badge_type === 'manual' && b.status !== 'archived');

  // ── Number cards ──
  const list = all || [];
  const active = list.filter((b) => b.status === 'active');
  const manual = list.filter((b) => b.badge_type === 'manual');
  const auto = active.filter((b) => b.badge_type === 'automatic');
  const topEarned = (rows) => [...rows].filter((b) => b.earned_count > 0).sort((a, b) => b.earned_count - a.earned_count).slice(0, 8).map((b) => ({ label: b.name, value: b.earned_count }));
  const num = (n) => count(all ? n : null);
  const panel = (d) => (all ? () => openDetail({ subtitle: 'Badges', ...d }) : undefined);
  const cards = [
    { label: 'Badges', icon: 'badgeCheck', value: num(list.length), sub: all ? `${count(active.length)} active` : undefined,
      info: 'Every badge you have made, in any state.',
      onClick: panel({ title: 'Badges', icon: 'badgeCheck', value: num(list.length), caption: 'In any state',
        share: { title: 'By status', unit: 'count', items: ['active', 'draft', 'archived'].map((k) => ({ label: cap(k), value: list.filter((b) => b.status === k).length })) } }) },
    { label: 'Active rules', icon: 'zap', iconColor: 'green', value: num(auto.length), sub: 'Given by the engine',
      info: 'Active badges that hosts get by themselves when they meet the rules.',
      onClick: panel({ title: 'Active rules', icon: 'zap', value: num(auto.length), caption: 'Automatic and active', fields: auto.map((b) => ({ label: b.name, value: `${count(b.earned_count)} earned` })) }) },
    { label: 'Badges given', icon: 'star', iconColor: 'amber', value: num(earned(list)), sub: 'Held by hosts now',
      info: 'How many badges hosts hold, all badges added up. One host can hold many.',
      onClick: panel({ title: 'Badges given', icon: 'star', value: num(earned(list)), caption: 'Held by hosts now', share: { title: 'Most earned', unit: 'count', items: topEarned(list) } }) },
    { label: 'Given by hand', icon: 'userCheck', value: num(earned(manual)), sub: all ? `From ${count(manual.length)} manual badges` : undefined,
      info: 'Badges your team gave a host with a reason.',
      onClick: panel({ title: 'Given by hand', icon: 'userCheck', value: num(earned(manual)), caption: 'Manual badges held now', fields: manual.map((b) => ({ label: b.name, value: count(b.earned_count) })) }) },
  ];

  const openBadge = (b) => openDetail({
    title: b.name, subtitle: b.badge_categories?.name || 'Badge', icon: 'badgeCheck', badge: cap(b.status), badgeTone: STATUS_TONE[b.status],
    value: count(b.earned_count), caption: 'Hosts who hold it', description: b.description || undefined,
    fields: [
      { label: 'Type', value: cap(b.badge_type) }, { label: 'Category', value: b.badge_categories?.name || '—' },
      ...(b.is_bas_team ? [{ label: 'Team badge', value: 'Yes' }] : []),
      ...(b.is_negative ? [{ label: 'Seen by', value: 'Admins only' }] : []),
    ],
    actions: [
      ...(b.status !== 'archived' ? [{ label: 'Archive', onClick: () => setStatus(b, 'archived') }] : []),
      ...(b.status !== 'active' ? [{ label: 'Activate', onClick: () => setStatus(b, 'active') }] : []),
      { label: 'Edit badge', onClick: () => openEdit(b) },
    ],
  });

  const { rows, pager } = usePaged(badges, 10, filters);
  const hostPages = usePaged(hosts || [], 5, hosts);
  const columns = [
    { key: 'name', label: 'Badge', render: (b) => (
      <div className="flex items-center gap-2.5">
        {b.image_url
          ? <img src={b.image_url} alt="" className="h-8 w-8 rounded-xs border adm-border object-contain p-0.5" />
          : <span aria-hidden="true" className="adm-badge-info grid h-8 w-8 place-items-center rounded-xs text-[12px] font-bold">{b.name[0]}</span>}
        <span className="font-semibold adm-t1">{b.name}</span>
        {b.is_bas_team && <Badge tone="warn">Team</Badge>}
        {b.is_negative && <Badge tone="danger">Admin only</Badge>}
      </div>) },
    { key: 'category', label: 'Category', render: (b) => b.badge_categories?.name || '—' },
    { key: 'badge_type', label: 'Type', render: (b) => cap(b.badge_type) },
    { key: 'status', label: 'Status', render: (b) => <Badge tone={STATUS_TONE[b.status]}>{cap(b.status)}</Badge> },
    { key: 'earned_count', label: 'Earned', className: 'text-right', render: (b) => <span className="font-semibold tabular-nums adm-t1">{count(b.earned_count)}</span> },
    { key: 'actions', label: <span className="sr-only">Actions</span>, className: 'text-right', render: (b) => (
      <div className="flex justify-end gap-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={() => openEdit(b)} className={LINK}>Edit</button>
        {b.status !== 'active' && <button type="button" onClick={() => setStatus(b, 'active')} className={LINK}>Activate</button>}
        {b.status !== 'archived' && <button type="button" onClick={() => setStatus(b, 'archived')} className={LINK}>Archive</button>}
      </div>) },
  ];
  const hostColumns = [
    { key: 'name', label: 'Host', render: (h) => <div><p className="font-semibold adm-t1">{h.name || 'No name'}</p><p className="text-[12px] adm-t3">{h.email || '—'}</p></div> },
    { key: 'open', label: <span className="sr-only">Badges</span>, className: 'text-right', render: (h) => (
      <button type="button" className={LINK} aria-pressed={vendorPanel?.vendor?.id === h.id} onClick={(e) => { e.stopPropagation(); openVendor(h); }}>{vendorPanel?.vendor?.id === h.id ? 'Open now' : 'See badges'}</button>) },
  ];
  const kind = (t) => (all ? list.filter((b) => !t || b.badge_type === t).length : undefined);

  return (
    <>
    <div className="space-y-5">
      <PageHeader title="Badges" subtitle="Badges hosts earn from rules, or that your team gives by hand."
        actions={<>
          <Btn variant="outline" size="sm" icon="refresh" onClick={() => adminRunBadgeEval().then((r) => toast.success(`Evaluated: +${r.data.awarded} awarded, -${r.data.revoked} revoked`)).catch(() => toast.error('Evaluation failed'))}>Run engine now</Btn>
          <Btn size="sm" icon="plus" onClick={openCreate}>New badge</Btn>
        </>} />

      {failed && (
        <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[13px]">
          <span>Could not load the badges. Check your connection and try again.</span>
          <Btn size="sm" variant="outline" icon="refresh" onClick={load}>Try again</Btn>
        </div>
      )}
      <StatRow loading={loading && !all} cards={cards} />

      <FilterBar className="!mb-0">
        <SearchBox className="min-w-[220px] flex-1" placeholder="Search badges…" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} />
        <Tabs label="Badge type" value={filters.type} onChange={(v) => setFilters((f) => ({ ...f, type: v }))}
          options={[['', 'All', kind()], ['automatic', 'Automatic', kind('automatic')], ['manual', 'Manual', kind('manual')]]} />
        <div className="w-40"><MeetDropdown size="sm" ariaLabel="Badge status" value={filters.status} placeholder="Any status"
          onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
          options={[{ value: '', label: 'Any status' }, { value: 'draft', label: 'Draft' }, { value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]} /></div>
      </FilterBar>

      {loading ? <TableSkeleton rows={6} cols={6} /> : failed ? null : (
        <Table columns={columns} rows={rows} rowKey={(b) => b.id} onRowClick={openBadge} footer={<Pager {...pager} noun="badges" />}
          empty={(
            <div className="px-6 py-12 text-center">
              <p className="mb-1 text-sm font-semibold adm-t1">{filtered ? 'No badges match' : 'No badges yet'}</p>
              <p className="mb-4 text-[13px] adm-t3">{filtered ? 'Try another word, type or status.' : 'Make a badge and set the rule that earns it.'}</p>
              {filtered ? <Btn size="sm" variant="outline" onClick={() => setFilters(NO_FILTERS)}>Clear filters</Btn> : <Btn size="sm" icon="plus" onClick={openCreate}>New badge</Btn>}
            </div>)} />
      )}

      {/* Vendor badge management */}
      <section className="space-y-3">
        <div>
          <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">Host badges</h2>
          <p className="text-[13px] adm-t2">See the badges a host has, give one by hand or take it back. Every change needs a reason and is kept in the record.</p>
        </div>
        <FilterBar className="!mb-0">
          <SearchBox className="min-w-[220px] flex-1" placeholder="Search host by name or email…" value={vendorQuery} onChange={setVendorQuery}
            onKeyDown={(e) => e.key === 'Enter' && searchVendors()} />
          <Btn variant="outline" size="sm" icon="search" onClick={searchVendors}>Search</Btn>
        </FilterBar>
        <div className={`grid items-start gap-4 ${vendorPanel ? 'xl:grid-cols-2' : ''}`}>
          <div className="min-w-0">
            {hosts === null ? <TableSkeleton rows={4} cols={2} /> : (
              <Table columns={hostColumns} rows={hostPages.rows} rowKey={(h) => h.id} onRowClick={openVendor}
                rowClassName={(h) => (vendorPanel?.vendor?.id === h.id ? 'bg-[var(--adm-hover)]' : '')}
                footer={<Pager {...hostPages.pager} noun={searched ? 'hosts found' : 'newest hosts'} />}
                empty={<p className="px-6 py-10 text-center text-[13px] adm-t3">{searched ? 'No host matches that search.' : 'Search for a host to see their badges.'}</p>} />
            )}
          </div>

          {vendorPanel && (
            <Card className="min-w-0">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3 className="!mb-0 text-sm font-bold adm-t1">{vendorPanel.vendor.name}: badge history</h3>
                <button type="button" aria-label="Close" onClick={() => setVendorPanel(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.x} size={16} /></button>
              </div>
              <div className="mb-4 space-y-2">
                {vendorPanel.awards.length === 0 && <p className="text-[13px] adm-t3">No badges yet.</p>}
                {vendorPanel.awards.map((a) => (
                  <div key={a.id} className={`flex items-start justify-between gap-3 rounded-sm border adm-border px-3 py-2.5 text-[13px] ${a.revoked_at ? 'bg-[var(--adm-hover)]' : ''}`}>
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold adm-t1">{a.badges?.name}<Badge tone={a.revoked_at ? 'neutral' : 'ok'}>{a.revoked_at ? 'Taken back' : 'Held'}</Badge></p>
                      <p className="mt-0.5 text-[12px] adm-t3">
                        {a.assigned_by ? 'Given by hand' : 'Given by the engine'} · {day(a.assigned_at)}{a.reason && ` · “${a.reason}”`}
                        {a.revoked_at && ` · Taken back ${day(a.revoked_at)}${a.revocation_reason ? ` (“${a.revocation_reason}”)` : ''}`}
                      </p>
                    </div>
                    {!a.revoked_at && a.badges?.badge_type === 'manual' && (
                      <button type="button" onClick={() => revoke(a)} className={LINK}>Revoke</button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-3 border-t adm-border pt-4">
                <div className="min-w-[180px] flex-1">
                  <p className="mb-1 text-[12px] font-semibold adm-t2">Assign manual badge</p>
                  <MeetDropdown size="sm" ariaLabel="Assign manual badge" value={assignForm.badge_id} placeholder="Select badge…"
                    onChange={(v) => setAssignForm((f) => ({ ...f, badge_id: v }))}
                    options={manualBadges.map((b) => ({ value: b.id, label: b.name }))} />
                </div>
                <label className="min-w-[200px] flex-[2]">
                  <span className="mb-1 block text-[12px] font-semibold adm-t2">Reason (required)</span>
                  <input className="fb-input text-sm" value={assignForm.reason} onChange={(e) => setAssignForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Why is this badge being assigned?" />
                </label>
                <Btn size="sm" onClick={assign}>Assign</Btn>
              </div>
            </Card>
          )}
        </div>
      </section>
    </div>

      {/* Create / Edit wizard */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-10" onClick={() => setShowForm(false)}>
          <div className="adm-card rounded-md w-full max-w-xl p-6 mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">{editingId ? 'Edit badge' : 'New badge'}</h2>
              <div className="flex gap-1">
                {[1, 2, 3, 4].map((s) => (
                  <span key={s} className={`w-6 h-1.5 rounded-full ${step >= s ? 'bg-maroon' : 'bg-[var(--adm-border)]'}`} />
                ))}
              </div>
            </div>

            {step === 1 && (
              <div className="space-y-3">
                <p className="text-xs font-bold adm-t3">Step 1: Basic information</p>
                <div><label className="block text-sm font-medium adm-t1 mb-1">Name</label>
                  <input className="fb-input" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></div>
                <div><label className="block text-sm font-medium adm-t1 mb-1">Description</label>
                  <textarea className="fb-input" rows="2" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></div>
                <div>
                  <label className="block text-sm font-medium adm-t1 mb-1">Badge image</label>
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-16 rounded-sm border adm-border bg-[var(--adm-hover)] flex items-center justify-center overflow-hidden flex-shrink-0 p-1">
                      {form.image_url
                        ? <img src={form.image_url} alt="badge" className="w-full h-full object-contain" />
                        : <span className="text-[12px] adm-t3 text-center px-1">No image</span>}
                    </div>
                    <div className="flex-1">
                      <label className={`fb-btn fb-btn--secondary !shadow-none text-sm cursor-pointer inline-block ${uploadingImg ? 'opacity-60 pointer-events-none' : ''}`}>
                        {uploadingImg ? 'Uploading…' : (form.image_url ? 'Replace image' : 'Upload image')}
                        <input type="file" accept="image/png,image/jpeg,image/jpg,image/webp" className="hidden"
                          onChange={(e) => { handleImageUpload(e.target.files?.[0]); e.target.value = ''; }} />
                      </label>
                      {form.image_url && (
                        <button type="button" onClick={() => setForm((f) => ({ ...f, image_url: '' }))}
                          className="ml-2 text-[12px] text-maroon hover:underline">Remove</button>
                      )}
                      <p className="text-[12px] adm-t3 mt-1">Pick a built-in SVG below, or upload PNG/JPG/WEBP (up to 2MB).</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {BUILTIN_BADGE_ICONS.map((ic) => {
                      const url = `/brand/badges/${ic}.svg`;
                      const active = form.image_url === url;
                      return (
                        <button
                          key={ic}
                          type="button"
                          title={ic}
                          aria-label={`Select ${ic} icon`}
                          onClick={() => setForm((f) => ({ ...f, image_url: url }))}
                          className={`w-9 h-9 sm:!min-h-0 rounded-sm border p-1 flex items-center justify-center transition-colors ${active ? 'border-maroon bg-blush ring-1 ring-maroon' : 'adm-border adm-hoverable'}`}
                        >
                          <img src={url} alt={ic} className="w-full h-full object-contain" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div><label className="block text-sm font-medium adm-t1 mb-1">Category</label>
                  <MeetDropdown ariaLabel="Category" value={form.category_id} placeholder="No category"
                    onChange={(v) => setForm((f) => ({ ...f, category_id: v }))}
                    options={meta.categories.map((c) => ({ value: c.id, label: c.name }))} /></div>
                <div className="flex flex-wrap gap-x-5 gap-y-3 pt-1">
                  <label className="flex items-center gap-2 text-sm adm-t2"><input type="checkbox" className={CHECK} checked={form.is_bas_team} onChange={(e) => setForm((f) => ({ ...f, is_bas_team: e.target.checked }))} /> Team badge</label>
                  <label className="flex items-center gap-2 text-sm adm-t2">Karma value and starting rarity
                    <select value={form.rarity} onChange={(e) => setForm((f) => ({ ...f, rarity: e.target.value }))} className="rounded-md border adm-border bg-transparent px-2 py-1 text-sm adm-t1">
                      {[['common', 'Common (+10 karma)'], ['uncommon', 'Uncommon (+25)'], ['rare', 'Rare (+50)'], ['very_rare', 'Very rare (+100)'], ['legendary', 'Legendary (+250)']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </label>
                  <p className="w-full text-xs adm-t3">Visitors see this label only for badges you give by hand, or until the first host earns one. After that, rarity comes from how many hosts have it. The karma stays as set here.</p>
                  <label className="flex items-center gap-2 text-sm adm-t2"><input type="checkbox" className={CHECK} checked={form.is_negative} onChange={(e) => setForm((f) => ({ ...f, is_negative: e.target.checked }))} /> Negative (admin-only)</label>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <p className="text-xs font-bold adm-t3">Step 2: Badge type</p>
                {['automatic', 'manual'].map((t) => (
                  <label key={t} className={`flex items-start gap-3 border rounded-sm p-3 cursor-pointer ${form.badge_type === t ? 'border-[color:var(--adm-accent)] bg-[var(--adm-hover)]' : 'adm-border'}`}>
                    <input type="radio" checked={form.badge_type === t} onChange={() => setForm((f) => ({ ...f, badge_type: t }))} className="mt-1" />
                    <span>
                      <span className="block text-sm font-semibold capitalize adm-t1">{t}</span>
                      <span className="block text-xs adm-t3">
                        {t === 'automatic' ? 'Awarded by the engine when rules are satisfied. Re-evaluated on schedule and events.' : 'Assigned by admins from a vendor profile, with a documented reason.'}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            {step === 3 && form.badge_type === 'automatic' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold adm-t3">Step 3: Rules</p>
                  <div className="flex items-center gap-1 text-xs">
                    <span className="adm-t3">Combine with</span>
                    {['AND', 'OR'].map((l) => (
                      <button key={l} onClick={() => setForm((f) => ({ ...f, rule_logic: l }))}
                        className={`px-2 py-1 sm:!min-h-0 rounded-xs font-bold ${form.rule_logic === l ? 'bg-maroon text-white' : 'adm-chip adm-t3'}`}>{l}</button>
                    ))}
                  </div>
                </div>
                {form.rules.map((r, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <div className="flex-1"><MeetDropdown size="sm" ariaLabel="Rule field" value={r.field} options={meta.fields}
                      onChange={(v) => setForm((f) => ({ ...f, rules: f.rules.map((x, j) => j === i ? { ...x, field: v } : x) }))} /></div>
                    <div className="w-20"><MeetDropdown size="sm" ariaLabel="Rule operator" value={r.operator} options={meta.operators}
                      onChange={(v) => setForm((f) => ({ ...f, rules: f.rules.map((x, j) => j === i ? { ...x, operator: v } : x) }))} /></div>
                    <input type="number" className="fb-input text-sm w-28" value={r.value}
                      onChange={(e) => setForm((f) => ({ ...f, rules: f.rules.map((x, j) => j === i ? { ...x, value: e.target.value } : x) }))} />
                    <button type="button" aria-label={`Remove rule ${i + 1}`} onClick={() => setForm((f) => ({ ...f, rules: f.rules.filter((_, j) => j !== i) }))}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-sm text-maroon adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.trash} size={14} /></button>
                  </div>
                ))}
                <div className="flex items-center gap-3">
                  <button onClick={() => setForm((f) => ({ ...f, rules: [...f.rules, { field: meta.fields[0] || 'completed_bookings', operator: '>=', value: '', group_id: 0 }] }))}
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-maroon hover:underline sm:!min-h-0"><Ic d={IC.plus} size={12} />Add rule</button>
                  <Btn variant="outline" size="sm" onClick={runPreview}>Preview eligible hosts</Btn>
                  {preview !== null && <span className="text-xs font-bold text-[color:var(--adm-ok)]">{preview} host(s) would earn this badge now</span>}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3">
                <p className="text-xs font-bold adm-t3">Step 4: Publish</p>
                {['draft', 'active', 'archived'].map((s) => (
                  <label key={s} className={`flex items-start gap-3 border rounded-sm p-3 cursor-pointer ${form.status === s ? 'border-[color:var(--adm-accent)] bg-[var(--adm-hover)]' : 'adm-border'}`}>
                    <input type="radio" checked={form.status === s} onChange={() => setForm((f) => ({ ...f, status: s }))} className="mt-1" />
                    <span>
                      <span className="block text-sm font-semibold capitalize adm-t1">{s}</span>
                      <span className="block text-xs adm-t3">
                        {s === 'draft' ? 'Saved, not evaluated.' : s === 'active' ? 'Evaluated immediately and on every engine run.' : 'Preserved, no new awards.'}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            <div className="flex justify-between mt-6 pt-4 border-t adm-border">
              <Btn variant="outline" size="sm" onClick={() => step > 1 ? setStep(step === 4 && form.badge_type === 'manual' ? 2 : step - 1) : setShowForm(false)}>
                {step === 1 ? 'Cancel' : 'Back'}
              </Btn>
              {step < 4 ? (
                <Btn size="sm" onClick={() => {
                  if (step === 1 && !form.name.trim()) return toast.error('Name is required');
                  setStep(step === 2 && form.badge_type === 'manual' ? 4 : step + 1);
                }}>Next</Btn>
              ) : (
                <Btn size="sm" onClick={save} disabled={saving}>
                  {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create badge'}
                </Btn>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminBadges;
