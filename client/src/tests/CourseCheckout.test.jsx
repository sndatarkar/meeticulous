/**
 * Course checkout (/:username/courses/:slug/checkout): guest WhatsApp code, signed-in
 * skip, online Google email gate, every success → /enrolled with the receipt state, noindex,
 * host's own course.
 */
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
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
}));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));
const auth = vi.hoisted(() => ({ user: null, loginWithOtp: null, setMode: null }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

import {
  getCoursePublic, getCourseContent, sendOtp, createCourseOrder, verifyCoursePayment, enrollFreeCourse,
  validateCourseCoupon,
} from '../services/api';
import CourseCheckout from '../pages/CourseCheckout';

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
const ready = () => screen.findByRole('heading', { level: 1, name: 'Your details' });
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
let rzp;

beforeEach(() => {
  vi.clearAllMocks();
  landed = null;
  auth.user = null;
  auth.loginWithOtp = vi.fn().mockResolvedValue({ id: 'u1', name: 'Riya', phone: '9876543210' });
  auth.setMode = vi.fn();
  getCourseContent.mockRejectedValue({ response: { status: 403 } });
  sendOtp.mockResolvedValue({ data: {} });
  createCourseOrder.mockResolvedValue({ data: { razorpay_order_id: 'o1', amount: 99900, currency: 'INR', key: 'k', total: 999 } });
  verifyCoursePayment.mockResolvedValue({ data: {} });
  enrollFreeCourse.mockResolvedValue({ data: { course_id: 'c1' } });
  rzp = { opts: null, open: vi.fn(), on: vi.fn() };
  window.Razorpay = vi.fn(function Razorpay(opts) { rzp.opts = opts; return rzp; });
});
afterEach(() => { delete window.Razorpay; });

test('guest sees Details then Code after Continue (sendOtp called with purpose login)', async () => {
  renderAt(course());
  await ready();
  type('Name', 'Riya');
  type('WhatsApp number', '9876543210');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByRole('heading', { level: 1, name: "Check it's you" })).toBeTruthy();
  expect(sendOtp).toHaveBeenCalledWith({ phone: '9876543210', purpose: 'login' });
  expect(screen.getByText("We'll send a 6-digit code to your WhatsApp. It signs you in, so this course lands in Your courses.")).toBeTruthy();
  type('6-digit code', '123456');
  await waitFor(() => expect(auth.loginWithOtp).toHaveBeenCalledWith('9876543210', '123456'));
  expect(auth.setMode).toHaveBeenCalledWith('traveling');
  fireEvent.click(await screen.findByRole('button', { name: 'Pay ₹999' }));
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalled());
  expect(rzp.opts.prefill).toEqual({ name: 'Riya', email: undefined, contact: '9876543210' });
  expect(rzp.opts.theme.color).toBe('#123456');
});

test('signed-in buyer skips the code step and creates the order', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '9876543210', email: 'r@x.com' };
  renderAt(course());
  await ready();
  expect(screen.queryByLabelText('WhatsApp number')).toBeNull();
  expect(screen.getByText(/Signed in as/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pay ₹999' }));
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalledWith({
    course_id: 'c1', google_email: undefined, buyer_name: 'Riya', buyer_email: 'r@x.com',
  }));
  expect(sendOtp).not.toHaveBeenCalled();
  expect(rzp.open).toHaveBeenCalled();
  await rzp.opts.handler({ razorpay_payment_id: 'p1', razorpay_order_id: 'o1', razorpay_signature: 's' });
  expect(verifyCoursePayment).toHaveBeenCalledWith({
    course_id: 'c1', razorpay_payment_id: 'p1', razorpay_order_id: 'o1', razorpay_signature: 's',
  });
  expect(await enrolled()).toEqual({
    amount_paid: 999, discount: 0, code: null, paid_at: expect.any(String), receipt_email: 'r@x.com',
  });
});

test('online course blocks Continue until a valid Google email', async () => {
  renderAt(course({ delivery_mode: 'online' }));
  await ready();
  type('Name', 'Riya');
  type('WhatsApp number', '9876543210');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByText(/Enter the Google email/)).toBeTruthy();
  type('Google email to share the course folder with', 'not-an-email');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(sendOtp).not.toHaveBeenCalled();
  type('Google email to share the course folder with', 'riya@gmail.com');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(sendOtp).toHaveBeenCalled());
});

test('free course calls enrollFreeCourse, not createCourseOrder', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' };
  renderAt(course({ price: 0, total: 0 }));
  await ready();
  fireEvent.click(screen.getByRole('button', { name: 'Get it free' }));
  await waitFor(() => expect(enrollFreeCourse).toHaveBeenCalledWith({
    course_id: 'c1', google_email: undefined, buyer_name: 'Riya', buyer_email: undefined,
  }));
  expect(createCourseOrder).not.toHaveBeenCalled();
  expect(window.Razorpay).not.toHaveBeenCalled();
  expect(await enrolled()).toEqual({
    amount_paid: 0, discount: 0, code: null, paid_at: expect.any(String), receipt_email: null,
  });
});

