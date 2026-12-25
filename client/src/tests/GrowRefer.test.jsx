import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';

const api = vi.hoisted(() => ({ getMyReferrals: vi.fn(), getMyKyc: vi.fn() }));
vi.mock('../services/api', async (orig) => ({ ...(await orig()), ...api }));
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ flags: {} }) }));
import GrowRefer from '../pages/grow/GrowRefer';

const RULES = [{ cadence: 'annual', value: 150, minCharges: 1, holdDays: 14, monthlyCap: 10 }];
const data = (o = {}) => ({ data: { username: 'riya', stats: { total: 0 }, referrals: [], rules: RULES, ...o } });
const page = () => render(<MemoryRouter initialEntries={['/dashboard/referrals']}><GrowRefer /></MemoryRouter>);
const writeText = vi.fn(() => Promise.resolve());

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  api.getMyReferrals.mockResolvedValue(data());
  api.getMyKyc.mockResolvedValue({ data: { status: 'approved' } });
});

test('a new host sees the amount, and copying the link gets an answer', async () => {
  page();
  expect(await screen.findByText(/You get ₹150 when they pay for yearly Pro/)).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy link' })); });
  expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/\?ref=riya$/));
  expect(screen.getByRole('status').textContent).toMatch(/Copied/);
  expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
});

test('the picked message is the one WhatsApp opens with', async () => {
  page();
  fireEvent.click(await screen.findByRole('button', { name: 'With the fee' }));
  const href = decodeURIComponent(screen.getByRole('link', { name: /Send on WhatsApp/ }).getAttribute('href'));
  expect(href).toMatch(/I get a small reward/);
  expect(href).toMatch(/\?ref=riya$/);
});

test('asks for verification only when it is known to be missing', async () => {
  api.getMyKyc.mockResolvedValue({ data: { status: 'not_started' } });
  const { unmount } = page();
  expect((await screen.findByRole('link', { name: 'Verify now' })).getAttribute('href')).toBe('/dashboard/kyc');
  unmount();
  api.getMyKyc.mockRejectedValue(new Error('down'));
  page();
  await screen.findByText(/You get ₹150/);
  expect(screen.queryByText('Verify now')).toBeNull();
});

test('long lists open on request', async () => {
  const referrals = Array.from({ length: 7 }, (_, i) => ({ id: `r${i}`, status: 'pending', created_at: '2026-12-23T05:00:00Z' }));
  api.getMyReferrals.mockResolvedValue(data({ stats: { total: 7, pending: 7 }, referrals }));
  page();
  fireEvent.click(await screen.findByRole('button', { name: 'Show all 7' }));
  expect(screen.getAllByText('Joined. Not on Pro yet.')).toHaveLength(7);
});

test('no page link yet: no share buttons, and a way to pick one', async () => {
  api.getMyReferrals.mockResolvedValue(data({ username: null }));
  page();
  expect((await screen.findByText(/Pick your page link in/)).querySelector('a').getAttribute('href')).toBe('/dashboard/grow/page');
  expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull();
  expect(screen.queryByText('Not sure what to say?')).toBeNull();
});

test('a failed load offers a retry', async () => {
  api.getMyReferrals.mockRejectedValueOnce(new Error('down'));
  page();
  fireEvent.click(await screen.findByRole('button', { name: /try again|retry/i }));
  await waitFor(() => expect(screen.getByText(/You get ₹150/)).toBeTruthy());
});
