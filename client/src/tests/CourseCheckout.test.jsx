/**
 * Course checkout (/:username/courses/:slug/checkout) on the shared checkout frame:
 * guest code on WhatsApp (email when WhatsApp can't deliver), signed-in skip, Razorpay
 * opening straight after, "Payment not finished", online Google email gate, free and
 * promo paths, every success → /enrolled with the receipt state, noindex, host's own course.
 * Desktop layout (summary beside the step); the phone sheet is covered by ServiceBooking.
 */
import { useEffect } from 'react';
import { render, screen, waitFor, fireEvent, configure } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getCoursePublic: vi.fn(),
  getCourseContent: vi.fn(),
  sendOtp: vi.fn(),
  createCourseOrder: vi.fn(),
  verifyCoursePayment: vi.fn(),
  enrollFreeCourse: vi.fn(),
  validateCourseCoupon: vi.fn(),
  updateMe: vi.fn(),
}));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));
// The mascot crew only waits for its task here (its own timing is not under test).
vi.mock('../components/checkout/CheckoutCrew', async (orig) => ({
  ...(await orig()),
  default: function Crew({ task, onDone }) {
    useEffect(() => { Promise.resolve(task).then(onDone); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return <p>Getting your course ready</p>;
  },
}));
const auth = vi.hoisted(() => ({ user: null, loginWithCourseEmail: null, loginWithOtp: null, setMode: null }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

import {
  getCoursePublic, getCourseContent, sendOtp, createCourseOrder, verifyCoursePayment, enrollFreeCourse,
  validateCourseCoupon, updateMe,
} from '../services/api';
import CourseCheckout from '../pages/CourseCheckout';

// The green boxes hold the page for OTP_GOOD_MS before it moves on.
configure({ asyncUtilTimeout: 3000 });

const course = (over = {}) => ({
  id: 'c1', slug: 'ux-101', title: 'UX 101', price: 999, total: 999, host_id: 'h1', delivery_mode: 'watch',
  profiles: { name: 'Jane Doe', username: 'jane', theme_color: '#123456' }, course_lessons: [], ...over,
});

// Stand-in for CourseEnrolled: exposes the router state checkout handed over.
let landed;
function Enrolled() {
  landed = useLocation();
  return <h1>enrolled page</h1>;
}
const enrolled = async () => {
  await screen.findByRole('heading', { level: 1, name: 'enrolled page' });
  expect(landed.pathname).toBe('/jane/courses/ux-101/enrolled');
  return landed.state;
};

const renderAt = (data) => {
  getCoursePublic.mockResolvedValue({ data });
  return render(
    <MemoryRouter initialEntries={['/jane/courses/ux-101/checkout']}>
      <Routes>
        <Route path="/:username/courses/:slug/checkout" element={<CourseCheckout />} />
        <Route path="/:username/courses/:slug/enrolled" element={<Enrolled />} />
      </Routes>
    </MemoryRouter>,
  );
};
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const details = () => screen.findByRole('heading', { level: 2, name: 'Your details' });
const ready = async () => { await details(); type(/^State/, 'Maharashtra'); };
const fillGuest = () => {
  type('Your name', 'Riya');
  type('Email', 'riya@example.com');
  type('WhatsApp number', '9876543210');
};
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
let rzp;

beforeEach(() => {
  vi.clearAllMocks();
  landed = null;
  // Desktop: the summary (and promo field) sits beside the step.
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: /min-width: 900px/.test(query), media: query,
    addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
  }));
  auth.user = null;
  auth.loginWithOtp = vi.fn().mockResolvedValue({ id: 'u1', name: 'Riya', phone: '+919876543210' });
  auth.loginWithCourseEmail = vi.fn().mockResolvedValue({ id: 'u1', name: 'Riya', email: 'riya@example.com' });
  auth.setMode = vi.fn();
  getCourseContent.mockRejectedValue({ response: { status: 403 } });
  sendOtp.mockResolvedValue({ data: { channels: { whatsapp: true } } });
  createCourseOrder.mockResolvedValue({ data: { razorpay_order_id: 'o1', amount: 99900, currency: 'INR', key: 'k', total: 999 } });
  verifyCoursePayment.mockResolvedValue({ data: {} });
  enrollFreeCourse.mockResolvedValue({ data: { course_id: 'c1' } });
  updateMe.mockResolvedValue({ data: {} });
  rzp = { opts: null, open: vi.fn(), on: vi.fn() };
  window.Razorpay = vi.fn(function Razorpay(opts) { rzp.opts = opts; return rzp; });
});
afterEach(() => { delete window.Razorpay; });

const payNow = (opts = rzp.opts) => opts.handler({ razorpay_payment_id: 'p1', razorpay_order_id: 'o1', razorpay_signature: 's' });

test('guest gets the code on WhatsApp, and Razorpay opens right after it', async () => {
  renderAt(course());
  await ready();
  fillGuest();
  expect(screen.getByText(/6-digit code/)).toBeTruthy();
  click('Send my code');
  expect(await screen.findByRole('heading', { level: 2, name: 'Enter the code' })).toBeTruthy();
  expect(sendOtp).toHaveBeenCalledTimes(1);
  expect(sendOtp).toHaveBeenCalledWith({ phone: '+919876543210', purpose: 'login' });
  expect(screen.getByText('+91 98765 43210')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Change number' })).toBeTruthy();
  type('6-digit code', '123456'); // checks itself: no Verify click
  await waitFor(() => expect(auth.loginWithOtp).toHaveBeenCalledWith('+919876543210', '123456'));
  expect(auth.loginWithCourseEmail).not.toHaveBeenCalled();
  expect(auth.setMode).toHaveBeenCalledWith('traveling');
  await waitFor(() => expect(rzp.open).toHaveBeenCalled());
  expect(createCourseOrder).toHaveBeenCalledWith(expect.objectContaining({ buyer_email: 'riya@example.com', buyer_phone: '9876543210' }));
  expect(rzp.opts.prefill).toEqual({ name: 'Riya', email: 'riya@example.com', contact: '9876543210' });
  expect(rzp.opts.theme.color).toBe('#123456');
  expect(updateMe).not.toHaveBeenCalled(); // the account already has a name
});

test('when WhatsApp cannot deliver, the code goes to the email and signs in by email', async () => {
  sendOtp.mockResolvedValueOnce({ data: { channels: { whatsapp: false } } });
  renderAt(course());
  await ready();
  fillGuest();
  click('Send my code');
  await screen.findByRole('heading', { level: 2, name: 'Enter the code' });
  expect(sendOtp).toHaveBeenNthCalledWith(2, { email: 'riya@example.com', purpose: 'course_email' });
  expect(screen.getByText('riya@example.com')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Change email' })).toBeTruthy();
  type('6-digit code', '123456');
  await waitFor(() => expect(auth.loginWithCourseEmail).toHaveBeenCalledWith('riya@example.com', '123456', 'Riya'));
  expect(auth.loginWithOtp).not.toHaveBeenCalled();
  await waitFor(() => expect(rzp.open).toHaveBeenCalled());
});

test('a new WhatsApp account gets the name typed at checkout', async () => {
  auth.loginWithOtp.mockResolvedValueOnce({ id: 'u2', phone: '+919876543210' });
  renderAt(course());
  await ready();
  fillGuest();
  click('Send my code');
  await screen.findByRole('heading', { level: 2, name: 'Enter the code' });
  type('6-digit code', '123456');
  await waitFor(() => expect(updateMe).toHaveBeenCalledWith({ name: 'Riya' }));
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalledWith(expect.objectContaining({ buyer_name: 'Riya' })));
});

test('a wrong code does not buy; the right one does', async () => {
  auth.loginWithOtp.mockRejectedValueOnce(new Error('Invalid OTP'));
  renderAt(course({ price: 0, total: 0 }));
  await details();
  fillGuest();
  click('Send my code');
  await screen.findByRole('heading', { level: 2, name: 'Enter the code' });
  type('6-digit code', '111111');
  await waitFor(() => expect(auth.loginWithOtp).toHaveBeenCalledTimes(1));
  expect(enrollFreeCourse).not.toHaveBeenCalled();
  type('6-digit code', '123456');
  await waitFor(() => expect(enrollFreeCourse).toHaveBeenCalledWith(expect.objectContaining({ buyer_email: 'riya@example.com' })));
  expect(await enrolled()).toMatchObject({ amount_paid: 0 });
});

test('signed-in buyer skips the code, pays, and lands on /enrolled with the receipt', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '+919876543210', email: 'r@x.com' };
  renderAt(course());
  await ready();
  expect(screen.getByLabelText('WhatsApp number').value).toBe('9876543210');
  expect(screen.queryByText(/^Step \d of/)).toBeNull(); // one step only
  click('Pay ₹999');
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalledWith({
    course_id: 'c1', buyer_phone: '9876543210', buyer_state: 'Maharashtra', google_email: undefined, buyer_name: 'Riya', buyer_email: 'r@x.com', coupon_code: undefined,
  }));
  expect(sendOtp).not.toHaveBeenCalled();
  expect(rzp.open).toHaveBeenCalled();
  await payNow();
  expect(verifyCoursePayment).toHaveBeenCalledWith({
    course_id: 'c1', razorpay_payment_id: 'p1', razorpay_order_id: 'o1', razorpay_signature: 's',
  });
  expect(await enrolled()).toEqual({
    amount_paid: 999, discount: 0, code: null, paid_at: expect.any(String), receipt_email: 'r@x.com', receipt_phone: '+91 98765 43210',
  });
});

