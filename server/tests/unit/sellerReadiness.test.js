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
const { sellerReadiness } = require('../../services/payoutEligibility');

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
