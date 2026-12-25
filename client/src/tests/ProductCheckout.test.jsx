/**
 * Product checkout on the shared frame (CheckoutFrame), as in booking:
 * details → code (WhatsApp + email) → Razorpay opens by itself → confirming → "It's yours."
 * jsdom has no media queries, so this is the phone layout (pay = swipe).
 */
import { render, screen, waitFor, fireEvent, configure } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getProductPublic: vi.fn(),
  sendOtp: vi.fn(),
  createProductOrder: vi.fn(),
  verifyProductPayment: vi.fn(),
  freeDownloadProduct: vi.fn(),
  downloadProduct: vi.fn(),
  resendProductLink: vi.fn(),
  validateCoupon: vi.fn(),
  getFeatureFlags: vi.fn().mockResolvedValue({ data: { coupons: true } }),
}));
vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn() });
  return { default: toast, toast, Toaster: () => null };
});
let mockUser = null;
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));

import {
  getProductPublic, sendOtp, createProductOrder, verifyProductPayment, freeDownloadProduct, validateCoupon,
} from '../services/api';
import ProductCheckout from '../pages/ProductCheckout';

// The green boxes hold the page for OTP_GOOD_MS before it moves on.
configure({ asyncUtilTimeout: 3000 });

const HOST = { name: 'Jane Doe', username: 'jane', theme_color: '#960D32' };
const PAID = { id: 'p1', slug: 'brand-kit', title: 'Brand kit', type: 'template', price: 499, platform_fee: 0, platform_fee_gst: 0, total: 499, profiles: HOST };
const FREE = { ...PAID, id: 'p2', slug: 'free-kit', title: 'Free kit', price: 0, total: 0 };

const renderAt = (product) => {
  getProductPublic.mockResolvedValue({ data: product });
  return render(
    <MemoryRouter initialEntries={[`/jane/products/${product.slug}/checkout`]}>
      <Routes><Route path="/:profileSlug/products/:productSlug/checkout" element={<ProductCheckout />} /></Routes>
    </MemoryRouter>,
  );
};
const type = (el, value) => fireEvent.change(el, { target: { value } });
const fill = async ({ state = true } = {}) => {
  type(await screen.findByLabelText('Your name'), 'Riya Sharma');
  type(screen.getByLabelText('Email'), 'Riya@Example.com');
  type(screen.getByLabelText('Mobile number'), '98765 43210');
  if (state) type(screen.getByLabelText(/^State/), 'mah'); // picked by itself after 3 letters
};

let razorpay;
beforeEach(() => {
  vi.clearAllMocks();
  mockUser = null;
  razorpay = { open: vi.fn(), on: vi.fn(), options: null };
  window.Razorpay = vi.fn(function Razorpay(options) { razorpay.options = options; return razorpay; });
});
afterAll(() => { delete window.Razorpay; });

