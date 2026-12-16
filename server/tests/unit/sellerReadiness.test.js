'use strict';
/**
 * Paid goods (products / courses / memberships) need an approved KYC with a PAN,
 * plus a valid GSTIN when the host is a registered business (entity type
 * company_firm_llp) or has declared a GSTIN (founder 2026-12-11). Under the
 * all-in model the platform bears the host's withholding, so a no-PAN host
 * (5% TDS) would make every sale a loss.
 */
jest.mock('../../config/supabase', () => ({ supabaseAdmin: { from: jest.fn() } }));
const { supabaseAdmin } = require('../../config/supabase');
const { sellerReadiness, readySellers } = require('../../services/payoutEligibility');

let kyc; let profile; let fail;
const chain = (table) => {
  const c = { select: () => c, eq: () => c,
    maybeSingle: async () => (fail ? { data: null, error: { message: 'db down' } }
      : { data: table === 'kyc_submissions' ? kyc : profile, error: null }) };
  return c;
};
beforeEach(() => {
  kyc = { status: 'approved', pan_number: 'enc' };
  profile = { host_entity_type: 'individual_huf', billing_details: {} };
  fail = false;
  supabaseAdmin.from.mockImplementation(chain);
});

test('approved KYC with PAN, individual without GSTIN → ready', async () => {
  expect(await sellerReadiness('h1')).toEqual({ ready: true, missing: [] });
});
test('no KYC row → PAN missing', async () => {
  kyc = null;
  expect(await sellerReadiness('h1')).toEqual({ ready: false, missing: ['pan'] });
});
test('pending KYC → PAN missing', async () => {
  kyc.status = 'pending';
  expect((await sellerReadiness('h1')).missing).toEqual(['pan']);
});
test('registered business without a GSTIN → GSTIN missing', async () => {
  profile.host_entity_type = 'company_firm_llp';
  expect(await sellerReadiness('h1')).toEqual({ ready: false, missing: ['gstin'] });
});
test('registered business with a valid GSTIN → ready', async () => {
  profile = { host_entity_type: 'company_firm_llp', billing_details: { gstin: '27AAPFU0939F1ZV' } };
  expect((await sellerReadiness('h1')).ready).toBe(true);
});
test('a declared but malformed GSTIN → GSTIN missing', async () => {
  profile.billing_details = { gstin: 'NOT-A-GSTIN' };
  expect((await sellerReadiness('h1')).missing).toEqual(['gstin']);
});
test('both missing are both reported', async () => {
  kyc = null; profile.host_entity_type = 'company_firm_llp';
  expect((await sellerReadiness('h1')).missing).toEqual(['pan', 'gstin']);
});
test('a failed read fails closed', async () => {
  fail = true;
  expect((await sellerReadiness('h1')).ready).toBe(false);
});

// The Explore lists ask the same question for many hosts at once.
describe('readySellers', () => {
  const GST = '27AAPFU0939F1ZV';
  const CASES = [
    ['approved with PAN', { status: 'approved', pan_number: 'enc' }, { host_entity_type: 'individual_huf', billing_details: {} }],
    ['no KYC', null, { host_entity_type: 'individual_huf', billing_details: {} }],
    ['pending KYC', { status: 'pending', pan_number: 'enc' }, { host_entity_type: 'individual_huf', billing_details: {} }],
    ['approved without PAN', { status: 'approved', pan_number: null }, { host_entity_type: null, billing_details: null }],
    ['business without GSTIN', { status: 'approved', pan_number: 'enc' }, { host_entity_type: 'company_firm_llp', billing_details: {} }],
    ['business with GSTIN', { status: 'approved', pan_number: 'enc' }, { host_entity_type: 'company_firm_llp', billing_details: { gstin: GST } }],
    ['malformed GSTIN', { status: 'approved', pan_number: 'enc' }, { host_entity_type: 'individual_huf', billing_details: { gstin: 'X' } }],
  ];
  const bulk = (table) => {
    const c = { select: () => c, in: async () => (fail ? { data: null, error: { message: 'db down' } } : {
      error: null,
      data: table === 'kyc_submissions' ? (kyc ? [{ user_id: 'h1', ...kyc }] : []) : [{ id: 'h1', ...profile }],
    }) };
    return c;
  };
  test.each(CASES)('agrees with sellerReadiness: %s', async (_name, k, p) => {
    kyc = k; profile = p;
    const single = await sellerReadiness('h1');
    supabaseAdmin.from.mockImplementation(bulk);
    expect((await readySellers(['h1', 'h1'])).has('h1')).toBe(single.ready);
  });
  test('keeps hosts apart', async () => {
    const rows = {
      kyc_submissions: [{ user_id: 'no', status: 'pending', pan_number: 'enc' }, { user_id: 'yes', status: 'approved', pan_number: 'enc' }],
      profiles: [{ id: 'yes' }, { id: 'no' }, { id: 'gst', host_entity_type: 'company_firm_llp' }],
    };
    supabaseAdmin.from.mockImplementation((table) => { const c = { select: () => c, in: async () => ({ data: rows[table], error: null }) }; return c; });
    expect([...await readySellers(['no', 'yes', 'gst'])]).toEqual(['yes']);
  });
  test('a failed read makes nobody ready', async () => {
    fail = true;
    supabaseAdmin.from.mockImplementation(bulk);
    expect((await readySellers(['h1'])).size).toBe(0);
  });
  test('no hosts → no query', async () => {
    supabaseAdmin.from.mockClear();
    expect((await readySellers([])).size).toBe(0);
    expect(supabaseAdmin.from).not.toHaveBeenCalled();
  });
});
