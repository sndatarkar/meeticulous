import { useEffect, useState } from 'react';
import { adminGetActivation, adminTestNudges } from '../../services/api';
import { PageHeader, Card, Btn } from '../../components/admin/ui';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

// Host activation funnel board. Reads /admin/activation (host_activation views).
// North Star: % of new hosts who reach their first payout. The stuck list =
// hosts with a real priced service but no booking yet — the concierge worklist.

const STAGES = [
  { key: 'total', label: 'Signed up' },
  { key: 'onboarded', label: 'Onboarded' },
  { key: 'listed', label: 'Listed (priced)' },
  { key: 'shared', label: 'Shared link' },
  { key: 'booked', label: 'Got a booking' },
  { key: 'paid', label: 'Paid booking' },
  { key: 'payout', label: 'Payout' },
  { key: 'activated', label: 'Activated (2+)' },
];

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

  return (
    <div className="max-w-5xl">
      <PageHeader title="Host Activation" subtitle={<>North Star: new hosts reaching their <strong>first payout</strong>. Not signups.</>}
        actions={<label className="flex items-center gap-2 text-sm adm-t2">
          <input type="checkbox" checked={includeInternal} onChange={(e) => setIncludeInternal(e.target.checked)} />
          Include internal/test
        </label>} />

      {loading && <SkeletonRows />}
      {err && <p className="mt-8 text-sm text-[color:var(--adm-danger)]">{err}</p>}
      {data?.pending_migration && (
        <p className="mt-8 rounded-sm adm-badge-warn p-4 text-sm">
          Funnel views not applied on this DB yet (v3.161/v3.162).
        </p>
      )}

      {funnel && (
        <>
          {/* Funnel bars */}
          <Card>
            {STAGES.map((s) => {
              const v = funnel[s.key] ?? 0;
              return (
                <div key={s.key} className="flex items-center gap-3 py-1.5">
                  <div className="w-24 sm:w-32 flex-shrink-0 text-right text-xs font-medium adm-t3">{s.label}</div>
                  <div className="relative h-6 flex-1 overflow-hidden rounded bg-[var(--adm-hover)]">
                    <div
                      className="h-full rounded bg-maroon-500"
                      style={{ width: `${pct(v, top)}%`, minWidth: v ? '2px' : 0 }}
                    />
                  </div>
                  <div className="w-20 sm:w-24 flex-shrink-0 text-sm font-semibold adm-t1">
                    {v} <span className="text-xs font-normal adm-t3">({pct(v, top)}%)</span>
                  </div>
                </div>
              );
            })}
            <div className="mt-3 border-t adm-border pt-3 text-sm adm-t3">
              Lifetime GMV (paid): <strong className="adm-t1">₹{Number(funnel.total_gmv || 0).toLocaleString('en-IN')}</strong>
            </div>
          </Card>

          {/* Test send */}
          <div className="mt-6 rounded-2xl bg-[var(--adm-warn-bg)] p-5">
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
          <div className="mt-8">
            <h2 className="!mb-1 text-lg font-bold adm-t1">
              Stuck: priced, no booking yet <span className="adm-t3">({stuck.length})</span>
            </h2>
            <p className="mb-3 text-sm adm-t3">The concierge call-list. Ask each: what stopped you sharing / getting booked?</p>
            <div className="adm-card rounded-2xl overflow-x-auto">
              <table className="adm-table w-full text-sm">
                <thead className="text-left text-xs adm-t2">
                  <tr>
                    <th className="px-4 py-2.5">Host</th>
                    <th className="px-4 py-2.5">Phone</th>
                    <th className="px-4 py-2.5">Stage</th>
                    <th className="px-4 py-2.5">Svcs</th>
                    <th className="px-4 py-2.5">Days</th>
                  </tr>
                </thead>
                <tbody>
                  {stuck.map((h) => (
                    <tr key={h.host_id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium adm-t1">{h.name || '—'}</div>
                        <div className="text-xs adm-t3">{h.email}{h.profession ? ` · ${h.profession}` : ''}</div>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {h.phone
                          ? <a className="text-maroon hover:underline" href={`https://wa.me/${String(h.phone).replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">{h.phone}</a>
                          : <span className="adm-t3">—</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${h.stage === '3b_shared' ? 'adm-badge-info' : 'adm-badge-warn'}`}>
                          {h.stage === '3b_shared' ? 'shared' : 'listed'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 adm-t2">{h.priced_services}</td>
                      <td className="px-4 py-2.5 adm-t2">{h.days_since_signup}</td>
                    </tr>
                  ))}
                  {stuck.length === 0 && (
                    <tr><td colSpan={5} className="px-3 py-6 text-center adm-t3">Nobody stuck here</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
