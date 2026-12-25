import { render, screen, fireEvent, waitFor, configure } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';

vi.mock('../services/api', () => ({ sendOtp: vi.fn(), resendProductLink: vi.fn() }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import toast from 'react-hot-toast';
import { resendProductLink, sendOtp } from '../services/api';
import LinkAgain from '../components/common/LinkAgain';

configure({ asyncUtilTimeout: 3000 }); // the green boxes hold the page for a moment

const Where = () => <output data-testid="where">{useLocation().search}</output>;
const toCode = async () => {
  sendOtp.mockResolvedValue({ data: {} });
  render(<MemoryRouter><Where /><Routes><Route path="*" element={<LinkAgain productId="p1" productPath="/jane/products/kit" />} /></Routes></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Email you bought with'), { target: { value: 'b@x.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  return { input: await screen.findByLabelText('6-digit code'), boxes: document.querySelector('.otp-slots') };
};
beforeEach(() => vi.clearAllMocks());

test('the sixth digit checks the code; green first, then the fresh link opens', async () => {
  resendProductLink.mockResolvedValue({ data: { download_token: 'tok' } });
  const { input, boxes } = await toCode();
  fireEvent.change(input, { target: { value: '123456' } });
  await waitFor(() => expect(boxes.className).toContain('is-good'));
  expect(screen.getByTestId('where').textContent).toBe('');
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('?dl=tok'));
  expect(resendProductLink).toHaveBeenCalledTimes(1);
});

test('a wrong code shakes, says why under the boxes, and is tried only once', async () => {
  resendProductLink.mockRejectedValue({ response: { status: 400, data: { message: 'Invalid or expired code', field: 'otp' } } });
  const { input, boxes } = await toCode();
  fireEvent.change(input, { target: { value: '000000' } });
  await waitFor(() => expect(boxes.className).toContain('is-bad'));
  expect(screen.getByRole('alert').textContent).toBe('Invalid or expired code');
  expect(toast.error).not.toHaveBeenCalled();
  await waitFor(() => expect(input.disabled).toBe(false));
  expect(input.value).toBe('000000');
  expect(resendProductLink).toHaveBeenCalledTimes(1);
  // The same code can be tried again by hand.
  fireEvent.click(screen.getByRole('button', { name: 'Get my link' }));
  await waitFor(() => expect(resendProductLink).toHaveBeenCalledTimes(2));
});

test('a refusal that is not about the code does not shake', async () => {
  resendProductLink.mockRejectedValue({ response: { status: 404, data: { message: 'Product not found' } } });
  const { input, boxes } = await toCode();
  fireEvent.change(input, { target: { value: '123456' } });
  await screen.findByText('Product not found');
  expect(boxes.className).not.toMatch(/is-/);
});
