import { describe, test, expect } from 'vitest';
import { roleFor, profileMeta, profileGraphJsonLd } from '../seo';
import { profileFaqs } from '../profileFaqs';

// Same table as server/tests/unit/roleFor.test.js — the two must agree.
const CASES = [
  [{ profession: 'I Started This', primary_category: 'digital-marketer' }, 'Digital Marketer'],
  [{ profession: 'developer', primary_category: 'software-engineer' }, 'Software Engineer'],
  [{ profession: 'Yoga teacher' }, 'Yoga teacher'],
  [{ profession: 'I help founders grow' }, ''],
  [{ profession: 'Building calm tools. Booking open!' }, ''],
  [{ profession: '', primary_category: 'creators-of-meeticulous' }, ''],
  [{}, ''],
];

describe('roleFor — category first, typed title only when it reads like a role', () => {
  test.each(CASES)('%j → %j', (host, role) => {
    expect(roleFor(host)).toBe(role);
  });

  test('a tagline in the title field no longer leaks into the meta/FAQ/schema', () => {
    const host = { name: 'Shubham Datarkar', username: 'sndatarkar', profession: 'I Started This', primary_category: 'digital-marketer', location: 'Nagpur' };
    const m = profileMeta({ host });
    expect(m.title).toBe('Shubham Datarkar — Digital Marketer in Nagpur | Meeticulous');
    expect(m.description).toMatch(/^Shubham Datarkar is a Digital Marketer in Nagpur\./);
    expect(profileFaqs({ host }).find((f) => f.q.startsWith('What does')).a)
      .toBe('Shubham Datarkar is a Digital Marketer based in Nagpur taking bookings on Meeticulous.');
    const person = profileGraphJsonLd({ host, services: [] })['@graph'].find((n) => n['@type'] === 'Person');
    expect(person.jobTitle).toBe('Digital Marketer');
    expect(JSON.stringify(person)).not.toMatch(/I Started This/);
  });

  test('no usable role → the existing fallback sentence', () => {
    expect(profileMeta({ host: { name: 'Team', profession: 'We build Meeticulous' } }).description).toMatch(/^Team takes bookings on Meeticulous\./);
  });
});
