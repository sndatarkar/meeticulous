import { describe, test, expect } from 'vitest';
import { passView } from '../memberPass';

const NOW = new Date('2026-12-11T10:00:00+05:30');
const host = { name: 'Shubham Datarkar', username: 'sndatarkar', avatar_url: null };
const inner = {
  id: 't2', name: 'Inner Circle', type: 'paid', position: 1, price_inr: 599, price_inr_yearly: 5750,
  perks: ['Every teardown', 'Monthly live Q&A', 'Private posts', '48h early videos'], pass_colourway: 'volt',
};
const friends = { id: 't0', name: 'Friends', type: 'free', position: 0, price_inr: null, perks: [] , description: 'Say hi.' };
const program = { name: 'Vault', pass_family: 'groovy' };

describe('passView — style', () => {
  test("the tier's colourway in the host's family", () => {
    expect(passView({ tier: inner, program, host, now: NOW }).styleKey).toBe('groovy-volt');
  });
  test('no colourway picked yet → one by tier order, family default groovy', () => {
    expect(passView({ tier: { ...inner, pass_colourway: null }, program: {}, host, now: NOW }).styleKey).toBe('groovy-volt');
  });
  test('a colourway from another family falls back inside the chosen family', () => {
    expect(passView({ tier: inner, program: { pass_family: 'stamp' }, host, now: NOW }).styleKey).toBe('stamp-mustard');
  });
});

describe('passView — preview (not a member yet)', () => {
  const v = passView({ tier: inner, program, host, now: NOW });
  test('shows Preview, instant access and the monthly price', () => {
    expect(v.status).toEqual({ tone: 'preview', label: 'Preview' });
    expect(v.fact).toBe('Instant access on join');
    expect(v.price).toBe('₹599/mo');
  });
  test('summary = first three perks', () => expect(v.summary).toBe('Every teardown · Monthly live Q&A · Private posts'));
  test('a free tier says free forever', () => {
    const f = passView({ tier: friends, program, host, now: NOW });
    expect(f.price).toBe('Free');
    expect(f.expiry).toBe('No expiry · Free forever');
    expect(f.summary).toBe('Say hi.');
  });
  test('host initials', () => expect(v.initials).toBe('SD'));
});

describe('passView — owned pass states', () => {
  const m = {
    status: 'active', started_at: '2026-11-02T00:00:00Z', current_period_end: '2027-01-11T00:00:00Z',
    billing_cadence: 'monthly', cancel_at_period_end: false, member_no: '0042', pass_id: 'SNDA-IC-0042', seat_no: null,
  };
  test('active monthly', () => {
    const v = passView({ tier: inner, program, host, membership: m, now: NOW });
    expect(v.status).toEqual({ tone: 'active', label: 'Active' });
    expect(v.fact).toBe('Member since Nov 2026');
    expect(v.expiry).toBe('Renews 11 Jan 2027');
    expect(v.numberLine).toBe('No. 0042 · 11/26');
    expect(v.passId).toBe('SNDA-IC-0042');
  });
  test('active yearly shows the yearly price and cadence', () => {
    const v = passView({ tier: inner, program, host, membership: { ...m, billing_cadence: 'annual', current_period_end: '2027-11-02T00:00:00Z' }, now: NOW });
    expect(v.price).toBe('₹5,750/yr');
    expect(v.expiry).toBe('Renews 2 Nov 2027 · Yearly');
  });
  test('cancelled at period end', () => {
    const v = passView({ tier: inner, program, host, membership: { ...m, cancel_at_period_end: true }, now: NOW });
    expect(v.status).toEqual({ tone: 'cancelling', label: 'Cancels soon' });
    expect(v.expiry).toBe('Cancels 11 Jan 2027');
  });
  test('payment due', () => {
    const v = passView({ tier: inner, program, host, membership: { ...m, status: 'past_due' }, now: NOW });
    expect(v.status).toEqual({ tone: 'due', label: 'Payment due' });
    expect(v.expiry).toBe('Payment due');
  });
  // current_period_end is the paid-through date, not the day it ended.
  test('ended never names a date, even past the period end', () => {
    const v = passView({ tier: inner, program, host, membership: { ...m, status: 'canceled', current_period_end: '2026-11-30T00:00:00Z' }, now: NOW });
    expect(v.status).toEqual({ tone: 'ended', label: 'Ended' });
    expect(v.expiry).toBe('Ended');
  });
  test('ended early (paid days left) never names a future date', () => {
    const v = passView({ tier: inner, program, host, membership: { ...m, status: 'canceled' }, now: NOW });
    expect(v.expiry).toBe('Ended');
  });
  test('a free membership never shows a renewal', () => {
    const v = passView({ tier: friends, program, host, membership: { ...m, current_period_end: null }, now: NOW });
    expect(v.expiry).toBe('No expiry · Free forever');
  });
  test('an ended free membership says Ended, not free forever', () => {
    const v = passView({ tier: friends, program, host, membership: { ...m, status: 'canceled', current_period_end: null }, now: NOW });
    expect(v.expiry).toBe('Ended');
  });
  test('capped tier shows the seat', () => {
    const v = passView({ tier: { ...inner, max_members: 50 }, program, host, membership: { ...m, seat_no: 7 }, now: NOW });
    expect(v.seat).toBe('Seat 07 of 50');
  });
  test('no number yet → no number line', () => {
    const v = passView({ tier: inner, program, host, membership: { ...m, member_no: null }, now: NOW });
    expect(v.numberLine).toBeNull();
  });
});
