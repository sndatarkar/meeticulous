import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const host = vi.hoisted(() => (i, name) => ({
  rank: i, name, username: `h${i}`, profile_image: null,
  profession: { slug: 'seo', label: 'Search engine optimisation consultant' }, city: { slug: 'pune', name: 'Pune' },
  karma: 1000 - i, lifetime: 1000, level: { level: 2, name: 'Rising' }, rating: 4.8, bookings: 10,
  badges: [{ name: 'Google connected', slug: 'google', image_url: '/b.svg' }, { name: 'Verified identity', slug: 'verified', image_url: '/v.svg' }],
}));
vi.mock('../../services/api', () => ({
  getLeaderboard: vi.fn().mockResolvedValue({ data: {
    period: '90d', profession: null, city: null, total: 4,
    hosts: [host(1, 'Asha'), host(2, 'Ravi'), host(3, 'Meera'), host(4, 'Kabir')],
    filters: { professions: [], cities: [] }, updated_at: '2026-12-11T06:00:00Z',
  } }),
  getMyLeaderboardRank: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../../components/common/Seo', () => ({ default: () => null }));

import Leaderboard from './Leaderboard';

describe('Leaderboard page', () => {
  it('thin board: "Featured" heading; badges are named buttons that show their name on tap; no button inside a link', async () => {
    const { container } = render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1, name: 'Featured professionals in India' })).toBeTruthy();
    const badge = screen.getAllByRole('button', { name: 'Google connected' })[0];
    expect(badge.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(badge);
    expect(badge.getAttribute('aria-expanded')).toBe('true');
    expect(badge.nextElementSibling.className).toMatch(/is-open/);
    expect(badge.nextElementSibling.textContent).toBe('Google connected');
    expect(container.querySelector('a button, a [role="button"]')).toBeNull();
    // Every host still links to their profile.
    expect(screen.getByRole('link', { name: 'Kabir' }).getAttribute('href')).toBe('/h4');
  });
});
