// Hours & holidays — the support calendar the Tithi nudge/auto-close job counts
// business time against. Dates are IST calendar dates: formatted from the parts
// with timeZone 'UTC' so the browser timezone can never shift them.
import { useEffect, useState } from 'react';
import { toastError } from '../../../utils/toastError';
import { adminSupportHolidays, adminAddSupportHoliday, adminDeleteSupportHoliday } from '../../../services/api';
import { Skeleton } from '../../../components/admin/ui';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';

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
    <div className="adm-card max-w-2xl rounded-xl p-4">
      <h2 className="text-sm font-semibold adm-t1">Support hours</h2>
      <p className="mt-1 text-sm adm-t2">Mon–Fri, 10am–6pm IST</p>
      <p className="mt-1 text-xs adm-t3">Holidays count as closed: they add no business time toward the 2-day nudge or 5-day auto-close.</p>

      <h3 className="mt-5 mb-2 text-sm font-semibold adm-t1">Holidays</h3>
      {failed ? (
        <p className="text-sm adm-t2">Couldn't load holidays. <button type="button" onClick={load} className="ml-2 rounded-lg border adm-border px-3 py-1.5 text-xs font-medium adm-t2">Retry</button></p>
      ) : holidays === null ? <Skeleton className="h-20 rounded-xl" /> : holidays.length === 0
        ? <p className="text-sm adm-t3">No holidays added.</p>
        : (
          <ul className="divide-y adm-border">
            {holidays.map((h) => (
              <li key={h.date} data-testid="holiday-row" className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium adm-t1">{h.label || fmt(h.date)}</p>
                  <p className="text-xs adm-t3">{fmt(h.date)}</p>
                </div>
                <button type="button" disabled={!!removing} aria-label={`Remove ${h.label || fmt(h.date)}`} onClick={() => remove(h)} className="rounded-lg border adm-border px-3 py-1.5 text-xs font-medium adm-t2 disabled:opacity-50">Remove</button>
              </li>
            ))}
          </ul>
        )}

      <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-2">
        <label className="text-xs adm-t3">Date
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1 block rounded-lg border adm-border px-2 py-1.5 text-sm adm-t1" />
        </label>
        <label className="min-w-[10rem] flex-1 text-xs adm-t3">Label
          <input type="text" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Diwali" className="mt-1 block w-full rounded-lg border adm-border px-2 py-1.5 text-sm adm-t1" />
        </label>
        <button type="submit" disabled={busy || !date} className="rounded-lg bg-maroon px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50">Add</button>
      </form>
    </div>
  );
}
