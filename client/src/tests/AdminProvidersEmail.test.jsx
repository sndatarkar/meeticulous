// Edit provider: only the super admin can change the sign-in email.
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ProviderEditModal } from '../pages/admin/AdminProviders';

vi.mock('../services/api', () => ({ adminUpdateUser: vi.fn(() => Promise.resolve({ data: {} })) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
import { adminUpdateUser } from '../services/api';

const HOST = { id: 'u1', name: 'Asha', email: 'asha@host.com', admin_notes: '' };
const as = (permissions) => localStorage.setItem('bas_admin', JSON.stringify({ permissions }));
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

beforeEach(() => { localStorage.clear(); adminUpdateUser.mockClear(); });

describe('ProviderEditModal', () => {
  it('locks the email for other staff and does not send it', async () => {
    as(['users.view', 'users.edit']);
    render(<ProviderEditModal entity={HOST} onClose={() => {}} />);
    expect(screen.getByLabelText(/email/i)).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/^name/i), { target: { value: 'Asha R' } });
    save();
    await waitFor(() => expect(adminUpdateUser).toHaveBeenCalledWith('u1', { name: 'Asha R', admin_notes: '' }));
  });

  it('lets the super admin change it', async () => {
    as(['*']);
    render(<ProviderEditModal entity={HOST} onClose={() => {}} />);
    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'new@host.com' } });
    save();
    await waitFor(() => expect(adminUpdateUser).toHaveBeenCalledWith('u1', { name: 'Asha', email: 'new@host.com', admin_notes: '' }));
  });
});
