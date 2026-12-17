// Headings and first lines are from the live knowledge base; the questions are real ones.
const { findDoc, composeAnswer, withDoc } = require('../../../services/bot/docsAnswer');

const chunk = (slug, heading, body = 'First line of the article.') => ({ source_file: `docs/help/${slug}.md`, heading, content: `## ${heading}\n${body}\n\n## Next` });
const DELETE = chunk('deleting-your-account', 'Deleting your account', 'You can delete your Meeticulous account and your data.');
const QUIET = chunk('why-am-i-not-getting-bookings', 'Why am I not getting bookings?');
const LINK = chunk('online-appointments-and-the-meeting-link', 'Online appointments and the meeting link');
const HOST = chunk('becoming-a-host', 'Becoming a host');
const LIMITS = chunk('whats-not-supported-yet', "What Meeticulous doesn't do (yet)");

test.each([
  ['how to delete my host account', [LINK, DELETE], 'deleting-your-account'],
  ['How to get more bookings on meeticulous.com?', [QUIET, LINK], 'why-am-i-not-getting-bookings'],
  ['How to become better host', [HOST], 'becoming-a-host'],
])('"%s" finds its article', (q, chunks, slug) => {
  expect(findDoc(q, chunks).path).toBe(`/help/docs/${slug}`);
});

test.each([
  ['How to get more appointments?', [LINK]],
  ['When you guys are launching the mobile app?', [LIMITS]],
  ['When Should we launch the portal?', [HOST]],
  ['hey tithi can you tell me my booking schedule', [chunk('availability-and-google-calendar', 'Can I stop accepting same-day bookings?')]],
  ['Meeticulous is going to do wonders.', [chunk('what-is-meeticulous', 'What is Meeticulous?'), LIMITS]],
  ['can you help', [HOST]],
  ['', [HOST]],
])('"%s" shares nothing rather than a wrong page', (q, chunks) => expect(findDoc(q, chunks)).toBeNull());

test('only public help articles are shared, never a recalled community answer', () => {
  expect(findDoc('delete account', [{ ...DELETE, source_file: 'community' }])).toBeNull();
});

test('the chat gets a link, the community gets a plain address', () => {
  const doc = findDoc('delete my account', [DELETE]);
  expect(composeAnswer(doc, false)).toBe('You can delete your Meeticulous account and your data.\n\nRead the full answer: [Deleting your account](/help/docs/deleting-your-account)');
  expect(composeAnswer(doc, true)).toMatch(/meeticulous\.com\/help\/docs\/deleting-your-account$/);
  expect(withDoc('Getting a human.', null, false)).toBe('Getting a human.');
});

test('a long first paragraph is cut at a sentence, without markdown', () => {
  const doc = findDoc('delete account', [chunk('deleting-your-account', 'Deleting your account', `**Email** [us](/help). ${'Another sentence here. '.repeat(30)}`)]);
  expect(doc.intro.length).toBeLessThanOrEqual(281);
  expect(doc.intro).toMatch(/^Email us\. .*\.$/);
});
