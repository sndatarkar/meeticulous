/**
 * tests/ServiceBooking.test.jsx
 * Service checkout on the shared frame (CheckoutFrame): time → details → code →
 * Razorpay → booked. jsdom has no media queries, so this is the phone layout.
 */
import { render, screen, waitFor, fireEvent, within, configure } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getServiceBySlug:   vi.fn(),
  sendOtp:            vi.fn(),
  verifyOtp:          vi.fn(),
  createBooking:      vi.fn(),
  getBookedSlots:     vi.fn().mockResolvedValue({ data: [] }),
  getAvailableSlots:  vi.fn().mockResolvedValue({ data: { slots: [] } }),
  createPaymentOrder: vi.fn(),
  verifyPayment:      vi.fn(),
  validateCoupon:     vi.fn(),
  getHostReviews:     vi.fn().mockResolvedValue({ data: { avg: 0, count: 0 } }),
  invoiceUrl:         vi.fn(),
  getFeatureFlags:    vi.fn().mockResolvedValue({ data: {} }), // coupons flag off → no coupon field
}));

// The global setup mock's default export isn't callable, but the ?slot deep link
// calls toast("…") directly when the picked slot is gone. Make it a callable spy.
vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn() });
  return { default: toast, toast, Toaster: () => null };
});

// Confetti draws on a canvas, which jsdom does not have.
vi.mock('../utils/celebration', () => ({ fireCelebration: vi.fn() }));

let mockUser = null; // guest by default
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser }),
}));

// Spy on the analytics bus only; EVENTS and everything else stay real.
vi.mock('../services/analytics', async () => {
  const actual = await vi.importActual('../services/analytics');
  return { ...actual, analytics: { ...actual.analytics, track: vi.fn() } };
});

import {
  getServiceBySlug, sendOtp, verifyOtp, createBooking, getAvailableSlots, createPaymentOrder,
} from '../services/api';
import toast from 'react-hot-toast';
import ServiceBooking from '../pages/ServiceBooking';
import { analytics, EVENTS } from '../services/analytics';

// The green boxes hold the page for OTP_GOOD_MS before it moves on.
configure({ asyncUtilTimeout: 3000 });

const HOST = {
  id: 'v1', name: 'Jane Vendor', username: 'jane-vendor',
  profession: 'Life Coach', bio: 'I help.', profile_image: '',
  cover_image: '', theme_color: '#2E1065', plan: 'explorer',
  google_calendar_connected: false,
};

const SERVICE = {
  id: 's1', title: 'Consultation', slug: 'consultation',
  price: 0, duration: 30, meeting_mode: 'online',
};
const PAID = { ...SERVICE, price: 500 };

const AVAILABILITY = {
  timezone: 'Asia/Kolkata',
  weekly_schedule: Object.fromEntries(
    ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
      .map((d) => [d, [{ start: '09:00', end: '17:00' }]]),
  ),
};

// Three days out at 10:00 IST (04:30Z): always in the future, any month.
const day = new Date(Date.now() + 3 * 864e5);
const ymd = new Date(day.getTime() + 5.5 * 36e5).toISOString().slice(0, 10);
const SLOT = `${ymd}T04:30:00.000Z`;

const renderAt = (path = '/jane-vendor/booking/consultation') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/:profileSlug/booking/:serviceSlug" element={<ServiceBooking />} />
      </Routes>
    </MemoryRouter>,
  );

const serve = (service = SERVICE, extra = {}) =>
  getServiceBySlug.mockResolvedValue({ data: { host: HOST, service, availability: AVAILABILITY, ...extra } });

// Lands on the details step through a community slot link, with the form filled.
const toDetails = async ({ service = SERVICE, extra = {}, slots = ['10:00'] } = {}) => {
  serve(service, extra);
  getAvailableSlots.mockResolvedValue({ data: { slots } });
  const utils = renderAt(`/jane-vendor/booking/consultation?slot=${encodeURIComponent(SLOT)}`);
  await screen.findByText(/who.s coming/i, {}, { timeout: 5000 });
  fireEvent.change(utils.container.querySelector('#bk-name'), { target: { value: 'Riya Sharma' } });
  fireEvent.change(utils.container.querySelector('#bk-email'), { target: { value: 'riya@example.com' } });
  fireEvent.change(utils.container.querySelector('#bk-phone'), { target: { value: '9876543210' } });
  const state = utils.container.querySelector('#bk-state');
  if (state) fireEvent.change(state, { target: { value: 'Maharashtra' } });
  return utils;
};

