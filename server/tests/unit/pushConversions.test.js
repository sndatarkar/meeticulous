jest.mock('../../config/supabase', () => ({ supabaseAdmin: {} }));
const { proConversions, WINDOW_MS } = require('../../services/push/pushConversions');

const T = Date.parse('2027-01-10T10:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
const pay = (vendor_id, ms, plan_type = 'pro') => ({ vendor_id, plan_type, paid_at: iso(ms) });

describe('proConversions (push slice 4)', () => {
  const tapped = [{ id: 'r1', user_id: 'h1', clicked_at: iso(T) }];

  test('first Pro payment within 7 days of the tap counts', () => {
    expect(proConversions(tapped, [pay('h1', T + 3 * 864e5)])).toEqual(new Set(['r1']));
  });

  test('payment after the 7-day window does not count', () => {
    expect(proConversions(tapped, [pay('h1', T + WINDOW_MS + 1000)]).size).toBe(0);
  });

  test('payment before the tap does not count', () => {
    expect(proConversions(tapped, [pay('h1', T - 1000)]).size).toBe(0);
  });

  test('a host who already paid for Pro before the tap is a renewal, not an upgrade', () => {
    const pays = [pay('h1', T - 30 * 864e5), pay('h1', T + 864e5)];
    expect(proConversions(tapped, pays).size).toBe(0);
  });

  test('non-Pro payments are ignored', () => {
    expect(proConversions(tapped, [pay('h1', T + 864e5, 'starter')]).size).toBe(0);
  });

  test('recipients who never tapped never convert', () => {
    const r = [{ id: 'r2', user_id: 'h2', clicked_at: null }];
    expect(proConversions(r, [pay('h2', T + 864e5)]).size).toBe(0);
  });
});