test('a phone-only account never shows or sends its placeholder email', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '+919876543210', email: 'p919876543210@users.meeticulous.app' };
  renderAt(course());
  await ready();
  expect(screen.getByLabelText('Email').value).toBe('');
  click('Pay ₹999');
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalledWith(expect.objectContaining({ buyer_email: undefined })));
});

test('closing Razorpay shows "Payment not finished" and Pay opens it again', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' };
  renderAt(course());
  await ready();
  click('Pay ₹999');
  await waitFor(() => expect(rzp.open).toHaveBeenCalledTimes(1));
  rzp.opts.modal.ondismiss();
  expect(await screen.findByRole('heading', { name: 'Payment not finished' })).toBeTruthy();
  expect(screen.getByText(/Secure payment via/)).toBeTruthy();
  click('Pay ₹999');
  await waitFor(() => expect(rzp.open).toHaveBeenCalledTimes(2));
});

test('a failed payment check never asks to pay again', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' };
  verifyCoursePayment.mockRejectedValue({ response: { status: 500 } });
  renderAt(course());
  await ready();
  click('Pay ₹999');
  await waitFor(() => expect(rzp.open).toHaveBeenCalled());
  await payNow();
  expect(await screen.findByRole('heading', { name: /couldn.t confirm your payment/ })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Contact support' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Pay/ })).toBeNull();
  expect(landed).toBeNull();
});

