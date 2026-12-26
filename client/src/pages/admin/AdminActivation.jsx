import { useEffect, useState } from 'react';
import { adminGetActivation, adminTestNudges } from '../../services/api';
import { PageHeader, Card, Btn, Badge, Table, HistoryChart, Pager, usePaged, openDetail, SkeletonRows, TableSkeleton } from '../../components/admin/ui';

// Host activation funnel board. Reads /admin/activation (host_activation views).
// North Star: % of new hosts who reach their first payout. The stuck list =
// hosts with a live service (free or priced) but no real booking yet — the concierge worklist.

const STAGES = [
  { key: 'total', label: 'Signed up' },
  { key: 'onboarded', label: 'Onboarded' },
  { key: 'listed', label: 'Live service' },
  { key: 'shared', label: 'Shared link' },
  { key: 'booked', label: 'Got a booking' },
  { key: 'paid', label: 'Paid booking' },
  { key: 'payout', label: 'Payout' },
  { key: 'activated', label: 'Activated (2+)' },
];

const SERIES = [
  { key: 'signups', label: 'Signed up' },
  { key: 'services', label: 'New services' },
  { key: 'firstPaid', label: 'First paid booking' },
];

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const waLink = (phone) => `https://wa.me/${String(phone).replace(/\D/g, '')}`;
const stageName = (h) => (h.stage === '3b_shared' ? 'shared' : 'listed');

const stuckPanel = (h) => ({
  title: h.name || h.email || 'Host', subtitle: h.profession || h.email, icon: 'users', badge: stageName(h), badgeTone: h.stage === '3b_shared' ? 'info' : 'warn',
  value: `${h.days_since_signup} days`, caption: 'Since sign-up, no booking yet',
  fields: [{ label: 'Email', value: h.email || '—' }, { label: 'Phone', value: h.phone || '—' }, { label: 'Live services', value: h.live_services }],
  notes: ['Ask what stopped them sharing their link or getting booked.'],
  actions: [
    ...(h.phone ? [{ label: 'Message on WhatsApp', onClick: () => window.open(waLink(h.phone), '_blank', 'noopener,noreferrer'), variant: 'outline' }] : []),
    { label: 'Open Host 360', to: `/admin/host360/${h.host_id}` },
  ],
});

const pct = (n, d) => (d ? Math.round((n / d) * 100) : 0);

