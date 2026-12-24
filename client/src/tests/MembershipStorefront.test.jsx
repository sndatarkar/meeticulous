// The new membership page, checkout terms, and the member's own page.
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const auth = { user: null, loginWithOtp: vi.fn(), setMode: vi.fn(), logout: vi.fn() };
let v2 = true; // the server says which page is on, with the page's own data
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../services/api', () => ({
  sendOtp: vi.fn(), updateMe: vi.fn(), joinMembership: vi.fn().mockResolvedValue({}), createMembershipSubscription: vi.fn(),
  syncMembershipSubscription: vi.fn(), renewMembershipMandate: vi.fn(), cancelMembership: vi.fn(), getMySubscriptions: vi.fn(),
  getMyMembershipWith: vi.fn(), getMembershipReceipt: vi.fn(),
}));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));

import { createMembershipSubscription, getMyMembershipWith, getMembershipReceipt } from '../services/api';
import { compareRows } from '../utils/membershipCompare';
import { MEMBERSHIP_TERMS_VERSION } from '../config/membershipTerms';
import MembershipStorefront from '../components/profile/MembershipStorefront';
import MembershipCheckout from '../components/profile/MembershipCheckout';
import MembershipDetail from '../components/profile/MembershipDetail';
import MyMembership from '../pages/MyMembership';
import MembershipReceipt from '../pages/MembershipReceipt';

const a = (text, o) => ({ text, status: 'active', ...o });
const c = (text) => ({ text, status: 'coming' });
const TIERS = [
  { id: 'ex', name: 'Explorer', type: 'free', price_inr: null, perks: [], benefits: [a('Public discussions')], position: 0 },
  { id: 'in', name: 'Insider', type: 'paid', price_inr: 99, price_inr_yearly: 990, perks: [], benefits: [a('Exclusive articles'), c('Resource library')], position: 1 },
  { id: 'pro', name: 'Pro', type: 'paid', price_inr: 499, price_inr_yearly: 4990, perks: [], benefits: [a('Monthly workshop', { note: 'One a month' })], position: 2 },
  { id: 'ic', name: 'Inner Circle', type: 'paid', price_inr: 999, price_inr_yearly: 9990, perks: [], benefits: [c('Mastermind')], opening_soon: true, position: 3 },
];
const data = (o) => ({ storefront_v2: v2, host: { username: 'snd', name: 'Shubham' }, program: { name: 'The Collective', tagline: 'A community for curious minds.', faqs: [] }, tiers: TIERS, posts: [], member_count: 1, viewer_membership: null, ...o });
const page = (el, path = '/snd/membership') => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/:u/membership" element={el} /><Route path="/:u/membership/:t/checkout" element={el} /><Route path="/user/memberships/receipts/:id" element={el} /><Route path="/user/memberships/:username" element={el} /></Routes></MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); auth.user = null; v2 = true; window.Razorpay = vi.fn(function R() { this.open = vi.fn(); }); });

