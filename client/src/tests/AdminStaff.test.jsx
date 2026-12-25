import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { vi, test, expect } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import AdminStaff from '../pages/admin/AdminStaff';
import { adminSetStaffActive, adminResetStaffPass } from '../services/api';

const staff = [
  { id: 's1', name: 'Asha', email: 'asha@example.com', username: 'asha', role_key: 'super_admin', is_active: true },
  { id: 's2', name: 'Bharat', email: 'bharat@example.com', username: 'bharat', role_key: 'owner', is_active: true },
  { id: 's3', name: 'Chitra', email: 'chitra@example.com', username: 'chitra', role_key: 'operations', is_active: false },
];
vi.mock('../services/api', () => ({
  adminListStaff: vi.fn(() => Promise.resolve({ data: { staff } })),
  adminListRoles: vi.fn(() => Promise.resolve({ data: { roles: [
    { key: 'super_admin', name: 'Super Admin', permissions: ['*'] }, { key: 'owner', name: 'Owner', permissions: ['*'] }, { key: 'operations', name: 'Operations', permissions: ['users.view'] },
  ] } })),
  adminSetStaffActive: vi.fn(() => Promise.resolve({ data: {} })),
  adminResetStaffPass: vi.fn(() => Promise.resolve({ data: { temp_password: 'temp-1' } })),
  adminCreateStaff: vi.fn(), adminUpdateStaff: vi.fn(), adminHost360CreateManager: vi.fn(), adminHost360UpdateManager: vi.fn(),
  adminHost360Managers: vi.fn(() => Promise.resolve({ data: { managers: [] } })),
}));

test('counts full-access accounts by role, and the row buttons still work', async () => {
  render(<MemoryRouter><AdminStaff /></MemoryRouter>);
  expect(await screen.findByText('2 active · 1 inactive')).toBeInTheDocument();
  const card = screen.getByRole('button', { name: 'Super admins: open details' }).parentElement;
  expect(card.textContent).toContain('2');

  fireEvent.click(screen.getByRole('button', { name: 'Activate' }));
  await waitFor(() => expect(adminSetStaffActive).toHaveBeenCalledWith('s3', true));
  fireEvent.click(screen.getAllByRole('button', { name: 'Reset PW' })[0]);
  await waitFor(() => expect(adminResetStaffPass).toHaveBeenCalledWith('s1', {}));
  expect(await screen.findByText('temp-1')).toBeInTheDocument(); // shown once, in the banner
});
