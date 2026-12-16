import { StrictMode } from 'react';
import { render, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import GoogleAuthDone from '../pages/GoogleAuthDone';

const h = vi.hoisted(() => ({
  navigate: vi.fn(), adoptSession: vi.fn(), setSession: vi.fn(),
}));
vi.mock('react-router-dom', () => ({ useNavigate: () => h.navigate }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => h }));
vi.mock('../services/supabaseClient', () => ({ getSupabase: async () => ({ auth: h }) }));
vi.mock('../components/common/Seo', () => ({ default: () => null }));
vi.mock('../components/loaders/MeeticulousLoader', () => ({ SlotPeekaboo: () => null }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/auth/google/done#access_token=a&refresh_token=b');
});

test('installs Google session once and resumes products with current tokens', async () => {
  sessionStorage.setItem('mt_after_host_login', '/dashboard/products');
  h.setSession.mockResolvedValueOnce({ data: { session: { access_token: 'c', refresh_token: 'd' } } });
  render(<StrictMode><GoogleAuthDone /></StrictMode>);
  await waitFor(() => expect(h.navigate).toHaveBeenCalledWith('/dashboard/products', { replace: true }));
  expect(h.setSession).toHaveBeenCalledTimes(1);
  expect(h.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'b' });
  expect(h.adoptSession).toHaveBeenCalledWith({ token: 'c', refresh_token: 'd' });
  expect(window.location.hash).toBe('');
});

test('failed session setup never opens the dashboard', async () => {
  h.setSession.mockResolvedValueOnce({ error: new Error('expired') });
  render(<GoogleAuthDone />);
  await waitFor(() => expect(h.navigate).toHaveBeenCalledWith('/login-as-vendor?error=signin_needed', { replace: true }));
  expect(h.adoptSession).not.toHaveBeenCalled();
});
