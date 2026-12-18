// Onboarding's plan step = the shared plan checkout (PlanCheckout, mode "onboarding",
// 2026-12-18). Pro yearly is picked first, Starter goes live free, and a paid plan only
// advances to /live once the server shows it active.
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi, test, expect, beforeEach, describe } from 'vitest';

vi.mock('../services/api', () => ({
  getPublicPlans: vi.fn(),
  getFoundingSpots: vi.fn(() => Promise.resolve({ data: { open: true, limit: 100, taken: 0, left: 100 } })),
  activateFreePlan: vi.fn(() => Promise.resolve({ data: {} })),
  advanceToLive: vi.fn(() => Promise.resolve({ data: {} })),
  createSubscription: vi.fn(() => Promise.resolve({ data: { key: 'k', subscription_id: 'sub_1' } })),
  syncSubscription: vi.fn(() => Promise.resolve({ data: {} })),
  getMe: vi.fn(),
  // useOnboardingGuard: stepCompleted=6 → no redirect
  getOnboardingStatus: vi.fn(() => Promise.resolve({ data: { stepCompleted: 6, isComplete: false, slug: 'test' } })),
}));
vi.mock('react-hot-toast', () => ({ default: Object.assign(() => {}, { success: () => {}, error: () => {} }) }));
// canvas-confetti needs a 2d context jsdom doesn't have.
vi.mock('../utils/celebration', () => ({ fireCelebration: vi.fn() }));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn(() => Promise.resolve(true)) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null, updateUser: vi.fn() }) }));
vi.mock('../services/analytics', () => ({ analytics: { track: vi.fn() }, EVENTS: {} }));

import { getPublicPlans, activateFreePlan, advanceToLive, createSubscription, syncSubscription, getMe } from '../services/api';
import PlansStep from '../pages/onboarding/PlansStep';

const PLANS = [
  { slug: 'free', name: 'Starter', monthly_price: 0, annual_price: 0, limits: {} },
  { slug: 'premium', name: 'Pro', monthly_price: 168.64, annual_price: 1016.1, limits: {} },
];
const BILL = { state_code: 'MH', state: 'Maharashtra', name: 'Test Host' };
const HOST = { name: 'Test Host', email: 'host@example.com', plan: 'free', google_calendar_connected: true, billing_details: BILL };

const renderStep = () => render(
  <MemoryRouter initialEntries={['/vendor-register/test/plan']}>
    <Routes>
      <Route path="/vendor-register/:slug/plan" element={<PlansStep />} />
      <Route path="/vendor-register/:slug/live" element={<div data-testid="live-page">live</div>} />
      <Route path="/vendor-register/:slug/calendar" element={<div data-testid="calendar-page">calendar</div>} />
    </Routes>
  </MemoryRouter>,
);

