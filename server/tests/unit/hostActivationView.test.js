/**
 * v3.288: the host_activation view must agree with lib/demoPayment.js on what a demo row is,
 * count only money above 0 as paid, and treat a free live service as a live service. The view
 * is SQL, so these are text guards; its behaviour was checked against made-up hosts by hand.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: {} })); // planService loads it
const fs = require('fs');
const path = require('path');
const { isDemoRow } = require('../../lib/demoPayment');
const { isCompedSlug } = require('../../services/planService');

const DIR = path.join(__dirname, '../../migrations');
const minor = (f) => Number((f.match(/^v3\.(\d+)_/) || [])[1] || 0);
// The newest definition of each view wins, so a later rewrite has to keep these rules too.
const newest = (view) => {
  const defines = new RegExp(`CREATE\\s+(OR\\s+REPLACE\\s+)?VIEW\\s+(public\\.)?${view}\\s`, 'i');
  const file = fs.readdirSync(DIR).filter((f) => f.endsWith('.sql') && defines.test(fs.readFileSync(path.join(DIR, f), 'utf8')))
    .sort((a, b) => minor(a) - minor(b)).pop();
  return fs.readFileSync(path.join(DIR, file), 'utf8').replace(/--[^\r\n]*/g, '').replace(/\s+/g, ' ');
};
const sql = newest('host_activation');
const funnelSql = newest('host_activation_funnel');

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
  expect(funnelSql).toMatch(/FILTER \(WHERE h\.live_services > 0\) AS listed/);
});

test('stays closed to the browser', () => {
  expect(sql).toMatch(/REVOKE ALL ON public\.host_activation, public\.host_activation_funnel FROM anon, authenticated;/);
});

test('our own team (the Supreme plan) is internal, and the test-account rule stays separate', () => {
  const [, plan] = sql.match(/\(hb\.is_test_account OR lower\(coalesce\(hb\.plan, ''\)\) = '([^']+)'\) AS is_internal/) || [];
  expect(isCompedSlug(plan)).toBe(true);
  expect(sql).toMatch(/hb\.live_services, hb\.is_test_account FROM hb/);
});
