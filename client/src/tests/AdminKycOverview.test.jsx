import { render, screen } from '@testing-library/react';
import { vi, test, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminKycOverview from '../pages/admin/AdminKycOverview';
import { adminKycStats } from '../services/api';

vi.mock('../services/api', () => ({
  adminKycStats: vi.fn(() => Promise.resolve({ data: { counts: { pending: 1, approved: 41, rejected: 2, total: 44 }, throughput: {}, recent: [] } })),
  adminListKyc: vi.fn(() => Promise.resolve({ data: [{ id: 'k1', full_name: 'Asha Rao', status: 'pending', created_at: '2026-12-20T10:00:00Z' }] })),
}));
const show = () => render(<MemoryRouter><AdminKycOverview /></MemoryRouter>);

test('stops loading and shows the queue', async () => {
  show();
  expect((await screen.findAllByText('Asha Rao')).length).toBeGreaterThan(0);
  expect(screen.getAllByText('41').length).toBeGreaterThan(0);
});

test('stops loading when the numbers fail', async () => {
  adminKycStats.mockRejectedValueOnce(new Error('x'));
  show();
  expect((await screen.findAllByText('Asha Rao')).length).toBeGreaterThan(0);
  expect(screen.getAllByText('—').length).toBeGreaterThan(0);
});
