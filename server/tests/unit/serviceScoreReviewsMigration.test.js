// v3.259: the Explore quality score must only ever count reviews that guests wrote
// and can see. The newest migration that defines the function is the one that counts.
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '../../migrations');
const version = (f) => f.match(/^v(\d+)\.(\d+)/).slice(1).map(Number);
const newest = fs.readdirSync(DIR)
  .filter((f) => /^v\d+\.\d+.*\.sql$/.test(f))
  .filter((f) => /create or replace function public\.compute_service_score/i.test(fs.readFileSync(path.join(DIR, f), 'utf8')))
  .sort((a, b) => version(a)[0] - version(b)[0] || version(a)[1] - version(b)[1])
  .pop();

test('every review read in compute_service_score is visible and guest-written', () => {
  const sql = fs.readFileSync(path.join(DIR, newest), 'utf8').replace(/--.*$/gm, '');
  const reads = sql.match(/from reviews\b[^;]*;/gi);
  expect(reads).toHaveLength(2); // platform average + this service
  for (const r of reads) {
    expect(r).toMatch(/status = 'visible'/);
    expect(r).toMatch(/direction = 'guest_to_host'/);
  }
});
