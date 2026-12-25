/**
 * WhatsAppVerify onboarding OTP auto-submit (Principle #2).
 * Verifies the instant the 6th digit lands — no Verify click. A wrong code
 * keeps the input (existing behaviour) and must NOT re-fire in a loop.
 */
import { render, screen, fireEvent, waitFor, configure } from '@testing-library/react';
import { vi } from 'vitest';
import WhatsAppVerify from '../components/whatsapp/WhatsAppVerify';

vi.mock('../services/api', () => ({
  whatsappSendOtp: vi.fn(() => Promise.resolve({ data: { success: true } })),
  whatsappVerifyOtp: vi.fn(),
}));

vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

import { whatsappSendOtp, whatsappVerifyOtp } from '../services/api';

configure({ asyncUtilTimeout: 3000 }); // the green boxes hold the page for a moment

async function reachOtp() {
  fireEvent.change(screen.getByPlaceholderText('98765 43210'), {
    target: { value: '9876543210' },
  });
  fireEvent.click(screen.getByText('Send OTP'));
  return screen.findByPlaceholderText('––––––');
}

beforeEach(() => vi.clearAllMocks());

describe('WhatsAppVerify auto-submit', () => {
  it('verifies automatically on the 6th digit, no button click', async () => {
    whatsappVerifyOtp.mockResolvedValue({ data: { verified: true } });
    const onVerified = vi.fn();
    render(<WhatsAppVerify onVerified={onVerified} />);
    const input = await reachOtp();

    fireEvent.change(input, { target: { value: '123456' } });

    await waitFor(() => expect(whatsappVerifyOtp).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
  });

  it('does not re-fire the same wrong code (no loop)', async () => {
    whatsappVerifyOtp.mockResolvedValue({ data: { verified: false, message: 'Invalid OTP.' } });
    render(<WhatsAppVerify onVerified={vi.fn()} />);
    const input = await reachOtp();

    fireEvent.change(input, { target: { value: '000000' } });

    await waitFor(() => expect(whatsappVerifyOtp).toHaveBeenCalledTimes(1));
    // Code is kept on error; the effect must not resubmit it.
    await waitFor(() => expect(screen.getByText('Invalid OTP.')).toBeTruthy());
    expect(input.value).toBe('000000');
    expect(whatsappVerifyOtp).toHaveBeenCalledTimes(1);
  });
});

describe('WhatsAppVerify answers like login', () => {
  const boxes = () => document.querySelector('.otp-slots').className;

  it('green only after the server says yes, then it moves on', async () => {
    whatsappVerifyOtp.mockResolvedValue({ data: { verified: true } });
    const onVerified = vi.fn();
    render(<WhatsAppVerify onVerified={onVerified} />);
    fireEvent.change(await reachOtp(), { target: { value: '123456' } });
    await waitFor(() => expect(boxes()).toContain('is-good'));
    expect(onVerified).not.toHaveBeenCalled();
    await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
  });

  it('a wrong code shakes, with the reason under the boxes; a lost connection does not shake', async () => {
    whatsappVerifyOtp.mockResolvedValueOnce({ data: { verified: false, message: 'Invalid OTP.' } });
    render(<WhatsAppVerify onVerified={vi.fn()} />);
    const input = await reachOtp();
    fireEvent.change(input, { target: { value: '000000' } });
    await waitFor(() => expect(boxes()).toContain('is-bad'));
    expect(screen.getByRole('alert').textContent).toBe('Invalid OTP.');
    await waitFor(() => expect(input.disabled).toBe(false));
    whatsappVerifyOtp.mockRejectedValueOnce(new Error('Network Error'));
    fireEvent.change(input, { target: { value: '111111' } });
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/reach Meeticulous/));
    expect(boxes()).not.toMatch(/is-/);
  });

  it('Send OTP waits for a number login would take', async () => {
    render(<WhatsAppVerify initialCountry="+91" onVerified={vi.fn()} />);
    const type = (value) => fireEvent.change(screen.getByLabelText('WhatsApp number'), { target: { value } });
    const send = () => screen.getByRole('button', { name: 'Send OTP' });
    for (const v of ['', '9876543', '5876543210', '1234567890']) { type(v); expect([v, send().disabled]).toEqual([v, true]); }
    expect(screen.getByText('Enter a 10-digit mobile number that starts with 6, 7, 8 or 9.')).toBeTruthy();
    type('919876543210'); // filled in with the country code: dropped, not doubled
    expect(screen.queryByText(/10-digit mobile number/)).toBeNull();
    fireEvent.click(send());
    await waitFor(() => expect(whatsappSendOtp).toHaveBeenCalledWith('+919876543210'));
  });

  it('a number from another country still works', async () => {
    render(<WhatsAppVerify initialCountry="+65" onVerified={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('WhatsApp number'), { target: { value: '8123 4567' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send OTP' }));
    await waitFor(() => expect(whatsappSendOtp).toHaveBeenCalledWith('+6581234567'));
  });
});
