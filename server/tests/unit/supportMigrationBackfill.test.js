// v3.240 first_waiting_at backfill must key on handoff notes only (welcome notes are
// sender='system' too and sit at thread creation).
const fs = require('fs');
const path = require('path');
const sql = fs.readFileSync(path.join(__dirname, '../../migrations/v3.240_support_lifecycle.sql'), 'utf8');

test('backfill matches the three handoff texts, not welcome notes', () => {
  expect(sql).toContain("'Thanks — connecting you to the Meeticulous team%'");
  expect(sql).toContain("'Thanks — our team is offline right now%'");
  expect(sql).toContain("= 'Handed over from the website chat.'");
  expect(sql).not.toMatch(/New topic started|Ask us anything|<> 'This conversation was marked resolved/);
});

test('handoff texts still match the JS sources', () => {
  const ctl = fs.readFileSync(path.join(__dirname, '../../controllers/supportController.js'), 'utf8');
  expect(ctl).toContain('Thanks — connecting you to the Meeticulous team');
  expect(ctl).toContain('Thanks — our team is offline right now');
  expect(fs.readFileSync(path.join(__dirname, '../../services/supportHandoff.js'), 'utf8')).toContain("HANDOFF_NOTE = 'Handed over from the website chat.'");
});
