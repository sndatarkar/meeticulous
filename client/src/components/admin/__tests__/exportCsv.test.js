import { expect, test } from 'vitest';
import { toCsv } from '../exportCsv';

test('quotes commas and stops a name from running as a formula', () => {
  const cols = [['Name', (r) => r.name], ['Paid', (r) => r.paid]];
  expect(toCsv(cols, [{ name: 'A, "B"', paid: -5 }, { name: '=HYPERLINK("x")', paid: null }]))
    .toBe('Name,Paid\r\n"A, ""B""",-5\r\n"\'=HYPERLINK(""x"")",');
});