test('online course blocks the code until a valid Google email', async () => {
  renderAt(course({ delivery_mode: 'online' }));
  await ready();
  fillGuest();
  click('Send my code');
  expect(await screen.findByText(/Enter the Google email/)).toBeTruthy();
  type('Google email for the course folder', 'not-an-email');
  click('Send my code');
  expect(sendOtp).not.toHaveBeenCalled();
  type('Google email for the course folder', 'riya@gmail.com');
  click('Send my code');
  await waitFor(() => expect(sendOtp).toHaveBeenCalled());
});

test('free course: no State, no GSTIN, enrollFreeCourse and not Razorpay', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' };
  renderAt(course({ price: 0, total: 0 }));
  await details();
  expect(screen.queryByLabelText(/^State/)).toBeNull();
  expect(screen.queryByRole('button', { name: /GSTIN/ })).toBeNull();
  click('Get it free');
  await waitFor(() => expect(enrollFreeCourse).toHaveBeenCalledWith({
    course_id: 'c1', buyer_phone: '9876543210', buyer_state: undefined, google_email: undefined, buyer_name: 'Riya', buyer_email: undefined, coupon_code: undefined,
  }));
  expect(createCourseOrder).not.toHaveBeenCalled();
  expect(window.Razorpay).not.toHaveBeenCalled();
  expect(await enrolled()).toEqual({
    amount_paid: 0, discount: 0, code: null, paid_at: expect.any(String), receipt_email: null, receipt_phone: '+91 98765 43210',
  });
});

test('already_owned order error goes to /enrolled with no receipt', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' };
  createCourseOrder.mockRejectedValue({ response: { status: 400, data: { message: 'You already own this course', already_owned: true } } });
  renderAt(course());
  await ready();
  click('Pay ₹999');
  expect(await enrolled()).toBeNull();
  expect(window.Razorpay).not.toHaveBeenCalled();
});

test('signed-in buyer who already owns the course is sent to /enrolled on load', async () => {
  auth.user = { id: 'u1', name: 'Riya' };
  getCourseContent.mockResolvedValue({ data: { course_lessons: [] } });
  renderAt(course());
  expect(await enrolled()).toBeNull();
});

test('host viewing own course sees "This is your course" and no form', async () => {
  auth.user = { id: 'h1', name: 'Jane' };
  getCourseContent.mockResolvedValue({ data: { course_lessons: [] } });
  renderAt(course());
  expect(await screen.findByRole('heading', { name: 'This is your course' })).toBeTruthy();
  expect(screen.queryByLabelText('Your name')).toBeNull();
  expect(screen.queryByRole('button', { name: /Pay|Send my code/ })).toBeNull();
  expect(screen.getByRole('link', { name: 'Back to the course' })).toBeTruthy();
});