const enterOtp = (container) => {
  const input = container.querySelector('input[autocomplete="one-time-code"]');
  fireEvent.change(input, { target: { value: '123456' } });
};

const names = () => analytics.track.mock.calls.map((c) => c[0]);
const propsOf = (name) => analytics.track.mock.calls.filter((c) => c[0] === name).map((c) => c[1]);
const countOf = (name) => names().filter((n) => n === name).length;

let razorpay;
beforeEach(() => {
  analytics.track.mockClear(); toast.error.mockClear();
  sendOtp.mockReset(); verifyOtp.mockReset(); createBooking.mockReset(); createPaymentOrder.mockReset();
  getAvailableSlots.mockResolvedValue({ data: { slots: [] } });
  mockUser = null;
  razorpay = { open: vi.fn(), on: vi.fn(), options: null };
  window.Razorpay = vi.fn(function Razorpay(options) { razorpay.options = options; return razorpay; });
});
afterAll(() => { delete window.Razorpay; mockUser = null; });

// ── Loading / error states ────────────────────────────────────────────────────

describe('ServiceBooking — loading/error', () => {
  test('shows loading state while loading', () => {
    getServiceBySlug.mockReturnValueOnce(new Promise(() => {}));
    renderAt();
    expect(screen.getByText(/setting up your booking/i)).toBeTruthy();
  });

  test('says the service did not load when the API fails', async () => {
    getServiceBySlug.mockRejectedValueOnce(new Error('Not found'));
    renderAt();
    await screen.findByText(/service didn’t load/i);
  });
});

// ── The frame: host bar, title, price sheet ──────────────────────────────────

describe('ServiceBooking — checkout frame', () => {
  test('the top bar names the service and host, and Back goes to the profile', async () => {
    serve();
    renderAt();
    await screen.findByText('When works for you?');
    expect(screen.getByRole('banner').textContent).toContain('Consultationby Jane Vendor');
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/jane-vendor');
  });

  test('the service title is the page’s one h1, with the description kept in the DOM', async () => {
    serve({ ...SERVICE, description: 'A focused call.' });
    renderAt();
    await screen.findByText('When works for you?');
    const h1 = document.querySelectorAll('h1');
    expect(h1).toHaveLength(1);
    expect(h1[0].textContent).toMatch(/^Consultation · 30 min · Online/);
    expect(screen.getByText('A focused call.')).toBeTruthy();
  });

  test('tapping the price opens the summary: lines, total and refund rule, in rupees', async () => {
    serve(PAID, { bookingFee: 10, platformFee: 8.47, feeOnly: false });
    renderAt();
    fireEvent.click(await screen.findByRole('button', { name: /show summary, total ₹510/i }));
    const sheet = (await screen.findByText('Your booking')).closest('dialog');
    expect(within(sheet).getByText('Your booking')).toBeTruthy();
    expect(within(sheet).getByText('₹500')).toBeTruthy();
    expect(within(sheet).getByText('Platform Fee')).toBeTruthy();
    expect(within(sheet).getByText('₹8.47')).toBeTruthy();
    expect(within(sheet).getByText('GST on Platform Fee (18%)')).toBeTruthy();
    expect(within(sheet).getByText('₹1.53')).toBeTruthy();
    expect(within(sheet).getByText('Inclusive of all taxes')).toBeTruthy();
    expect(within(sheet).getByText('₹510')).toBeTruthy();
    expect(within(sheet).getByText(/full refund if you cancel 24h or more before/i)).toBeTruthy();
  });

  test('the summary title opens the service page; no description, Read more or Next line', async () => {
    serve({ ...PAID, description: 'A calm hour.' });
    renderAt();
    fireEvent.click(await screen.findByRole('button', { name: /show summary/i }));
    const sheet = within((await screen.findByText('Your booking')).closest('dialog'));
    const link = sheet.getByRole('link', { name: 'Consultation', hidden: true });
    expect(link.getAttribute('href')).toBe('/jane-vendor/consultation');
    expect(link.hasAttribute('data-no-transition')).toBe(true); // else the page transition drops the back link's state
    expect(sheet.queryByText('A calm hour.')).toBeNull();
    expect(screen.queryByText('Read more')).toBeNull();
    expect(screen.queryByText(/^Next:/)).toBeNull();
  });

  test('a free service shows Free', async () => {
    serve(SERVICE, { feeOnly: false });
    renderAt();
    expect(await screen.findByRole('button', { name: /total free/i })).toBeTruthy();
  });
});

