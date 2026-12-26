import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { test, expect, vi } from 'vitest';

vi.mock('../../../services/api', () => ({
  adminGetActivation: vi.fn(() => Promise.resolve({ data: { funnel: { total: 1 }, stuck: [] } })),
  adminTestNudges: vi.fn(() => Promise.resolve({ data: { results: [] } })),
}));
import { adminGetActivation, adminTestNudges } from '../../../services/api';
import AdminActivation from '../AdminActivation';

test('the test send starts blank and needs a recipient', async () => {
  render(<AdminActivation />);
  const send = await screen.findByRole('button', { name: 'Send test' });
  expect(screen.getAllByRole('textbox').map((i) => i.value)).toEqual(['', '', '']);
  expect(send.disabled).toBe(true);

  fireEvent.change(screen.getByPlaceholderText('email'), { target: { value: 'staff@example.test' } });
  fireEvent.click(send);
  await waitFor(() => expect(adminTestNudges).toHaveBeenCalledWith({ email: 'staff@example.test', phone: '', name: '' }));
});

test('the call list shows live services, free ones included', async () => {
  adminGetActivation.mockResolvedValueOnce({ data: { funnel: { total: 1, listed: 1 }, stuck: [
    { host_id: 'h1', name: 'Sample Host', email: 'h@example.test', stage: '3_listed', live_services: 4, days_since_signup: 15 },
  ] } });
  render(<AdminActivation />);
  expect(await screen.findByText('Stuck: live, no booking yet')).toBeTruthy();
  expect(screen.getByText('Live service')).toBeTruthy();
  expect(screen.getByRole('cell', { name: '4' })).toBeTruthy();
});
