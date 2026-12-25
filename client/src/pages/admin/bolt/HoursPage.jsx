// Hours & holidays — the support calendar the Tithi nudge/auto-close job counts
// business time against. Dates are IST calendar dates: formatted from the parts
// with timeZone 'UTC' so the browser timezone can never shift them.
import { useEffect, useState } from 'react';
import { toastError } from '../../../utils/toastError';
import { adminSupportHolidays, adminAddSupportHoliday, adminDeleteSupportHoliday } from '../../../services/api';
import { Btn, Card, SkeletonRows } from '../../../components/admin/ui';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';
import { LoadError, FIELD, Field, H2 } from '../pageBits';

const fmt = (ymd) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

export default function HoursPage() {
  const [holidays, setHolidays] = useState(null);
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState(null);

  const load = async () => {
    try { const { data } = await adminSupportHolidays(); setHolidays(data.holidays || []); setFailed(false); }
    catch { setFailed(true); }
  };
  useEffect(() => { load(); }, []);

  const add = async (e) => {
    e.preventDefault();
    if (!date || busy) return;
    setBusy(true);
    try {
      await adminAddSupportHoliday({ date, label: label.trim() });
      setDate(''); setLabel('');
      await load();
    } catch (err) { toastError(err, 'Could not add holiday'); }
    finally { setBusy(false); }
  };

  const remove = async (h) => {
    if (removing) return;
    if (!await confirmDialog(`Remove ${h.label || h.date} (${fmt(h.date)}) from holidays?`)) return;
    setRemoving(h.date);
    try { await adminDeleteSupportHoliday(h.date); await load(); }
    catch (err) { toastError(err, 'Could not remove holiday'); }
    finally { setRemoving(null); }
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-3">
      <Card>
        <h2 className={H2}>Support hours</h2>
        <p className="mt-2 text-[13px] font-medium adm-t1">Mon–Fri, 10am–6pm IST</p>
        <p className="mt-2 text-[12px] leading-relaxed adm-t3">Holidays count as closed: they add no business time toward the 2-day nudge or 5-day auto-close.</p>
      </Card>

      <Card className="lg:col-span-2">
        <h2 className={H2}>Holidays</h2>
        <form onSubmit={add} className="mt-3 flex flex-wrap items-end gap-3 border-b adm-border pb-4">
          <Field label="Date" className="w-full sm:w-44">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={FIELD} />
          </Field>
          <Field label="Label" className="min-w-[10rem] flex-1">
            <input type="text" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Diwali" className={FIELD} />
          </Field>
          <Btn size="sm" type="submit" icon="plus" disabled={busy || !date}>Add</Btn>
        </form>
        {failed ? <div className="mt-4"><LoadError onRetry={load}>Couldn't load holidays.</LoadError></div>
          : holidays === null ? <SkeletonRows rows={3} className="mt-3" />
            : holidays.length === 0 ? <p className="py-8 text-center text-[13px] adm-t3">No holidays added.</p>
              : (
                <ul className="divide-y divide-[var(--adm-border)]">
                  {holidays.map((h) => (
                    <li key={h.date} data-testid="holiday-row" className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold adm-t1">{h.label || fmt(h.date)}</p>
                        <p className="text-[12px] adm-t3">{fmt(h.date)}</p>
                      </div>
                      <Btn size="sm" type="button" variant="outline" icon="trash" className="!text-[color:var(--adm-accent)]" disabled={!!removing}
                        aria-label={`Remove ${h.label || fmt(h.date)}`} onClick={() => remove(h)}>Remove</Btn>
                    </li>
                  ))}
                </ul>
              )}
      </Card>
    </div>
  );
}
