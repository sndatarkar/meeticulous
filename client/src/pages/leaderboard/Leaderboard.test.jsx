import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const host = vi.hoisted(() => (i, name) => ({
  rank: i, name, username: `h${i}`, profile_image: null,
  profession: { slug: 'seo', label: 'Search engine optimisation consultant' }, city: { slug: 'pune', name: 'Pune' },
  karma: 1000 - i, lifetime: 1000, level: { level: 2, name: 'Rising' }, rating: 4.8, bookings: 10,
  badges: [{ name: 'Google connected', slug: 'google', image_url: '/b.svg' }, { name: 'Verified identity', slug: 'verified', image_url: '/v.svg' }],
}));
vi.mock('../../services/api', () => ({
  getLeaderboard: vi.fn().mockResolvedValue({ data: {
    period: '90d', profession: null, city: null, total: 5,
    hosts: [{ ...host(1, 'Asha'), verified: true, from_price: 1499 }, { ...host(2, 'Ravi'), from_price: 0 }, host(3, 'Meera'), { ...host(4, 'Kabir'), badges: [], from_price: null }, host(5, 'Nisha')],
    filters: { professions: [], cities: [] }, updated_at: '2026-12-11T06:00:00Z',
  } }),
  getMyLeaderboardRank: vi.fn(),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../../components/common/Seo', () => ({ default: () => null }));

import Leaderboard from './Leaderboard';

describe('Leaderboard page', () => {
  it('thin board: "Featured" heading; card badges are named icons, never buttons inside a link', async () => {
    const { container } = render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    expect(await screen.findByRole('heading', { level: 1, name: 'Featured professionals in India' })).toBeTruthy();
    expect(screen.getAllByRole('listitem', { name: 'Google connected' }).length).toBeGreaterThan(0);
    expect(container.querySelector('a button, a [role="button"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Kabir' }).getAttribute('href')).toBe('/h4');
  });

  it('tapping a podium card opens the profile sheet: full name, badge labels, View profile; Escape closes and restores focus', async () => {
    render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    const opener = await screen.findByRole('link', { name: 'Asha' });
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(within(dialog).getByRole('heading', { name: /^Asha/ })).toBeTruthy();
    expect(within(dialog).getByText('#1')).toBeTruthy();
    expect(within(dialog).getByText('Google connected')).toBeTruthy();
    expect(within(dialog).getByText('Verified identity')).toBeTruthy();
    expect(within(dialog).getByRole('link', { name: /View profile/ }).getAttribute('href')).toBe('/h1');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Close' }));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(opener);
  });

  it('podium cards show only photo, name, level and rank; the sheet still has profession, karma and badges', async () => {
    const { container } = render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    await screen.findByRole('link', { name: 'Asha' });
    const card = container.querySelector('.lb-pod--1');
    expect(card.querySelector('.lb-pod__avatar')).toBeTruthy();
    expect(card.querySelector('.lb-chip').textContent).toBe('Rising');
    expect(card.querySelector('.lb-pod__step').textContent).toBe('1');
    expect(card.textContent).not.toMatch(/Search engine|karma|999/);
    expect(card.querySelector('[aria-label="Badges"], .bdg-med')).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Asha' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Search engine optimisation consultant/)).toBeTruthy();
    expect(within(dialog).getByText('999')).toBeTruthy(); // karma
    expect(within(dialog).getByText('Google connected')).toBeTruthy();
  });

  it('list rows (#4 and below) are unchanged: profession (clamped, with title), level, badges and karma', async () => {
    const { container } = render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    await screen.findByRole('link', { name: 'Kabir' });
    const row = container.querySelector('.lb-row');
    const prof = row.querySelector('.lb-clamp2[title]');
    expect(prof.textContent).toBe('Search engine optimisation consultant');
    expect(prof.getAttribute('title')).toBe('Search engine optimisation consultant');
    expect(row.querySelector('.lb-chip').textContent).toBe('Rising');
    expect(row.textContent).toMatch(/996/);
    expect(container.querySelectorAll('.lb-row')[1].querySelector('[aria-label="Google connected"]')).toBeTruthy();
  });

  it('a host with no badges gets a sheet without a Badges section; the backdrop closes it', async () => {
    const { container } = render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('link', { name: 'Kabir' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByText('Badges')).toBeNull();
    fireEvent.mouseDown(container.ownerDocument.querySelector('.lb-sheet-backdrop'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('sheet: verified tick + "From ₹1,499"; a free host says "Free sessions available"; no price or tick when absent', async () => {
    render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('link', { name: 'Asha' }));
    let dialog = await screen.findByRole('dialog');
    expect(within(within(dialog).getByRole('heading', { level: 2 })).getByRole('img', { name: 'Verified' })).toBeTruthy();
    expect(within(dialog).getByText('From ₹1,499')).toBeTruthy();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('link', { name: 'Ravi' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Free sessions available')).toBeTruthy();
    expect(within(dialog).queryByRole('img', { name: 'Verified' })).toBeNull();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    fireEvent.click(screen.getByRole('link', { name: 'Kabir' }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByText(/^From ₹|Free sessions available/)).toBeNull();
    expect(within(dialog).queryByRole('img', { name: 'Verified' })).toBeNull();
  });

  it('podium cards carry no tick (it would wrap onto its own line under long names); the sheet does', async () => {
    const { container } = render(<MemoryRouter><Leaderboard /></MemoryRouter>);
    await screen.findByRole('link', { name: 'Asha' });
    expect(container.querySelector('.lb-podium [aria-label="Verified"]')).toBeNull();
  });
});
