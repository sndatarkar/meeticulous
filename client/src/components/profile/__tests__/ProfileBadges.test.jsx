import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../../../services/api', () => ({
  getHostProfile: vi.fn(),
  getHostReviews: vi.fn().mockResolvedValue({ data: { reviews: [], count: 0, avg: 0 } }),
  getHostProducts: vi.fn().mockResolvedValue({ data: [{ id: 'p1', title: 'Guide', slug: 'guide', price: 0 }] }),
  getHostCourses: vi.fn().mockResolvedValue({ data: [] }),
  getMembershipSpace: vi.fn().mockRejectedValue({ response: { status: 404 } }),
  getHostTestimonials: vi.fn().mockResolvedValue({ data: [] }),
  getVendorBadges: vi.fn(),
  getVendorBadgeDetail: vi.fn(),
  recordProfileView: vi.fn(),
}));

import { getHostProfile, getVendorBadges, getVendorBadgeDetail } from '../../../services/api';
import HostProfile from '../../../pages/HostProfile';

const BADGE = {
  id: 'b1', name: 'Rising Star', description: 'Ten bookings served.', image_url: '',
  is_bas_team: true, earned_at: '2026-11-04T06:00:00Z',
};

const renderBadges = () =>
  render(
    <MemoryRouter initialEntries={['/sndatarkar/badges']}>
      <Routes>
        <Route path="/:profileSlug/badges" element={<HostProfile tab="badges" />} />
        <Route path="/:profileSlug" element={<p>profile home</p>} />
      </Routes>
    </MemoryRouter>
  );

describe('Host badges page (/:username/badges)', () => {
  beforeEach(() => {
    getHostProfile.mockResolvedValue({
      data: { host: { id: 'v1', name: 'Shubham', username: 'sndatarkar', is_verified: true }, services: [] },
    });
    getVendorBadges.mockResolvedValue({ data: { badges: [BADGE] } });
    getVendorBadgeDetail.mockResolvedValue({ data: { ...BADGE, rank: 3 } });
  });

  it('shows the host card beside the badges, with Services as the active tab', async () => {
    renderBadges();
    expect(await screen.findByText('1 badge earned')).toBeTruthy();
    expect(getVendorBadges).toHaveBeenCalledWith('sndatarkar');
    expect(document.querySelector('.hp-desktop-aside')).toBeTruthy();
    expect((await screen.findByRole('tab', { name: 'Services' })).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tab', { name: 'Products' }).getAttribute('aria-selected')).toBe('false');
    expect(screen.getByText('Meeticulous Team')).toBeTruthy();
    expect(screen.queryByText(/\bBAS\b/)).toBeNull();
    await waitFor(() =>
      expect(document.querySelector('meta[name="robots"]').getAttribute('content')).toBe('noindex,follow'));
    expect(document.title).toBe('Shubham — Badges | Meeticulous');
  });

  it('the Services tab goes back to the profile', async () => {
    renderBadges();
    fireEvent.click(await screen.findByRole('tab', { name: 'Services' }));
    expect(await screen.findByText('profile home')).toBeTruthy();
  });

  it('opens the popup with earned date and rank, and returns focus on Escape', async () => {
    renderBadges();
    const card = (await screen.findByText('Meeticulous Team')).closest('button');
    card.focus();
    fireEvent.click(card);
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByText('Earned 4 November 2026 · Unlock rank #3')).toBeTruthy();
    expect(within(dialog).getByText('Ten bookings served.')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(card);
  });

  it('a host with no badges stays on the page', async () => {
    getVendorBadges.mockResolvedValue({ data: { badges: [] } });
    renderBadges();
    expect(await screen.findByText('No badges earned yet.')).toBeTruthy();
  });

  it('a failed badge load offers a retry, not an empty page', async () => {
    getVendorBadges.mockRejectedValue(new Error('network'));
    renderBadges();
    expect(await screen.findByText('Try again')).toBeTruthy();
    expect(screen.queryByText('No badges earned yet.')).toBeNull();
  });
});
