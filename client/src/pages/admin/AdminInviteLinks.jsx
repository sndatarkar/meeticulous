import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { PageHeader, Card, Btn, Badge, FilterBar, Pager, SearchBox, Table, TableSkeleton, usePaged } from '../../components/admin/ui';
import { adminGetInviteLinks, adminCreateInviteLink, adminUpdateInviteLink } from '../../services/api';
import { LoadError, Empty, Field, FIELD, H2, matches } from './pageBits';

// Invite Links admin — lead-source attribution (NO payouts, separate from Refer & Earn).
export default function AdminInviteLinks() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [form, setForm] = useState({ slug: '', label: '', assigned_to: '' });

  const load = useCallback(() => {
    setLoading(true); setFailed(false);
    adminGetInviteLinks()
      .then((r) => setLinks(Array.isArray(r.data) ? r.data : []))
      .catch(() => { toast.error('Failed to load invite links'); setFailed(true); })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create(e) {
    e.preventDefault();
    if (!form.slug.trim() || !form.label.trim()) return toast.error('Slug and label required');
    try {
      await adminCreateInviteLink(form);
      toast.success('Invite link created');
      setForm({ slug: '', label: '', assigned_to: '' });
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Create failed');
    }
  }

  async function toggleActive(l) {
    try { await adminUpdateInviteLink(l.slug, { active: !l.active }); load(); }
    catch { toast.error('Update failed'); }
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const { rows, pager } = usePaged(links.filter((l) => matches(l, q, ['slug', 'label', 'assigned_to'])), 10, q);

  const columns = [
    { key: 'slug', label: 'Link', className: 'whitespace-nowrap', render: (l) => <span className="font-semibold adm-t1">/invite/{l.slug}</span> },
    { key: 'label', label: 'Label' },
    { key: 'assigned_to', label: 'Assigned', render: (l) => l.assigned_to || '—' },
    { key: 'unique_visits', label: 'Unique visits', className: 'tabular-nums' },
    { key: 'signups', label: 'Signups', className: 'tabular-nums' },
    { key: 'conv', label: 'Conv %', className: 'tabular-nums', render: (l) => (l.unique_visits ? ((l.signups / l.unique_visits) * 100).toFixed(1) + '%' : '—') },
    { key: 'active', label: 'Status', render: (l) => <Badge tone={l.active ? 'ok' : 'neutral'}>{l.active ? 'Active' : 'Disabled'}</Badge> },
    { key: 'actions', label: '', className: 'text-right', render: (l) => (
      <Btn size="sm" variant="outline" onClick={() => toggleActive(l)}>{l.active ? 'Disable' : 'Enable'}</Btn>
    ) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Invite Links" subtitle="Links that show where a signup came from. They pay nothing out." />

      <Card>
        <h2 className={H2}>New link</h2>
        <form onSubmit={create} className="mt-4 flex flex-wrap items-end gap-3">
          <Field label="Slug (cannot be changed later)" className="w-full sm:w-56"><input value={form.slug} onChange={set('slug')} placeholder="social" className={FIELD} /></Field>
          <Field label="Label" className="w-full sm:w-56"><input value={form.label} onChange={set('label')} placeholder="Social Squad" className={FIELD} /></Field>
          <Field label="Assigned to" className="w-full sm:w-56"><input value={form.assigned_to} onChange={set('assigned_to')} placeholder="Instagram / Ravi / QR code" className={FIELD} /></Field>
          <Btn type="submit" size="sm" icon="plus">Create link</Btn>
        </form>
      </Card>

      {loading ? <TableSkeleton rows={5} cols={7} />
        : failed ? <LoadError onRetry={load}>Could not load the invite links.</LoadError> : (
          <>
            <FilterBar><SearchBox value={q} onChange={setQ} placeholder="Search invite links" className="w-full sm:w-72" /></FilterBar>
            <Table columns={columns} rows={rows} rowKey={(l) => l.slug} footer={<Pager {...pager} noun="links" />}
              empty={<Empty>{links.length ? 'No link matches that search.' : 'No invite links yet. Create one above.'}</Empty>} />
          </>
        )}
    </div>
  );
}
