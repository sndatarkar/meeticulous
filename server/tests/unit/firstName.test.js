const fs = require('fs');
const path = require('path');
const firstName = require('../../utils/firstName');

describe('firstName', () => {
  test.each([
    ['Dr. Yukta Bawankar', 'Yukta'], ['Ar. Pranav Kadoo', 'Pranav'], ['Dr Yukta', 'Yukta'],
    ['Dr.Yukta Bawankar', 'Yukta'], ['Prof. Dr. Meera Iyer', 'Meera'], ['CA Rohan Shah', 'Rohan'],
    ['Vishal Chaware', 'Vishal'], ['Sri Lakshmi', 'Sri'], ['Drishti Rao', 'Drishti'], ['Dr.', 'Dr.'],
  ])('%s -> %s', (full, first) => expect(firstName(full)).toBe(first));

  it('uses the fallback for an empty name', () => {
    expect(firstName('', 'there')).toBe('there');
    expect(firstName(null, 'there')).toBe('there');
    expect(firstName(undefined)).toBe('');
  });

  it('is the same rule as the client (client/src/utils/firstName.js)', () => {
    const body = (p) => fs.readFileSync(path.join(__dirname, p), 'utf8').replace(/\r/g, '').match(/const TITLES[\s\S]*?\n}/)[0].replace('export default ', '');
    expect(body('../../utils/firstName.js')).toBe(body('../../../client/src/utils/firstName.js'));
  });

  // "Hi Dr.," went out because each sender took the first word itself.
  it('no sender takes the first word of a name by hand', () => {
    const root = path.join(__dirname, '../..');
    const files = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p);
    });
    ['controllers', 'services', 'utils', 'lib'].forEach((d) => walk(path.join(root, d)));
    const byHand = /name[^\n]*\.split\((?:' '|" "|\/\\s\+\/)\)\[0\]/i;
    const bad = files.filter((f) => path.basename(f) !== 'firstName.js')
      .filter((f) => fs.readFileSync(f, 'utf8').split('\n').some((l) => byHand.test(l)))
      .map((f) => path.relative(root, f));
    expect(bad).toEqual([]);
  });
});
