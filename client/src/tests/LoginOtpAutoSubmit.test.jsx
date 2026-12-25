/**
 * Guest OTP login auto-submit (Principle #2 — act immediately on input).
 * The code must verify the instant the 6th digit lands — no Verify click — and
 * a wrong code must clear the input (which also stops the effect re-firing).
 */
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
// Guest OTP form now lives in UnifiedLogin; /login defaults it to the guest door.
import UnifiedLogin from '../pages/UnifiedLogin';

const loginWithOtp = vi.fn();
const setMode = vi.fn();
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ loginWithOtp, setMode, user: null, mode: null, logout: vi.fn(), startVendorGoogleAuth: vi.fn() }),
}));

// UnifiedLogin's host form imports the LinkedIn flag hook (FeatureContext).
vi.mock('../context/FeatureContext', () => ({
  useFeature: () => false,
  useFeatures: () => ({ flags: {} }),
}));
vi.mock('../components/auth/AuthBrandPanel', () => ({ default: () => null }));
vi.mock('../components/auth/AuthMobilePattern', () => ({ default: () => <i data-testid="ee-line" /> }));
vi.mock('../components/common/Seo', () => ({ default: () => null }));

vi.mock('../services/api', () => ({
  sendOtp: vi.fn(() => Promise.resolve({})),
}));

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => mockNavigate };
});

// Toasts are noise here.
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

const renderLogin = () => render(<MemoryRouter initialEntries={['/login']}><UnifiedLogin /></MemoryRouter>);

// Walk phone step → OTP step, return the OTP input element.
async function reachOtpStep() {
  fireEvent.change(screen.getByPlaceholderText('+91 98765 43210'), {
    target: { value: '+91 98765 43210' },
  });
  fireEvent.click(screen.getByText('Send code on WhatsApp'));
  return screen.findByPlaceholderText('123456');
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
});

it('the ee line stays off both guest steps, where it would cross the buttons', async () => {
  renderLogin();
  expect(screen.queryByTestId('ee-line')).toBeNull();
  await reachOtpStep();
  expect(screen.queryByTestId('ee-line')).toBeNull();
  expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: "I'm a host" }));
  expect(screen.getByTestId('ee-line')).toBeTruthy();
});

it('the ee opens the homepage', () => {
  renderLogin();
  expect(screen.getByRole('link', { name: 'Meeticulous — home' }).getAttribute('href')).toBe('/');
});

describe('Send code button', () => {
  const type = (v) => fireEvent.change(screen.getByPlaceholderText('+91 98765 43210'), { target: { value: v } });
  const button = () => screen.getByRole('button', { name: 'Send code on WhatsApp' });

  it('works only for a whole mobile number', () => {
    renderLogin();
    expect(button().disabled).toBe(true);
    for (const v of ['9', '987654321', '5876543210', '0987654321', '98765432101', 'abcdefghij', '+91 5876543210', '+1 555']) {
      type(v);
      expect([v, button().disabled]).toEqual([v, true]);
    }
    for (const v of ['9876543210', '8876543210', '7876543210', '6876543210', '+91 98765 43210', '919876543210', '+1 (415) 555-0100']) {
      type(v);
      expect([v, button().disabled]).toEqual([v, false]);
    }
  });

  it('says what is wrong once ten digits are in, not while typing', () => {
    renderLogin();
    type('58765');
    expect(screen.queryByText(/starts with 6, 7, 8 or 9/)).toBeNull();
    type('5876543210');
    expect(screen.getByText(/starts with 6, 7, 8 or 9/)).toBeTruthy();
    type('9876543210');
    expect(screen.queryByText(/starts with 6, 7, 8 or 9/)).toBeNull();
  });
});

describe('Login OTP auto-submit', () => {
  it('verifies automatically when the 6th digit is entered, no button click', async () => {
    loginWithOtp.mockResolvedValue({ is_host: false });
    renderLogin();
    const input = await reachOtpStep();

    fireEvent.change(input, { target: { value: '123456' } });

    await waitFor(() => expect(loginWithOtp).toHaveBeenCalledWith('+91 98765 43210', '123456'));
    expect(loginWithOtp).toHaveBeenCalledTimes(1);
  });

  it('the boxes turn green only once the server accepts the code, then the page moves on', async () => {
    let accept;
    loginWithOtp.mockReturnValue(new Promise((ok) => { accept = ok; }));
    const { container } = renderLogin();
    fireEvent.change(await reachOtpStep(), { target: { value: '123456' } });
    await waitFor(() => expect(loginWithOtp).toHaveBeenCalled());
    const boxes = container.querySelector('.otp-slots');
    expect(boxes.className).not.toMatch(/is-/); // still checking
    accept({ is_host: false });
    await waitFor(() => expect(boxes.className).toContain('is-good'));
    expect([...boxes.children].map((b) => b.style.getPropertyValue('--slot'))).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(mockNavigate).not.toHaveBeenCalled(); // the last box gets its turn first
    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/user'), { timeout: 2000 });
  });

  it('a wrong code shakes the boxes; a failed connection does not blame the code', async () => {
    loginWithOtp.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Invalid code' } } });
    const { container } = renderLogin();
    const input = await reachOtpStep();
    fireEvent.change(input, { target: { value: '000000' } });
    const boxes = container.querySelector('.otp-slots');
    await waitFor(() => expect(boxes.className).toContain('is-bad'));
    await waitFor(() => expect(input.value).toBe(''));
    expect(boxes.className).not.toMatch(/is-/);

    loginWithOtp.mockRejectedValueOnce(new Error('Network Error'));
    fireEvent.change(input, { target: { value: '111111' } });
    await waitFor(() => expect(loginWithOtp).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(input.value).toBe(''));
    expect(boxes.className).not.toContain('is-bad');
  });

  it('clears the input after a wrong code (prevents re-fire loop)', async () => {
    loginWithOtp.mockRejectedValue({ response: { data: { message: 'Invalid code' } } });
    renderLogin();
    const input = await reachOtpStep();

    fireEvent.change(input, { target: { value: '000000' } });

    await waitFor(() => expect(loginWithOtp).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(input.value).toBe(''));
    // Still exactly one attempt — the cleared input did not re-trigger.
    expect(loginWithOtp).toHaveBeenCalledTimes(1);
  });
});
