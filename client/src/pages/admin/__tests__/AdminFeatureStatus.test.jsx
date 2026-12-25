import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
vi.mock('../../../services/api', () => ({
  adminGetFeatures: vi.fn(), adminToggleFeature: vi.fn(),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
import { adminGetFeatures, adminToggleFeature } from '../../../services/api';
import AdminFeatureStatus from '../AdminFeatureStatus';

beforeEach(() => vi.clearAllMocks());

test('lists flags and toggles one', async () => {
  adminGetFeatures.mockResolvedValue({ data: [
    { key: 'reschedule', label: 'Booking Reschedule', description: 'x', enabled: true },
  ] });
  adminToggleFeature.mockResolvedValue({ data: { key: 'reschedule', enabled: false } });
  render(<AdminFeatureStatus />);
  await waitFor(() => screen.getByText('Booking Reschedule'));
  fireEvent.click(screen.getByRole('switch', { name: /Booking Reschedule/i }));
  await waitFor(() => expect(adminToggleFeature).toHaveBeenCalledWith('reschedule', false));
});

const TWO = [
  { key: 'reschedule', label: 'Booking Reschedule', description: 'x', scope: 'vendor', enabled: true },
  { key: 'live_chat', label: 'Live Chat', description: 'y', scope: 'both', enabled: false },
];
const names = () => screen.queryAllByRole('switch').map((b) => b.getAttribute('aria-label'));

test('counts on and off, and filters by status, scope and search', async () => {
  adminGetFeatures.mockResolvedValue({ data: TWO });
  render(<AdminFeatureStatus />);
  fireEvent.click(await screen.findByRole('button', { name: /^Off ?1$/ }));
  expect(names()).toEqual(['Live Chat']);
  fireEvent.click(screen.getByRole('button', { name: /^Host ?1$/ }));
  expect(screen.getByText('No switches match.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(names()).toHaveLength(2);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'RESCHED' } });
  expect(names()).toEqual(['Booking Reschedule']);
});

test('a switch flipped under a status filter stays listed so it can be undone', async () => {
  adminGetFeatures.mockResolvedValue({ data: TWO });
  adminToggleFeature.mockResolvedValue({ data: {} });
  render(<AdminFeatureStatus />);
  fireEvent.click(await screen.findByRole('button', { name: /^On ?1$/ }));
  fireEvent.click(screen.getByRole('switch', { name: 'Booking Reschedule' }));
  await waitFor(() => expect(screen.getByRole('button', { name: /^Off ?2$/ })).toBeTruthy());
  expect(names()).toEqual(['Booking Reschedule']);
});

test('a failed load offers a retry instead of saying there are none', async () => {
  adminGetFeatures.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ data: TWO });
  render(<AdminFeatureStatus />);
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(names()).toHaveLength(2));
});
