/**
 * Static guard for v3.268 (F2): the browser never reads bookings / availability
 * through PostgREST (every read goes through the API with the service role), so
 * anon + authenticated must hold no SELECT on them. With the grant in place any
 * signed-in host could read every guest's phone number with the public anon key.
 */
const fs = require('fs');
const path = require('path');

const sql = fs.readFileSync(
  path.join(__dirname, '../../migrations/v3.268_revoke_browser_reads.sql'),
  'utf8',
);

describe('v3.268 revoke browser reads migration', () => {
  test('revokes SELECT on bookings and availability from anon + authenticated', () => {
    expect(sql).toMatch(/REVOKE\s+SELECT\s+ON\s+(TABLE\s+)?public\.bookings\s+FROM\s+anon,\s*authenticated;/i);
    expect(sql).toMatch(/REVOKE\s+SELECT\s+ON\s+(TABLE\s+)?public\.availability\s+FROM\s+anon,\s*authenticated;/i);
  });

  test('never grants SELECT back to anon / authenticated', () => {
    expect(sql).not.toMatch(/GRANT[^;]*\bSELECT\b[^;]*(bookings|availability)[^;]*TO[^;]*(anon|authenticated)/i);
  });
});
