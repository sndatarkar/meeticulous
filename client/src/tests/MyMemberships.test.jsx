// /user/memberships: the member sees where they really stand and can fix it alone.
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Riya' } }) }));
vi.mock('../services/api', () => ({
  getMySubscriptions: vi.fn(), cancelMembership: vi.fn(), renewMembershipMandate: vi.fn(), syncMembershipSubscription: vi.fn(),
  joinMembership: vi.fn(), createMembershipSubscription: vi.fn(),
}));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
import toast from 'react-hot-toast';
import { getMySubscriptions, cancelMembership, renewMembershipMandate, syncMembershipSubscription } from '../services/api';
import MyMemberships from '../pages/MyMemberships';

const sub = (o) => ({ id: 's1', host_id: 'h1', status: 'active', paid: true, billing_cadence: 'monthly', cancel_at_period_end: false, scheduled_change: null, current_period_end: '2027-01-20T00:00:00Z', host: { name: 'Shubham', username: 'snd' }, tier: { name: 'Pro', type: 'paid', price_inr: 499, price_inr_yearly: 4990 }, ...o });
const show = async (o) => { getMySubscriptions.mockResolvedValue({ data: { subscriptions: [sub(o)] } }); render(<MemoryRouter><MyMemberships /></MemoryRouter>); await screen.findByText('Shubham'); };
let rzp;
beforeEach(() => { vi.clearAllMocks(); rzp = null; window.Razorpay = vi.fn(function R(o) { rzp = o; this.open = vi.fn(); }); });

test('active: price and renewal date', async () => {
  await show();
  expect(screen.getByText(/₹499\/mo/)).toBeTruthy();
  expect(screen.getByText(/Renews 20 Jan 2027/)).toBeTruthy();
});
test('yearly members see the yearly price', async () => {
  await show({ billing_cadence: 'annual' });
  expect(screen.getByText(/₹4,990\/yr/)).toBeTruthy();
});
test('cancelled: says when it ends, offers to keep it or end it now, and no second cancel', async () => {
  await show({ cancel_at_period_end: true });
  expect(screen.getByText(/Ends 20 Jan 2027/)).toBeTruthy();
  expect(screen.queryByText(/Renews/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Keep membership' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'End now' }));
  expect(await screen.findByText(/no automatic refund/i)).toBeTruthy();
  cancelMembership.mockResolvedValue({ data: { ok: true, ended: true } });
  fireEvent.click(screen.getByRole('button', { name: 'End membership now' }));
  await waitFor(() => expect(cancelMembership).toHaveBeenCalledWith('h1', { now: true }));
});
test('a scheduled change is shown', async () => {
  await show({ scheduled_change: { tier_name: 'Insider', billing_cadence: 'monthly' } });
  expect(screen.getByText(/Moves to Insider on 20 Jan 2027/)).toBeTruthy();
});
test('keeping it: approve a new AutoPay, then it is confirmed', async () => {
  await show({ cancel_at_period_end: true });
  renewMembershipMandate.mockResolvedValue({ data: { key: 'k', subscription_id: 'sub_9', change: 'period_end' } });
  syncMembershipSubscription.mockResolvedValue({ data: { pending: false, change: 'period_end' } });
  fireEvent.click(screen.getByRole('button', { name: 'Keep membership' }));
  await waitFor(() => expect(rzp?.subscription_id).toBe('sub_9'));
  await rzp.handler({});
  await waitFor(() => expect(toast.success).toHaveBeenCalled());
});
test('failed payment: one clear way to fix it', async () => {
  await show({ status: 'past_due' });
  expect(screen.getByRole('button', { name: 'Pay now' })).toBeTruthy();
});
