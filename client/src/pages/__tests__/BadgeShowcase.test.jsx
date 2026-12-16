import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../../services/api', () => ({ getVendorBadges: vi.fn(), getVendorBadgeDetail: vi.fn() }));
vi.mock('../../components/common/Seo', () => ({ default: () => null }));

import { getVendorBadges } from '../../services/api';
import BadgeShowcase from '../BadgeShowcase';

// Regression: the page read `username` from useParams, but App.jsx mounts it at
// /:profileSlug/badges, so every showcase fetched /vendors/undefined/badges → 404.
describe('BadgeShowcase', () => {
  it('fetches badges for the slug in the URL (same param name as App.jsx)', async () => {
    getVendorBadges.mockResolvedValue({
      data: { vendor: { name: 'Shubham', username: 'sndatarkar' }, badges: [], total: 0 },
    });
    render(
      <MemoryRouter initialEntries={['/sndatarkar/badges']}>
        <Routes>
          <Route path="/:profileSlug/badges" element={<BadgeShowcase />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Shubham')).toBeTruthy();
    expect(getVendorBadges).toHaveBeenCalledWith('sndatarkar');
  });

  it('labels team badges Meeticulous Team, never the old BAS name', async () => {
    getVendorBadges.mockResolvedValue({
      data: { vendor: { name: 'Shubham', username: 'sndatarkar' }, total: 1, badges: [{ id: 'b1', name: 'Rising Star', image_url: '', is_bas_team: true }] },
    });
    render(
      <MemoryRouter initialEntries={['/sndatarkar/badges']}>
        <Routes>
          <Route path="/:profileSlug/badges" element={<BadgeShowcase />} />
        </Routes>
      </MemoryRouter>
    );
    expect(await screen.findByText('Meeticulous Team')).toBeTruthy();
    expect(screen.queryByText(/\bBAS\b/)).toBeNull();
  });
});