test('checkout is noindex and the host bar names the course', async () => {
  renderAt(course());
  await ready();
  expect(screen.getByRole('banner').textContent).toContain('UX 101by Jane Doe');
  await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(/\/jane\/courses\/ux-101$/);
});

test('summary: struck compare price, no fee lines at zero, every charge on its own line otherwise', async () => {
  const { unmount } = renderAt(course({ compare_price: 1499 }));
  await ready();
  expect(screen.getByText('₹1,499').tagName).toBe('S');
  expect(screen.queryByText('Platform Fee')).toBeNull();
  expect(screen.getByText('Inclusive of all taxes')).toBeTruthy();
  unmount();
  renderAt(course({ total: 1009, platform_fee: 8.47, platform_fee_gst: 1.53, gst_rate: 0.18 }));
  await ready();
  expect(screen.getByText('Platform Fee')).toBeTruthy();
  expect(screen.getByText('₹8.47')).toBeTruthy();
  expect(screen.getByText('GST on Platform Fee (18%)')).toBeTruthy();
  expect(screen.getAllByText('₹1,009').length).toBeGreaterThan(0);
});

const signedIn = () => { auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' }; };
const applyCode = async (code) => {
  click('Add a promo code');
  expect(screen.getByRole('button', { name: 'Apply' }).disabled).toBe(true);
  type('Promo code', code);
  click('Apply');
};

test('a valid promo code shows the discount line + new total and is sent on create-order', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'SAVE200' } });
  renderAt(course());
  await ready();
  await applyCode('save200');
  expect(await screen.findByText('Discount (SAVE200)')).toBeTruthy();
  expect(validateCourseCoupon).toHaveBeenCalledWith({ course_id: 'c1', code: 'save200' });
  expect(screen.getByText('−₹200')).toBeTruthy();
  click('Pay ₹799');
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalledWith(expect.objectContaining({ course_id: 'c1', coupon_code: 'SAVE200' })));
});

test('an invalid promo code shows the server message', async () => {
  signedIn();
  validateCourseCoupon.mockRejectedValue({ response: { status: 400, data: { message: 'This code has expired' } } });
  renderAt(course());
  await ready();
  await applyCode('OLD');
  expect(await screen.findByText('This code has expired')).toBeTruthy();
  expect(screen.queryByText(/^Discount \(/)).toBeNull();
});

test('a code that makes it free enrolls without Razorpay', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 999, total: 0, code: 'FREE' } });
  renderAt(course());
  await ready();
  await applyCode('FREE');
  fireEvent.click(await screen.findByRole('button', { name: 'Get it free' }));
  await waitFor(() => expect(enrollFreeCourse).toHaveBeenCalledWith(expect.objectContaining({ course_id: 'c1', coupon_code: 'FREE' })));
  expect(window.Razorpay).not.toHaveBeenCalled();
  expect(await enrolled()).toMatchObject({ amount_paid: 0, discount: 999, code: 'FREE' });
});

test('free_with_code 400 from create-order enrolls free', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 100, total: 899, code: 'EDGE' } });
  createCourseOrder.mockRejectedValue({ response: { status: 400, data: { message: 'Free with code', free_with_code: true } } });
  renderAt(course());
  await ready();
  await applyCode('EDGE');
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹899' }));
  await waitFor(() => expect(enrollFreeCourse).toHaveBeenCalledWith(expect.objectContaining({ coupon_code: 'EDGE' })));
  expect(await enrolled()).toMatchObject({ amount_paid: 0, discount: 999, code: 'EDGE' });
});

test('a code rejected at create-order clears the promo and shows the message', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'USED' } });
  createCourseOrder.mockRejectedValue({ response: { status: 400, data: { message: 'This code has been fully used' } } });
  renderAt(course());
  await ready();
  await applyCode('USED');
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹799' }));
  expect(await screen.findByRole('button', { name: 'Pay ₹999' })).toBeTruthy();
  expect(screen.queryByText('Discount (USED)')).toBeNull();
  expect(screen.getAllByText('This code has been fully used').length).toBeGreaterThan(0);
});