test('frame: offering and host, Step 1 of 2, one main button', async () => {
  renderAt(PAID);
  expect((await screen.findByRole('banner')).textContent).toContain('Brand kitby');
  expect(screen.getByText('Step 1 of 2')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Send my code' })).toBeTruthy();
});

test('sending with mistakes: each error sits under its field, nothing is sent', async () => {
  renderAt(PAID);
  fireEvent.click(await screen.findByRole('button', { name: 'Send my code' }));
  expect(screen.getByText('Enter your name.')).toBeTruthy();
  expect(screen.getByText('Enter a full email, like riya@example.com.')).toBeTruthy();
  expect(screen.getByText('Enter a valid mobile number.')).toBeTruthy();
  expect(screen.getByText('Type 3 letters and pick your state.')).toBeTruthy();
  expect(sendOtp).not.toHaveBeenCalled();
});

test('paid: the code goes to WhatsApp and email, then Razorpay opens by itself', async () => {
  sendOtp.mockResolvedValue({ data: { channels: { email: true, whatsapp: true } } });
  createProductOrder.mockResolvedValue({ data: { key: 'k', amount: 49900, currency: 'INR', razorpay_order_id: 'o1', total: 499 } });
  renderAt(PAID);
  await fill();
  expect(screen.getByLabelText(/^State/).value).toBe('Maharashtra');
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText('Enter the code');
  expect(sendOtp).toHaveBeenCalledWith({ email: 'riya@example.com', name: 'Riya Sharma', phone: '+919876543210' });
  expect(screen.getByText(/Sent on WhatsApp to/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
  await waitFor(() => expect(razorpay.open).toHaveBeenCalled());
  expect(createProductOrder).toHaveBeenCalledWith(expect.objectContaining({
    product_id: 'p1', buyer_email: 'riya@example.com', buyer_phone: '+919876543210', buyer_state: 'Maharashtra', otp: '123456',
  }));
  // Closing Razorpay: "Payment not finished", pay again by swipe on a phone.
  razorpay.options.modal.ondismiss();
  expect(await screen.findByText('Payment not finished')).toBeTruthy();
  expect(screen.getByRole('button', { name: /swipe to pay\. pay ₹499/i })).toBeTruthy();
  // Paying: confirming crew, then the download.
  verifyProductPayment.mockResolvedValue({ data: { download_token: 'tok' } });
  razorpay.options.handler({ razorpay_payment_id: 'pay1', razorpay_order_id: 'o1', razorpay_signature: 's' });
  expect(await screen.findByText('Wrapping up your order')).toBeTruthy();
  expect(await screen.findByText('It’s yours.', {}, { timeout: 6000 })).toBeTruthy();
  expect(verifyProductPayment).toHaveBeenCalledWith(expect.objectContaining({ product_id: 'p1', razorpay_payment_id: 'pay1' }));
}, 10000);

test('a server total that differs waits for Pay instead of opening Razorpay', async () => {
  sendOtp.mockResolvedValue({ data: { channels: { email: true } } });
  createProductOrder.mockResolvedValue({ data: { key: 'k', amount: 52900, currency: 'INR', razorpay_order_id: 'o1', total: 529 } });
  renderAt(PAID);
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText(/Sent to/);
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
  expect(await screen.findByText('Check the new total')).toBeTruthy();
  expect(razorpay.open).not.toHaveBeenCalled();
});

test('a wrong code shows the server reason under the slots', async () => {
  sendOtp.mockResolvedValue({ data: {} });
  createProductOrder.mockRejectedValue({ response: { status: 400, data: { message: 'Invalid OTP. 2 attempt(s) left.', field: 'otp' } } });
  renderAt(PAID);
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText('Enter the code');
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '000000' } });
  expect(await screen.findByText('Invalid OTP. 2 attempt(s) left.')).toBeTruthy();
  expect(document.querySelector('.otp-slots').className).toContain('is-bad');
  await waitFor(() => expect(document.querySelector('.otp-slots').className).not.toMatch(/is-/));
});

