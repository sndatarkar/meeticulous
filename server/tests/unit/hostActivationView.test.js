/**
 * v3.288: the host_activation view must agree with lib/demoPayment.js on what a demo row is,
 * count only money above 0 as paid, and treat a free live service as a live service. The view
 * is SQL, so these are text guards; its behaviour was checked against made-up hosts by hand.
 */
const fs = require('fs');
const path = require('path');
const { isDemoRow } = require('../../lib/demoPayment');

const DIR = path.join(__dirname, '../../migrations');
const isViewFile = (f) => /CREATE\s+(OR\s+REPLACE\s+)?VIEW\s+(public\.)?host_activation\s/i.test(fs.readFileSync(path.join(DIR, f), 'utf8'));
const minor = (f) => Number((f.match(/^v3\.(\d+)_/) || [])[1] || 0);
// The newest definition wins, so a later rewrite of the view has to keep these rules too.
const latest = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql') && isViewFile(f)).sort((a, b) => minor(a) - minor(b)).pop();
const sql = fs.readFileSync(path.join(DIR, latest), 'utf8').replace(/--[^\r\n]*/g, '').replace(/\s+/g, ' ');

test('leaves out the same demo rows as lib/demoPayment.js', () => {
  const [, payment] = sql.match(/starts_with\(coalesce\(b\.razorpay_payment_id, ''\), '([^']+)'\)/);
  const [, length, domain] = sql.match(/right\(lower\(coalesce\(b\.guest_email, ''\)\), (\d+)\) <> '([^']+)'/);
  expect(isDemoRow({ razorpay_payment_id: `${payment}_1` })).toBe(true);
  expect(isDemoRow({ guest_email: `g${domain}` })).toBe(true);
  expect(Number(length)).toBe(domain.length);
});

test('every booking figure reads the filtered rows, never the bookings table directly', () => {
  expect(sql.match(/FROM bookings\b/gi)).toHaveLength(1);
});

test('paid means more than 0 rupees', () => {
  expect(sql).toMatch(/b\.payment_status = 'paid' AND coalesce\(b\.customer_total, 0\) > 0\) AS is_paid/);
});

test('listed and shared need a live service, not a priced one', () => {
  expect(sql).toMatch(/WHEN hb\.live_services > 0 THEN '3_listed'/);
  expect(sql).toMatch(/FILTER \(WHERE h\.live_services > 0\) AS listed/);
});

test('stays closed to the browser', () => {
  expect(sql).toMatch(/REVOKE ALL ON public\.host_activation, public\.host_activation_funnel FROM anon, authenticated;/);
});