test('Remove promo code puts the full price back', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'SAVE200' } });
  renderAt(course());
  await ready();
  await applyCode('SAVE200');
  fireEvent.click(await screen.findByRole('button', { name: 'Remove promo code' }));
  expect(screen.getByRole('button', { name: 'Add a promo code' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Pay ₹999' })).toBeTruthy();
});

test('a guest keeps the promo after signing in with the code', async () => {
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'SAVE200' } });
  auth.loginWithOtp = vi.fn().mockImplementation(async () => {
    const u = { id: 'u1', name: 'Riya', phone: '+919876543210' };
    auth.user = u; // real AuthContext setUser -> re-render with a user
    return u;
  });
  renderAt(course());
  await ready();
  await applyCode('SAVE200');
  await screen.findByText('Discount (SAVE200)');
  fillGuest();
  click('Send my code');
  await screen.findByRole('heading', { level: 2, name: 'Enter the code' });
  type('6-digit code', '123456');
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalledWith(expect.objectContaining({ coupon_code: 'SAVE200' })));
});

test('an unrelated 400 at create-order keeps the promo', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'SAVE200' } });
  createCourseOrder.mockRejectedValue({ response: { status: 400, data: { message: 'Enter a valid email' } } });
  renderAt(course());
  await ready();
  await applyCode('SAVE200');
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹799' }));
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalled());
  expect(await screen.findByText('Discount (SAVE200)')).toBeTruthy();
});

test('WhatsApp number keeps 10 digits, drops a pasted +91, and a fixed field clears its error', async () => {
  renderAt(course());
  await ready();
  type('Your name', 'Riya');
  type('Email', 'riya@example.com');
  const phone = screen.getByLabelText('WhatsApp number');
  fireEvent.change(phone, { target: { value: '+91 98765 43210 77' } });
  expect(phone.value).toBe('9876543210');
  fireEvent.change(phone, { target: { value: '12345' } });
  click('Send my code');
  expect(await screen.findByText('Enter a 10-digit mobile number')).toBeTruthy();
  fireEvent.change(phone, { target: { value: '9876543210' } });
  expect(screen.queryByText('Enter a 10-digit mobile number')).toBeNull();
});

test('requires a recognized state before sending a guest code on a paid course', async () => {
  renderAt(course());
  await details();
  fillGuest();
  // Two states start with "Utt", so nothing is picked until the buyer chooses one.
  type(/^State/, 'Utt');
  click('Send my code');
  expect(screen.getByText('Choose your state')).toBeTruthy();
  expect(sendOtp).not.toHaveBeenCalled();
});

test('paid checkout promises no invoice and asks for no GSTIN (no Meeticulous invoice on goods)', async () => {
  signedIn();
  renderAt(course());
  await ready();
  expect(screen.queryByText(/invoice/i)).toBeNull();
  expect(screen.queryByRole('button', { name: /GSTIN/ })).toBeNull();
  expect(screen.getByText('For tax records.')).toBeTruthy();
  click('Pay ₹999');
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalled());
  expect(createCourseOrder.mock.calls[0][0]).not.toHaveProperty('buyer_gstin');
  await payNow();
  expect(verifyCoursePayment.mock.calls[0][0]).not.toHaveProperty('buyer_address');
});

describe('code boxes', () => {
  const toCode = async () => {
    renderAt(course());
    await ready();
    fillGuest();
    click('Send my code');
    await screen.findByRole('heading', { level: 2, name: 'Enter the code' });
    return document.querySelector('.otp-slots');
  };

  test('green after the server accepts the code, with the screen held still, then the payment', async () => {
    auth.loginWithOtp.mockImplementation(async () => { auth.user = { id: 'u1', name: 'Riya', phone: '+919876543210' }; return auth.user; });
    const boxes = await toCode();
    type('6-digit code', '123456');
    await waitFor(() => expect(boxes.className).toContain('is-good'));
    expect(screen.getByText('Step 2 of 2')).toBeTruthy(); // signing in must not move the boxes
    expect(createCourseOrder).not.toHaveBeenCalled();
    await waitFor(() => expect(rzp.open).toHaveBeenCalled());
  });

  test('a wrong code shakes; a lost connection does not', async () => {
    auth.loginWithOtp.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Invalid code' } } });
    const boxes = await toCode();
    type('6-digit code', '000000');
    await waitFor(() => expect(boxes.className).toContain('is-bad'));
    expect(screen.getByRole('alert').textContent).toBe('Invalid code');
    await waitFor(() => expect(boxes.className).not.toMatch(/is-/));
    auth.loginWithOtp.mockRejectedValueOnce(new Error('Network Error'));
    type('6-digit code', '111111');
    await waitFor(() => expect(auth.loginWithOtp).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.getByLabelText('6-digit code').disabled).toBe(false));
    expect(boxes.className).not.toMatch(/is-/);
  });
});