export default function AdminActivation() {
  const [data, setData] = useState(null);
  const [includeInternal, setIncludeInternal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [test, setTest] = useState({ email: '', phone: '', name: '' });
  const [testResult, setTestResult] = useState(null);
  const [testing, setTesting] = useState(false);

  const sendTest = async () => {
    setTesting(true); setTestResult(null);
    try { const r = await adminTestNudges(test); setTestResult(r.data); }
    catch (e) { setTestResult({ error: e?.response?.data?.message || 'Failed' }); }
    finally { setTesting(false); }
  };

  useEffect(() => {
    let live = true;
    setLoading(true);
    adminGetActivation(includeInternal)
      .then((r) => { if (live) { setData(r.data); setErr(null); } })
      .catch((e) => { if (live) setErr(e?.response?.data?.message || 'Failed to load'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [includeInternal]);

  const funnel = data?.funnel;
  const stuck = data?.stuck || [];
  const top = funnel?.total || 0;
  const { rows, pager } = usePaged(stuck, 10);
  const columns = [
    { key: 'host', label: 'Host', render: (h) => <><span className="block font-semibold adm-t1">{h.name || '—'}</span><span className="block text-[12px] adm-t3">{h.email}{h.profession ? ` · ${h.profession}` : ''}</span></> },
    { key: 'phone', label: 'Phone', className: 'whitespace-nowrap', render: (h) => (h.phone
      ? <a className="text-maroon hover:underline" href={waLink(h.phone)} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{h.phone}</a>
      : <span className="adm-t3">—</span>) },
    { key: 'stage', label: 'Stage', render: (h) => <Badge tone={h.stage === '3b_shared' ? 'info' : 'warn'}>{stageName(h)}</Badge> },
    { key: 'svcs', label: 'Services', className: 'tabular-nums', render: (h) => h.live_services },
    { key: 'days', label: 'Days', className: 'tabular-nums', render: (h) => h.days_since_signup },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Host Activation" subtitle={<>North Star: new hosts reaching their <strong>first payout</strong>. Not signups.</>}
        actions={<label className="flex cursor-pointer items-center gap-2 text-[13px] adm-t2">
          <input type="checkbox" className="h-4 !min-h-0 !w-4 accent-[var(--mt-maroon)]" checked={includeInternal} onChange={(e) => setIncludeInternal(e.target.checked)} />
          Include our team and test accounts
        </label>} />

      {loading && !data && <><Card><SkeletonRows rows={8} /></Card><TableSkeleton rows={5} cols={5} /></>}
      {err && <p className="mt-8 text-sm text-[color:var(--adm-danger)]">{err}</p>}
      {data?.pending_migration && (
        <p className="mt-8 rounded-sm adm-badge-warn p-4 text-sm">
          Funnel views not applied on this DB yet (v3.161/v3.162).
        </p>
      )}

      {funnel && (
        <>
          {/* Each stage is part of the one before it, so these are bars, not slices of a whole. */}
          <Card>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b adm-border pb-4">
              <div>
                <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">Activation funnel</h2>
                <p className="text-[12px] adm-t3">How many hosts reach each stage, from sign-up to repeat payout</p>
              </div>
              <p className="rounded-sm border adm-border bg-[var(--adm-bg)] px-3 py-1.5 text-[12px] adm-t2">
                Lifetime GMV (paid): <strong className="adm-t1 tabular-nums">{inr(funnel.total_gmv)}</strong>
              </p>
            </div>
            <div className={`grid gap-x-6 gap-y-2.5 lg:grid-cols-2 ${loading ? 'opacity-60' : ''}`}>
              {STAGES.map((s, i) => {
                const v = funnel[s.key] ?? 0;
                const lost = i ? Math.max(0, (funnel[STAGES[i - 1].key] ?? 0) - v) : 0;
                return (
                  <button key={s.key} type="button" className="rounded-sm border adm-border bg-[var(--adm-bg)] px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--adm-hover)] adm-focus"
                    onClick={() => openDetail({
                      title: s.label, subtitle: 'Host activation stage', icon: 'trendUp', value: v.toLocaleString('en-IN'), caption: `${pct(v, top)}% of hosts who signed up`,
                      fields: [{ label: 'Signed up', value: top.toLocaleString('en-IN') }, ...(i ? [{ label: 'Stage before', value: STAGES[i - 1].label }, { label: 'Fewer than the stage before', value: lost.toLocaleString('en-IN'), tone: lost ? 'warn' : 'ok' }] : [])],
                    })}>
                    <span className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="font-medium adm-t1">{s.label}</span>
                      <span className="font-bold adm-t1 tabular-nums">{v} <span className="text-[12px] font-normal adm-t3">({pct(v, top)}%)</span></span>
                    </span>
                    <span aria-hidden="true" className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[var(--adm-hover)]">
                      <span className="block h-full rounded-full bg-[var(--adm-accent)]" style={{ width: `${pct(v, top)}%`, minWidth: v ? '2px' : 0 }} />
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <HistoryChart area="activation" title="Host activation over time" subtitle="Sign-ups, new services and first paid bookings by day" series={SERIES}
            note="Internal and test hosts are counted here, whatever the box at the top says." />

          {/* Test send */}
          <div className="rounded-md bg-[var(--adm-warn-bg)] p-5">
            <h2 className="!mb-1 text-sm font-bold text-[color:var(--adm-warn)]">Test send — all 4 nudges to one recipient</h2>
            <p className="mb-3 text-xs text-[color:var(--adm-warn)]">Bypasses the on/off gates; sends only to who you enter. WhatsApp needs the AiSensy templates approved first.</p>
            <div className="flex flex-wrap items-end gap-2">
              <input value={test.email} onChange={(e) => setTest({ ...test, email: e.target.value })} placeholder="email" className="fb-input !w-full sm:!w-56 text-sm" />
              <input value={test.phone} onChange={(e) => setTest({ ...test, phone: e.target.value })} placeholder="phone with country code" className="fb-input !w-full sm:!w-56 text-sm" />
              <input value={test.name} onChange={(e) => setTest({ ...test, name: e.target.value })} placeholder="name" className="fb-input !w-full sm:!w-36 text-sm" />
              <Btn onClick={sendTest} disabled={testing || !(test.email.trim() || test.phone.trim())}>{testing ? 'Sending…' : 'Send test'}</Btn>
            </div>
            {testResult && <pre className="mt-3 overflow-x-auto rounded-sm adm-card p-3 text-xs adm-t2">{JSON.stringify(testResult, null, 2)}</pre>}
          </div>

          {/* Stuck worklist */}
          <section aria-labelledby="stuck-title">
            <h2 id="stuck-title" className="!mb-0 text-base leading-6 font-bold adm-t1">
              Stuck: live, no booking yet <span className="adm-t3">({stuck.length})</span>
            </h2>
            <p className="mb-3 text-[12px] adm-t3">The concierge call-list. Ask each: what stopped you sharing / getting booked?</p>
            <Table columns={columns} rows={rows} rowKey={(h) => h.host_id} onRowClick={(h) => openDetail(stuckPanel(h))}
              footer={<Pager {...pager} noun="hosts" />} empty={<p className="px-3 py-6 text-center adm-t3">Nobody stuck here</p>} />
          </section>
        </>
      )}
    </div>
  );
}
