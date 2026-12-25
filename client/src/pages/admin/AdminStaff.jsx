import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect } from 'react';
import {
  adminListStaff, adminListRoles, adminCreateStaff,
  adminUpdateStaff, adminSetStaffActive, adminResetStaffPass,
  adminHost360Managers, adminHost360CreateManager, adminHost360UpdateManager,
} from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Btn, Badge, StatRow, Table, Pager, usePaged, TableSkeleton, openDetail } from '../../components/admin/ui';

// Admin Staff & Roles (Super Admin only). Lists staff, creates/edits accounts,
// activates/deactivates, resets passwords. One-time temp passwords are shown
// in a copyable banner after create/reset — never re-retrievable.

const EMPTY_FORM = { email: '', username: '', name: '', role_key: 'operations', crm_team: '', password: '' };

const fmtDate = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

// The text buttons at the end of a row. The row itself opens the panel, so clicks stop here.
const RowActions = ({ active, onEdit, onReset, onToggle }) => {
  const cls = 'rounded-xs px-2 py-1 text-[12px] font-semibold whitespace-nowrap sm:!min-h-0 adm-hoverable adm-focus';
  return (
    <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <button type="button" onClick={onEdit} className={`${cls} adm-t1`}>Edit</button>
      {onReset && <button type="button" onClick={onReset} className={`${cls} adm-t2`}>Reset PW</button>}
      <button type="button" onClick={onToggle} className={`${cls} ${active ? 'text-maroon' : 'text-[color:var(--adm-ok)]'}`}>{active ? 'Deactivate' : 'Activate'}</button>
    </div>
  );
};
const ActiveBadge = ({ on }) => <Badge tone={on ? 'ok' : 'neutral'}>{on ? 'Active' : 'Inactive'}</Badge>;
const Failed = ({ what, onRetry }) => (
  <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
    The {what} did not load. <Btn size="sm" variant="outline" onClick={onRetry}>Try again</Btn>
  </p>
);

