// Static guard for v3.276: masks codes in old log rows, and only there.
const fs = require('fs');
const path = require('path');
const { MASK } = require('../../utils/codeMask');

const sql = () => fs.readFileSync(path.join(__dirname, '../../migrations/v3.276_mask_logged_codes.sql'), 'utf8').replace(/^\s*--.*$/gm, '');

test('touches the two log tables, only for code messages, and deletes no row', () => {
  const statements = sql().split(';').map((s) => s.trim()).filter(Boolean);
  expect(statements).toHaveLength(2);
  for (const s of statements) {
    expect(s).toMatch(/^UPDATE public\.(email_logs|notification_logs)\b/);
    expect(s).toMatch(/WHERE event_key IN \([^)]*'BOOKING_OTP'/);
    expect(s).toContain(MASK);
  }
});

test('leaves mail that is still waiting to be sent', () => {
  expect(sql()).toMatch(/status NOT IN \('queued', 'sending'\)/);
});
