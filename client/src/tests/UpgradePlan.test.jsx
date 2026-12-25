/**
 * tests/UpgradePlan.test.jsx
 * Vitest: plan-card CTAs are tier-aware. A higher tier than the current plan
 * reads "Upgrade to …", a lower tier reads "Downgrade to …", and the current
 * tier reads "Current Plan" / "Switch to <cadence>". Guards the regression
 * where a higher-tier user was offered a lower tier as an "Upgrade". The legacy
 * partner row (creator) is kept in the fixture precisely because it is the only
 * remaining way a host can sit BELOW the current plan and still see it listed.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getPublicPlans: vi.fn(),
  createSubscription: vi.fn(),
  syncSubscription: vi.fn(),
  cancelSubscription: vi.fn(),
  getFoundingSpots: vi.fn(() => Promise.resolve({ data: { open: true, limit: 100, taken: 0, left: 100 } })),
}));

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn(() => Promise.resolve(true)) }));
vi.mock('../components/common/BackButton', () => ({ default: () => <div>Back</div> }));

import { useAuth } from '../context/AuthContext';
import { getPublicPlans } from '../services/api';
import UpgradePlan from '../pages/UpgradePlan';
import UpgradePlanV2 from '../pages/UpgradePlanV2';

// Annual prices so paid plans render a clickable CTA (annual is the default cadence).
const PLANS = [
  { id: '1', slug: 'free',    name: 'Starter',                sort_order: 1, annual_price: 0,    monthly_price: 0,      limits: { digital_products: 3 } },
  { id: '2', slug: 'creator', name: 'Pro (Partner)', sort_order: 2, annual_price: 1499, monthly_price: 229,    limits: { digital_products: -1 } },
  { id: '3', slug: 'premium', name: 'Pro',           sort_order: 3, annual_price: 3050, monthly_price: 338.13, limits: { digital_products: -1 } },
];

// Paying moved to the shared checkout (2026-12-18): these pages only send hosts there.
const Checkout = () => { const l = useLocation(); return <div data-testid="checkout">{l.pathname + l.search}</div>; };
const withCheckout = (page) => (
  <Routes>
    <Route path="/dashboard/upgrade" element={page} />
    <Route path="/dashboard/upgrade/checkout" element={<Checkout />} />
  </Routes>
);

beforeEach(() => {
  vi.clearAllMocks();
  getPublicPlans.mockResolvedValue({ data: PLANS });
});

const renderFor = async (plan) => {
  useAuth.mockReturnValue({ user: { plan }, updateUser: vi.fn() });
  render(<MemoryRouter><UpgradePlan /></MemoryRouter>);
  // Wait for the plan CTAs themselves, not just any "Pro" text: the page chrome can
  // match /Pro/ before the plans load, which made this test race under load.
  await waitFor(() => expect(screen.getAllByRole('button', { name: /pro/i }).length).toBeGreaterThan(0));
};

describe('UpgradePlan — tier-aware CTAs', () => {
  test('a premium host sees the lower partner tier as a downgrade, not an upgrade', async () => {
    await renderFor('premium');
    expect(screen.getByRole('button', { name: /downgrade to pro \(partner\)/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /upgrade to pro \(partner\)/i })).toBeNull();
  });

  test('a premium host sees its own tier as the current plan', async () => {
    await renderFor('premium');
    expect(screen.getAllByText('Current Plan').length).toBeGreaterThan(0);
  });

  test('a free host sees every paid tier as an upgrade', async () => {
    await renderFor('free');
    expect(screen.getByRole('button', { name: /upgrade to pro \(partner\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /upgrade to pro$/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /downgrade/i })).toBeNull();
  });

  test('legacy "explorer" alias is treated as the free starter tier (all paid plans are upgrades)', async () => {
    await renderFor('explorer');
    expect(screen.getByRole('button', { name: /upgrade to pro \(partner\)/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /upgrade to pro$/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /downgrade/i })).toBeNull();
  });
});

describe('UpgradePlan — ?plan= preselect from a public Go Pro CTA', () => {
  test('a free host arriving with ?plan=premium is sent to checkout and the intent cleared', async () => {
    sessionStorage.setItem('mt_plan_intent', 'premium');
    useAuth.mockReturnValue({ user: { plan: 'free' }, updateUser: vi.fn() });
    render(<MemoryRouter initialEntries={['/dashboard/upgrade?plan=premium']}>{withCheckout(<UpgradePlan />)}</MemoryRouter>);
    expect((await screen.findByTestId('checkout')).textContent).toBe('/dashboard/upgrade/checkout?cadence=annual&src=direct');
    expect(sessionStorage.getItem('mt_plan_intent')).toBeNull();
  });

  test('a host already on Pro is not pushed into checkout', async () => {
    useAuth.mockReturnValue({ user: { plan: 'premium' }, updateUser: vi.fn() });
    render(<MemoryRouter initialEntries={['/dashboard/upgrade?plan=premium']}>{withCheckout(<UpgradePlan />)}</MemoryRouter>);
    await waitFor(() => expect(screen.getAllByText('Current Plan').length).toBeGreaterThan(0));
    expect(screen.queryByTestId('checkout')).toBeNull();
  });
});

describe('UpgradePlanV2 — the offer a Starter host sees', () => {
  const LIVE = [
    { slug: 'free', name: 'Starter', sort_order: 1, annual_price: 0, monthly_price: 0, limits: {} },
    { slug: 'premium', name: 'Pro', sort_order: 2, annual_price: 1016.1, monthly_price: 168.64, limits: {} },
  ];
  const show = (user, url = '/dashboard/upgrade') => {
    getPublicPlans.mockResolvedValue({ data: LIVE });
    useAuth.mockReturnValue({ user, updateUser: vi.fn() });
    render(<MemoryRouter initialEntries={[url]}>{withCheckout(<UpgradePlanV2 />)}</MemoryRouter>);
  };

  test('quotes the founding price checkout charges, leads with what was clicked, and has no Starter card', async () => {
    show({ plan: 'free', plan_expires_at: '2031-11-01T00:00:00Z' }, '/dashboard/upgrade?src=theme');
    expect(await screen.findByRole('button', { name: /get pro for ₹899/i })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/18 colours/i);
    expect(screen.queryByText(/renews in \d+ days/i)).toBeNull();
    expect(screen.queryByText('Free plan')).toBeNull();
  });

  test('Get Pro opens the checkout with the chosen cadence and the funnel source', async () => {
    show({ plan: 'free', name: 'Riya' }, '/dashboard/upgrade?src=social');
    fireEvent.click(await screen.findByRole('button', { name: 'Monthly' }));
    fireEvent.click(await screen.findByRole('button', { name: /get pro for ₹199/i }));
    expect((await screen.findByTestId('checkout')).textContent).toBe('/dashboard/upgrade/checkout?cadence=monthly&src=social');
  });

  test('gifted and paying hosts keep the billing view', async () => {
    show({ plan: 'premium' });
    expect(await screen.findByText('Plan & billing', { selector: 'h1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /get pro for/i })).toBeNull();
  });

  // Audit F6: an expired Pro is Starter to the app (plan: free) but billing_plan still
  // says premium. They get the offer, worded as a renewal, never a dead "Your plan" card.
  test('a lapsed Pro gets the Starter offer with a Renew Pro button', async () => {
    show({ plan: 'free', billing_plan: 'premium', plan_expires_at: '2020-01-01T00:00:00Z' });
    fireEvent.click(await screen.findByRole('button', { name: /renew pro for ₹899/i }));
    expect((await screen.findByTestId('checkout')).textContent).toBe('/dashboard/upgrade/checkout?cadence=annual&src=direct');
    expect(screen.queryByText('Your plan', { selector: 'div' })).toBeNull();
  });

  // Renewal day: plan_expires_at = the period end, so `plan` reads free until the charge
  // webhook lands. An active mandate is about to renew: keep the billing view, never
  // offer "Renew Pro" (a second payment).
  test('an active mandate in the renewal window keeps the billing view', async () => {
    show({ plan: 'free', billing_plan: 'premium', has_payment_mandate: true, subscription_status: 'active', plan_expires_at: '2020-01-01T00:00:00Z' });
    expect(await screen.findByText('Plan & billing', { selector: 'h1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /renew pro/i })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Cancel auto-renew' }).length).toBeGreaterThan(0);
  });

  test('a host who was never on Pro still reads Get Pro', async () => {
    show({ plan: 'free', billing_plan: 'free' });
    expect(await screen.findByRole('button', { name: /get pro for ₹899/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /renew pro/i })).toBeNull();
  });
});

// Audit F21 + section G: the billing sheet and the cancel dialog tell the truth.
describe('UpgradePlan — billing facts', () => {
  const ROWS = [
    { slug: 'free', name: 'Starter', sort_order: 1, annual_price: 0, monthly_price: 0, commission_rates: { appointments: 9 }, limits: { crm: 50 } },
    { slug: 'premium', name: 'Pro', sort_order: 2, annual_price: 1016.1, monthly_price: 168.64, commission_rates: { appointments: 0 }, limits: { crm: -1 } },
  ];
  const payer = (over = {}) => ({
    plan: 'premium', billing_plan: 'premium', has_payment_mandate: true, subscription_status: 'active',
    billing_cadence: 'annual', plan_expires_at: '2031-03-01T00:00:00Z', ...over,
  });
  const show = (user) => {
    getPublicPlans.mockResolvedValue({ data: ROWS });
    useAuth.mockReturnValue({ user, updateUser: vi.fn() });
    render(<MemoryRouter><UpgradePlan embedded /></MemoryRouter>);
  };

  test('a founding member renews at the founding price, not Pro', async () => {
    show(payer({ plan: 'premium_founding', billing_plan: 'premium_founding' }));
    fireEvent.click(await screen.findByRole('button', { name: 'View details' }));
    expect(await screen.findByText(/₹761\.86 \+ ₹137\.13 GST/)).toBeTruthy();
  });

  test('a Pro host renews at the Pro row price', async () => {
    show(payer());
    fireEvent.click(await screen.findByRole('button', { name: 'View details' }));
    expect(await screen.findByText(/₹1,016\.1 \+ ₹182\.9 GST/)).toBeTruthy();
    expect(screen.queryByText(/Upgrade to a higher plan/)).toBeNull();
  });

  test('the cancel dialog says what Starter changes, from the free row', async () => {
    show(payer());
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel auto-renew' }));
    expect(await screen.findByText(/you move to Starter: 9% on appointments \(payment charge and tax included\), 50 most recent clients, phone numbers masked/)).toBeTruthy();
  });
});

// F5 (renewal grace): plan_expires_at runs 3 days past the cycle end. The page
// shows the cycle end (current_period_end) as the renewal date, and a host inside
// the grace (cycle ended, Razorpay still retrying) is not told they have expired.
describe('UpgradePlan — renewal date vs the 3-day grace', () => {
  const DAY = 86400000;
  const at = (days) => new Date(Date.now() + days * DAY - 60000).toISOString();
  const showFor = async (user) => {
    useAuth.mockReturnValue({ user: { plan: 'premium', billing_cadence: 'monthly', ...user }, updateUser: vi.fn() });
    render(<MemoryRouter><UpgradePlan /></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByRole('button', { name: /pro/i }).length).toBeGreaterThan(0));
  };

  test('renews on the cycle end, not the grace end', async () => {
    await showFor({ current_period_end: at(10), plan_expires_at: at(13) });
    expect(screen.getByText(/renews in 10 days/i)).toBeTruthy();
  });

  test('inside the grace the plan is not shown as expired', async () => {
    await showFor({ current_period_end: at(-1), plan_expires_at: at(2) });
    expect(screen.queryByText(/expired/i)).toBeNull();
  });
});
