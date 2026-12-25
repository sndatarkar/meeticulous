import { expect, test } from 'vitest';
import { IC } from '../icons';

const files = import.meta.glob(['../**/*.{js,jsx}', '../../../pages/admin/**/*.{js,jsx}', '../../common/AdminLayout.jsx', '!**/__tests__/**'], { query: '?raw', import: 'default', eager: true });
const source = Object.entries(files);

// Founder, 2026-12-25: the admin uses our own icons, never Lucide's.
test('no admin screen brings in a borrowed icon set', () => {
  expect(source.length).toBeGreaterThan(100);
  expect(source.filter(([, s]) => /from\s+['"](lucide|react-icons|@heroicons|react-feather)/.test(s)).map(([f]) => f)).toEqual([]);
});

test('every IC name used in the admin exists in our set', () => {
  const missing = source.flatMap(([f, s]) => [...s.matchAll(/\bIC\.([a-zA-Z0-9]+)/g)].filter(([, k]) => k !== 'name' && !IC[k]).map(([, k]) => `${f}: ${k}`));
  expect(missing).toEqual([]);
});

test('every entry is something Ic can draw', () => {
  const ok = (p) => (typeof p === 'string' ? p : p.s) ? /^m/i.test(typeof p === 'string' ? p : p.s) : p.dot?.length === 3 && p.dot.every(Number.isFinite);
  Object.entries(IC).forEach(([k, d]) => expect([k, [d].flat().every(ok)]).toEqual([k, true]));
});
