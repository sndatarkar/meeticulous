import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

const getMyCard = vi.fn();
vi.mock('../../../services/communityApi', () => ({ getMyCard: (...a) => getMyCard(...a) }));

const getVendorBadges = vi.fn();
vi.mock('../../../services/api', () => ({ getVendorBadges: (...a) => getVendorBadges(...a) }));

import CommunityProfileRail from '../CommunityProfileRail';

const wrap = (user) => render(<MemoryRouter><CommunityProfileRail user={user} /></MemoryRouter>);

beforeEach(() => {
  getMyCard.mockReset();
  getVendorBadges.mockReset();
  getVendorBadges.mockResolvedValue({ data: { badges: [] } });
});

describe('CommunityProfileRail', () => {
  it('host card shows bookings / rating / services, Dashboard link, copy button, and badges', async () => {
    getMyCard.mockResolvedValue({ is_host: true, verified: true, username: 'aastha', member_since: 2024, bookings: 328, rating: 4.9, reviews: 42, services: 6 });
    getVendorBadges.mockResolvedValue({ data: { badges: [{ id: 'b1', name: 'Founding Host', description: 'Early host' }] } });
    wrap({ id: 'h1', name: 'Aastha', is_host: true });

    expect(await screen.findByText('328')).toBeTruthy();
    expect(screen.getByText('4.9')).toBeTruthy();
    expect(screen.getByText('6')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Dashboard' }).getAttribute('href')).toBe('/dashboard');
    expect(screen.getByRole('button', { name: /copy booking link/i })).toBeTruthy();
    expect(await screen.findByRole('button', { name: 'Founding Host' })).toBeTruthy();
  });

  it('a host with no reviews shows "New" rather than a lonely rating', async () => {
    getMyCard.mockResolvedValue({ is_host: true, bookings: 0, rating: null, reviews: 0, services: 1 });
    wrap({ id: 'h2', name: 'Dev', is_host: true });
    expect(await screen.findByText('New')).toBeTruthy();
  });

  it('a signed-in guest card shows the welcome line and Become a host', async () => {
    getMyCard.mockResolvedValue({ is_host: false });
    wrap({ id: 'g1', name: 'Riya', is_host: false });
    expect(await screen.findByText(/become a host/i)).toBeTruthy();
    expect(screen.getByText(/introduce yourself/i)).toBeTruthy();
  });

  it('a logged-out visitor sees the public Circle invitation and never calls getMyCard', () => {
    wrap(null);
    expect(screen.getByText(/join the meeticulous circle/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /log in/i }).getAttribute('href')).toBe('/login');
    expect(getMyCard).not.toHaveBeenCalled();
  });
});
