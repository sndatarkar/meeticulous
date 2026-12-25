import { render, screen, fireEvent, waitFor, configure } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';

vi.mock('../services/api', () => ({ resetPassword: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import toast from 'react-hot-toast';
import { resetPassword } from '../services/api';
import ResetPassword from '../pages/ResetPassword';

configure({ asyncUtilTimeout: 3000 }); // the green boxes hold the page for a moment

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = () => screen.getByRole('button', { name: 'Reset password' });
const open = ({ code = '123456', password = 'Secret123', again = password } = {}) => {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/reset', state: { email: 'a@b.com' } }]}>
      <Routes><Route path="/reset" element={<ResetPassword />} /><Route path="/login" element={<p>login page</p>} /></Routes>
    </MemoryRouter>,
  );
  type('Reset code', code); type('New password', password); type('Confirm new password', again);
  return document.querySelector('.otp-slots');
};
beforeEach(() => vi.clearAllMocks());

test('the button waits for all six digits', () => {
  open({ code: '12345' });
  expect(button().disabled).toBe(true);
  type('Reset code', '123456');
  expect(button().disabled).toBe(false);
  expect(resetPassword).not.toHaveBeenCalled(); // the new password goes with the code: never by itself
});

test('a wrong code shakes the boxes and says why under them, with no pop-up', async () => {
  resetPassword.mockRejectedValue({ response: { status: 400, data: { message: 'Invalid reset code.', field: 'otp' } } });
  const boxes = open();
  fireEvent.click(button());
  await waitFor(() => expect(boxes.className).toContain('is-bad'));
  expect(screen.getByRole('alert').textContent).toBe('Invalid reset code.');
  expect(toast.error).not.toHaveBeenCalled();
});

test('a refusal that is not about the code does not blame the boxes', async () => {
  resetPassword.mockRejectedValue({ response: { status: 404, data: { message: 'User not found.' } } });
  const boxes = open();
  fireEvent.click(button());
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(boxes.className).not.toMatch(/is-/);
});

test('an accepted code turns green, then the login page opens', async () => {
  resetPassword.mockResolvedValue({ data: {} });
  const boxes = open();
  fireEvent.click(button());
  await waitFor(() => expect(boxes.className).toContain('is-good'));
  expect(resetPassword).toHaveBeenCalledWith({ email: 'a@b.com', otp: '123456', newPassword: 'Secret123' });
  expect(await screen.findByText('login page')).toBeTruthy();
});

test('a password problem shows under its own field', () => {
  open({ password: 'short' });
  fireEvent.click(button());
  expect(screen.getByRole('alert').textContent).toMatch(/^Password must be/);
  type('New password', 'Secret123');
  expect(screen.queryByRole('alert')).toBeNull();
  type('Confirm new password', 'Secret124');
  fireEvent.click(button());
  expect(screen.getByRole('alert').textContent).toBe('Passwords do not match');
  expect(resetPassword).not.toHaveBeenCalled();
});
