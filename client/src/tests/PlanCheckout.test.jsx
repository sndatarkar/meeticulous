// The host plan checkout (dashboard mode) and its price lines. Display only: the server
// picks the plan row and the amount, but what the host reads must add up.
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi, test, expect, beforeEach, describe } from 'vitest';

vi.mock('../services/api', () => ({
  getPublicPlans: vi.fn(),
  getFoundingSpots: vi.fn(() => Promise.resolve({ data: { open: true, limit: 100, taken: 0, left: 100 } })),
  activateFreePlan: vi.fn(),
  advanceToLive: vi.fn(),
  createSubscription: vi.fn(() => Promise.resolve({ data: { key: 'k', subscription_id: 'sub_1' } })),
  syncSubscription: vi.fn(() => Promise.resolve({ data: {} })),
  getMe: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(() => {}, { success: () => {}, error: () => {} }) }));
vi.mock('../utils/celebration', () => ({ fireCelebration: vi.fn() }));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn(() => Promise.resolve(true)) }));
const updateUser = vi.fn();
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null, updateUser }) }));
vi.mock('../services/analytics', () => ({ analytics: { track: vi.fn() }, EVENTS: { UPGRADE_STARTED: 's', UPGRADE_COMPLETED: 'c' } }));

import { getPublicPlans, createSubscription, getMe, advanceToLive, syncSubscription } from '../services/api';
import { analytics } from '../services/analytics';
import PlanCheckout, { priceLines } from '../pages/upgrade/PlanCheckout';

const PRO = { slug: 'premium', name: 'Pro', monthly_price: 168.64, annual_price: 1016.1, limits: {} };

describe('priceLines', () => {
  test('founding yearly: base, discount and GST add up to ₹899', () => {
    const l = priceLines(PRO, 'annual', true);
    expect(l).toEqual({ base: 1016.1, discount: 254.24, gst: 137.14, total: 899 });
    expect(Math.round((l.base - l.discount + l.gst) * 100) / 100).toBe(899);
  });
  test('standard yearly once founding closes: ₹1,016.10 + ₹182.90 GST = ₹1,199', () => {
    expect(priceLines(PRO, 'annual', false)).toEqual({ base: 1016.1, discount: 0, gst: 182.9, total: 1199 });
  });
  test('monthly never gets the founding price: ₹168.64 + ₹30.36 GST = ₹199', () => {
    expect(priceLines(PRO, 'monthly', true)).toEqual({ base: 168.64, discount: 0, gst: 30.36, total: 199 });
  });
});

const show = (url = '/dashboard/upgrade/checkout?cadence=annual&src=commission') => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes>
      <Route path="/dashboard/upgrade/checkout" element={<PlanCheckout />} />
      <Route path="/dashboard" element={<div data-testid="dashboard" />} />
    </Routes>
  </MemoryRouter>,
);

