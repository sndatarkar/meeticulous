// client/src/components/admin/exportCsv.js
// Saves the rows already on screen as a CSV file. columns: [[heading, (row) => value]].
// A cell starting with = + - @ is run as a formula by spreadsheet apps, and names and notes
// come from the public, so those cells get a leading apostrophe.
const cell = (v) => {
  let s = v == null ? '' : String(v);
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const toCsv = (columns, rows) =>
  [columns.map(([h]) => cell(h)), ...rows.map((r) => columns.map(([, get]) => cell(get(r))))].map((l) => l.join(',')).join('\r\n');

export const exportCsv = (filename, columns, rows) => {
  const url = URL.createObjectURL(new Blob(['\uFEFF', toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