test('already_owned order error goes to /enrolled with no receipt', async () => {
  auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' };
  createCourseOrder.mockRejectedValue({ response: { status: 400, data: { message: 'You already own this course', already_owned: true } } });
  renderAt(course());
  await ready();
  fireEvent.click(screen.getByRole('button', { name: 'Pay ₹999' }));
  expect(await enrolled()).toBeNull();
  expect(window.Razorpay).not.toHaveBeenCalled();
});

test('signed-in buyer who already owns the course is sent to /enrolled on load', async () => {
  auth.user = { id: 'u1', name: 'Riya' };
  getCourseContent.mockResolvedValue({ data: { course_lessons: [] } });
  renderAt(course());
  expect(await enrolled()).toBeNull();
  expect(screen.queryByRole('button', { name: /Pay/ })).toBeNull();
});

test('host viewing own course sees "This is your course." and no form', async () => {
  auth.user = { id: 'h1', name: 'Jane' };
  getCourseContent.mockResolvedValue({ data: { course_lessons: [] } });
  renderAt(course());
  expect(await screen.findByText('This is your course.')).toBeTruthy();
  expect(screen.queryByLabelText('Name')).toBeNull();
  expect(screen.queryByRole('button', { name: /Pay|Continue/ })).toBeNull();
});

test('checkout is noindex', async () => {
  renderAt(course());
  await ready();
  await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(/\/jane\/courses\/ux-101$/);
});

test('no step list and no platform fee row; shows the tax line and struck compare price', async () => {
  renderAt(course({ compare_price: 1499 }));
  await ready();
  expect(screen.queryByRole('list', { name: 'Checkout steps' })).toBeNull();
  expect(screen.queryByText('Platform fee')).toBeNull();
  expect(screen.getByText('Inclusive of all taxes')).toBeTruthy();
  expect(screen.getByText('Course price')).toBeTruthy();
  expect(screen.getByText('₹1,499').tagName).toBe('S');
});

const signedIn = () => { auth.user = { id: 'u1', name: 'Riya', phone: '9876543210' }; };
const applyCode = async (code) => {
  fireEvent.click(screen.getByRole('button', { name: /Have a promo code/ }));
  type('Promo code', code);
  fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
};

test('a valid promo code shows the promo row + new total and is sent on create-order', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'SAVE200' } });
  renderAt(course());
  await ready();
  await applyCode('save200');
  expect(await screen.findByText('Promo (SAVE200)')).toBeTruthy();
  expect(validateCourseCoupon).toHaveBeenCalledWith({ course_id: 'c1', code: 'save200' });
  expect(screen.getByText('−₹200')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Pay ₹799' }));
  await waitFor(() => expect(createCourseOrder).toHaveBeenCalledWith(expect.objectContaining({ course_id: 'c1', coupon_code: 'SAVE200' })));
});

test('an invalid promo code shows the server message', async () => {
  signedIn();
  validateCourseCoupon.mockRejectedValue({ response: { status: 400, data: { message: 'This code has expired' } } });
  renderAt(course());
  await ready();
  await applyCode('OLD');
  expect(await screen.findByText('This code has expired')).toBeTruthy();
  expect(screen.queryByText(/^Promo \(/)).toBeNull();
});

test('free_with_code falls through to enrollFreeCourse', async () => {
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
  expect(screen.queryByText('Promo (USED)')).toBeNull();
  expect(screen.getAllByText('This code has been fully used').length).toBeGreaterThan(0);
});

test('Remove returns to the Have a promo code link', async () => {
  signedIn();
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'SAVE200' } });
  renderAt(course());
  await ready();
  await applyCode('SAVE200');
  fireEvent.click(await screen.findByRole('button', { name: 'Remove promo code' }));
  expect(screen.getByRole('button', { name: /Have a promo code/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Pay ₹999' })).toBeTruthy();
});

test('a guest keeps the promo after signing in with the code', async () => {
  validateCourseCoupon.mockResolvedValue({ data: { ok: true, discount: 200, total: 799, code: 'SAVE200' } });
  auth.loginWithOtp = vi.fn().mockImplementation(async () => {
    const u = { id: 'u1', name: 'Riya', phone: '9876543210' };
    auth.user = u; // real AuthContext setUser -> re-render with a user
    return u;
  });
  renderAt(course());
  await ready();
  await applyCode('SAVE200');
  await screen.findByText('Promo (SAVE200)');
  type('Name', 'Riya');
  type('WhatsApp number', '9876543210');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await screen.findByRole('heading', { level: 1, name: "Check it's you" });
  type('6-digit code', '123456');
  expect(await screen.findByRole('button', { name: 'Pay ₹799' })).toBeTruthy();
  expect(screen.getByText('Promo (SAVE200)')).toBeTruthy();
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
  expect(screen.getByText('Promo (SAVE200)')).toBeTruthy();
});

test('WhatsApp number keeps 10 digits, drops a pasted +91, and a fixed field clears its error', async () => {
  renderAt(course());
  await ready();
  type('Name', 'Riya');
  const phone = screen.getByLabelText('WhatsApp number');
  fireEvent.change(phone, { target: { value: '+91 98765 43210 77' } });
  expect(phone.value).toBe('9876543210');
  fireEvent.change(phone, { target: { value: '12345' } });
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(await screen.findByText('Enter a 10-digit mobile number')).toBeTruthy();
  fireEvent.change(phone, { target: { value: '9876543210' } });
  expect(screen.queryByText('Enter a 10-digit mobile number')).toBeNull();
});
