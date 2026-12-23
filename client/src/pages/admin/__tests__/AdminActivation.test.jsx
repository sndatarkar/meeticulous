import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { test, expect, vi } from 'vitest';

vi.mock('../../../services/api', () => ({
  adminGetActivation: vi.fn(() => Promise.resolve({ data: { funnel: { total: 1 }, stuck: [] } })),
  adminTestNudges: vi.fn(() => Promise.resolve({ data: { results: [] } })),
}));
import { adminTestNudges } from '../../../services/api';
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
