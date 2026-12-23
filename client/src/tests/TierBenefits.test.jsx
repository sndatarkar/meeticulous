// The host says what is ready and what is coming; the page and access rules follow it.
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'h', name: 'S' } }) }));
vi.mock('../hooks/useFeatureFlags', async (orig) => ({ ...(await orig()), default: () => ({ flags: { community_memberships: true, dashboard_v2: true }, ready: true, on: () => true }) }));
vi.mock('../components/dashboard/SellerKycNotice', () => ({ default: () => null }));
vi.mock('../services/api', async (orig) => ({ ...(await orig()), getMyMembership: vi.fn(), updateMembershipTier: vi.fn().mockResolvedValue({ data: {} }), addMembershipTier: vi.fn().mockResolvedValue({ data: {} }), saveMembership: vi.fn(), getHostMembers: vi.fn().mockResolvedValue({ data: { members: [] } }), getFeatureFlags: vi.fn().mockResolvedValue({ data: {} }) }));
import { getMyMembership, saveMembership, updateMembershipTier } from '../services/api';
import TierEditor from '../pages/catalog/TierEditor';
import Memberships from '../pages/Memberships';

const tier = (o) => ({ id: 't1', name: 'Pro', type: 'paid', price_inr: 499, status: 'live', position: 0, description: 'For makers', perks: ['A call'], benefits: [], ...o });
const answer = (tiers, o) => ({ data: { program: { id: 'p', name: 'The Collective', status: 'live', tagline: null, tiers, ...o }, max_tiers: 4, max_paid_tiers: 3, entitlements: { monthly_workshop: 'Monthly workshop' } } });
const edit = () => render(<MemoryRouter initialEntries={['/dashboard/memberships/tier/edit/t1']}><Routes><Route path="/dashboard/memberships/tier/edit/:id" element={<TierEditor />} /><Route path="*" element={<p>list</p>} /></Routes></MemoryRouter>);
const save = () => fireEvent.submit(document.getElementById('tier-form'));
beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); });

test('plain perks still save as they did', async () => {
  getMyMembership.mockResolvedValue(answer([tier()])); edit();
  await screen.findByDisplayValue('A call'); save();
  await waitFor(() => expect(updateMembershipTier).toHaveBeenCalled());
  expect(updateMembershipTier.mock.calls[0][1]).toMatchObject({ perks: ['A call'] });
  expect(updateMembershipTier.mock.calls[0][1]).not.toHaveProperty('benefits');
});
test('switching to benefits carries the perks over, all as coming', async () => {
  getMyMembership.mockResolvedValue(answer([tier()])); edit();
  await screen.findByDisplayValue('A call');
  fireEvent.click(screen.getByRole('button', { name: /Say what is ready/ }));
  const choose = async (label, option) => { fireEvent.click(screen.getByLabelText(label)); fireEvent.click(await screen.findByRole('option', { name: option })); };
  expect(screen.getByLabelText('Benefit 1 status').textContent).toContain('Coming');
  expect(screen.getByText(/can't join this tier until one benefit is ready/i)).toBeTruthy();
  await choose('Benefit 1 status', 'Ready now');
  await choose('Benefit 1 opens', 'Monthly workshop');
  save();
  await waitFor(() => expect(updateMembershipTier).toHaveBeenCalled());
  expect(updateMembershipTier.mock.calls[0][1]).toMatchObject({ perks: [], benefits: [{ text: 'A call', status: 'active', key: 'monthly_workshop' }] });
});
test('the programme editor saves the tagline and questions', async () => {
  getMyMembership.mockResolvedValue(answer([tier()], { tagline: 'Old', faqs: [{ question: 'Q', answer: 'A' }] }));
  saveMembership.mockResolvedValue(answer([tier()]));
  render(<MemoryRouter><Memberships /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /Manage program/ }));
  fireEvent.change(await screen.findByLabelText('Tagline'), { target: { value: 'New line' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
  await waitFor(() => expect(saveMembership).toHaveBeenCalledWith(expect.objectContaining({ tagline: 'New line', faqs: [{ question: 'Q', answer: 'A' }] })));
});
test('before the database is ready, a host is not offered benefits', async () => {
  const a = answer([tier()]); delete a.data.program.tagline;
  getMyMembership.mockResolvedValue(a); edit();
  await screen.findByDisplayValue('A call');
  expect(screen.queryByRole('button', { name: /Say what is ready/ })).toBeNull();
});
