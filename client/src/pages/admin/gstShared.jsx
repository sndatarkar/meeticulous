// gstShared.jsx — shared bits for the /admin/gst pages: INR/number formatting,
// the IST-aware period picker, and a CSV blob download helper. Mirrors the local
// `inr` convention used by the other admin finance pages (no shared money util).
import React from 'react';
import { useLocation } from 'react-router-dom';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { NAV, flattenDestinations } from '../../components/admin/adminNav';
import { Tabs } from '../../components/admin/ui';

export const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n) || 0);

export const num = (n) => new Intl.NumberFormat('en-IN').format(Number(n) || 0);

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Current Indian fiscal year start (IST), Apr–Mar.
function currentFy() {
  const d = new Date(Date.now() + 330 * 60000); // shift into IST wall clock
  const m = d.getUTCMonth() + 1;
  const y = d.getUTCFullYear();
  const fyStart = m >= 4 ? y : y - 1;
  return { fyStart, fy2: String(fyStart % 100).padStart(2, '0'), calMonth: m };
}

export function defaultPeriod() {
  const { fy2, calMonth } = currentFy();
  return { mode: 'month', fy: fy2, month: calMonth, quarter: Math.floor(((calMonth + 8) % 12) / 3) + 1 };
}

// Turn the picker value into API query params.
export function periodParams(v) {
  const p = { fy: v.fy };
  if (v.mode === 'month') p.month = v.month;
  if (v.mode === 'quarter') p.quarter = v.quarter;
  return p;
}

const fyLabel = (fy2) => `FY 20${fy2}-${String((Number(fy2) + 1) % 100).padStart(2, '0')}`;

// The GST section switch under every GST page title. It reads the sidebar's own list,
// so names, order and permissions can never differ from the menu.
export function GstTabs() {
  const { pathname } = useLocation();
  let session = null;
  try { session = JSON.parse(localStorage.getItem('bas_admin') || 'null'); } catch { /* unreadable session: no tabs */ }
  const pages = flattenDestinations(NAV, session).filter((d) => d.to.startsWith('/admin/gst'));
  if (!pages.length) return null;
  return <div><Tabs label="GST pages" options={pages.map((d) => [d.to, d.label])} value={pathname} to={(v) => v} /></div>;
}

/**
 * PeriodFilter — FY + Month/Quarter/Year selector. `value` is
 * { mode, fy, month, quarter }; `onChange` gets the next value.
 */
export function PeriodFilter({ value, onChange }) {
  const { fyStart } = currentFy();
  const fyOptions = [0, 1, 2].map((back) => {
    const s = fyStart - back;
    return { fy2: String(s % 100).padStart(2, '0'), label: fyLabel(String(s % 100).padStart(2, '0')) };
  });
  const set = (patch) => onChange({ ...value, ...patch });

  return (
    <div className="flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1 text-[12px] adm-t3">
        Financial year
        <MeetDropdown size="sm" ariaLabel="Financial year" value={value.fy} onChange={(v) => set({ fy: v })}
          options={fyOptions.map((o) => ({ value: o.fy2, label: o.label }))} />
      </label>
      <label className="flex flex-col gap-1 text-[12px] adm-t3">
        Period
        <MeetDropdown size="sm" ariaLabel="Period" value={value.mode} onChange={(v) => set({ mode: v })}
          options={[{ value: 'month', label: 'Month' }, { value: 'quarter', label: 'Quarter' }, { value: 'annual', label: 'Full year' }]} />
      </label>
      {value.mode === 'month' && (
        <label className="flex flex-col gap-1 text-[12px] adm-t3">
          Month
          <MeetDropdown size="sm" searchable ariaLabel="Month" value={value.month} onChange={(v) => set({ month: Number(v) })}
            options={MONTHS.map((m, i) => ({ value: i + 1, label: m }))} />
        </label>
      )}
      {value.mode === 'quarter' && (
        <label className="flex flex-col gap-1 text-[12px] adm-t3">
          Quarter
          <MeetDropdown size="sm" ariaLabel="Quarter" value={value.quarter} onChange={(v) => set({ quarter: Number(v) })}
            options={[{ value: 1, label: 'Q1 (Apr–Jun)' }, { value: 2, label: 'Q2 (Jul–Sep)' }, { value: 3, label: 'Q3 (Oct–Dec)' }, { value: 4, label: 'Q4 (Jan–Mar)' }]} />
        </label>
      )}
    </div>
  );
}

// Trigger a browser download from an axios blob response.
export function downloadBlob(res, filename) {
  const url = URL.createObjectURL(new Blob([res.data]));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

// Friendly label for the invoice source stream.
export const SOURCE_LABEL = { booking: 'Booking fee', subscription: 'Subscription', commission: 'Commission' };

export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—');

// The tax columns the invoice list and the transaction register have in common.
const money = (key, label, strong) => ({ key, label, className: '!px-3 text-right tabular-nums whitespace-nowrap', render: (r) => <span className={strong ? 'font-semibold adm-t1' : undefined}>{inr(r[key])}</span> });
export const TAX_COLUMNS = [
  { key: 'buyer_name', label: 'Buyer', className: '!px-3', render: (r) => <span className="block max-w-[140px] truncate" title={r.buyer_name}>{r.buyer_name}</span> },
  { key: 'buyer_gstin', label: 'GSTIN', className: '!px-3 whitespace-nowrap', render: (r) => r.buyer_gstin || '—' },
  { key: 'place_of_supply', label: 'POS', className: '!px-3 text-right', render: (r) => r.place_of_supply || '—' },
  money('taxable_value', 'Taxable'), money('cgst', 'CGST'), money('sgst', 'SGST'), money('igst', 'IGST'), money('total', 'Total', true),
];
