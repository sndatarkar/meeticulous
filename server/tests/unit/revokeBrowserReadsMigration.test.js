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

// v3.274: same rule for the three tables the browser could still read.
describe('v3.274 revoke the remaining browser reads', () => {
  const read = () => fs.readFileSync(
    path.join(__dirname, '../../migrations/v3.274_revoke_browser_reads_profiles_products_reviews.sql'), 'utf8');

  test.each(['profiles', 'products', 'reviews'])('revokes SELECT on %s from anon + authenticated', (table) => {
    expect(read()).toMatch(new RegExp(`^REVOKE\\s+SELECT\\s+ON\\s+TABLE\\s+public\\.${table}\\s+FROM\\s+anon,\\s*authenticated;`, 'im'));
  });

  test('never touches the service role and grants nothing', () => {
    const statements = read().replace(/^--.*$/gm, '');
    expect(statements).not.toMatch(/service_role/i);
    expect(statements).not.toMatch(/\bGRANT\b/i);
  });
});

// A later migration must not hand a browser role the read back.
test('no migration after v3.274 grants a browser role SELECT on a closed table', () => {
  const dir = path.join(__dirname, '../../migrations');
  const later = fs.readdirSync(dir).filter((f) => Number((f.match(/^v3\.(\d+)_/) || [])[1]) > 274);
  const reopened = later.filter((f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/^\s*--.*$/gm, '')
    .split(';')
    .some((s) => /\bGRANT\b/i.test(s) && /\b(SELECT|ALL)\b/i.test(s)
      && /\b(profiles|products|reviews|bookings|availability|ALL\s+TABLES)\b/i.test(s) && /\bTO\b[\s\S]*\b(anon|authenticated|public)\b/i.test(s)));
  expect(reopened).toEqual([]);
});
