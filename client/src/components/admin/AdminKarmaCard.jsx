// Admin karma block for Host 360 and Guest 360 (spec 2026-12-11 §6, §8.4).
// Host: lifetime + level. Guest: admin-only standing (Good / Watch / Risk), and
// the conduct tag on each support thread — the ONLY way a support conversation
// costs a guest karma. Adjust = manual ± with a required reason (audited).
import { useState } from 'react';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import { adminAdjustKarma, adminSetConduct } from '../../services/api';
import { Card, Btn, Badge } from './ui';

const BAND = { good: ['ok', 'Good standing'], watch: ['warn', 'Watch'], risk: ['danger', 'Risk'] };
const CONDUCT = [['', 'No tag'], ['frivolous', 'Frivolous / nuisance (−15)'], ['abusive', 'Abusive (−30)'], ['fraud', 'Fraud attempt (−75)']];
const fmtDate = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const signed = (n) => (n > 0 ? `+${n}` : String(n));

export default function AdminKarmaCard({ karma, profileId, subject, threads = [], onChange }) {
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (!karma || !profileId) return null;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminAdjustKarma(profileId, { subject, points: Number(points), reason });
      toast.success('Karma adjusted');
      setPoints(''); setReason('');
      onChange?.();
    } catch (err) { toastError(err, 'Adjusting karma'); } finally { setBusy(false); }
  };
  const tag = async (threadId, conduct) => {
    try {
      await adminSetConduct(threadId, conduct || null);
      toast.success('Conduct saved. Karma updates in a moment.');
      setTimeout(() => onChange?.(), 1500);
    } catch (err) { toastError(err, 'Saving conduct'); }
  };

  const [tone, label] = subject === 'guest' ? (BAND[karma.band] || BAND.good) : [];
  return (
    <Card className="!p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-semibold adm-t1">{subject === 'guest' ? 'Guest standing (admin only)' : 'Karma'}</h3>
        {subject === 'guest'
          ? <span className="flex items-center gap-2"><span className="text-xl font-bold adm-t1">{karma.score}</span><Badge tone={tone}>{label}</Badge></span>
          : <span className="flex items-center gap-2"><span className="text-xl font-bold adm-t1">{karma.lifetime}</span><Badge>{karma.level?.name}</Badge></span>}
      </div>
      {subject === 'guest' && <p className="mt-1 text-[12px] adm-t3">Starts at 100. Never shown to the guest or to hosts. A complaint on its own costs nothing.</p>}

      {subject === 'guest' && threads.length > 0 && (
        <div className="mt-3 space-y-1.5">
          <p className="text-[12px] font-semibold adm-t2">Support conduct</p>
          {threads.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-2 text-[12px]">
              <span className="adm-t2">{fmtDate(t.created_at)} · {t.status}</span>
              <select className="rounded-md border adm-border bg-transparent px-2 py-1 text-[12px] adm-t1" defaultValue={t.conduct || ''}
                onChange={(e) => tag(t.id, e.target.value)} aria-label={`Conduct for thread of ${fmtDate(t.created_at)}`}>
                {CONDUCT.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 max-h-56 space-y-1 overflow-auto border-t adm-border pt-2">
        {(karma.events || []).length === 0 ? <p className="text-[12px] adm-t3">No karma events yet.</p> : karma.events.map((e) => (
          <div key={e.id} className="flex items-center justify-between gap-3 text-[12px]">
            <span className="min-w-0 truncate adm-t2" title={e.reason}>{fmtDate(e.at)} · {e.reason}{e.manual ? ' (manual)' : ''}</span>
            <span className={`shrink-0 font-semibold ${e.points > 0 ? 'text-[color:var(--adm-ok)]' : e.points < 0 ? 'text-[color:var(--adm-danger)]' : 'adm-t3'}`}>{signed(e.points)}</span>
          </div>
        ))}
      </div>

      <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2 border-t adm-border pt-3">
        <input type="number" required value={points} onChange={(e) => setPoints(e.target.value)} placeholder="± points"
          className="w-24 rounded-md border adm-border bg-transparent px-2 py-1 text-[12px] adm-t1" aria-label="Points" />
        <input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (shown in the history)" maxLength={200}
          className="min-w-[180px] flex-1 rounded-md border adm-border bg-transparent px-2 py-1 text-[12px] adm-t1" aria-label="Reason" />
        <Btn size="sm" type="submit" disabled={busy || !points || !reason.trim()}>Adjust</Btn>
      </form>
    </Card>
  );
}