describe('comparison', () => {
  test('a benefit starts at its tier and carries on up; coming stays coming', () => {
    const rows = compareRows(TIERS);
    expect(rows.map((r) => r.text)).toEqual(['Public discussions', 'Exclusive articles', 'Resource library', 'Monthly workshop', 'Mastermind']);
    expect(rows[1].cells).toEqual(['no', 'yes', 'yes', 'yes']);
    expect(rows[2].cells).toEqual(['no', 'coming', 'coming', 'coming']);
  });
  test('two tiers at the same price do not include each other', () => {
    const rows = compareRows([{ ...TIERS[1], price_inr: 99 }, { ...TIERS[2], price_inr: 99 }]);
    expect(rows.find((r) => r.text === 'Exclusive articles').cells).toEqual(['yes', 'no']);
  });
  test('the table says it in words, not only with ticks', () => {
    page(<MembershipStorefront data={data()} host={{ name: 'Shubham', username: 'snd' }} />);
    const row = within(screen.getByRole('table')).getByRole('row', { name: /Monthly workshop/ });
    expect(within(row).getAllByText('Included')).toHaveLength(2);
    expect(within(row).getAllByText('Not included')).toHaveLength(2);
  });
  test('a host with no benefits gets no empty table', () => {
    page(<MembershipStorefront data={data({ tiers: [{ ...TIERS[1], benefits: [], perks: ['A call'] }] })} host={{ name: 'S', username: 'snd' }} />);
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('storefront', () => {
  test('one switch changes every price', () => {
    page(<MembershipStorefront data={data()} host={{ name: 'Shubham', username: 'snd' }} />);
    expect(screen.getAllByRole('group', { name: /billing/i })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Yearly' }));
    expect(screen.getAllByText(/₹990/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/₹4,990/).length).toBeGreaterThan(0);
  });
  test('a tier that is opening soon has no way to pay', () => {
    page(<MembershipStorefront data={data()} host={{ name: 'Shubham', username: 'snd' }} />);
    expect(within(screen.getByRole('article', { name: /Inner Circle/ })).getByRole('button', { name: 'Opening soon' }).disabled).toBe(true);
    expect(within(screen.getByRole('article', { name: /^Pro/ })).getByRole('button', { name: 'Subscribe' })).toBeTruthy();
  });
  test('a long card stops at six and points at the table, ready ones first', () => {
    const many = [...Array(9)].map((_, i) => (i === 8 ? a('Ready one') : c(`Later ${i}`)));
    page(<MembershipStorefront data={data({ tiers: [TIERS[0], { ...TIERS[1], benefits: many }] })} host={{ name: 'S', username: 'snd' }} />);
    const items = within(screen.getByRole('article', { name: /Insider/ })).getAllByRole('listitem');
    expect(items).toHaveLength(7);
    expect(items[0].textContent).toBe('Ready one');
    expect(items[6].querySelector('a').getAttribute('href')).toBe('/snd/membership/insider');
  });
  test('a tier page lists every benefit with its limits', () => {
    page(<MembershipDetail data={data()} host={{ name: 'Shubham', username: 'snd' }} tier={TIERS[2]} tierSlug="pro" />);
    expect(screen.getByText('Everything in Insider, and:')).toBeTruthy();
    expect(screen.getByText('One a month')).toBeTruthy();
  });
  test('explains how billing works, and links the terms and help', () => {
    page(<MembershipStorefront data={data()} host={{ name: 'Shubham', username: 'snd' }} />);
    for (const t of ['Cancel', 'End now', 'Payment failed', 'Ended', 'Refunds']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.getByRole('link', { name: /membership terms/i }).getAttribute('href')).toBe('/terms/memberships');
  });
});

describe('checkout', () => {
  const checkout = (tier, slug) => page(<MembershipCheckout host={{ name: 'Shubham', username: 'snd' }} data={data()} tier={tier} tierSlug={slug} onReload={vi.fn()} />, `/snd/membership/${slug}/checkout`);
  test('no payment before the terms are accepted; the accepted version is sent', async () => {
    auth.user = { id: 'u', name: 'Riya' };
    createMembershipSubscription.mockResolvedValue({ data: { key: 'k', subscription_id: 's' } });
    checkout(TIERS[1], 'insider');
    fireEvent.click(screen.getByRole('button', { name: /Swipe to pay/ }));
    expect(await screen.findByText(/accept the membership terms/i)).toBeTruthy();
    expect(createMembershipSubscription).not.toHaveBeenCalled();
    expect(screen.getByText(/Memberships are not refundable/)).toBeTruthy(); // said before paying, not only in the terms
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Swipe to pay/ }));
    await waitFor(() => expect(createMembershipSubscription).toHaveBeenCalledWith('in', 'monthly', MEMBERSHIP_TERMS_VERSION));
  });
  test('typing the address of a tier that is opening soon shows that, not a payment', () => {
    auth.user = { id: 'u', name: 'Riya' };
    checkout(TIERS[3], 'inner-circle');
    expect(screen.getByText('Inner Circle is opening soon')).toBeTruthy();
    expect(screen.queryByText(/first benefit/)).toBeNull(); // it may be the host who isn't ready
    expect(screen.queryByRole('button', { name: /pay/i })).toBeNull();
  });
  test('flag off: no terms box', () => {
    v2 = false; auth.user = { id: 'u', name: 'Riya' };
    checkout(TIERS[1], 'insider');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe('the member’s own page', () => {
  const mine = (o) => ({ data: { open: true, subscription: { id: 's', host_id: 'h', status: 'active', paid: true, billing_cadence: 'monthly', current_period_end: '2027-01-20T00:00:00Z', member_no: '0042', host: { name: 'Shubham', username: 'snd' }, program: { name: 'The Collective' }, tier: TIERS[2] }, benefits: [a('Monthly workshop', { tier: 'Pro' }), { ...c('Resource library'), tier: 'Insider' }], posts: [{ id: 1, title: 'December notes', url: '/community/p/x', created_at: '2026-12-22' }], receipts: [{ id: 'c1', number: 'MR-1', paid_at: '2026-12-20', amount: 499, status: 'paid', kind: 'subscription', tier_name: 'Pro' }], ...o } });
  test('where they stand, what is ready, what is coming, posts and receipts', async () => {
    getMyMembershipWith.mockResolvedValue(mine());
    page(<MyMembership />, '/user/memberships/snd');
    expect(await screen.findByText(/Renews 20 Jan 2027/, { selector: 'dd' })).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Open to you now' })).getByText('Monthly workshop')).toBeTruthy();
    expect(within(screen.getByRole('list', { name: 'Coming' })).getByText('Resource library')).toBeTruthy();
    expect(screen.getByRole('link', { name: /December notes/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /MR-1/ }).getAttribute('href')).toBe('/user/memberships/receipts/c1');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
  test('their pass, with the pass ID and seat, and no Details button on it', async () => {
    const m = mine(); Object.assign(m.data.subscription, { pass_id: 'SND-PRO-0042', seat_no: 7, started_at: '2026-09-10', tier: { ...TIERS[2], max_members: 50 } });
    getMyMembershipWith.mockResolvedValue(m);
    page(<MyMembership />, '/user/memberships/snd');
    const pass = await screen.findByRole('article', { name: /^Pro member pass, Shubham/ });
    expect(within(pass).getByText('Since Sept 2026')).toBeTruthy();
    expect(within(pass).queryByRole('button')).toBeNull();
    const row = (label) => screen.getByText(label, { selector: 'dt' }).nextSibling.textContent;
    expect(row('Pass ID')).toBe('SND-PRO-0042');
    expect(row('Seat')).toBe('Seat 07 of 50');
    expect(row('Member since')).toBe('10 Sept 2026');
    for (const name of ['Payment method', 'Cancel']) expect(screen.getByRole('button', { name })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Change plan' })).toBeTruthy();
  });
  test('no pass ID or seat rows when there are none', async () => {
    getMyMembershipWith.mockResolvedValue(mine());
    page(<MyMembership />, '/user/memberships/snd');
    await screen.findByRole('article', { name: /member pass/ });
    expect(screen.queryByText('Pass ID')).toBeNull();
    expect(screen.queryByText('Seat')).toBeNull();
  });
  test('ended: says so, keeps receipts, offers to join again', async () => {
    const m = mine(); m.data.open = false; m.data.benefits = []; m.data.posts = []; m.data.subscription.status = 'canceled';
    getMyMembershipWith.mockResolvedValue(m);
    page(<MyMembership />, '/user/memberships/snd');
    expect(await screen.findByRole('link', { name: /Join again/ })).toBeTruthy();
    expect(screen.getByRole('article', { name: /member pass/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /MR-1/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });
  test('shows the price they approved, not a newer one', async () => {
    const m = mine(); m.data.subscription.renewal_inr = 399;
    getMyMembershipWith.mockResolvedValue(m);
    page(<MyMembership />, '/user/memberships/snd');
    expect(await screen.findByText('₹399/mo', { selector: 'dd' })).toBeTruthy();
    expect(within(screen.getByRole('article')).getByText('₹399/mo')).toBeTruthy();
  });
  test('a failed load can be tried again', async () => {
    getMyMembershipWith.mockRejectedValue(new Error('x'));
    page(<MyMembership />, '/user/memberships/snd');
    expect(await screen.findByRole('button', { name: /try again|retry/i })).toBeTruthy();
  });
  test('a receipt is a payment receipt, not a tax invoice', async () => {
    getMembershipReceipt.mockResolvedValue({ data: { receipt: { id: 'c1', number: 'MR-1', paid_at: '2026-12-20T00:00:00Z', amount: 499, status: 'refunded', kind: 'subscription', tier_name: 'Pro', payment_id: 'pay_1', collected_by: 'Seller Co', period_start: '2026-12-20', period_end: '2027-01-20', host: { name: 'Shubham', username: 'snd' } } } });
    page(<MembershipReceipt />, '/user/memberships/receipts/c1');
    expect(await screen.findByText(/not a tax invoice/i)).toBeTruthy();
    for (const t of ['MR-1', '₹499', 'pay_1', 'Seller Co', 'Refunded']) expect(screen.getAllByText(new RegExp(t)).length).toBeGreaterThan(0);
  });
});