// ── Pick a time ──────────────────────────────────────────────────────────────

describe('ServiceBooking — time step', () => {
  test('Continue stays off until a time is picked', async () => {
    serve();
    getAvailableSlots.mockResolvedValue({ data: { slots: ['09:30', '10:00'] } });
    renderAt();
    expect((await screen.findByRole('button', { name: 'Pick a time' })).disabled).toBe(true);
    fireEvent.click(await screen.findByRole('button', { name: '9:30 AM' }));
    expect(screen.getByRole('button', { name: 'Continue' }).disabled).toBe(false);
  });

  test('days start today and times say India time', async () => {
    serve();
    renderAt();
    await screen.findByText('When works for you?');
    expect(document.querySelector('.ck-chip').textContent).toMatch(/^Today/);
    expect(screen.getByText(/times are in india time/i)).toBeTruthy();
  });

  test('an open slot link skips straight to the details step', async () => {
    serve();
    getAvailableSlots.mockResolvedValue({ data: { slots: ['09:30', '10:00', '10:30'] } });
    renderAt(`/jane-vendor/booking/consultation?slot=${encodeURIComponent(SLOT)}`);
    await screen.findByText(/who.s coming/i, {}, { timeout: 5000 });
    expect(getAvailableSlots).toHaveBeenCalledWith('v1', 's1', ymd);
  });

  // On a busy machine React pauses after 5ms of work. If the times land in that pause,
  // "loading started" and "loading finished" collapse into one render. The busy-wait
  // makes that happen every time.
  test('an open slot still skips ahead when its times arrive before loading shows', async () => {
    serve();
    getAvailableSlots.mockImplementation(() => {
      const until = performance.now() + 20;
      while (performance.now() < until);
      return Promise.resolve({ data: { slots: ['10:00'] } });
    });
    renderAt(`/jane-vendor/booking/consultation?slot=${encodeURIComponent(SLOT)}`);
    await screen.findByText(/who.s coming/i, {}, { timeout: 5000 });
  });

  test('a taken slot stays on the time step for that day', async () => {
    serve();
    getAvailableSlots.mockResolvedValue({ data: { slots: ['11:00'] } });
    renderAt(`/jane-vendor/booking/consultation?slot=${encodeURIComponent(SLOT)}`);
    await waitFor(() => expect(getAvailableSlots).toHaveBeenCalledWith('v1', 's1', ymd));
    await screen.findByText(/when works for you/i);
    expect(screen.queryByText(/who.s coming/i)).toBeNull();
  });
});

// ── Details ──────────────────────────────────────────────────────────────────