let rzp;
beforeEach(() => {
  vi.clearAllMocks();
  getPublicPlans.mockResolvedValue({ data: [{ slug: 'free', monthly_price: 0, annual_price: 0 }, PRO] });
  getMe.mockResolvedValue({ data: { name: 'Riya', email: 'r@example.com', plan: 'free' } });
  rzp = null;
  window.Razorpay = function RazorpayMock(opts) { rzp = opts; return { open: vi.fn() }; };
  window.matchMedia = vi.fn((q) => ({ matches: q.includes('min-width'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

test('no Starter option in the dashboard; ?cadence=monthly picks monthly', async () => {
  show('/dashboard/upgrade/checkout?cadence=monthly');
  expect(await screen.findByRole('radio', { name: /pro monthly/i })).toHaveAttribute('aria-checked', 'true');
  expect(screen.queryByRole('radio', { name: /starter/i })).toBeNull();
});

test('every charge sits on its own line in the summary', async () => {
  show();
  await screen.findByRole('radio', { name: /pro yearly/i });
  expect(screen.getByText('₹1,016.10')).toBeInTheDocument();
  expect(screen.getByText('−₹254.24')).toBeInTheDocument();
  expect(screen.getByText('₹137.14')).toBeInTheDocument();
  expect(screen.getByText('Inclusive of all taxes')).toBeInTheDocument();
});

test('paying needs a state; invalid GSTIN or PAN stops it with an error under the field', async () => {
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹899' }));
  expect(await screen.findByText(/Pick your state/)).toBeInTheDocument();
  expect(createSubscription).not.toHaveBeenCalled();
});

test('a saved state is enough; GSTIN and PAN go to checkout and the funnel source is tracked', async () => {
  getMe.mockResolvedValue({ data: { name: 'Riya', plan: 'free', billing_details: { state: 'Maharashtra', state_code: 'MH' } } });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: /add gstin, pan or address/i }));
  fireEvent.change(screen.getByLabelText('PAN (optional)'), { target: { value: 'abcde1234' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pay ₹899' }));
  expect(await screen.findByText(/That PAN doesn’t look right/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('PAN (optional)'), { target: { value: 'abcde1234f' } });
  fireEvent.change(screen.getByLabelText('GSTIN (optional)'), { target: { value: '27abcde1234f1z5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Pay ₹899' }));
  await waitFor(() => expect(createSubscription).toHaveBeenCalledWith({
    plan: 'premium', cadence: 'annual',
    billing: expect.objectContaining({ state_code: 'MH', gstin: '27ABCDE1234F1Z5', pan: 'ABCDE1234F', name: 'Riya' }),
  }));
  expect(analytics.track).toHaveBeenCalledWith('s', { trigger: 'commission', cadence: 'annual', plan: 'premium' });
  expect(rzp.subscription_id).toBe('sub_1');
});

test('after paying, the dashboard never calls advanceToLive', async () => {
  getMe.mockResolvedValue({ data: { name: 'Riya', plan: 'free', billing_details: { state: 'Maharashtra', state_code: 'MH' } } });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹899' }));
  await waitFor(() => expect(rzp).toBeTruthy());
  getMe.mockResolvedValue({ data: { name: 'Riya', plan: 'premium' } });
  rzp.handler();
  expect(await screen.findByText(/You’re on Pro\./, {}, { timeout: 5000 })).toBeInTheDocument();
  expect(advanceToLive).not.toHaveBeenCalled();
  expect(analytics.track).toHaveBeenCalledWith('c', { trigger: 'commission', cadence: 'annual', plan: 'premium' });
}, 10000);

// Audit F6: the sync profile carries the EFFECTIVE plan and the raw billing_plan. A
// payment that has not switched Pro on yet (effective plan still free) is never "done".
test('a sync that still reads free waits; billing_plan reaches the session', async () => {
  getMe.mockResolvedValue({ data: { name: 'Riya', plan: 'free', billing_details: { state: 'Maharashtra', state_code: 'MH' } } });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹899' }));
  await waitFor(() => expect(rzp).toBeTruthy());
  syncSubscription.mockResolvedValue({ data: { profile: { plan: 'free', billing_plan: 'premium', plan_expires_at: '2020-01-01T00:00:00Z' } } });
  getMe.mockResolvedValue({ data: { name: 'Riya', plan: 'free', billing_plan: 'premium' } });
  rzp.handler();
  expect(await screen.findByText(/Still confirming your payment/, {}, { timeout: 5000 })).toBeInTheDocument();
  expect(screen.queryByText(/You’re on Pro\./)).toBeNull();
  expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({ plan: 'free', billing_plan: 'premium' }));
}, 10000);

test('once Pro is on, the whole fresh profile refreshes the session', async () => {
  getMe.mockResolvedValue({ data: { name: 'Riya', plan: 'free', billing_details: { state: 'Maharashtra', state_code: 'MH' } } });
  show();
  fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹899' }));
  await waitFor(() => expect(rzp).toBeTruthy());
  const fresh = { name: 'Riya', plan: 'premium', billing_plan: 'premium', subscription_status: 'active' };
  getMe.mockResolvedValue({ data: fresh });
  rzp.handler();
  expect(await screen.findByText(/You’re on Pro\./, {}, { timeout: 5000 })).toBeInTheDocument();
  expect(updateUser).toHaveBeenCalledWith(fresh);
}, 10000);
