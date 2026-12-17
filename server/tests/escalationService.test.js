'use strict';
// Pure-helper coverage for escalationService. Its heavy deps are mocked so we can load
// the module without env/DB — we only exercise the deterministic reference + OTP key.
process.env.AI_EXTRAS_ENABLED = 'true'; // these features are off by default (lib/aiExtras.js)
jest.mock('../config/supabase', () => ({ supabaseAdmin: {} }));
jest.mock('../services/ai/anthropicClient', () => ({ isConfigured: () => false, getClient: () => null, MODELS: {} }));
jest.mock('../lib/botBudget', () => ({ tryConsume: async () => ({ allowed: false }) }));
jest.mock('../utils/otpStore', () => ({ generate: () => '000000', set: async () => ({ ok: true }), verify: async () => ({ valid: true }) }));
jest.mock('../utils/notify', () => ({ sendWhatsAppVerifyOtp: async () => true }));
jest.mock('../utils/sendEmail', () => async () => {});
jest.mock('../services/botService', () => ({ getRecentMessages: async () => [], redactPii: (s) => s }));

const svc = require('../services/bot/escalationService');

describe('escalationService.buildReference', () => {
  it('derives CHAT-<6 hex upper> from the conversation UUID', () => {
    expect(svc.buildReference('8f92abcd-1111-4111-8111-111111111111')).toBe('CHAT-8F92AB');
  });
  it('pads / falls back when the id is short or missing', () => {
    expect(svc.buildReference(null)).toBe('CHAT-000000');
    expect(svc.buildReference('ab')).toBe('CHAT-AB0000');
  });
  it('is deterministic for the same id', () => {
    const id = '12345678-1234-4123-8123-123456789012';
    expect(svc.buildReference(id)).toBe(svc.buildReference(id));
  });
});

describe('escalationService.otpKey', () => {
  it('namespaces + lowercases so bot OTPs never collide with booking/login codes', () => {
    expect(svc.otpKey('whatsapp', '919876543210')).toBe('bot:wa:919876543210');
    expect(svc.otpKey('email', 'A@B.com')).toBe('bot:em:a@b.com');
  });
});

// Anonymous handoffs are recorded before any contact is given (2026-12-09 fix — they
// used to be dropped whenever the visitor skipped the contact card).
describe('escalationService.recordPending', () => {
  const { supabaseAdmin } = require('../config/supabase');
  const CONV = '8f92abcd-1111-4111-8111-111111111111';
  // Minimal thenable query builder: every filter returns itself, awaiting yields `result`.
  const builder = (result, spy = {}) => {
    const b = {};
    for (const m of ['select', 'eq', 'order', 'limit', 'update']) b[m] = jest.fn(() => b);
    b.insert = jest.fn((row) => { spy.inserted = row; return b; });
    b.single = jest.fn(async () => ({ data: { id: 'new-esc' }, error: null }));
    b.then = (res, rej) => Promise.resolve(result).then(res, rej);
    return b;
  };

  it('inserts an unverified anonymous row when the chat has none', async () => {
    const spy = {};
    const lookup = builder({ data: [], error: null });
    const write = builder(null, spy);
    supabaseAdmin.from = jest.fn().mockReturnValueOnce(lookup).mockReturnValue(write);
    const out = await svc.recordPending({ conversationId: CONV, question: 'delete my account', reason: 'sensitive' });
    expect(out.escalationId).toBe('new-esc');
    expect(spy.inserted).toMatchObject({ conversation_id: CONV, logged_in: false, contact_verified: false, reason: 'sensitive' });
  });

  it('reuses the open row instead of opening a second one in the same chat', async () => {
    const write = builder(null);
    supabaseAdmin.from = jest.fn().mockReturnValueOnce(builder({ data: [{ id: 'existing' }], error: null })).mockReturnValue(write);
    const out = await svc.recordPending({ conversationId: CONV, question: 'again', reason: 'model_unsure' });
    expect(out.escalationId).toBe('existing');
    expect(write.insert).not.toHaveBeenCalled();
  });
});