describe('ServiceBooking — details step', () => {
  test('missing details show under their fields and nothing is sent', async () => {
    const { container } = await toDetails({ service: PAID });
    fireEvent.change(container.querySelector('#bk-name'), { target: { value: '' } });
    fireEvent.change(container.querySelector('#bk-email'), { target: { value: 'riya' } });
    fireEvent.change(container.querySelector('#bk-state'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    expect(screen.getByText('Enter your name.')).toBeTruthy();
    expect(screen.getByText(/enter a full email/i)).toBeTruthy();
    expect(screen.getByText(/type 3 letters and pick your state/i)).toBeTruthy();
    expect(sendOtp).not.toHaveBeenCalled();
  });

  test('the state fills in after 3 letters, keeps the rest selected, and can be changed', async () => {
    const { container } = await toDetails({ service: PAID });
    const state = container.querySelector('#bk-state');
    fireEvent.change(state, { target: { value: '' } });
    fireEvent.change(state, { target: { value: 'mah' } });
    expect(state.value).toBe('Maharashtra');
    expect(state.selectionStart).toBe(3);
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    expect(state.value).toBe('');
    fireEvent.change(state, { target: { value: 'utt' } });
    const list = screen.getByRole('listbox', { name: 'Matching states' });
    expect(within(list).getAllByRole('option').map((o) => o.textContent)).toEqual(['Uttar Pradesh', 'Uttarakhand']);
    fireEvent.click(within(list).getByRole('option', { name: 'Uttarakhand' }));
    expect(state.value).toBe('Uttarakhand');
  });

  test('a free booking asks no state', async () => {
    const { container } = await toDetails({ extra: { feeOnly: false } });
    expect(container.querySelector('#bk-state')).toBeNull();
  });
});

// ── Code: says where it really went ──────────────────────────────────────────
// WhatsApp OTP has no live provider yet, so the code goes to email only. The screen
// must say where the code actually went, or guests wait on WhatsApp forever.
describe('ServiceBooking — code step names the real delivery channel', () => {
  test('email-only delivery → "Sent to <email>", no WhatsApp claim', async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: false, email: true } } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByText('Enter the code');
    expect(screen.getByText('riya@example.com')).toBeTruthy();
    expect(screen.queryByText(/whatsapp/i)).toBeNull();
  });

  test('older server (no channels field) → email', async () => {
    sendOtp.mockResolvedValue({ data: { message: 'Verification code sent' } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByText(/check your spam folder/i);
  });

  test('WhatsApp delivery live → "Sent on WhatsApp"', async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: true, email: true } } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByText(/sent on whatsapp/i);
  });
});

// ── Paying: Razorpay opens by itself ─────────────────────────────────────────

