// Server mirror of client/src/utils/__tests__/roleFor.test.js — same table, same answers.
const { roleFor, profileMeta } = require('../../services/seo/catalogSeo');
const { profileFaqs } = require('../../services/seo/pageContentModel');

const CASES = [
  [{ profession: 'I Started This', primary_category: 'digital-marketer' }, 'Digital Marketer'],
  [{ profession: 'developer', primary_category: 'software-engineer' }, 'Software Engineer'],
  [{ profession: 'Yoga teacher' }, 'Yoga teacher'],
  [{ profession: 'I help founders grow' }, ''],
  [{ profession: 'Building calm tools. Booking open!' }, ''],
  [{ profession: '', primary_category: 'creators-of-meeticulous' }, ''],
  [{}, ''],
];

describe('roleFor (server) — category first, typed title only when it reads like a role', () => {
  test.each(CASES)('%j → %j', (host, role) => {
    expect(roleFor(host)).toBe(role);
  });

  test('a tagline in the title field no longer leaks into meta or FAQ', () => {
    const host = { name: 'Shubham Datarkar', profession: 'I Started This', primary_category: 'digital-marketer', location: 'Nagpur' };
    expect(profileMeta({ host }).title).toBe('Shubham Datarkar — Digital Marketer in Nagpur | Meeticulous');
    expect(profileMeta({ host }).description).toMatch(/^Shubham Datarkar is a Digital Marketer in Nagpur\./);
    const faq = profileFaqs(host, []).find((f) => f.q.startsWith('What does'));
    expect(faq.a).toBe('Shubham Datarkar is a Digital Marketer based in Nagpur taking bookings on Meeticulous.');
  });
});
