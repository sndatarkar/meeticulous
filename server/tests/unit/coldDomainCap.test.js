'use strict';
// Cold-domain warm-up cap: CRM mail from mail.meeticulous.in stops at its own daily cap.

describe('sendBudget cold-domain cap', () => {
  let sendBudget, mockFrom, mockSenders;
  function load({ count = 0, error = null } = {}) {
    jest.resetModules();
    process.env.COLD_DOMAIN_DAILY_MAX = '15';
    delete process.env.COLD_DOMAIN;
    mockFrom = jest.fn(() => {
      const q = { select: () => q, eq: () => q, in: () => q, gte: () => q, then: (r) => Promise.resolve({ count, error }).then(r) };
      return q;
    });
    mockSenders = new Map([
      ['crm_shubham', { sender_key: 'crm_shubham', from_email: 'shubham@mail.meeticulous.in' }],
      ['crm_tithi', { sender_key: 'crm_tithi', from_email: 'tithi@news.meeticulous.com' }],
      ['news', { sender_key: 'news', from_email: 'hello@news.meeticulous.com' }],
    ]);
    jest.doMock('../../config/supabase', () => ({ supabaseAdmin: { from: mockFrom } }));
    jest.doMock('../../utils/logger', () => ({ logger: { warn: jest.fn() } }));
    jest.doMock('../../services/email/senderRegistry', () => ({ loadSenders: async () => mockSenders }));
    sendBudget = require('../../services/email/sendBudget');
  }

  test('isColdDomain matches only the cold domain', () => {
    load();
    expect(sendBudget.isColdDomain('Shubham@Mail.Meeticulous.in')).toBe(true);
    expect(sendBudget.isColdDomain('tithi@news.meeticulous.com')).toBe(false);
    expect(sendBudget.isColdDomain('x@evilmail.meeticulous.in.example')).toBe(false);
    expect(sendBudget.isColdDomain(undefined)).toBe(false);
  });

  test('remaining = cap − cold sends today', async () => {
    load({ count: 4 });
    expect(await sendBudget.coldDomainRemainingToday()).toBe(11);
  });

  test('never negative once the cap is spent', async () => {
    load({ count: 20 });
    expect(await sendBudget.coldDomainRemainingToday()).toBe(0);
  });

  test('fails closed on a counting error', async () => {
    load({ error: { message: 'boom' } });
    expect(await sendBudget.coldDomainRemainingToday()).toBe(0);
  });

  test('no active cold sender → full cap, no count query', async () => {
    load();
    mockSenders.delete('crm_shubham');
    expect(await sendBudget.coldDomainRemainingToday()).toBe(15);
    expect(mockFrom).not.toHaveBeenCalled();
  });
});

describe('msToNextIstMorning', () => {
  let msToNextIstMorning;
  beforeAll(() => {
    jest.resetModules();
    jest.doMock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
    ({ msToNextIstMorning } = require('../../services/crm/messageService'));
  });
  const H = 3600e3;
  test('09:00 IST → 1 h', () => {
    expect(msToNextIstMorning(Date.parse('2027-01-04T03:30:00Z'))).toBe(1 * H);
  });
  test('12:00 IST → next day 10:00 (22 h)', () => {
    expect(msToNextIstMorning(Date.parse('2027-01-04T06:30:00Z'))).toBe(22 * H);
  });
  test('wakes after the 00:00 UTC cap reset', () => {
    const now = Date.parse('2027-01-04T10:00:00Z');
    const wake = now + msToNextIstMorning(now);
    expect(new Date(wake).toISOString()).toBe('2027-01-05T04:30:00.000Z');
  });
});

describe('dispatch holds cold-domain sends at the cap', () => {
  let dispatch, mockEmailSend, mockUpdate, mockBudget, mockSender;
  beforeEach(() => {
    jest.resetModules();
    mockEmailSend = jest.fn().mockResolvedValue({ success: true, providerMessageId: 'm1' });
    mockUpdate = jest.fn();
    mockSender = { fromEmail: 'shubham@mail.meeticulous.in' };
    mockBudget = { isColdDomain: (e) => /@mail\.meeticulous\.in$/.test(e || ''), coldSkipToday: () => false, coldDomainRemainingToday: jest.fn().mockResolvedValue(0) };
    jest.doMock('../../config/supabase', () => ({ supabaseAdmin: { from: () => {
      const q = { update: (p) => { mockUpdate(p); return q; }, eq: () => q, then: (r) => Promise.resolve({ error: null }).then(r) };
      return q;
    } } }));
    jest.doMock('../../services/crm/whatsappService', () => ({ send: jest.fn() }));
    jest.doMock('../../services/crm/emailService', () => ({ send: mockEmailSend }));
    jest.doMock('../../services/crm/activity', () => ({ logActivity: jest.fn() }));
    jest.doMock('../../services/email/senderRegistry', () => ({ forCrm: async () => mockSender }));
    jest.doMock('../../services/email/sendBudget', () => mockBudget);
    ({ dispatch } = require('../../services/crm/messageService'));
  });
  const row = { id: 'r1', lead_id: 'l1', channel: 'email', sender_key: 'shubham', subject: 'Hi', variables: { html: '<p>x</p>' } };
  const lead = { id: 'l1', email: 'a@b.co' };

  test('cap spent → re-queued as cold_daily_cap, nothing sent', async () => {
    const out = await dispatch(row, lead, { automated: true });
    expect(out).toMatchObject({ status: 'queued', deferred: true, error: 'cold_daily_cap' });
    expect(mockEmailSend).not.toHaveBeenCalled();
    expect(mockUpdate.mock.calls[0][0]).toMatchObject({ status: 'queued', error: 'cold_daily_cap' });
  });

  test('allowance left → sends', async () => {
    mockBudget.coldDomainRemainingToday.mockResolvedValue(3);
    expect((await dispatch(row, lead, { automated: true })).status).toBe('sent');
  });

  test('human composer send is exempt', async () => {
    expect((await dispatch(row, lead, { automated: false })).status).toBe('sent');
    expect(mockBudget.coldDomainRemainingToday).not.toHaveBeenCalled();
  });

  test('lifecycle sender on news. is never capped', async () => {
    mockSender = { fromEmail: 'tithi@news.meeticulous.com' };
    expect((await dispatch(row, lead, { automated: true })).status).toBe('sent');
    expect(mockBudget.coldDomainRemainingToday).not.toHaveBeenCalled();
  });
});
