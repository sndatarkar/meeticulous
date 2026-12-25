/**
 * tests/MembershipCheckout.test.jsx
 * Membership checkout on the shared frame: details → code → Razorpay opens by itself
 * (paid) or the join runs (free) → crew → "You're in". jsdom has no media queries,
 * so this is the phone layout: the pay button is the swipe (keyboard/AT click works).
 */
import { render, screen, waitFor, fireEvent, configure } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const auth = { user: null, loginWithOtp: vi.fn(), setMode: vi.fn(), logout: vi.fn() };
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../services/api', () => ({
  sendOtp: vi.fn(),
  updateMe: vi.fn().mockResolvedValue({}),
  joinMembership: vi.fn().mockResolvedValue({ data: {} }),
  createMembershipSubscription: vi.fn(),
  syncMembershipSubscription: vi.fn(),
  renewMembershipMandate: vi.fn(),
}));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));

import { sendOtp, joinMembership, createMembershipSubscription, syncMembershipSubscription } from '../services/api';
import MembershipCheckout from '../components/profile/MembershipCheckout';

// The green boxes hold the page for OTP_GOOD_MS before it moves on.
configure({ asyncUtilTimeout: 3000 });

const HOST = { name: 'Shubham Datarkar', username: 'sndatarkar', profile_image: '', theme_color: '#960D32' };
const FREE = { id: 'free1', name: 'Friends', type: 'free', price_inr: null, perks: ['Weekly notes'], position: 0 };
const PREMIUM = { id: 'paid1', name: 'Premium', type: 'paid', price_inr: 499, price_inr_yearly: 4990, perks: ['Private posts', 'Monthly Q&A'], position: 1 };
const FOUNDING = { id: 'paid2', name: 'Founding', type: 'paid', price_inr: 1499, perks: [], position: 2 };
const data = (viewer = null) => ({ program: { name: 'Inner Loop', pass_family: 'groovy' }, tiers: [FREE, PREMIUM, FOUNDING], posts: [], member_count: 3, viewer_membership: viewer });

const renderCheckout = ({ tier = PREMIUM, slug = 'premium', viewer = null, url, onReload } = {}) => {
  const reload = onReload || vi.fn().mockResolvedValue();
  const utils = render(
    <MemoryRouter initialEntries={[url || `/sndatarkar/membership/${slug}/checkout?billing=monthly`]}>
      <Routes>
        <Route path="/:u/membership/:t/checkout" element={<MembershipCheckout host={HOST} data={data(viewer)} tier={tier} tierSlug={slug} onReload={reload} />} />
      </Routes>
    </MemoryRouter>,
  );
  return { ...utils, reload };
};

const fillDetails = () => {
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Riya Sharma' } });
  fireEvent.change(screen.getByLabelText('Mobile number'), { target: { value: '9876543210' } });
};

let rzp;
beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  auth.loginWithOtp.mockResolvedValue({ id: 'u1', name: 'Riya Sharma', phone: '+919876543210' });
  sendOtp.mockResolvedValue({ data: { channels: { whatsapp: true } } });
  createMembershipSubscription.mockResolvedValue({ data: { key: 'k', subscription_id: 'sub_1', cadence: 'monthly' } });
  syncMembershipSubscription.mockResolvedValue({ data: { pending: false } });
  rzp = null;
  window.Razorpay = vi.fn(function Rzp(o) { rzp = o; this.open = vi.fn(); });
});

