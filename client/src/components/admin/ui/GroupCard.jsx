// client/src/components/admin/ui/GroupCard.jsx
// One main number with the smaller numbers that explain it, in a single pressable card.
// parts: [{ label, value, tone }]. bar: [{ label, value, tone }] are shares of ONE total.
import Ic from '../Ic';
import { IC } from '../adminNav';
import Skeleton from './Skeleton';

const TONE = { ok: 'var(--adm-ok)', danger: 'var(--adm-danger)', warn: 'var(--adm-warn)', info: 'var(--adm-accent)' };
const COLS = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-2' };

const GroupCard = ({ label, note, value, sub, caption, icon, bar, parts = [], onClick, highlight = false, loading = false }) => {
  const total = (bar || []).reduce((t, b) => t + Math.max(0, Number(b.value) || 0), 0);
  return (
    <div aria-busy={loading || undefined}
      className={`adm-card relative flex min-h-[206px] flex-col justify-between rounded-md p-4 transition-colors ${onClick && !loading ? 'hover:bg-[var(--adm-card-hover)]' : ''} ${highlight ? '!bg-[var(--adm-info-bg)]' : ''}`}>
      {onClick && !loading && <button type="button" onClick={onClick} aria-label={`${label}: open details`} className="absolute inset-0 z-[1] rounded-[inherit] adm-focus" />}
      <div>
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="font-semibold adm-t2">{label}</span>
          {note && !loading && <span className="font-medium adm-t3 tabular-nums">{note}</span>}
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            {icon && <span className="adm-badge-info grid h-9 w-9 flex-shrink-0 place-items-center rounded-sm"><Ic d={IC[icon]} size={16} /></span>}
            {loading ? <Skeleton className="h-7 w-28" />
              : <span className="font-display text-2xl leading-none font-bold adm-t1 tabular-nums break-words">{value}</span>}
          </div>
          {sub && !loading && <span className="text-right text-[12px] adm-t3">{sub}</span>}
        </div>
        {total > 0 && !loading && (
          <div role="img" aria-label={bar.map((b) => `${b.label} ${Math.round((b.value / total) * 100)}%`).join(', ')} className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[var(--adm-hover)]">
            {bar.map((b) => <span key={b.label} className="h-full" style={{ width: `${(b.value / total) * 100}%`, background: TONE[b.tone] || 'var(--adm-border)' }} />)}
          </div>
        )}
        {caption && <p className="mt-2 text-[12px] leading-snug adm-t3">{caption}</p>}
      </div>
      {parts.length > 0 && (
        <dl className={`mt-3 grid gap-x-3 gap-y-2.5 border-t adm-border pt-3 text-[12px] ${COLS[parts.length] || 'grid-cols-2'}`}>
          {parts.map((p) => (
            <div key={p.label} className="min-w-0">
              <dt className="adm-t3">{p.label}</dt>
              <dd className="mt-0.5 font-semibold adm-t1 tabular-nums break-words" style={p.tone && !loading ? { color: TONE[p.tone] } : undefined}>
                {loading ? <Skeleton className="mt-1 h-3 w-14" /> : p.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
};
export default GroupCard;
