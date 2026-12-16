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
import { MemoryRouter } from 'react-router-dom';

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
import { createSubscription, getPublicPlans } from '../services/api';
import UpgradePlan from '../pages/UpgradePlan';
import UpgradePlanV2 from '../pages/UpgradePlanV2';

// Annual prices so paid plans render a clickable CTA (annual is the default cadence).
const PLANS = [
  { id: '1', slug: 'free',    name: 'Starter',                sort_order: 1, annual_price: 0,    monthly_price: 0,      limits: { digital_products: 3 } },
  { id: '2', slug: 'creator', name: 'Pro (Partner)', sort_order: 2, annual_price: 1499, monthly_price: 229,    limits: { digital_products: -1 } },
  { id: '3', slug: 'premium', name: 'Pro',           sort_order: 3, annual_price: 3050, monthly_price: 338.13, limits: { digital_products: -1 } },
];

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
  test('a free host arriving with ?plan=premium gets the billing step opened and the intent cleared', async () => {
    sessionStorage.setItem('mt_plan_intent', 'premium');
    useAuth.mockReturnValue({ user: { plan: 'free' }, updateUser: vi.fn() });
    render(<MemoryRouter initialEntries={['/dashboard/upgrade?plan=premium']}><UpgradePlan /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText('Billing details')).toBeTruthy());
    expect(sessionStorage.getItem('mt_plan_intent')).toBeNull();
  });

  test('a host already on Pro is not pushed into checkout', async () => {
    useAuth.mockReturnValue({ user: { plan: 'premium' }, updateUser: vi.fn() });
    render(<MemoryRouter initialEntries={['/dashboard/upgrade?plan=premium']}><UpgradePlan /></MemoryRouter>);
    await waitFor(() => expect(screen.getAllByText('Current Plan').length).toBeGreaterThan(0));
    expect(screen.queryByText('Billing details')).toBeNull();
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
    render(<MemoryRouter initialEntries={[url]}><UpgradePlanV2 /></MemoryRouter>);
  };

  test('quotes the founding price checkout charges, leads with what was clicked, and has no Starter card', async () => {
    show({ plan: 'free', plan_expires_at: '2031-11-01T00:00:00Z' }, '/dashboard/upgrade?src=social');
    expect(await screen.findByRole('button', { name: /get pro for ₹899/i })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/15 social links/i);
    expect(screen.queryByText(/renews in \d+ days/i)).toBeNull();
    expect(screen.queryByText('Free plan')).toBeNull();
  });

  test('the billing step needs only the state, then sends the chosen plan to checkout', async () => {
    createSubscription.mockRejectedValue(new Error('stop here'));
    show({ plan: 'free', name: 'Riya' });
    fireEvent.click(await screen.findByRole('button', { name: /get pro for ₹899/i }));
    const pay = await screen.findByRole('button', { name: 'Pay ₹899' });
    expect(pay).toBeDisabled();
    fireEvent.change(screen.getByRole('combobox', { name: /state/i }), { target: { value: '27' } });
    expect(pay).toBeEnabled();
    fireEvent.click(pay);
    await waitFor(() => expect(createSubscription).toHaveBeenCalledWith(expect.objectContaining({
      plan: 'premium', cadence: 'annual', billing: expect.objectContaining({ state_code: '27', name: 'Riya' }),
    })));
  });

  test('gifted and paying hosts keep the billing view', async () => {
    show({ plan: 'premium' });
    expect(await screen.findByText('Plan & billing', { selector: 'h1' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /get pro for/i })).toBeNull();
  });
});