const AdminStaff = () => {
  const [staff, setStaff]     = useState([]);
  const [roles, setRoles]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed]   = useState(false);
  const [managers, setManagers] = useState();           // from <AccountManagers>: undefined = loading, null = failed
  const [showForm, setShow]   = useState(false);
  const [editing, setEditing] = useState(null);          // staff row being edited, or null
  const [form, setForm]       = useState(EMPTY_FORM);
  const [saving, setSaving]   = useState(false);
  const [secret, setSecret]   = useState(null);          // { username, password } one-time banner

  const load = async () => {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([adminListStaff(), adminListRoles()]);
      setStaff(s.data.staff || []);
      setRoles(r.data.roles || []);
      setFailed(false);
    } catch (e) {
      setFailed(true);
      toast.error(e.response?.data?.message || 'Failed to load staff');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const roleName = (key) => roles.find((r) => r.key === key)?.name || key;

  const openCreate = () => { setEditing(null); setForm(EMPTY_FORM); setShow(true); };
  const openEdit = (row) => {
    setEditing(row);
    setForm({ email: row.email, username: row.username, name: row.name, role_key: row.role_key, crm_team: row.crm_team || '', password: '' });
    setShow(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await adminUpdateStaff(editing.id, { name: form.name, role_key: form.role_key, crm_team: form.crm_team || null });
        toast.success('Staff updated');
      } else {
        const { data } = await adminCreateStaff(form);
        if (data.temp_password) setSecret({ username: data.staff.username, password: data.temp_password });
        toast.success('Staff created');
      }
      setShow(false);
      load();
    } catch (e2) {
      toast.error(e2.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (row) => {
    try {
      await adminSetStaffActive(row.id, !row.is_active);
      toast.success(row.is_active ? 'Deactivated' : 'Activated');
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Action failed');
    }
  };

  const resetPass = async (row) => {
    try {
      const { data } = await adminResetStaffPass(row.id, {});
      if (data.temp_password) setSecret({ username: row.username, password: data.temp_password });
      toast.success('Password reset');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Reset failed');
    }
  };

  const active = staff.filter((r) => r.is_active).length;
  const fullAccess = new Set(roles.filter((r) => r.permissions?.includes('*') || r.key === 'super_admin').map((r) => r.key));
  const supers = staff.filter((r) => fullAccess.has(r.role_key)).length;
  const num = (v) => (failed ? '—' : v);
  const cards = [
    { label: 'Total staff', value: num(staff.length), sub: failed ? undefined : `${active} active · ${staff.length - active} inactive`, icon: 'users', info: 'Every account that can sign in to this admin.',
      onClick: failed ? undefined : () => openDetail({ title: 'Total staff', subtitle: 'Who has which role', icon: 'users', value: staff.length, caption: 'Accounts',
        share: { title: 'By role', items: [...new Set(staff.map((r) => r.role_key))].map((k) => ({ label: roleName(k), value: staff.filter((r) => r.role_key === k).length })) },
        fields: [{ label: 'Active', value: active, tone: 'ok' }, { label: 'Inactive', value: staff.length - active }] }) },
    { label: 'Super admins', value: num(supers), sub: 'Can see and change everything', icon: 'shieldOk', iconColor: 'amber', info: 'Accounts whose role has full access.',
      onClick: failed ? undefined : () => openDetail({ title: 'Super admins', subtitle: 'Accounts with full access', icon: 'shieldOk', value: supers, caption: `of ${staff.length} accounts`,
        fields: staff.filter((r) => fullAccess.has(r.role_key)).map((r) => ({ label: r.name, value: r.is_active ? 'Active' : 'Inactive', tone: r.is_active ? 'ok' : undefined })) }) },
    { label: 'Account managers', value: managers ? managers.length : '—', sub: managers ? `${managers.filter((m) => m.is_active).length} active` : undefined, icon: 'userCheck', iconColor: 'green', info: 'People who look after hosts. Give a host a manager from Host 360.',
      onClick: managers ? () => openDetail({ title: 'Account managers', subtitle: 'People who look after hosts', icon: 'userCheck', value: managers.length, caption: 'Managers',
        fields: managers.map((m) => ({ label: m.name, value: m.is_active ? 'Active' : 'Inactive', tone: m.is_active ? 'ok' : undefined })), actions: [{ label: 'Open Host 360', to: '/admin/host360' }] }) : undefined },
  ];
  const panel = (row) => ({
    title: row.name, subtitle: row.email, icon: 'user', badge: row.is_active ? 'Active' : 'Inactive', badgeTone: row.is_active ? 'ok' : 'neutral', description: roles.find((r) => r.key === row.role_key)?.description,
    fields: [{ label: 'Username', value: `@${row.username}` }, { label: 'Role', value: roleName(row.role_key) }, { label: 'CRM team', value: row.crm_team || 'None' }, { label: 'Last login', value: row.last_login_at ? fmtDate(row.last_login_at) : 'Never' }],
    actions: [{ label: row.is_active ? 'Deactivate' : 'Activate', variant: 'outline', onClick: () => toggleActive(row) }, { label: 'Edit', onClick: () => openEdit(row) }],
  });
  const { rows, pager } = usePaged(staff);
  const columns = [
    { key: 'name', label: 'Name', render: (row) => <><p className="font-semibold adm-t1">{row.name}</p><p className="text-[12px] adm-t3">{row.email}</p></> },
    { key: 'username', label: 'Username', render: (row) => `@${row.username}` },
    { key: 'role', label: 'Role', render: (row) => <Badge tone="info">{roleName(row.role_key)}</Badge> },
    { key: 'login', label: 'Last login', className: 'whitespace-nowrap', render: (row) => fmtDate(row.last_login_at) },
    { key: 'status', label: 'Status', render: (row) => <ActiveBadge on={row.is_active} /> },
    { key: 'actions', label: 'Actions', className: 'text-right', render: (row) => <RowActions active={row.is_active} onEdit={() => openEdit(row)} onReset={() => resetPass(row)} onToggle={() => toggleActive(row)} /> },
  ];

  return (
    <>
    <div className="space-y-5">
      <PageHeader title="Staff & Roles" subtitle="Admin accounts and their access level. Super Admin only."
        actions={<Btn size="sm" icon="plus" onClick={openCreate}>Add Staff</Btn>} />

      {/* One-time credential banner */}
      {secret && (
        <div className="rounded-md border-2 border-maroon bg-[var(--adm-card)] p-4">
          <p className="text-sm font-bold adm-t1">Temporary password for @{secret.username}</p>
          <p className="text-[12px] adm-t3 mb-2">Share it securely. It cannot be shown again.</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 px-3 py-2 adm-card border adm-border rounded-sm text-sm font-mono select-all">{secret.password}</code>
            <Btn variant="outline" size="sm" onClick={() => { navigator.clipboard?.writeText(secret.password); toast.success('Copied'); }}>Copy</Btn>
            <Btn variant="outline" size="sm" onClick={() => setSecret(null)}>Done</Btn>
          </div>
        </div>
      )}

      <StatRow className="!mb-0" loading={(loading && !staff.length) || managers === undefined} cards={cards} />
      {loading && !staff.length ? <TableSkeleton rows={6} cols={6} /> : failed ? <Failed what="staff" onRetry={load} /> : (
        <Table columns={columns} rows={rows} rowKey={(row) => row.id} onRowClick={(row) => openDetail(panel(row))}
          footer={staff.length > 10 ? <Pager {...pager} noun="accounts" /> : null}
          empty={<p className="px-4 py-12 text-center text-[13px] adm-t3">No staff yet. Add the first account with Add Staff.</p>} />
      )}

      {/* Account Managers — assignable to hosts in Host 360. */}
      <AccountManagers onLoad={setManagers} />
    </div>

      {/* Create / edit modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShow(false)}>
          <div className="adm-card rounded-md w-full max-w-md max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="!mb-4 text-lg font-bold adm-t1">{editing ? 'Edit staff' : 'Add staff'}</h2>
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium adm-t3 mb-1">Full name</label>
                <input className="fb-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium adm-t3 mb-1">Username</label>
                  <input className="fb-input" required disabled={!!editing} value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium adm-t3 mb-1">Email</label>
                  <input className="fb-input" type="email" required disabled={!!editing} value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium adm-t3 mb-1">Role</label>
                <MeetDropdown ariaLabel="Role" value={form.role_key} onChange={(v) => setForm({ ...form, role_key: v })}
                  options={roles.map((r) => ({ value: r.key, label: r.name }))} />
                <p className="text-[12px] adm-t3 mt-1">{roles.find((r) => r.key === form.role_key)?.description}</p>
              </div>
              <div>
                <label className="block text-xs font-medium adm-t3 mb-1">CRM team <span className="adm-t3">(pipeline handoffs)</span></label>
                <MeetDropdown ariaLabel="CRM team" placeholder="— None —" value={form.crm_team || ''} onChange={(v) => setForm({ ...form, crm_team: v })}
                  options={[{ value: '', label: '— None —' }, { value: 'sales', label: 'Sales (Presale)' }, { value: 'relations', label: 'Relations (Customer Relations)' }, { value: 'marketing', label: 'Marketing' }]} />
                <p className="text-[12px] adm-t3 mt-1">Leads handed to this team auto-assign to its least-loaded member.</p>
              </div>
              {!editing && (
                <div>
                  <label className="block text-xs font-medium adm-t3 mb-1">Initial password <span className="adm-t3">(optional)</span></label>
                  <input className="fb-input" type="text" placeholder="Leave blank to auto-generate" value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })} />
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <Btn size="sm" type="submit" disabled={saving} className="flex-1">{saving ? 'Saving…' : 'Save'}</Btn>
                <Btn variant="outline" size="sm" type="button" onClick={() => setShow(false)}>Cancel</Btn>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

// Account Managers — lightweight directory of people who own hosts. Assigned to
// a host from Host 360. Managed here alongside staff (staff.manage gated).
const AM_EMPTY = { name: '', email: '', phone: '' };

const AccountManagers = ({ onLoad }) => {
  const [managers, setManagers] = useState([]);
  const [failed, setFailed]     = useState(false);
  const [loading, setLoading]   = useState(true);
  const [showForm, setShow]     = useState(false);
  const [editing, setEditing]   = useState(null);
  const [form, setForm]         = useState(AM_EMPTY);
  const [saving, setSaving]     = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await adminHost360Managers();
      setManagers(data.managers || []);
      onLoad(data.managers || []);
      setFailed(false);
    } catch (e) {
      setFailed(true);
      onLoad(null);
      toast.error(e.response?.data?.error || 'Failed to load account managers');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(AM_EMPTY); setShow(true); };
  const openEdit = (row) => { setEditing(row); setForm({ name: row.name, email: row.email || '', phone: row.phone || '' }); setShow(true); };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) await adminHost360UpdateManager(editing.id, form);
      else await adminHost360CreateManager(form);
      toast.success('Saved');
      setShow(false);
      load();
    } catch (e2) {
      toast.error(e2.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (row) => {
    try {
      await adminHost360UpdateManager(row.id, { is_active: !row.is_active });
      load();
    } catch (e) {
      toast.error(e.response?.data?.error || 'Action failed');
    }
  };

  const { rows, pager } = usePaged(managers);
  const columns = [
    { key: 'name', label: 'Name', render: (row) => <span className="font-semibold adm-t1">{row.name}</span> },
    { key: 'email', label: 'Email', render: (row) => row.email || '—' },
    { key: 'phone', label: 'Phone', className: 'whitespace-nowrap tabular-nums', render: (row) => row.phone || '—' },
    { key: 'status', label: 'Status', render: (row) => <ActiveBadge on={row.is_active} /> },
    { key: 'actions', label: 'Actions', className: 'text-right', render: (row) => <RowActions active={row.is_active} onEdit={() => openEdit(row)} onToggle={() => toggleActive(row)} /> },
  ];
  const panel = (row) => ({
    title: row.name, subtitle: 'Account manager', icon: 'userCheck', badge: row.is_active ? 'Active' : 'Inactive', badgeTone: row.is_active ? 'ok' : 'neutral',
    fields: [{ label: 'Email', value: row.email || '—' }, { label: 'Phone', value: row.phone || '—' }, ...(row.created_at ? [{ label: 'Added', value: fmtDate(row.created_at) }] : [])],
    actions: [{ label: row.is_active ? 'Deactivate' : 'Activate', variant: 'outline', onClick: () => toggleActive(row) }, { label: 'Edit', onClick: () => openEdit(row) }],
  });

  return (
    <>
      <section className="pt-3">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">Account Managers</h2>
            <p className="text-[13px] adm-t2">People who own hosts. Assign them from Host 360.</p>
          </div>
          <Btn size="sm" icon="plus" onClick={openCreate}>Add Manager</Btn>
        </div>
        {loading && !managers.length ? <TableSkeleton rows={3} cols={5} /> : failed ? <Failed what="account managers" onRetry={load} /> : (
          <Table columns={columns} rows={rows} rowKey={(row) => row.id} onRowClick={(row) => openDetail(panel(row))}
            footer={managers.length > 10 ? <Pager {...pager} noun="managers" /> : null}
            empty={<p className="px-4 py-12 text-center text-[13px] adm-t3">No account managers yet.</p>} />
        )}
      </section>

      {showForm && (
        <div className="fixed inset-0 !mt-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={() => setShow(false)}>
          <div className="adm-card rounded-md w-full max-w-md max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            <h2 className="!mb-4 text-lg font-bold adm-t1">{editing ? 'Edit manager' : 'Add manager'}</h2>
            <form onSubmit={submit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium adm-t3 mb-1">Full name</label>
                <input className="fb-input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium adm-t3 mb-1">Email</label>
                  <input className="fb-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium adm-t3 mb-1">Phone</label>
                  <input className="fb-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <Btn size="sm" type="submit" disabled={saving} className="flex-1">{saving ? 'Saving…' : 'Save'}</Btn>
                <Btn variant="outline" size="sm" type="button" onClick={() => setShow(false)}>Cancel</Btn>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminStaff;