describe('ServiceBooking — payment', () => {
  const PAID_EXTRA = { bookingFee: 10, platformFee: 8.47, feeOnly: false };
  const ORDER = { data: { key: 'k', amount: 51000, currency: 'INR', razorpay_order_id: 'o1' } };
  const signIn = () => { mockUser = { id: 'u1', email: 'riya@example.com' }; };

  test('Razorpay opens right after booking when the total is the one shown', async () => {
    signIn();
    createBooking.mockResolvedValue({ data: { id: 'b1', customer_total: 510 } });
    createPaymentOrder.mockResolvedValue(ORDER);
    await toDetails({ service: PAID, extra: PAID_EXTRA });
    fireEvent.click(screen.getByRole('button', { name: /swipe to pay\. pay ₹510/i }));
    await waitFor(() => expect(razorpay.open).toHaveBeenCalledTimes(1));
    expect(createPaymentOrder).toHaveBeenCalledWith({ booking_id: 'b1', guest_email: 'riya@example.com' });
    expect(countOf(EVENTS.CHECKOUT_STARTED)).toBe(1);
  });

  test('closing Razorpay leaves "Payment not finished" with a Pay button and no way back', async () => {
    signIn();
    createBooking.mockResolvedValue({ data: { id: 'b1', customer_total: 510 } });
    createPaymentOrder.mockResolvedValue(ORDER);
    await toDetails({ service: PAID, extra: PAID_EXTRA });
    fireEvent.click(screen.getByRole('button', { name: /swipe to pay/i }));
    await waitFor(() => expect(razorpay.open).toHaveBeenCalled());
    razorpay.options.modal.ondismiss();
    await screen.findByText('Payment not finished');
    expect(screen.getByRole('button', { name: /swipe to pay\. pay ₹510/i })).toBeTruthy();
    // Back leaves for the profile: it never reopens the form, which could book twice.
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/jane-vendor');
  });

  test('a total that changed on the server is shown first, and Razorpay waits for Pay', async () => {
    signIn();
    createBooking.mockResolvedValue({ data: { id: 'b1', customer_total: 610 } });
    await toDetails({ service: PAID, extra: PAID_EXTRA });
    fireEvent.click(screen.getByRole('button', { name: /swipe to pay\. pay ₹510/i }));
    await screen.findByText('Check the new total');
    expect(screen.getByRole('button', { name: /swipe to pay\. pay ₹610/i })).toBeTruthy();
    expect(razorpay.open).not.toHaveBeenCalled();
  });

  test('a slot taken before paying says so and offers another time', async () => {
    signIn();
    createBooking.mockResolvedValue({ data: { id: 'b1', customer_total: 510 } });
    createPaymentOrder.mockRejectedValue({ response: { status: 409, data: { message: 'This slot is no longer available.' } } });
    await toDetails({ service: PAID, extra: PAID_EXTRA });
    fireEvent.click(screen.getByRole('button', { name: /swipe to pay/i }));
    await screen.findByText('That time was just taken');
    fireEvent.click(screen.getByRole('button', { name: 'Pick another time' }));
    await screen.findByText('When works for you?');
  });

  test('on a phone, paying takes a swipe: a plain tap does not open Razorpay', async () => {
    signIn();
    createBooking.mockResolvedValue({ data: { id: 'b1', customer_total: 510 } });
    await toDetails({ service: PAID, extra: PAID_EXTRA });
    const swipe = screen.getByRole('button', { name: /swipe to pay\. pay ₹510/i });
    fireEvent.click(swipe, { detail: 1 }); // a finger tap
    expect(createBooking).not.toHaveBeenCalled();
    fireEvent.keyDown(swipe, { key: 'Enter' }); // keyboards and screen readers still can
    await waitFor(() => expect(createBooking).toHaveBeenCalledTimes(1));
  });

  test('confirming shows the crew filling one slot after another', async () => {
    signIn();
    createBooking.mockResolvedValue({ data: { id: 'b4', customer_total: 0 } });
    await toDetails({ extra: { feeOnly: false } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    await screen.findByText('Locking in your booking');
    expect(screen.getByText('Pal')).toBeTruthy();
    expect(screen.queryByText('Rupy')).toBeNull(); // nothing to pay, so no payment job
  });

  test('a free booking ends on a readable "You’re booked."', async () => {
    signIn();
    createBooking.mockResolvedValue({ data: { id: 'b3', customer_total: 0, meeting_link: 'https://meet.google.com/x' } });
    await toDetails({ extra: { feeOnly: false } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
    await screen.findByText(/you.re booked/i, {}, { timeout: 5000 });
    expect(screen.getByText(/see you soon, riya/i)).toBeTruthy();
    expect(screen.getByText(/on the way to/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Add to Google Calendar' })).toBeTruthy();
  });
});

// ── Funnel step events between booking_started and checkout_started ─────────
describe('ServiceBooking — funnel step analytics', () => {
  const PII = ['Riya', 'riya@example.com', '9876543210', '123456'];
  const noPII = () => {
    const blob = JSON.stringify(analytics.track.mock.calls);
    PII.forEach((v) => expect(blob).not.toContain(v));
  };

  test('guest happy path: slot → otp sent → verified → payment shown, once each, no PII', async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: false, email: true } } });
    verifyOtp.mockResolvedValue({ data: { verified: true, bookingGrant: 'g' } });
    // 118 is not the total shown (₹0 here), so Razorpay waits for the Pay button.
    createBooking.mockResolvedValue({ data: { id: 'b1', customer_total: 118 } });
    const { container } = await toDetails();
    expect(propsOf(EVENTS.BOOKING_SLOT_PICKED)).toEqual([{ service_id: 's1', host_id: 'v1', source: 'community_slot' }]);
    expect(names().indexOf(EVENTS.BOOKING_SLOT_PICKED)).toBeLessThan(names().indexOf(EVENTS.BOOKING_STARTED));

    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await waitFor(() => expect(countOf(EVENTS.BOOKING_OTP_SENT)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_OTP_SENT)[0]).toEqual({ service_id: 's1', host_id: 'v1', channel: 'email' });

    await screen.findByText('Enter the code');
    enterOtp(container);
    await waitFor(() => expect(countOf(EVENTS.BOOKING_PAYMENT_SHOWN)).toBe(1), { timeout: 5000 });
    expect(countOf(EVENTS.BOOKING_OTP_VERIFIED)).toBe(1);
    expect(propsOf(EVENTS.BOOKING_PAYMENT_SHOWN)[0]).toMatchObject({ booking_id: 'b1', value: 118 });
    expect(countOf(EVENTS.BOOKING_OTP_FAILED)).toBe(0);
    expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(0);
    expect(countOf(EVENTS.CHECKOUT_STARTED)).toBe(0);
    noPII();
  });

  test('whatsapp channel is reported as such', async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: true, email: true } } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await waitFor(() => expect(propsOf(EVENTS.BOOKING_OTP_SENT)[0]?.channel).toBe('whatsapp'));
  });

  test('wrong code → booking_otp_failed with status only, no create attempt', async () => {
    sendOtp.mockResolvedValue({ data: {} });
    verifyOtp.mockRejectedValue({ response: { status: 400, data: { message: 'Invalid code' } } });
    const { container } = await toDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByText('Enter the code');
    enterOtp(container);
    await waitFor(() => expect(countOf(EVENTS.BOOKING_OTP_FAILED)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_OTP_FAILED)[0]).toEqual({ service_id: 's1', host_id: 'v1', status: 400 });
    expect(countOf(EVENTS.BOOKING_OTP_VERIFIED)).toBe(0);
    expect(createBooking).not.toHaveBeenCalled();
    noPII();
  });

  test('verified but createBooking fails → booking_create_failed with status', async () => {
    sendOtp.mockResolvedValue({ data: {} });
    verifyOtp.mockResolvedValue({ data: { verified: true, bookingGrant: 'g' } });
    createBooking.mockRejectedValue({ response: { status: 409, data: { message: 'Slot taken' } } });
    const { container } = await toDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByText('Enter the code');
    enterOtp(container);
    await waitFor(() => expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_CREATE_FAILED)[0]).toEqual({ service_id: 's1', host_id: 'v1', status: 409, logged_in: false });
    expect(countOf(EVENTS.BOOKING_PAYMENT_SHOWN)).toBe(0);
    noPII();
  });

  test('logged-in guest skips the code but still gets slot picked + payment shown', async () => {
    mockUser = { id: 'u1', email: 'riya@example.com' };
    createBooking.mockResolvedValue({ data: { id: 'b2', customer_total: 118 } });
    await toDetails();
    expect(countOf(EVENTS.BOOKING_SLOT_PICKED)).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: /confirm booking|swipe to pay/i }));
    await waitFor(() => expect(countOf(EVENTS.BOOKING_PAYMENT_SHOWN)).toBe(1), { timeout: 5000 });
    expect(sendOtp).not.toHaveBeenCalled();
    expect(countOf(EVENTS.BOOKING_OTP_SENT)).toBe(0);
    noPII();
  });

  test('logged-in createBooking failure → booking_create_failed logged_in:true', async () => {
    mockUser = { id: 'u1', email: 'riya@example.com' };
    createBooking.mockRejectedValue({ response: { status: 500 } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /confirm booking|swipe to pay/i }));
    await waitFor(() => expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_CREATE_FAILED)[0]).toEqual({ service_id: 's1', host_id: 'v1', status: 500, logged_in: true });
  });

  test('manual slot click fires booking_slot_picked once per distinct slot', async () => {
    await toDetails({ slots: ['09:30', '10:00'] });
    analytics.track.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Back' })); // details → time step, 10:00 still selected
    const btn = await screen.findByRole('button', { name: '9:30 AM' }, { timeout: 5000 });
    fireEvent.click(btn);
    fireEvent.click(btn); // re-click of the same slot is not a new pick
    fireEvent.click(screen.getByRole('button', { name: '10:00 AM' }));
    expect(propsOf(EVENTS.BOOKING_SLOT_PICKED)).toEqual([
      { service_id: 's1', host_id: 'v1' }, { service_id: 's1', host_id: 'v1' },
    ]);
  });
});

