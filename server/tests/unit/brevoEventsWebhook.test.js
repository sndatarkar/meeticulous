'use strict';
// Brevo delivery events → the shared email_logs / CRM recorders.

const mockUpsert = jest.fn().mockResolvedValue({ error: null });
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn(() => ({ upsert: mockUpsert })) } }));
jest.mock('../../services/crm/webhookEvents', () => ({ recordDeliveryEvent: jest.fn().mockResolvedValue({ ok: true }) }));
jest.mock('../../services/email/communicationEngine', () => ({ recordEmailLogDelivery: jest.fn().mockResolvedValue({ ok: true }) }));

const { recordDeliveryEvent } = require('../../services/crm/webhookEvents');
const { recordEmailLogDelivery } = require('../../services/email/communicationEngine');
const { handleBrevoEvents } = require('../../controllers/brevoEventsController');

const MID = '<202612070605.90239709132@smtp-relay.mailin.fr>';

function call({ body, secret = 's3cret', header } = {}) {
  const req = { body, query: secret ? { secret } : {}, headers: header ? { 'x-webhook-secret': header } : {} };
  const res = { statusCode: 200, payload: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (p) => { res.payload = p; return res; };
  return handleBrevoEvents(req, res).then(() => res);
}

beforeEach(() => {
  jest.clearAllMocks();
  process.env.BREVO_WEBHOOK_SECRET = 's3cret';
  delete process.env.BREVO_INBOUND_SECRET;
});

test('no secret configured → 503, nothing recorded', async () => {
  delete process.env.BREVO_WEBHOOK_SECRET;
  const res = await call({ body: { event: 'delivered', 'message-id': MID } });
  expect(res.statusCode).toBe(503);
  expect(recordEmailLogDelivery).not.toHaveBeenCalled();
});

test('wrong secret → 401', async () => {
  const res = await call({ body: { event: 'delivered' }, secret: 'nope' });
  expect(res.statusCode).toBe(401);
  expect(recordDeliveryEvent).not.toHaveBeenCalled();
});

test('falls back to BREVO_INBOUND_SECRET, accepts the header', async () => {
  delete process.env.BREVO_WEBHOOK_SECRET;
  process.env.BREVO_INBOUND_SECRET = 'inb';
  const res = await call({ body: { event: 'delivered', 'message-id': MID }, secret: null, header: 'inb' });
  expect(res.statusCode).toBe(200);
});

test('delivered → email.delivered on both recorders, matched by message-id', async () => {
  await call({ body: { event: 'delivered', email: 'Host@Example.com', 'message-id': MID } });
  expect(recordEmailLogDelivery).toHaveBeenCalledWith({ providerMessageId: MID, event: 'email.delivered' });
  expect(recordDeliveryEvent.mock.calls[0][0]).toMatchObject({ channel: 'email', event: 'email.delivered', providerMessageId: MID, email: 'host@example.com' });
});

test.each([['hard_bounce', 'email.bounced'], ['invalid_email', 'email.bounced'], ['blocked', 'email.bounced'], ['spam', 'email.complained'], ['unique_opened', 'email.opened'], ['click', 'email.clicked']])(
  '%s → %s', async (kind, mapped) => {
    await call({ body: { event: kind, email: 'a@b.co', 'message-id': MID } });
    expect(recordEmailLogDelivery).toHaveBeenCalledWith({ providerMessageId: MID, event: mapped });
  });

test('soft bounce and proxy open are ignored', async () => {
  const res = await call({ body: [{ event: 'soft_bounce', 'message-id': MID }, { event: 'proxy_open', 'message-id': MID }] });
  expect(res.payload.results).toEqual(['ignored', 'ignored']);
  expect(recordEmailLogDelivery).not.toHaveBeenCalled();
});

test('unsubscribed → email_unsubscribes upsert', async () => {
  const res = await call({ body: { event: 'unsubscribed', email: 'Out@Example.com' } });
  expect(res.payload.results).toEqual(['unsubscribed']);
  expect(mockUpsert.mock.calls[0][0]).toMatchObject({ email: 'out@example.com', source: 'brevo' });
});

test('batched array processes every event', async () => {
  await call({ body: [{ event: 'delivered', 'message-id': MID }, { event: 'click', 'message-id': MID }] });
  expect(recordEmailLogDelivery).toHaveBeenCalledTimes(2);
});
