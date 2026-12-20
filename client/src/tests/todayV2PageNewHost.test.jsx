import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({ bookings: [] }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { username: 'riya', plan: 'starter' } }) }));
vi.mock('../services/api', () => {
  const ok = (data) => () => Promise.resolve({ data });
  return {
    getPayoutBalance: ok({ available: 0 }), getHostBookings: () => Promise.resolve({ data: h.bookings }),
    getMyProfileViews: ok({ views: 0 }), getMyKyc: ok(null), getMyServices: ok([{ id: 1 }]),
    getAvailability: ok({}), getPublicPlans: ok([]), markLinkShared: ok({}), getOnboardingStatus: () => Promise.resolve({ data: { goal: 'paid_upfront', primaryCategory: 'life-coach' } }),
  };
});
import TodayV2 from '../pages/TodayV2';

// jsdom has no layout/scroll APIs; the ScrollStrip calls scrollTo on mount.
Element.prototype.scrollTo = () => {};
const renderPage = () => render(<MemoryRouter><TodayV2 /></MemoryRouter>);

describe('TodayV2 numbers for new hosts', () => {
  it('zero bookings + zero views: "Your numbers" card, no tiles', async () => {
    h.bookings = [];
    renderPage();
    expect(await screen.findByText('Your numbers')).toBeTruthy();
    expect(screen.queryByText('Ready to withdraw')).toBeNull();
    expect(screen.queryByText('Recent bookings')).toBeNull();
  });
  it('new host sees the goal tip; hidden once a booking exists', async () => {
    h.bookings = [];
    const { unmount } = renderPage();
    expect(await screen.findByText('Verify payouts so paid bookings reach your bank.')).toBeTruthy();
    expect(screen.getByText('For coaches')).toBeTruthy();
    unmount();
    h.bookings = [{ id: 'b1', scheduled_at: new Date(Date.now() - 864e5).toISOString(), status: 'completed', payment_status: 'paid', customer_total: 500, guest_name: 'A', services: { title: 'T', duration: 30 } }];
    renderPage();
    await screen.findByText('This month');
    expect(screen.queryByText('Verify payouts so paid bookings reach your bank.')).toBeNull();
  });
  it('with a booking: week panel and tiles render', async () => {
    h.bookings = [{ id: 'b1', scheduled_at: new Date(Date.now() - 864e5).toISOString(), status: 'completed', payment_status: 'paid', customer_total: 500, guest_name: 'A', services: { title: 'T', duration: 30 } }];
    renderPage();
    expect(await screen.findByText('This month')).toBeTruthy();
    expect(screen.queryByText('Your numbers')).toBeNull();
    expect(screen.getByText('Recent bookings')).toBeTruthy();
  });
});
