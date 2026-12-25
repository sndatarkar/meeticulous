import { useState, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminGetProviderOverview, adminGetUsers, adminUpdateUser, adminGetUser, adminDeleteUser } from '../../services/api';
import { SUSPEND_HOST_NOTE } from './suspendNote';
import toast from 'react-hot-toast';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import SeoDrawer from '../../components/admin/SeoDrawer';
import { PageHeader, Badge, Btn, StatRow, FilterBar, SearchBox, Tabs, Table, Pager, openDetail, TableSkeleton } from '../../components/admin/ui';
import { hostPanel } from '../../components/admin/panels';
import { exportCsv } from '../../components/admin/exportCsv';
import { normalizePlan, getPlanBorderLabel } from '../../utils/themeUtils';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { toastError } from '../../utils/toastError';
import { sessionCan } from '../../components/admin/adminNav';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';

// Super admin only, as on the server (users.email).
const canChangeEmail = () => { try { return sessionCan(JSON.parse(localStorage.getItem('bas_admin') || 'null'), 'users.email'); } catch { return false; } };


const STATUS_FILTER = {
  active:    { label: 'Active',    role: 'host', verified: true,  banned: false },
  pending:   { label: 'Pending',   role: 'host', verified: false, banned: false },
  suspended: { label: 'Suspended', role: 'host', verified: null,  banned: true },
};

// Row-level actions collapsed into one "Manage" overflow menu. The menu is
// fixed-positioned (anchored to the trigger via getBoundingClientRect) so it
// escapes the table's overflow-x-auto / overflow-hidden clipping.
const MENU_W = 168;
const RowActions = ({ p, onEdit, onVerify, onBan, onSeo, onDelete }) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);

  const toggle = () => {
    if (!open && btnRef.current) {
      const r = btnRef.current.getBoundingClientRect();
      setPos({ top: r.bottom + 4, left: Math.max(8, r.right - MENU_W) });
    }
    setOpen(o => !o);
  };

  // Close on scroll/resize — the fixed menu would otherwise detach from the row.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  const item = 'block w-full text-left px-3 py-2 text-[12px] adm-hoverable';
  return (
    <>
      <button ref={btnRef} type="button" onClick={toggle}
        className="inline-flex items-center gap-1 rounded-sm adm-card px-2.5 py-1.5 sm:!min-h-[34px] text-[12px] font-medium adm-t2 adm-hoverable">
        Manage
        <Ic d={IC.chevD} size={12} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="fixed z-50 rounded-md adm-card py-1 shadow-lg"
            style={{ top: pos.top, left: pos.left, width: MENU_W }}>
            {p.username && (
              <a href={`/${p.username}`} target="_blank" rel="noreferrer" className={`${item} adm-t2`}>View profile</a>
            )}
            <button onClick={() => { setOpen(false); onEdit(p); }} className={`${item} adm-t2`}>Edit</button>
            <button onClick={() => { setOpen(false); onVerify(p); }} className={`${item} adm-t2`}>
              {p.is_verified ? 'Unverify' : 'Verify'}
            </button>
            <button onClick={() => { setOpen(false); onBan(p); }} className={`${item} text-[color:var(--adm-warn)]`}>
              {p.is_banned ? 'Unban' : 'Suspend'}
            </button>
            <button onClick={() => { setOpen(false); onSeo(p); }} className={`${item} adm-t2`}>SEO</button>
            <div className="my-1 border-t adm-border" />
            <button onClick={() => { setOpen(false); onDelete(p); }} className={`${item} text-maroon`}>Delete</button>
          </div>
        </>
      )}
    </>
  );
};

