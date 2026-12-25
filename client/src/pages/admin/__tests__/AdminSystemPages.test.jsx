// Audit counts and search cover the loaded page only and say so; Settings never offers a
// form it could not fill, because saving it would overwrite the real values with blanks.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../../services/api', () => ({
  adminAuditLogs: vi.fn(), adminAuditActions: vi.fn(() => Promise.resolve({ data: { actions: [] } })),
  adminGetSettings: vi.fn(), adminUpdateSettings: vi.fn(() => Promise.resolve({ data: {} })),
}));
import { adminAuditLogs, adminGetSettings, adminUpdateSettings } from '../../../services/api';
import AdminAudit from '../AdminAudit';
import AdminSettings from '../AdminSettings';

beforeEach(() => vi.clearAllMocks());
const ago = (hours) => new Date(Date.now() - hours * 3600e3).toISOString();
const card = (label) => screen.getByRole('button', { name: `${label}: open details` }).parentElement.textContent;

test('audit cards count the loaded page, and search filters it', async () => {
  adminAuditLogs.mockResolvedValue({ data: { total: 60, logs: [
    { id: 1, action: 'admin.2fa.failed', admin_email: 'a@example.test', created_at: ago(1) },
    { id: 2, action: 'staff.update', admin_email: 'b@example.test', created_at: ago(30) },
    { id: 3, action: 'staff.create', admin_email: 'b@example.test', created_at: ago(40) },
  ] } });
  render(<AdminAudit />);
  await screen.findByText('staff.create');
  expect(card('2FA Events')).toContain('1Of the 3 on this page');
  expect(card('Staff Updates')).toContain('2Of the 3 on this page');
  expect(card('Last 24 Hours')).toContain('1Of the 3 on this page');

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: '2fa' } });
  expect(screen.queryByText('staff.create')).toBeNull();
  expect(screen.getByText('admin.2fa.failed')).toBeTruthy();
  expect(adminAuditLogs).toHaveBeenCalledTimes(1);
});

test('a failed audit load shows dashes and words, not zeros', async () => {
  adminAuditLogs.mockRejectedValue(new Error('down'));
  render(<AdminAudit />);
  expect((await screen.findByRole('alert')).textContent).toContain('Could not load the audit log.');
  expect(screen.getAllByText('—')).toHaveLength(4);
});

test('settings: no form after a failed load; a save sends every loaded key back', async () => {
  adminGetSettings.mockRejectedValueOnce(new Error('down'));
  render(<AdminSettings />);
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Could not load the settings.');
  expect(screen.queryByRole('button', { name: 'Save Settings' })).toBeNull();

  adminGetSettings.mockResolvedValueOnce({ data: { platform_name: 'Test', platform_fee: 10, other_key: 'kept' } });
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  fireEvent.click(await screen.findByRole('switch', { name: 'Maintenance Mode' }));
  expect(screen.getByText('You have unsaved changes.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));
  await waitFor(() => expect(adminUpdateSettings).toHaveBeenCalledWith({ platform_name: 'Test', platform_fee: 10, other_key: 'kept', maintenance_mode: true }));
  expect(await screen.findByText('All changes are saved.')).toBeTruthy();
});
