import { useEffect, useMemo, useState } from 'react';
import { adminGetFeatures, adminToggleFeature, adminCreateFeature } from '../../services/api';
import MeetDropdown from '../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import { PageHeader, Card, Btn, Badge, StatRow, FilterBar, SearchBox, Tabs, openDetail } from '../../components/admin/ui';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

const SCOPE_LABEL = { vendor: 'Host', customer: 'Customer', both: 'Shared' };
const SCOPE_ORDER = ['vendor', 'customer', 'both'];
const scopeOf = (f) => (SCOPE_ORDER.includes(f.scope) ? f.scope : 'both');

const switchPanel = (f) => ({
  title: f.label, subtitle: f.key, icon: 'swap', badge: f.enabled ? 'On' : 'Off', badgeTone: f.enabled ? 'ok' : 'neutral', description: f.description,
  fields: [
    { label: 'Used by', value: SCOPE_LABEL[scopeOf(f)] }, { label: 'Category', value: f.category || '—' }, { label: 'Key', value: f.key },
    ...(f.updated_at ? [{ label: 'Last changed', value: new Date(f.updated_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }] : []),
  ],
  notes: ['Turn it on or off with the switch in the list.'],
});

const emptyNew = { key: '', label: '', description: '', category: '', scope: 'both' };

export default function AdminFeatureStatus() {
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState(emptyNew);
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [state, setState] = useState('all');
  const [scope, setScope] = useState('all');
  // Switches flipped under the current filter: they stay listed, so a wrong click can be undone in place.
  const [flipped, setFlipped] = useState([]);

  const load = () =>
    adminGetFeatures()
      .then(({ data }) => { setFlags(Array.isArray(data) ? data : []); setFailed(false); })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const toggle = async (f) => {
    const next = !f.enabled;
    setBusy(f.key);
    setFlipped((ks) => [...ks, f.key]);
    setFlags((fs) => fs.map((x) => (x.key === f.key ? { ...x, enabled: next } : x)));
    try {
      await adminToggleFeature(f.key, next);
      toast.success(`${f.label} ${next ? 'enabled' : 'disabled'}`);
    } catch (e) {
      setFlags((fs) => fs.map((x) => (x.key === f.key ? { ...x, enabled: f.enabled } : x)));
      toast.error('Could not update');
    } finally {
      setBusy(null);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    if (!form.key.trim() || !form.label.trim()) {
      toast.error('Key and label are required');
      return;
    }
    setCreating(true);
    try {
      const { data } = await adminCreateFeature(form);
      setFlags((fs) => [...fs, data].sort((a, b) => a.key.localeCompare(b.key)));
      toast.success(`Switch "${data.label}" created (ON)`);
      setForm(emptyNew);
      setShowNew(false);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create switch');
    } finally {
      setCreating(false);
    }
  };

  const onCount = flags.filter((f) => f.enabled).length;
  const pickState = (v) => { setState(v); setFlipped([]); };

  const inScope = (s) => flags.filter((f) => scopeOf(f) === s).length;
  const cards = [
    { label: 'All switches', value: flags.length, sub: SCOPE_ORDER.map((s) => `${inScope(s)} ${SCOPE_LABEL[s].toLowerCase()}`).join(' · '), icon: 'swap', info: 'Every feature that can be turned on or off without a release.',
      onClick: () => openDetail({ title: 'All switches', subtitle: 'Who each switch is for', icon: 'swap', value: flags.length, caption: 'Switches',
        share: { title: 'Used by', items: SCOPE_ORDER.map((s) => ({ label: SCOPE_LABEL[s], value: inScope(s) })) } }) },
    { label: 'Switches on', value: onCount, sub: `${flags.length ? Math.round((onCount / flags.length) * 100) : 0}% of all switches`, icon: 'checkCircle', iconColor: 'green', info: 'Press to see only these.', onClick: () => pickState('on') },
    { label: 'Switches off', value: flags.length - onCount, sub: 'Hidden from people for now', icon: 'pause', iconColor: 'amber', info: 'Press to see only these.', onClick: () => pickState('off') },
    { label: 'Shared switches', value: inScope('both'), sub: 'Change things for hosts and guests', icon: 'layers', info: 'Press to see only these.', onClick: () => setScope('both') },
  ];

  // Group flags by scope for a scannable layout.
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const shown = flags.filter((f) =>
      (state === 'all' || f.enabled === (state === 'on') || flipped.includes(f.key))
      && (scope === 'all' || scopeOf(f) === scope)
      && (!q || [f.label, f.key, f.description, f.category].some((t) => t?.toLowerCase().includes(q))));
    return SCOPE_ORDER
      .map((s) => ({ scope: s, items: shown.filter((f) => scopeOf(f) === s) }))
      .filter((g) => g.items.length);
  }, [flags, query, state, scope, flipped]);

  const renderSwitch = (f) => (
    <div key={f.key} className="flex items-start justify-between gap-4 px-4 sm:px-5 py-4">
      <div className="min-w-0">
        <div className="flex items-center gap-x-2 gap-y-1 flex-wrap">
          <button type="button" onClick={() => openDetail(switchPanel(f))} className="rounded-xs text-left text-[14px] font-semibold adm-t1 hover:underline sm:!min-h-0 adm-focus">{f.label}</button>
          {f.category && <Badge tone="neutral">{f.category}</Badge>}
          <code className="text-[12px] adm-t3 break-all">{f.key}</code>
        </div>
        <p className="text-[13px] adm-t2 mt-1">{f.description}</p>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span aria-hidden="true" className={`w-6 text-right text-[12px] font-medium ${f.enabled ? 'adm-t1' : 'adm-t3'}`}>{f.enabled ? 'On' : 'Off'}</span>
        <button
          role="switch"
          aria-checked={f.enabled}
          aria-label={f.label}
          disabled={busy === f.key}
          onClick={() => toggle(f)}
          className={`adm-focus relative w-11 h-6 rounded-full transition-colors ${f.enabled ? 'bg-[var(--adm-accent)]' : 'bg-neutral-500'} disabled:opacity-50`}
        >
          <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-[var(--adm-card)] rounded-full transition-transform ${f.enabled ? 'translate-x-5' : ''}`} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Feature Status" subtitle="Turn platform features on or off. New switches always start ON."
        actions={<Btn size="sm" variant={showNew ? 'outline' : 'primary'} icon={showNew ? 'x' : 'plus'} onClick={() => setShowNew((v) => !v)}>{showNew ? 'Close' : 'New switch'}</Btn>} />

      {showNew && (
        <Card>
          <form onSubmit={create} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium adm-t2 mb-1">Key (a–z, 0–9, _)</label>
              <input className="fb-input text-sm font-mono" placeholder="e.g. live_chat" value={form.key}
                onChange={(e) => setForm({ ...form, key: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium adm-t2 mb-1">Label</label>
              <input className="fb-input text-sm" placeholder="e.g. Live Chat" value={form.label}
                onChange={(e) => setForm({ ...form, label: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium adm-t2 mb-1">Description</label>
            <input className="fb-input text-sm" placeholder="What this switch controls" value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium adm-t2 mb-1">Category</label>
              <input className="fb-input text-sm" placeholder="e.g. Engagement" value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-medium adm-t2 mb-1">Scope</label>
              <MeetDropdown size="sm" ariaLabel="Scope" value={form.scope} onChange={(v) => setForm({ ...form, scope: v })}
                options={[{ value: 'vendor', label: 'Host' }, { value: 'customer', label: 'Customer' }, { value: 'both', label: 'Shared' }]} />
            </div>
          </div>
          <p className="text-[12px] adm-t3">
            Heads up: a new switch only changes behaviour once a developer wires its key into the
            relevant route guard or <code>FeatureGate</code>. Until then it is a no-op toggle.
          </p>
          <Btn type="submit" size="sm" disabled={creating}>
            {creating ? 'Creating…' : 'Create switch'}
          </Btn>
          </form>
        </Card>
      )}

      {loading ? (
        <>
          <StatRow className="!mb-0" loading cards={cards} />
          <Card><SkeletonRows rows={8} /></Card>
        </>
      ) : failed ? (
        <Card className="text-center py-10">
          <p className="adm-t1 font-semibold mb-3">Couldn’t load the switches</p>
          <Btn variant="outline" size="sm" onClick={() => { setLoading(true); load(); }}>Retry</Btn>
        </Card>
      ) : flags.length === 0 ? (
        <Card className="py-10 text-center"><p className="text-[13px] adm-t3">No switches yet. Add the first one with New switch.</p></Card>
      ) : (
        <>
          <StatRow className="!mb-0" cards={cards} />
          <FilterBar className="!mb-0">
            <SearchBox value={query} onChange={setQuery} placeholder="Search by name, key or category" className="w-full lg:w-80" />
            <Tabs label="Used by" className="lg:ml-auto" value={scope} onChange={setScope}
              options={[['all', 'Everyone', flags.length], ...SCOPE_ORDER.map((s) => [s, SCOPE_LABEL[s], inScope(s)])]} />
            <Tabs label="Status" value={state} onChange={pickState}
              options={[['all', 'All', flags.length], ['on', 'On', onCount], ['off', 'Off', flags.length - onCount]]} />
          </FilterBar>

          {groups.length === 0 && (
            <Card className="text-center py-10">
              <p className="adm-t2 mb-3">No switches match.</p>
              <Btn variant="outline" size="sm" onClick={() => { setQuery(''); setScope('all'); pickState('all'); }}>Clear filters</Btn>
            </Card>
          )}
          <div className="space-y-5">
            {groups.map(({ scope: s, items }) => (
              <section key={s}>
                <div className="mb-3 flex items-baseline justify-between gap-3">
                  <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">{SCOPE_LABEL[s]} <span className="text-[13px] adm-t3 font-normal">({items.length})</span></h2>
                  <span className="text-[12px] adm-t3 tabular-nums">{items.filter((f) => f.enabled).length} on · {items.filter((f) => !f.enabled).length} off</span>
                </div>
                <Card className="!p-0 divide-y divide-[var(--adm-border)]">{items.map(renderSwitch)}</Card>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
