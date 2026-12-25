// client/src/components/admin/ui/chartMath.js
// Pure maths behind AnalyticsChart and the detail panel. No React, no DOM.
// Rows are one per IST day, oldest first: { date: 'YYYY-MM-DD', [seriesKey]: number }.
// A change against the previous period is only given when that period is really in the
// data. Otherwise it is null, and the screen shows nothing instead of a made-up percentage.

const DAY = 86400000;
const toMs = (iso) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (ms) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (iso, n) => toIso(toMs(iso) + n * DAY);
export const daysBetween = (from, to) => Math.round((toMs(to) - toMs(from)) / DAY) + 1;
export const todayIst = (now = Date.now()) => toIso(now + 5.5 * 3600000);

export const RANGES = [['7d', '7d'], ['30d', '30d'], ['90d', '90d'], ['mtd', 'MTD'], ['custom', 'Custom']];

export const windowOf = (range, today, custom = {}) => {
  if (range === 'custom' && custom.from && custom.to) {
    return custom.from <= custom.to ? { from: custom.from, to: custom.to } : { from: custom.to, to: custom.from };
  }
  if (range === 'mtd') return { from: `${today.slice(0, 8)}01`, to: today };
  const n = { '7d': 7, '90d': 90 }[range] || 30;
  return { from: addDays(today, 1 - n), to: today };
};

export const previousWindow = ({ from, to }) => {
  const n = daysBetween(from, to);
  return { from: addDays(from, -n), to: addDays(from, -1) };
};

const within = (rows, { from, to }) => rows.filter((r) => r.date >= from && r.date <= to);

// 'sum' = things that happened (bookings); 'latest' = a running position (a balance).
export const totalOf = (rows, s) => {
  if (!rows.length) return 0;
  if (s.mode === 'latest') return Number(rows[rows.length - 1][s.key]) || 0;
  return rows.reduce((t, r) => t + (Number(r[s.key]) || 0), 0);
};

// Long windows are grouped so the line stays readable (at most `max` points).
export const bucketRows = (rows, series, max = 31) => {
  const size = Math.max(1, Math.ceil(rows.length / max));
  if (size === 1) return rows.map((r) => ({ ...r, to: r.date }));
  const out = [];
  for (let i = 0; i < rows.length; i += size) {
    const part = rows.slice(i, i + size);
    const point = { date: part[0].date, to: part[part.length - 1].date };
    series.forEach((s) => { point[s.key] = totalOf(part, s); });
    out.push(point);
  }
  return out;
};

export const summarise = (rows, series, win) => {
  const now = within(rows, win);
  const prevWin = previousWindow(win);
  const hasPrev = rows.length > 0 && rows[0].date <= prevWin.from;
  const prev = hasPrev ? within(rows, prevWin) : [];
  return {
    now,
    prev,
    hasPrev,
    totals: series.map((s) => {
      const total = totalOf(now, s);
      const before = hasPrev ? totalOf(prev, s) : null;
      return { ...s, total, before, change: before ? ((total - before) / Math.abs(before)) * 100 : null };
    }),
  };
};

const stepUp = (v) => {
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((m) => m >= v && Number.isInteger(m));
};

// A round top for the axis: 1, 2, 2.5, 5 or 10 times a power of ten.
// whole = true keeps the four grid steps whole, so a count never reads 7.5.
export const niceMax = (v, whole = false) => {
  if (whole) return 4 * (v > 4 ? stepUp(v / 4) : 1);
  if (!(v > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= v);
};

export const fmtValue = (n, unit = 'count', short = false) => {
  const v = Number(n) || 0;
  if (unit === 'percent') return `${v.toFixed(1)}%`;
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  const cur = unit === 'currency' ? '₹' : '';
  if (short && a >= 1e7) return `${sign}${cur}${(a / 1e7).toFixed(1)}Cr`;
  if (short && a >= 1e5) return `${sign}${cur}${(a / 1e5).toFixed(1)}L`;
  if (short && a >= 1e3) return `${sign}${cur}${(a / 1e3).toFixed(1)}K`;
  return `${sign}${cur}${a.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

export const fmtDay = (iso, year = false) => new Date(toMs(iso)).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC',
});
