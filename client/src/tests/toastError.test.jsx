// toastError: a plan-limit error (the server marks it upgrade_required) carries a
// "See Pro" link to the upgrade page; any other error stays a plain message (audit F16).
// react-hot-toast is mocked globally (setup.js): render what toast.error was handed.
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import toast from 'react-hot-toast';
import { beforeEach, expect, test, vi } from 'vitest';
import { toastError } from '../utils/toastError';

const err = (status, data) => ({ isAxiosError: true, response: { status, data } });
const shown = () => {
  const [content] = toast.error.mock.calls.at(-1);
  render(<MemoryRouter>{typeof content === 'function' ? content({ id: 't1' }) : content}</MemoryRouter>);
};
beforeEach(() => vi.clearAllMocks());

test('a plan limit shows the server message and a See Pro link', () => {
  toastError(err(403, { message: 'Starter allows 3 products.', upgrade_required: true }), 'Could not save');
  shown();
  expect(screen.getByText(/Starter allows 3 products\./)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'See Pro' }).getAttribute('href')).toBe('/dashboard/upgrade?src=limit');
  // The toast is ink; maroon on ink is ~2:1. A light token keeps the link readable.
  expect(screen.getByRole('link', { name: 'See Pro' }).className).not.toMatch(/text-maroon/);
});

test('an AI-writes limit (429, upgrade_required) links to Pro too', () => {
  toastError(err(429, { message: "You've used your 3 AI generations.", upgrade_required: true }));
  shown();
  expect(screen.getByRole('link', { name: 'See Pro' })).toBeTruthy();
});

test('a 403 that is not a plan gate stays a plain error', () => {
  toastError(err(403, { message: 'You can only edit your own services.' }), 'Could not save');
  shown();
  expect(screen.getByText('You can only edit your own services.')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'See Pro' })).toBeNull();
});
