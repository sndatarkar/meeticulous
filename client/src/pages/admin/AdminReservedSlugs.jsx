import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { PageHeader, Card, Btn, Badge, FilterBar, SearchBox, Table, TableSkeleton, Pager, usePaged, openDetail } from '../../components/admin/ui';
import {
  getReservedSlugs, createReservedSlug, releaseReservedSlug, checkReservedSlug,
} from '../../services/api';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { Empty, FIELD, Field, H2, LoadError, matches } from './pageBits';

const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return '—'; }
};

// Human-friendly explanation for the /check reason codes.
const REASON_LABEL = {
  ok: 'available',
  format: 'invalid format',
  reserved_route: 'reserved route',
  reserved_admin: 'reserved (admin)',
  taken: 'already taken',
};

const KIND_TONE = { admin: 'info', premium: 'warn' };

const emptyForm = { slug: '', kind: 'admin', reason: '', is_prefix: false, premium: false };

const AdminReservedSlugs = () => {
  const [reservations, setReservations] = useState([]);
  const [systemCategories, setSystemCategories] = useState({});
  const [migrationPending, setMigrationPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Check-a-name tool
  const [checkSlug, setCheckSlug] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState(null);

  // Create form
  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);

  // System (code) reservations — collapsible, collapsed by default.
  const [showSystem, setShowSystem] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    getReservedSlugs()
      .then(({ data }) => {
        setReservations(Array.isArray(data?.reservations) ? data.reservations : []);
        setSystemCategories(data?.systemCategories || {});
        setMigrationPending(!!data?.migrationPending);
      })
      .catch(() => { setError(true); toast.error('Failed to load reserved slugs'); })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const runCheck = async (e) => {
    e?.preventDefault();
    const slug = checkSlug.trim();
    if (!slug) return;
    setChecking(true);
    setCheckResult(null);
    try {
      const { data } = await checkReservedSlug(slug);
      setCheckResult(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Check failed');
    } finally {
      setChecking(false);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    const slug = form.slug.trim();
    if (!slug) return toast.error('Enter a slug to reserve');
    setCreating(true);
    try {
      await createReservedSlug({
        slug,
        kind: form.kind,
        reason: form.reason.trim() || null,
        is_prefix: form.is_prefix,
        premium: form.premium,
      });
      toast.success(`"${slug}" reserved`);
      setForm(emptyForm);
      load();
    } catch (err) {
      // 409 already reserved, 503 migration pending — surface the server message.
      toast.error(err.response?.data?.message || 'Could not reserve slug');
    } finally {
      setCreating(false);
    }
  };

  const release = async (r) => {
    if (!await confirmDialog(`Release the reservation for "${r.slug}"? It will become claimable again.`)) return;
    try {
      await releaseReservedSlug(r.id);
      toast.success('Reservation released');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Release failed');
    }
  };

  const categoryEntries = Object.entries(systemCategories || {})
    .filter(([, list]) => Array.isArray(list) && list.length > 0);

  const [search, setSearch] = useState('');
  const shown = reservations.filter((r) => matches(r, search, ['slug', 'kind', 'reason']));
  const { rows, pager } = usePaged(shown, 10, search);

  const openSlug = (r) => openDetail({
    title: r.slug, subtitle: 'Reserved slug', icon: 'lock', badge: r.kind, badgeTone: KIND_TONE[r.kind] || 'neutral',
    description: r.reason || 'No reason was recorded.',
    fields: [
      { label: 'Prefix match', value: r.is_prefix ? 'Yes, blocks anything starting with this' : 'No' },
      { label: 'Premium', value: r.premium ? 'Yes, held for assignment' : 'No' },
      { label: 'Created', value: fmtDate(r.created_at) },
    ],
    actions: [{ label: 'Release', onClick: () => release(r) }],
  });

  const columns = [
    { key: 'slug', label: 'Slug', render: (r) => <span className="font-mono font-semibold adm-t1">{r.slug}</span> },
    { key: 'kind', label: 'Kind', render: (r) => <Badge tone={KIND_TONE[r.kind] || 'neutral'}>{r.kind}</Badge> },
    { key: 'reason', label: 'Reason', render: (r) => r.reason || '—' },
    { key: 'is_prefix', label: 'Prefix?', className: 'text-center', render: (r) => (r.is_prefix ? 'Yes' : '—') },
    { key: 'premium', label: 'Premium?', className: 'text-center', render: (r) => (r.premium ? 'Yes' : '—') },
    { key: 'created_at', label: 'Created', className: 'whitespace-nowrap', render: (r) => fmtDate(r.created_at) },
    { key: 'actions', label: 'Actions', className: 'text-right', render: (r) => (
      <button type="button" onClick={(e) => { e.stopPropagation(); release(r); }} title="Release reservation" aria-label={`Release ${r.slug}`}
        className="adm-focus rounded-sm p-1.5 text-maroon sm:!min-h-0"><Ic d={IC.trash} size={15} /></button>
    ) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reserved Slugs"
        subtitle="Reserve usernames / profile slugs so they can never be claimed by a host. Code-protected routes are listed below and cannot be changed here."
      />

      {migrationPending && (
        <div className="flex items-start gap-2 bg-[var(--adm-warn-bg)] rounded-sm px-4 py-3 text-sm text-[var(--adm-warn)]">
          <Ic d={IC.alert} size={16} className="mt-0.5 shrink-0" />
          <span>Run migration <code className="font-mono">v3.33_reserved_slugs.sql</code> to enable reservations.</span>
        </div>
      )}

      {/* ── Check-a-name tool ──────────────────────────────────── */}
      <Card>
        <h2 className={H2}>Check a name</h2>
        <form onSubmit={runCheck} className="mt-3 flex flex-wrap gap-2">
          <input aria-label="Name to check" className={`${FIELD} min-w-[200px] flex-1`} placeholder="e.g. admin, my-name"
            value={checkSlug} onChange={(e) => { setCheckSlug(e.target.value); setCheckResult(null); }} />
          <Btn type="submit" size="sm" icon="search" disabled={checking || !checkSlug.trim()} className="shrink-0">
            {checking ? 'Checking…' : 'Check'}
          </Btn>
        </form>
        {checkResult && (
          <div className="mt-3 text-sm">
            {checkResult.available ? (
              <div className="inline-flex items-center gap-2 rounded-sm bg-[var(--adm-ok-bg)] text-[var(--adm-ok)] px-3 py-1.5">
                <span className="font-semibold">Available</span>
                {checkResult.normalized && (
                  <span>normalizes to <code className="font-mono">{checkResult.normalized}</code></span>
                )}
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 flex-wrap rounded-sm bg-[var(--adm-danger-bg)] text-[var(--adm-danger)] px-3 py-1.5">
                <span className="font-semibold">Blocked:</span>
                <span>{REASON_LABEL[checkResult.reason] || checkResult.reason}</span>
                {checkResult.normalized && (
                  <span>— normalizes to <code className="font-mono">{checkResult.normalized}</code></span>
                )}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* ── Create reservation ─────────────────────────────────── */}
      <Card>
        <h2 className={H2}>Reserve a slug</h2>
        <form onSubmit={create} className="mt-3 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Slug">
              <input className={`${FIELD} font-mono`} placeholder="e.g. support"
                value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
            </Field>
            <div className="flex min-w-0 flex-col gap-1 text-[12px] adm-t3">Kind
              <MeetDropdown size="sm" ariaLabel="Kind" value={form.kind} onChange={(v) => setForm({ ...form, kind: v })}
                options={[{ value: 'admin', label: 'Admin' }, { value: 'premium', label: 'Premium' }, { value: 'prefix', label: 'Prefix' }]} />
            </div>
          </div>
          <Field label="Reason">
            <input className={FIELD} placeholder="Why is this reserved?"
              value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-5">
            <label className="flex items-center gap-2 text-[13px] adm-t2">
              <input type="checkbox" className="h-4 !min-h-0 !w-4" checked={form.is_prefix}
                onChange={(e) => setForm({ ...form, is_prefix: e.target.checked })} />
              Prefix match (blocks anything starting with this)
            </label>
            <label className="flex items-center gap-2 text-[13px] adm-t2">
              <input type="checkbox" className="h-4 !min-h-0 !w-4" checked={form.premium}
                onChange={(e) => setForm({ ...form, premium: e.target.checked })} />
              Premium (held for assignment)
            </label>
          </div>
          <Btn type="submit" size="sm" icon="plus" disabled={creating}>
            {creating ? 'Reserving…' : 'Reserve slug'}
          </Btn>
        </form>
      </Card>

      {/* ── Active reservations ────────────────────────────────── */}
      <section>
        <div className="mb-3"><h2 className={H2}>Active reservations{!loading && !error && ` (${reservations.length})`}</h2></div>
        {loading ? <TableSkeleton rows={5} cols={7} /> : error ? (
          <LoadError onRetry={load}>Could not load the reservations.</LoadError>
        ) : (
          <>
            {reservations.length > 0 && <FilterBar><SearchBox value={search} onChange={setSearch} placeholder="Search slug, kind or reason" className="w-full sm:w-80" /></FilterBar>}
            <Table columns={columns} rows={rows} rowKey={(r) => r.id} onRowClick={openSlug}
              empty={<Empty>{reservations.length ? 'No reservation matches that search.' : 'No active reservations yet.'}</Empty>}
              footer={<Pager {...pager} noun="reservations" />} />
          </>
        )}
      </section>

      {/* ── System (code) reservations — read-only, collapsible ── */}
      <div className="adm-card rounded-md overflow-hidden">
        <button type="button" aria-expanded={showSystem} onClick={() => setShowSystem((v) => !v)}
          className="adm-focus w-full flex items-center justify-between gap-2 px-4 py-3 adm-th text-left">
          <span className="text-base leading-6 font-bold adm-t1">System (code) reservations</span>
          {showSystem ? <Ic d={IC.chevD} size={16} className="adm-t3" /> : <Ic d={IC.chevR} size={16} className="adm-t3" />}
        </button>
        {showSystem && (
          <div className="p-4">
            <p className="text-xs adm-t3 mb-4">Protected in code — cannot be removed here.</p>
            {categoryEntries.length === 0 ? (
              <p className="text-sm adm-t3">No system reservations.</p>
            ) : (
              <div className="space-y-4">
                {categoryEntries.map(([category, list]) => (
                  <div key={category}>
                    <h3 className="text-xs font-semibold adm-t3 mb-2">
                      {category} <span className="font-normal">({list.length})</span>
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {list.map((slug) => (
                        <span key={slug} className="text-xs font-mono px-2 py-0.5 rounded adm-chip">{slug}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminReservedSlugs;
