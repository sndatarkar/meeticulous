import { describe, test, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

const auth = { user: null, loginWithOtp: vi.fn(), setMode: vi.fn() };
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../../services/api', () => ({
  sendOtp: vi.fn().mockResolvedValue({ data: {} }),
  joinMembership: vi.fn().mockResolvedValue({ data: {} }),
  createMembershipSubscription: vi.fn().mockResolvedValue({ data: { key: 'k', subscription_id: 'sub_1' } }),
  syncMembershipSubscription: vi.fn(),
  verifyMembershipUpgrade: vi.fn(),
}));
vi.mock('../../../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import { ProfileMembership } from '../ProfileTabs';
import { joinMembership, createMembershipSubscription } from '../../../services/api';

const data = {
  program: { name: 'The Engineering Desk' },
  tiers: [
    { id: 'free1', name: 'Subscriber', type: 'free', price_inr: null, perks: [] },
    { id: 'paid1', name: 'Premium', type: 'paid', price_inr: 499, perks: [] },
  ],
  posts: [],
  viewer_membership: null,
};

let where;
const Where = () => { where = useLocation(); return null; };
const renderAt = (url = '/aastha/membership') => {
  const onReload = vi.fn().mockResolvedValue();
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/:u/membership" element={<><ProfileMembership data={data} onReload={onReload} /><Where /></>} />
        <Route path="/login" element={<p>login page</p>} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
  return { onReload };
};

describe('membership listing joins', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = null;
    auth.loginWithOtp.mockResolvedValue({ id: 'u1', name: 'Riya', phone: '+919876543210' });
    window.Razorpay = vi.fn(function Rzp() { this.open = vi.fn(); });
  });

  test('a paid tier CTA goes to that tier\'s checkout, carrying the billing choice', async () => {
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Premium membership' })).getByRole('button', { name: 'Subscribe' }));
    await waitFor(() => expect(where.pathname).toBe('/aastha/membership/premium/checkout'));
    expect(where.search).toBe('?billing=monthly');
    expect(screen.queryByText('login page')).toBeNull();
  });

  test('a yearly choice in the card travels to checkout', async () => {
    data.tiers[1].price_inr_yearly = 4990;
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Premium membership' })).getByRole('button', { name: /Yearly/ }));
    fireEvent.click(within(screen.getByRole('article', { name: 'Premium membership' })).getByRole('button', { name: 'Subscribe' }));
    await waitFor(() => expect(where.search).toBe('?billing=yearly'));
    delete data.tiers[1].price_inr_yearly;
  });

  test('a guest\'s Join free goes to that tier\'s checkout, no pop-up', async () => {
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Subscriber membership' })).getByRole('button', { name: 'Join free' }));
    await waitFor(() => expect(where.pathname).toBe('/aastha/membership/subscriber/checkout'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(joinMembership).not.toHaveBeenCalled();
  });

  test('?join=Premium from a locked Community post goes to that tier\'s checkout', async () => {
    renderAt('/aastha/membership?join=Premium');
    await waitFor(() => expect(where.pathname).toBe('/aastha/membership/premium/checkout'));
    expect(createMembershipSubscription).not.toHaveBeenCalled();
  });

  test('a signed-in viewer joins a free tier in one tap, in place', async () => {
    auth.user = { id: 'u1', name: 'Riya' };
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Subscriber membership' })).getByRole('button', { name: 'Join free' }));
    await waitFor(() => expect(joinMembership).toHaveBeenCalledWith('free1'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