let rzp; // the options the page handed to Razorpay
beforeEach(() => {
  vi.clearAllMocks();
  getPublicPlans.mockResolvedValue({ data: PLANS });
  getMe.mockResolvedValue({ data: HOST });
  rzp = null;
  window.Razorpay = function RazorpayMock(opts) { rzp = opts; return { open: vi.fn() }; };
  // Desktop layout: the main button is a plain button (phones swipe to pay).
  window.matchMedia = vi.fn((q) => ({ matches: q.includes('min-width'), media: q, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  Object.defineProperty(window, 'location', { writable: true, value: { ...window.location, pathname: '/vendor-register/test/plan' } });
});

const payYearly = async () => {
  renderStep();
  await screen.findByRole('radio', { name: /pro yearly/i });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹899' }));
  await waitFor(() => expect(createSubscription).toHaveBeenCalled());
};

test('Pro yearly is picked first, shown per month to the paisa; Starter is the last option', async () => {
  renderStep();
  const yearly = await screen.findByRole('radio', { name: /pro yearly/i });
  expect(yearly).toHaveAttribute('aria-checked', 'true');
  expect(yearly.textContent).toMatch('₹74.92');
  const radios = screen.getAllByRole('radio').map((r) => r.textContent);
  expect(radios[radios.length - 1]).toMatch(/^Starter/);
});

test('Pro yearly opens an annual subscription with the saved billing details', async () => {
  await payYearly();
  expect(createSubscription).toHaveBeenCalledWith(expect.objectContaining({
    plan: 'premium', cadence: 'annual', billing: expect.objectContaining({ state_code: 'MH' }),
  }));
});

test('Pro monthly passes the monthly cadence', async () => {
  renderStep();
  fireEvent.click(await screen.findByRole('radio', { name: /pro monthly/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹199' }));
  await waitFor(() => expect(createSubscription).toHaveBeenCalledWith(expect.objectContaining({ cadence: 'monthly' })));
});

describe('Starter (go live free)', () => {
  test('calls activateFreePlan then navigates to /live, without advanceToLive', async () => {
    renderStep();
    fireEvent.click(await screen.findByRole('radio', { name: /starter/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Go live free' }));
    await waitFor(() => expect(screen.getByTestId('live-page')).toBeInTheDocument());
    expect(activateFreePlan).toHaveBeenCalled();
    expect(advanceToLive).not.toHaveBeenCalled();
  });

  test('goes to /calendar when the host has no working calendar', async () => {
    getMe.mockResolvedValue({ data: { ...HOST, google_calendar_connected: false } });
    renderStep();
    fireEvent.click(await screen.findByRole('radio', { name: /starter/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Go live free' }));
    await waitFor(() => expect(screen.getByTestId('calendar-page')).toBeInTheDocument());
  });
});

describe('after paying', () => {
  test('server shows Pro → advanceToLive, "You’re on Pro", then the live page', async () => {
    await payYearly();
    getMe.mockResolvedValue({ data: { ...HOST, plan: 'premium' } });
    await act(async () => { rzp.handler(); });
    expect(await screen.findByText(/You’re on Pro\./, {}, { timeout: 5000 })).toBeInTheDocument();
    expect(syncSubscription).toHaveBeenCalled();
    expect(advanceToLive).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'See my live page' }));
    await waitFor(() => expect(screen.getByTestId('live-page')).toBeInTheDocument());
  }, 10000);

  test('webhook lag (plan still free) → no advance, "Still confirming", never /live', async () => {
    await payYearly();
    await act(async () => { rzp.handler(); });
    expect(await screen.findByText('Still confirming your payment', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(advanceToLive).not.toHaveBeenCalled();
    expect(screen.queryByTestId('live-page')).toBeNull();
  }, 10000);

  test('a failed profile read after paying is not treated as success', async () => {
    await payYearly();
    getMe.mockRejectedValue(new Error('network'));
    await act(async () => { rzp.handler(); });
    expect(await screen.findByText('Still confirming your payment', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(advanceToLive).not.toHaveBeenCalled();
  }, 10000);

  test('closing Razorpay shows "Payment not finished"; paying again reuses the same subscription', async () => {
    await payYearly();
    act(() => rzp.modal.ondismiss());
    expect(await screen.findByText('Payment not finished')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Pay ₹899' }));
    await waitFor(() => expect(rzp).toBeTruthy());
    expect(createSubscription).toHaveBeenCalledTimes(1);
  });
});

describe('plans fail to load', () => {
  test('shows Try again + Go live free instead of a dead screen', async () => {
    getPublicPlans.mockResolvedValue({ data: [] });
    renderStep();
    expect(await screen.findByText(/Couldn’t load the plans/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(getPublicPlans).toHaveBeenCalledTimes(2));
  });

  test('Go live free works with no plans loaded', async () => {
    getPublicPlans.mockRejectedValue(new Error('down'));
    renderStep();
    fireEvent.click(await screen.findByRole('button', { name: 'Go live free' }));
    await waitFor(() => expect(activateFreePlan).toHaveBeenCalled());
  });
});