// Compact edit modal. Only the fields the server's updateUser whitelist accepts
// (name / email / admin_notes). Role, verify, ban have their own menu actions.
export const ProviderEditModal = ({ entity, onClose, onSaved }) => {
  const [form, setForm] = useState({
    name: entity.name || '',
    email: entity.email || '',
    admin_notes: entity.admin_notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [emailOpen] = useState(canChangeEmail);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  const submit = async () => {
    setSaving(true);
    try {
      await adminUpdateUser(entity.id, { name: form.name, ...(emailOpen && { email: form.email }), admin_notes: form.admin_notes });
      toast.success('Saved');
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Save failed');
    } finally { setSaving(false); }
  };

  const input = 'mt-1 w-full px-3 py-2 text-sm';
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md max-h-[90vh] overflow-y-auto rounded-md adm-card">
        <div className="flex items-center justify-between border-b adm-border px-5 py-4">
          <h2 className="!mb-0 text-base font-bold adm-t1">Edit provider</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 adm-t3 adm-hoverable" aria-label="Close">
            <Ic d={IC.x} size={20} />
          </button>
        </div>
        <div className="space-y-4 px-5 py-5">
          <label className="block">
            <span className="text-[12px] font-semibold adm-t2">Name</span>
            <input value={form.name} onChange={set('name')} className={input} />
          </label>
          <label className="block">
            <span className="text-[12px] font-semibold adm-t2">Email</span>
            <span className="block text-[12px] adm-t3">
              {emailOpen
                ? 'This is their sign-in email. Changing it signs them out everywhere, ends their password and tells the old address.'
                : 'Only the super admin can change a sign-in email.'}
            </span>
            <input type="email" value={form.email} onChange={set('email')} disabled={!emailOpen}
              className={`${input} disabled:opacity-60`} />
          </label>
          <label className="block">
            <span className="text-[12px] font-semibold adm-t2">Admin notes</span>
            <span className="block text-[12px] adm-t3">Internal only — never shown to the host.</span>
            <textarea value={form.admin_notes} onChange={set('admin_notes')} rows={3} className={input} />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t adm-border px-5 py-4">
          <Btn size="sm" variant="outline" onClick={onClose}>Cancel</Btn>
          <Btn size="sm" onClick={submit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Btn>
        </div>
      </div>
    </div>
  );
};

// Filter tabs — 'all' has no status filter; the other three map to the
// verified/banned combinations in STATUS_FILTER. "Unverified" == pending.
const TABS = [
  { key: 'all',       label: 'All',        to: '/admin/providers' },
  { key: 'active',    label: 'Active',     to: '/admin/providers/active' },
  { key: 'pending',   label: 'Unverified', to: '/admin/providers/pending' },
  { key: 'suspended', label: 'Suspended',  to: '/admin/providers/suspended' },
];
const PAGE_SIZE = 20;
const int = (n) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
const joined = (d) => !d ? '—' : new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const statusOf = (p) => (p.is_banned ? ['Suspended', 'danger'] : p.is_verified ? ['Verified', 'ok'] : ['Not verified', 'warn']);
const CSV = [
  ['Name', (p) => p.name], ['Username', (p) => p.username], ['Email', (p) => p.email], ['Phone', (p) => p.phone],
  ['Plan', (p) => getPlanBorderLabel(normalizePlan(p.plan))], ['Status', (p) => statusOf(p)[0]], ['Joined', (p) => p.created_at],
];
const TITLES = { all: 'All Hosts', active: 'Active Hosts', pending: 'Unverified Hosts', suspended: 'Suspended Hosts' };

const AdminProviders = () => {
  const { status } = useParams();
  const active = status || 'all';   // no :status segment → show everyone
  const [providers, setProviders] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [search, setSearch]       = useState('');
  const [debounced, setDebounced] = useState('');
  const [err, setErr]             = useState(false);
  const [overview, setOverview]   = useState(null);   // null = loading, {} = could not load
  const [seoEntity, setSeoEntity] = useState(null);
  const [editEntity, setEditEntity] = useState(null);

  const loadOverview = () => adminGetProviderOverview().then(({ data }) => setOverview(data || {})).catch(() => setOverview({}));
  useEffect(() => { loadOverview(); }, []);

  // Debounce the search box so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // List rows lack the SEO columns, so load the full profile before opening.
  const openSeo = async (p) => {
    try {
      const { data } = await adminGetUser(p.id);
      setSeoEntity(data.user);
    } catch { toast.error('Failed to load SEO'); }
  };

  // Edit opens the full profile (list rows omit admin_notes).
  const openEdit = async (p) => {
    try {
      const { data } = await adminGetUser(p.id);
      setEditEntity(data.user);
    } catch { toast.error('Failed to load'); }
  };

  const fetchProviders = async () => {
    setLoading(true);
    try {
      const { data } = await adminGetUsers({ role: 'host', page, limit: PAGE_SIZE, search: debounced || undefined });
      let list = data.users || [];
      const filter = STATUS_FILTER[active];
      if (filter) {
        if (filter.banned !== null) list = list.filter(u => u.is_banned === filter.banned);
        if (filter.verified !== null) list = list.filter(u => u.is_verified === filter.verified);
      }
      setProviders(list);
      setTotal(data.total || list.length);
      setErr(false);
    } catch { setErr(true); toast.error('Failed to load providers'); }
    finally { setLoading(false); }
  };

  // Reset to the first page whenever the tab or the search term changes.
  useEffect(() => { setPage(1); }, [active, debounced]);
  useEffect(() => { fetchProviders(); }, [active, page, debounced]);

  const handleVerify = async (u) => {
    try {
      await adminUpdateUser(u.id, { is_verified: !u.is_verified });
      toast.success(u.is_verified ? 'Unverified' : 'Verified');
      fetchProviders(); loadOverview();
    } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); }
  };

  const handleBan = async (u) => {
    if (!await confirmDialog(u.is_banned ? `Unban ${u.name}?` : `Suspend ${u.name}? ${SUSPEND_HOST_NOTE}`)) return;
    try {
      await adminUpdateUser(u.id, { is_banned: !u.is_banned });
      toast.success(u.is_banned ? 'Unbanned' : 'Suspended');
      fetchProviders(); loadOverview();
    } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); }
  };

  const handleDelete = async (u) => {
    if (!await confirmDialog(`Permanently delete ${u.name}? This cannot be undone.`)) return;
    try {
      await adminDeleteUser(u.id);
      toast.success('Deleted');
      fetchProviders(); loadOverview();
    } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); }
  };

  const ov = overview || {};
  const cards = [
    { label: 'Total hosts', value: int(ov.totalHosts), sub: ov.newHosts30 == null ? undefined : `${int(ov.newHosts30)} joined in the last 30 days`, icon: 'users', info: 'Every host account, whatever its state.',
      onClick: ov.totalHosts == null ? undefined : () => openDetail({ title: 'Total hosts', subtitle: 'Every host account', icon: 'users', value: int(ov.totalHosts), caption: 'Hosts',
        fields: [{ label: 'Joined in the last 30 days', value: int(ov.newHosts30) }, { label: 'Active in the last 30 days', value: int(ov.activeHosts30) }, { label: 'Never booked', value: int(ov.zeroBookingHosts) }],
        share: { title: 'Paid and free', items: [{ label: 'Paid for a plan', value: ov.premiumHosts }, { label: 'Free', value: ov.freeHosts }] } }) },
    { label: 'Verified', value: ov.totalHosts == null ? '—' : int(ov.totalHosts - ov.unverifiedHosts), sub: 'Identity checked', icon: 'badgeCheck', iconColor: 'green', to: '/admin/providers/active', info: 'Hosts whose identity is checked. A suspended host who was verified is still counted here.' },
    { label: 'Not verified', value: int(ov.unverifiedHosts), sub: 'Not shown in Explore yet', icon: 'clock', iconColor: 'amber', to: '/admin/providers/pending', info: 'Hosts still to be verified. Not all of them have sent their documents.' },
    { label: 'Suspended', value: int(ov.suspendedHosts), sub: 'Blocked by the team', icon: 'ban', iconColor: ov.suspendedHosts ? 'red' : 'gray', to: '/admin/providers/suspended', info: 'Hosts our team has suspended.' },
  ];
  // The totals know "not verified" and "suspended" but not hosts who are both, so the Active and
  // Unverified tabs can carry an exact count only when nobody is suspended.
  const split = ov.suspendedHosts === 0;
  const counts = debounced ? {} : {
    all: ov.totalHosts, suspended: ov.suspendedHosts,
    active: split ? ov.totalHosts - ov.unverifiedHosts : undefined, pending: split ? ov.unverifiedHosts : undefined,
  };
  const stop = (e) => e.stopPropagation();
  const columns = [
    { key: 'host', label: 'Host', render: (p) => (
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full bg-maroon text-[13px] font-bold text-white">{(p.name || '?')[0].toUpperCase()}</span>
        <div className="min-w-0">
          <p className="font-semibold adm-t1">{p.name}</p>
          <p className="text-[12px] adm-t3">{p.email}</p>
          {p.phone && <p className="text-[12px] adm-t3 tabular-nums">{p.phone}</p>}
        </div>
      </div>) },
    { key: 'username', label: 'Username', render: (p) => (p.username ? `@${p.username}` : '—') },
    { key: 'plan', label: 'Plan', render: (p) => {
      const canon = normalizePlan(p.plan);
      return <Badge tone={canon === 'supreme' ? 'warn' : canon === 'professional' || canon === 'creator' ? 'info' : 'neutral'}>{getPlanBorderLabel(canon)}</Badge>;
    } },
    { key: 'status', label: 'Status', render: (p) => { const [label, tone] = statusOf(p); return <Badge tone={tone}>{label}</Badge>; } },
    { key: 'joined', label: 'Joined', className: 'whitespace-nowrap', render: (p) => joined(p.created_at) },
    { key: 'actions', label: <span className="sr-only">Actions</span>, className: 'text-right', render: (p) => (
      <div className="flex items-center justify-end gap-2" onClick={stop}>
        {!p.is_verified && !p.is_banned && (
          <Link to="/admin/kyc" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm bg-maroon px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-maroon-700 adm-focus"><Ic d={IC.shieldOk} size={12} />Review KYC</Link>
        )}
        <RowActions p={p} onEdit={openEdit} onVerify={handleVerify} onBan={handleBan} onSeo={openSeo} onDelete={handleDelete} />
      </div>) },
  ];

  return (
    <>
      <div className="space-y-5">
        <PageHeader title={TITLES[active] || 'Hosts'}
          subtitle={ov.totalHosts == null ? 'Host accounts and their verification' : `Host accounts and their verification, across ${int(ov.totalHosts)} hosts`}
          actions={<Btn size="sm" variant="outline" icon={IC.download} disabled={!providers.length} onClick={() => exportCsv('hosts.csv', CSV, providers)}>{total > PAGE_SIZE ? 'Export this page' : 'Export CSV'}</Btn>} />

        <StatRow className="!mb-0" loading={!overview} cards={cards} />
        {overview && overview.totalHosts == null && <p role="alert" className="text-[13px] font-medium text-[color:var(--adm-danger)]">The totals did not load. The list below still works.</p>}

        <div>
          <FilterBar>
            {/* Name, phone, or email (server-side, debounced) */}
            <SearchBox value={search} onChange={setSearch} placeholder="Search by name, phone or email" className="w-full sm:w-72" />
            <Tabs label="Host status" className="lg:ml-auto" value={active} to={(k) => TABS.find((t) => t.key === k).to} options={TABS.map((t) => [t.key, t.label, counts[t.key]])} />
            {active !== 'all' && total > PAGE_SIZE && <p className="text-[12px] adm-t3">This tab checks one page of {PAGE_SIZE} hosts at a time. Use the pages below for the rest.</p>}
          </FilterBar>

          {loading ? <TableSkeleton rows={8} cols={6} /> : err ? (
            <div role="alert" className="adm-card rounded-md p-10 text-center">
              <p className="mb-4 text-[13px] font-semibold adm-t1">The hosts did not load</p>
              <Btn size="sm" variant="outline" onClick={fetchProviders}>Try again</Btn>
            </div>
          ) : (
            <Table columns={columns} rows={providers} rowKey={(p) => p.id} onRowClick={(p) => openDetail(hostPanel(p))}
              footer={<Pager page={page} total={total} pageSize={PAGE_SIZE} onPage={setPage} noun="hosts" />}
              empty={<AdminEmptyState icon={IC.userCheck} title={debounced ? 'No matches' : 'Nobody here'}
                description={debounced ? 'No hosts match that name, phone, or email.' : total > PAGE_SIZE ? 'No hosts on this page fit this tab. Try the next page.' : 'No hosts found for this filter.'} />} />
          )}
        </div>
      </div>

      {seoEntity && (
        <SeoDrawer
          kind="provider"
          entity={seoEntity}
          onClose={() => setSeoEntity(null)}
        />
      )}

      {editEntity && (
        <ProviderEditModal
          entity={editEntity}
          onClose={() => setEditEntity(null)}
          onSaved={fetchProviders}
        />
      )}
    </>
  );
};

export default AdminProviders;
