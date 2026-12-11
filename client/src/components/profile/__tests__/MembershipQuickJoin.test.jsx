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
import { sendOtp, joinMembership, createMembershipSubscription } from '../../../services/api';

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

const signInThroughSheet = async () => {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Riya' } });
  fireEvent.change(screen.getByLabelText('WhatsApp number'), { target: { value: '9876543210' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send me a code' }));
  await waitFor(() => expect(sendOtp).toHaveBeenCalledWith({ phone: '9876543210', purpose: 'login' }));
  fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '123456' } });
};

describe('membership quick join', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = null;
    auth.loginWithOtp.mockResolvedValue({ id: 'u1', name: 'Riya', phone: '+919876543210' });
    window.Razorpay = vi.fn(function Rzp() { this.open = vi.fn(); });
  });

  test('a paid tier CTA goes to that tier\'s checkout, carrying the billing choice', async () => {
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Premium membership' })).getByRole('button', { name: 'Subscribe It' }));
    await waitFor(() => expect(where.pathname).toBe('/aastha/membership/premium/checkout'));
    expect(where.search).toBe('?billing=monthly');
    expect(screen.queryByText('login page')).toBeNull();
  });

  test('a yearly choice in the card travels to checkout', async () => {
    data.tiers[1].price_inr_yearly = 4990;
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Premium membership' })).getByRole('button', { name: /Yearly/ }));
    fireEvent.click(within(screen.getByRole('article', { name: 'Premium membership' })).getByRole('button', { name: 'Subscribe It' }));
    await waitFor(() => expect(where.search).toBe('?billing=yearly'));
    delete data.tiers[1].price_inr_yearly;
  });

  test('?join=Premium (guest) opens the sheet, signs in, then pays inline monthly', async () => {
    const { onReload } = renderAt('/aastha/membership?join=Premium');
    expect(await screen.findByRole('dialog', { name: 'Your details' })).toBeTruthy();

    await signInThroughSheet();
    await waitFor(() => expect(auth.loginWithOtp).toHaveBeenCalledWith('9876543210', '123456'));
    expect(auth.setMode).toHaveBeenCalledWith('traveling');

    fireEvent.click(await within(screen.getByRole('dialog')).findByRole('button', { name: 'Subscribe It' }));
    await waitFor(() => expect(createMembershipSubscription).toHaveBeenCalledWith('paid1', 'monthly'));
    expect(window.Razorpay).toHaveBeenCalledWith(expect.objectContaining({
      subscription_id: 'sub_1',
      prefill: expect.objectContaining({ name: 'Riya', contact: '+919876543210' }),
    }));
    await waitFor(() => expect(onReload).toHaveBeenCalled());
  });

  test('a free tier joins straight after the code, with no second tap', async () => {
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Subscriber membership' })).getByRole('button', { name: 'Subscribe It' }));
    await signInThroughSheet();
    await waitFor(() => expect(joinMembership).toHaveBeenCalledWith('free1'));
    expect(createMembershipSubscription).not.toHaveBeenCalled();
  });

  test('a wrong code clears the box and does not join', async () => {
    auth.loginWithOtp.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Invalid code' } } });
    renderAt('/aastha/membership?join=Premium');
    await screen.findByRole('dialog', { name: 'Your details' });
    await signInThroughSheet();
    await waitFor(() => expect(screen.getByLabelText('6-digit code').value).toBe(''));
    expect(createMembershipSubscription).not.toHaveBeenCalled();
  });

  test('?join=Premium from a locked Community post opens that tier once, then drops the param', async () => {
    renderAt('/aastha/membership?join=Premium');
    expect(await screen.findByRole('dialog', { name: 'Your details' })).toBeTruthy();
    await waitFor(() => expect(where.search).toBe(''));
  });

  test('a signed-in viewer skips the sheet and joins in one tap', async () => {
    auth.user = { id: 'u1', name: 'Riya' };
    renderAt();
    fireEvent.click(within(screen.getByRole('article', { name: 'Subscriber membership' })).getByRole('button', { name: 'Subscribe It' }));
    await waitFor(() => expect(joinMembership).toHaveBeenCalledWith('free1'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