describe('membership checkout', () => {
  test('summary is the full price breakdown; the guest name lands on the pass', () => {
    renderCheckout();
    expect(screen.getByText('Step 1 of 2')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show summary, total ₹499/ })); // the phone's price button
    expect(screen.getByText('Premium, monthly')).toBeTruthy();
    expect(screen.getByText('Platform Fee')).toBeTruthy();
    expect(screen.getByText('Inclusive of all taxes')).toBeTruthy();
    expect(screen.getByText('Your name here')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Riya Sharma' } });
    expect(screen.getAllByText('Riya Sharma').length).toBeGreaterThan(0);
  });

  test('missing details: errors under the fields, focus moves to the first one', async () => {
    renderCheckout();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    expect(await screen.findByText('Enter your name')).toBeTruthy();
    expect(screen.getByText('Enter your mobile number')).toBeTruthy();
    expect(document.activeElement.id).toBe('mb-name');
    expect(sendOtp).not.toHaveBeenCalled();
  });

  test('paid guest: the code opens Razorpay by itself with the chosen cycle; closing it shows "Payment not finished"', async () => {
    renderCheckout();
    fireEvent.click(screen.getByRole('radio', { name: /Yearly/ }));
    fillDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await waitFor(() => expect(sendOtp).toHaveBeenCalledWith({ phone: '9876543210', purpose: 'login' }));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '123456' } });
    await waitFor(() => expect(createMembershipSubscription).toHaveBeenCalledWith('paid1', 'yearly'));
    expect(auth.setMode).toHaveBeenCalledWith('traveling');
    expect(window.Razorpay).toHaveBeenCalledWith(expect.objectContaining({ subscription_id: 'sub_1' }));
    rzp.modal.ondismiss();
    expect(await screen.findByText('Payment not finished')).toBeTruthy();
  });

  test('paid: after the payment the success screen stays, even when the reload shows the tier as held', async () => {
    auth.user = { id: 'u1', name: 'Riya Sharma', phone: '+919876543210' };
    let held = false;
    const { rerender } = renderCheckout({ onReload: vi.fn(async () => { held = true; }) });
    fireEvent.click(screen.getByRole('button', { name: /Swipe to pay/ }));
    await waitFor(() => expect(rzp).toBeTruthy());
    await rzp.handler({ razorpay_payment_id: 'pay_1' });
    expect(syncMembershipSubscription).toHaveBeenCalledWith('sub_1');
    expect(await screen.findByText('Setting up your membership')).toBeTruthy();
    expect(held).toBe(true);
    rerender(
      <MemoryRouter initialEntries={['/sndatarkar/membership/premium/checkout']}>
        <Routes>
          <Route path="/:u/membership/:t/checkout" element={<MembershipCheckout host={HOST} data={data({ tier_id: 'paid1', status: 'active' })} tier={PREMIUM} tierSlug="premium" onReload={vi.fn()} />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText(/You.re in\./, {}, { timeout: 5000 })).toBeTruthy();
    expect(screen.queryByText(/Cancel .* first/)).toBeNull();
  }, 10000);

  test('free guest: the code joins at once, no Razorpay', async () => {
    renderCheckout({ tier: FREE, slug: 'friends' });
    fireEvent.click(screen.getByRole('button', { name: /Show summary, total Free/ }));
    expect(screen.queryByText('Platform Fee')).toBeNull();
    fillDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '123456' } });
    await waitFor(() => expect(joinMembership).toHaveBeenCalledWith('free1'));
    expect(createMembershipSubscription).not.toHaveBeenCalled();
    expect(window.Razorpay).not.toHaveBeenCalled();
  });

  test('a wrong code clears the slots and charges nothing', async () => {
    auth.loginWithOtp.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Invalid code' } } });
    renderCheckout();
    fillDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '123456' } });
    await waitFor(() => expect(document.querySelector('.otp-slots').className).toContain('is-bad'));
    await waitFor(() => expect(screen.getByLabelText('6-digit code').value).toBe(''));
    expect(document.querySelector('.otp-slots').className).not.toMatch(/is-/);
    expect(screen.getByRole('alert').textContent).toBe('Invalid code'); // under the boxes, kept after they clear
    expect(createMembershipSubscription).not.toHaveBeenCalled();
  });

  test('a right code turns the boxes green, holds the screen still, then the payment opens', async () => {
    auth.loginWithOtp.mockImplementation(async () => { auth.user = { id: 'u1', name: 'Riya Sharma' }; return auth.user; });
    renderCheckout();
    fillDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '123456' } });
    await waitFor(() => expect(document.querySelector('.otp-slots').className).toContain('is-good'));
    expect(screen.getByText('Step 2 of 2')).toBeTruthy();
    expect(createMembershipSubscription).not.toHaveBeenCalled();
    await waitFor(() => expect(rzp).toBeTruthy());
  });

  test('the message is on the page before the page scrolls to it', () => {
    renderCheckout();
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Riya' } });
    const phone = screen.getByLabelText('Mobile number');
    let shown;
    phone.scrollIntoView = () => { shown = screen.queryByText('Enter your mobile number'); };
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    expect(shown).toBeTruthy();
  });

  test('takes a number only if login would', async () => {
    renderCheckout();
    fillDetails();
    const phone = screen.getByLabelText('Mobile number');
    for (const v of ['5876543210', '1234567890', '98765432101']) {
      fireEvent.change(phone, { target: { value: v } });
      fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
      expect(await screen.findByText('Enter a 10-digit mobile number that starts with 6, 7, 8 or 9.')).toBeTruthy();
    }
    expect(sendOtp).not.toHaveBeenCalled();
    fireEvent.change(phone, { target: { value: '98765 43210' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await waitFor(() => expect(sendOtp).toHaveBeenCalledTimes(1));
  });

  const end = () => new Date(Date.now() + 18 * 86400000 - 60000).toISOString();
  const signedIn = () => { auth.user = { id: 'u1', name: 'Riya Sharma' }; };
  const upgrade = (o) => ({ data: { change: 'upgrade', upgrade: true, key: 'k', subscription_id: 'sub_up', due_now_inr: 600, ...o } });

  test('upgrade: only the difference for the days left, in one approval', async () => {
    signedIn();
    createMembershipSubscription.mockResolvedValue(upgrade());
    renderCheckout({ tier: FOUNDING, slug: 'founding', viewer: { tier_id: 'paid1', status: 'active', billing_cadence: 'monthly', current_period_end: end() } });
    expect(screen.getByText('Move up to Founding')).toBeTruthy();
    expect(screen.getAllByText('₹600').length).toBeGreaterThan(0); // (1499 - 499) x 18/30
    fireEvent.click(screen.getByRole('button', { name: /Swipe to pay/ }));
    await waitFor(() => expect(rzp?.subscription_id).toBe('sub_up'));
    expect(rzp.order_id).toBeUndefined();
  });

  test('upgrade: a different server quote stops for a look', async () => {
    signedIn();
    createMembershipSubscription.mockResolvedValue(upgrade({ due_now_inr: 566.67 }));
    renderCheckout({ tier: FOUNDING, slug: 'founding', viewer: { tier_id: 'paid1', status: 'active', billing_cadence: 'monthly', current_period_end: end() } });
    fireEvent.click(screen.getByRole('button', { name: /Swipe to pay/ }));
    expect(await screen.findByText('Check the new total')).toBeTruthy();
    expect(window.Razorpay).not.toHaveBeenCalled();
  });

  test('moving down: nothing today, and the date it happens', async () => {
    signedIn();
    createMembershipSubscription.mockResolvedValue({ data: { change: 'period_end', upgrade: false, key: 'k', subscription_id: 'sub_dn', due_now_inr: 0 } });
    syncMembershipSubscription.mockResolvedValue({ data: { pending: false, change: 'period_end' } });
    renderCheckout({ viewer: { tier_id: 'paid2', status: 'active', billing_cadence: 'monthly', current_period_end: end() } });
    expect(screen.getByText('Move to Premium')).toBeTruthy();
    expect(screen.getAllByText('₹0').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Approve AutoPay|Swipe/ }));
    await waitFor(() => expect(rzp?.subscription_id).toBe('sub_dn'));
    await rzp.handler({});
    expect(await screen.findByText('Change booked.')).toBeTruthy();
    expect(screen.queryByText(/You.re in\./)).toBeNull(); // they are still on the old tier
  });

  test('paid, but the bank has not confirmed: says so, and does not claim they are in', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 500 });
    signedIn();
    syncMembershipSubscription.mockResolvedValue({ data: { pending: true } });
    renderCheckout();
    fireEvent.click(screen.getByRole('button', { name: /Swipe to pay/ }));
    await waitFor(() => expect(rzp).toBeTruthy());
    const done = rzp.handler({});
    await vi.advanceTimersByTimeAsync(30000);
    await done;
    vi.useRealTimers();
    expect(await screen.findByText('Confirming your payment')).toBeTruthy();
    expect(screen.queryByText(/You.re in\./)).toBeNull();
  }, 15000);
});
