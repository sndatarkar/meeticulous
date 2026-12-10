'use strict';
// Internal mail (alerts, digests, forwards to our own inboxes) rides the 'news'
// sender's ESP so it never spends the transactional provider's daily cap.

const mockCalls = [];
const mockDown = new Set();
jest.mock('../../config/loadTestMode', () => ({ isLoadTestMode: () => false }));
jest.mock('../../services/email/communicationEngine', () => ({
  loadSettings: async () => ({ provider: 'resend', from_name: 'Meeticulous', from_email: 'verify@notify.x.test' }),
}));
jest.mock('../../services/email/providers', () => ({
  getProvider: (name) => ({ name, sendEmail: async (a) => { mockCalls.push({ name, ...a }); return mockDown.has(name) ? { success: false, error: `${name} down` } : { success: true }; } }),
}));
jest.mock('../../services/email/senderRegistry', () => ({
  byKey: async (k) => (k === 'news' ? { fromName: 'News', fromEmail: 'hello@news.x.test', provider: 'brevo' } : null),
}));

const sendEmail = require('../../utils/sendEmail');

beforeEach(() => { mockCalls.length = 0; mockDown.clear(); });

test('internal mail goes through the news sender provider', async () => {
  await sendEmail({ to: 'team@x.test', subject: 's', html: 'h', internal: true });
  expect(mockCalls).toHaveLength(1);
  expect(mockCalls[0]).toMatchObject({ name: 'brevo', fromEmail: 'hello@news.x.test', fromName: 'Meeticulous' });
});

test('internal mail falls back to the global provider if that send fails', async () => {
  mockDown.add('brevo');
  await sendEmail({ to: 'team@x.test', subject: 's', html: 'h', internal: true });
  expect(mockCalls.map((c) => c.name)).toEqual(['brevo', 'resend']);
  expect(mockCalls[1].fromEmail).toBe('verify@notify.x.test');
});

test('non-internal mail is unchanged', async () => {
  await sendEmail({ to: 'guest@x.test', subject: 's', html: 'h' });
  expect(mockCalls).toEqual([expect.objectContaining({ name: 'resend', fromEmail: 'verify@notify.x.test' })]);
});
