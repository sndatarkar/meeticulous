import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import SuperDashboard from '../SuperDashboard';
import { adminGetStats, adminOpsSummary, adminGetUsers, adminGetHistory } from '../../../services/api';

vi.mock('../AdminInsights', () => ({ default: () => null }));
vi.mock('../../../services/api', () => ({
  adminGetStats: vi.fn(),
  adminOpsSummary: vi.fn(),
  adminGetBookings: vi.fn(),
  adminGetUsers: vi.fn(),
  adminGetProviderPlanAnalytics: vi.fn(),
  adminGetProviderOverview: vi.fn(),
  adminGetRevenueTrend: vi.fn(),
  adminGetRevenueBreakdown: vi.fn(),
  adminGetHistory: vi.fn(),
}));

const stats = { revenue: 500, bookings: 42, vendors: 7, users: 90, services: 12 };
const attention = [
  { key: 'pending_payouts', label: 'Pending payouts', count: 3, to: '/admin/finance/payouts?status=pending', severity: 'warning' },
  { key: 'failed_emails', label: 'Failed emails', count: 2, to: '/admin/platform/communication?tab=logs&status=failed', severity: 'danger' },
  { key: 'pending_reviews', label: 'Reviews to moderate', count: 0, to: '/admin/support/reviews?status=flagged', severity: 'ok' },
];

const show = (path = '/super-dashboard') => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/super-dashboard" element={<SuperDashboard />} />
      <Route path="/super-dashboard/:view" element={<SuperDashboard />} />
      <Route path="*" element={<p>Elsewhere</p>} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  localStorage.clear();
  adminGetUsers.mockResolvedValue({ data: { users: [{ id: 'h1', name: 'Asha Rao', username: 'asha', is_verified: false }] } });
  adminGetHistory.mockResolvedValue({ data: { rows: [] } });
  adminGetStats.mockResolvedValue({ data: stats });
  adminOpsSummary.mockResolvedValue({ data: { attention, totalAttention: 5 } });
});

describe('SuperDashboard overview', () => {
  it('puts waiting items before the stats, linked to their queues', async () => {
    show();
    const region = await screen.findByRole('region', { name: 'Needs attention' });
    expect(within(region).getByRole('link', { name: /Pending payouts/ })).toHaveAttribute('href', attention[0].to);
    expect(within(region).getByRole('link', { name: /Failed emails/ })).toHaveAttribute('href', attention[1].to);
    expect(within(region).queryByText('Reviews to moderate')).toBeNull();
    const stat = screen.getByText('Platform Revenue');
    expect(region.compareDocumentPosition(stat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows real host rows, and says so when they fail to load', async () => {
    const { unmount } = show();
    expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
    unmount();
    adminGetUsers.mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findByText("Couldn't load hosts. Refresh the page to try again.")).toBeInTheDocument();
  });

  it('says all clear when nothing is waiting', async () => {
    adminOpsSummary.mockResolvedValue({ data: { attention: attention.map(a => ({ ...a, count: 0 })), totalAttention: 0 } });
    show();
    expect(await screen.findByText('All clear')).toBeInTheDocument();
  });

  it.each(['/super-dashboard', '/super-dashboard/pending'])('never claims nothing is pending when the summary fails (%s)', async (path) => {
    adminOpsSummary.mockRejectedValue(new Error('down'));
    show(path);
    expect(await screen.findByText("Couldn't load pending actions")).toBeInTheDocument();
    expect(screen.queryByText('All clear')).toBeNull();
    if (path === '/super-dashboard') {
      expect(screen.getByText('42')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Pending Actions: open/ }).parentElement.textContent).toContain('—');
    }
  });

  it('keeps the queue when only the stats fail, and shows no zeros', async () => {
    adminGetStats.mockRejectedValue(new Error('down'));
    adminGetHistory.mockRejectedValue(new Error('down'));
    show();
    expect(await screen.findByText("Couldn't load platform numbers. Refresh the page to try again.")).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Pending payouts/ })).toBeInTheDocument();
    expect(screen.queryByText('₹0')).toBeNull();
  });
});

describe('SuperDashboard pending tab', () => {
  it('still clears a badge for the day, without hiding the item on Overview', async () => {
    const { unmount } = show('/super-dashboard/pending');
    fireEvent.click(await screen.findByRole('link', { name: /Pending payouts/ }));
    unmount();

    const pending = show('/super-dashboard/pending');
    expect((await screen.findByRole('link', { name: /Pending payouts/ })).textContent).toContain('Cleared for today');
    pending.unmount();

    show();
    expect((await screen.findByRole('link', { name: /Pending payouts/ })).textContent).toContain('3');
  });
});