describe('ServiceBooking — code boxes and phone', () => {
  const toCode = async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: true } } });
    const utils = await toDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await screen.findByText('Enter the code');
    return { ...utils, boxes: utils.container.querySelector('.otp-slots') };
  };

  test('green only after the server accepts the code, and before the booking screen', async () => {
    let accept;
    verifyOtp.mockReturnValue(new Promise((ok) => { accept = ok; }));
    createBooking.mockResolvedValue({ data: { id: 'b1', scheduled_at: SLOT, status: 'confirmed' } });
    const { container, boxes } = await toCode();
    enterOtp(container);
    await waitFor(() => expect(verifyOtp).toHaveBeenCalled());
    expect(boxes.className).not.toMatch(/is-/);
    accept({ data: { verified: true, bookingGrant: 'g' } });
    await waitFor(() => expect(boxes.className).toContain('is-good'));
    expect(screen.getByText('Enter the code')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Enter the code')).toBeNull());
    expect(createBooking).toHaveBeenCalledTimes(1);
  });

  test('a wrong code shakes and is kept for a fix; a lost connection does not shake', async () => {
    verifyOtp.mockRejectedValueOnce({ response: { status: 400, data: { message: 'Invalid OTP. 2 attempt(s) left.' } } });
    const { container, boxes } = await toCode();
    enterOtp(container);
    await waitFor(() => expect(boxes.className).toContain('is-bad'));
    // The reason sits under the boxes, not in a pop-up over the button.
    expect(screen.getByRole('alert').textContent).toBe('Invalid OTP. 2 attempt(s) left.');
    expect(toast.error).not.toHaveBeenCalled();
    await waitFor(() => expect(boxes.className).not.toMatch(/is-/));
    expect(screen.getByRole('alert')).toBeTruthy(); // stays until they type again
    const input = container.querySelector('input[autocomplete="one-time-code"]');
    expect(input.value).toBe('123456');
    verifyOtp.mockRejectedValueOnce(new Error('Network Error'));
    fireEvent.change(input, { target: { value: '65432' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(input, { target: { value: '654321' } });
    await waitFor(() => expect(verifyOtp).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(input.disabled).toBe(false));
    expect(boxes.className).not.toMatch(/is-/);
    expect(createBooking).not.toHaveBeenCalled();
  });

  test('right code but the booking fails: the boxes never blame the code', async () => {
    verifyOtp.mockResolvedValue({ data: { verified: true, bookingGrant: 'g' } });
    createBooking.mockRejectedValue({ response: { status: 409, data: { message: 'That time was just taken' } } });
    const { container, boxes } = await toCode();
    const seen = [];
    new MutationObserver(() => seen.push(boxes.className)).observe(boxes, { attributes: true });
    enterOtp(container);
    await waitFor(() => expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(1));
    await waitFor(() => expect(boxes.className).not.toMatch(/is-/));
    expect(seen.join(' ')).not.toContain('is-bad');
  });

  test('a wrong Indian number is stopped at the field; a number from abroad is not', async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: true } } });
    const { container } = await toDetails();
    const phone = container.querySelector('#bk-phone');
    for (const v of ['98765432', '5876543210']) {
      fireEvent.change(phone, { target: { value: v } });
      fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
      expect(screen.getByText('Enter a valid mobile number.')).toBeTruthy();
    }
    expect(sendOtp).not.toHaveBeenCalled();
    fireEvent.change(container.querySelector('select[aria-label="Country code"]'), { target: { value: '+1' } });
    fireEvent.change(phone, { target: { value: '(415) 555-0100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    await waitFor(() => expect(sendOtp).toHaveBeenCalledWith(expect.objectContaining({ phone: '+14155550100' })));
  });

  test('signed in with a number whose country is not in the list: it is sent whole', async () => {
    mockUser = { id: 'u1', name: 'Ann', email: 'ann@example.com', phone: '+61412345678' };
    createBooking.mockResolvedValue({ data: { id: 'b1', scheduled_at: SLOT, status: 'confirmed' } });
    serve(); getAvailableSlots.mockResolvedValue({ data: { slots: ['10:00'] } });
    const { container } = renderAt(`/jane-vendor/booking/consultation?slot=${encodeURIComponent(SLOT)}`);
    const book = await screen.findByRole('button', { name: 'Confirm booking' }, { timeout: 5000 });
    const state = container.querySelector('#bk-state');
    if (state) fireEvent.change(state, { target: { value: 'Maharashtra' } });
    fireEvent.click(book);
    await waitFor(() => expect(createBooking).toHaveBeenCalledWith(expect.objectContaining({ guest_phone: '+61412345678' })));
  });
});