test('paid: no invoice promise, no GSTIN; a refused billing state goes back to the State field', async () => {
  sendOtp.mockResolvedValue({ data: {} });
  // The server tags any billing refusal buyer_gstin (paymentController createProductOrder).
  createProductOrder.mockRejectedValue({ response: { data: { message: 'Pick your state.', field: 'buyer_gstin' } } });
  renderAt(PAID);
  await fill();
  // No Meeticulous invoice comes with goods (no Platform Fee), so none is promised.
  expect(screen.queryByText(/invoice/i)).toBeNull();
  expect(screen.queryByRole('button', { name: /GSTIN/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText('Enter the code');
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
  expect(await screen.findByText('Pick your state.')).toBeTruthy();
  expect(screen.getByLabelText(/^State/)).toBeTruthy();
  expect(createProductOrder.mock.calls[0][0]).not.toHaveProperty('buyer_gstin');
});

test('coupon: the discount is its own line and the order carries the code', async () => {
  validateCoupon.mockResolvedValue({ data: { ok: true, discount: 50 } });
  sendOtp.mockResolvedValue({ data: {} });
  createProductOrder.mockResolvedValue({ data: { key: 'k', amount: 44900, currency: 'INR', razorpay_order_id: 'o1', total: 449 } });
  renderAt(PAID);
  await fill();
  fireEvent.click(screen.getByRole('button', { name: /₹499/ })); // the price button opens the summary
  // jsdom has no <dialog>.showModal, so the sheet's contents count as hidden.
  fireEvent.click(await screen.findByRole('button', { name: 'Add a coupon', hidden: true }));
  type(screen.getByLabelText('Coupon code'), 'welcome50');
  fireEvent.click(screen.getByRole('button', { name: 'Apply', hidden: true }));
  expect(await screen.findByText('Discount (WELCOME50)')).toBeTruthy();
  expect(validateCoupon).toHaveBeenCalledWith({ code: 'welcome50', product_id: 'p1' });
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText('Enter the code');
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
  await waitFor(() => expect(razorpay.open).toHaveBeenCalled()); // 449 = the total shown
  expect(createProductOrder).toHaveBeenCalledWith(expect.objectContaining({ coupon_code: 'WELCOME50' }));
});

test('free: no State, no payment, straight to the download', async () => {
  sendOtp.mockResolvedValue({ data: {} });
  freeDownloadProduct.mockResolvedValue({ data: { download_token: 'tok' } });
  renderAt(FREE);
  await fill({ state: false });
  expect(screen.queryByLabelText(/^State/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText('Enter the code');
  fireEvent.change(screen.getByLabelText('6-digit code'), { target: { value: '123456' } });
  expect(await screen.findByText('It’s yours.', {}, { timeout: 6000 })).toBeTruthy();
  expect(freeDownloadProduct).toHaveBeenCalledWith(expect.objectContaining({ product_id: 'p2', otp: '123456', buyer_phone: '+919876543210' }));
  expect(window.Razorpay).not.toHaveBeenCalled();
}, 10000);

test('signed in: no code step, the button pays (as in booking)', async () => {
  mockUser = { id: 'u1', name: 'Riya Sharma', email: 'riya@example.com' };
  createProductOrder.mockResolvedValue({ data: { key: 'k', amount: 49900, currency: 'INR', razorpay_order_id: 'o1', total: 499 } });
  renderAt(PAID);
  await fill();
  expect(screen.queryByText(/Step 1 of/)).toBeNull();
  fireEvent.keyDown(screen.getByRole('button', { name: /swipe to pay\. pay ₹499/i }), { key: 'Enter' });
  await waitFor(() => expect(razorpay.open).toHaveBeenCalled());
  expect(sendOtp).not.toHaveBeenCalled();
});

const toCode = async () => {
  sendOtp.mockResolvedValue({ data: {} });
  renderAt(PAID);
  await fill();
  fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
  await screen.findByText('Enter the code');
  return document.querySelector('.otp-slots');
};

test('the boxes turn green once the server accepts the code, then the payment opens', async () => {
  createProductOrder.mockResolvedValue({ data: { key: 'k', amount: 49900, currency: 'INR', razorpay_order_id: 'o1', total: 499 } });
  const boxes = await toCode();
  type(screen.getByLabelText('6-digit code'), '123456');
  await waitFor(() => expect(boxes.className).toContain('is-good'));
  expect(razorpay.open).not.toHaveBeenCalled();
  await waitFor(() => expect(razorpay.open).toHaveBeenCalled());
});

test('a refusal that is not about the code does not shake the boxes', async () => {
  createProductOrder.mockRejectedValue({ response: { status: 403, data: { message: 'Not accepting payments yet.', code: 'seller_not_ready' } } });
  const boxes = await toCode();
  type(screen.getByLabelText('6-digit code'), '123456');
  await screen.findByText('Not accepting payments yet.');
  expect(boxes.className).not.toMatch(/is-/);
});

test('a wrong Indian number is stopped at the field', async () => {
  renderAt(PAID);
  await fill();
  for (const v of ['98765432', '5876543210']) {
    type(screen.getByLabelText('Mobile number'), v);
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    expect(screen.getByText('Enter a valid mobile number.')).toBeTruthy();
  }
  expect(sendOtp).not.toHaveBeenCalled();
});
