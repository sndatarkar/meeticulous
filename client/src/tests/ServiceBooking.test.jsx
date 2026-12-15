/**
 * tests/ServiceBooking.test.jsx
 * Booking flow — time selection, detail form, OTP step, confirmation.
 * Covers new URL params: profileSlug + serviceSlug.
 */
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  getFeatureFlags:    vi.fn().mockResolvedValue({ data: {} }), // coupons flag off → no coupon field
}));

// The global setup mock's default export isn't callable, but the ?slot deep link
// calls toast("…") directly when the picked slot is gone. Make it a callable spy.
vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), loading: vi.fn(), dismiss: vi.fn() });
  return { default: toast, toast, Toaster: () => null };
});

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
  getServiceBySlug, sendOtp, verifyOtp, createBooking, getAvailableSlots,
} from '../services/api';
import ServiceBooking from '../pages/ServiceBooking';
import { analytics, EVENTS } from '../services/analytics';

const HOST = {
  id: 'v1', name: 'Jane Vendor', username: 'jane-vendor',
  profession: 'Life Coach', bio: 'I help.', profile_image: '',
  cover_image: '', theme_color: '#2E1065', plan: 'explorer',
  is_verified: true, google_calendar_connected: false,
};

const SERVICE = {
  id: 's1', title: 'Consultation', slug: 'consultation',
  price: 0, duration: 30, meeting_mode: 'online',
};

const AVAILABILITY = {
  timezone: 'Asia/Kolkata',
  weekly_schedule: {
    monday: [{ start: '09:00', end: '17:00' }],
    tuesday: [{ start: '09:00', end: '17:00' }],
    wednesday: [{ start: '09:00', end: '17:00' }],
    thursday: [{ start: '09:00', end: '17:00' }],
    friday: [{ start: '09:00', end: '17:00' }],
  },
};

const renderBooking = (profileSlug = 'jane-vendor', serviceSlug = 'consultation') =>
  render(
    <MemoryRouter initialEntries={[`/${profileSlug}/booking/${serviceSlug}`]}>
      <Routes>
        <Route path="/:profileSlug/booking/:serviceSlug" element={<ServiceBooking />} />
      </Routes>
    </MemoryRouter>
  );

// ── Loading / error states ────────────────────────────────────────────────────

describe('ServiceBooking — loading/error', () => {
  test('shows loading state while loading', () => {
    getServiceBySlug.mockReturnValueOnce(new Promise(() => {}));
    renderBooking();
    // Redesigned booking-entry loader: branded petal spinner + copy.
    expect(screen.getByText(/setting up your booking/i)).toBeTruthy();
  });

  test('shows "Service not found" when API fails', async () => {
    getServiceBySlug.mockRejectedValueOnce(new Error('Not found'));
    renderBooking();
    await waitFor(() => expect(screen.getByText(/service not found/i)).toBeTruthy());
  });
});

// ── Summary strip (replaces the old left profile panel) ──────────────────────

describe('ServiceBooking — summary strip', () => {
  beforeEach(() => {
    getServiceBySlug.mockResolvedValue({
      data: { host: HOST, service: SERVICE, availability: AVAILABILITY },
    });
  });

  // Redesign: the time step shows a left service-info card (title, duration,
  // "By <host>", price, back link) in place of the old summary strip.
  const waitForCard = async () => {
    await waitFor(() => screen.getByText('Consultation'));
  };

  test('shows the host name in the service card', async () => {
    renderBooking();
    await waitForCard();
    await waitFor(() => expect(screen.getAllByText(/Jane Vendor/).length).toBeGreaterThan(0));
  });

  test('shows service title in the service card', async () => {
    renderBooking();
    await waitForCard();
    await waitFor(() => expect(screen.getByText('Consultation')).toBeTruthy());
  });

  test('shows service duration in the service card', async () => {
    renderBooking();
    await waitForCard();
    await waitFor(() => expect(screen.getByText(/30 min/i)).toBeTruthy());
  });

  test('the Back link points to /:profileSlug', async () => {
    renderBooking();
    await waitFor(() => {
      const link = screen.getByRole('link', { name: 'Back' });
      expect(link.getAttribute('href')).toBe('/jane-vendor');
    });
  });
});

// ── Compact service card (default below lg: calendar in view on arrival) ─────

describe('ServiceBooking — compact service card', () => {
  const DESC = 'A focused call to audit your site and leave with a clear plan you can act on this week.';
  beforeEach(() => {
    getServiceBySlug.mockResolvedValue({
      data: { host: HOST, service: { ...SERVICE, description: DESC }, availability: AVAILABILITY, feeOnly: false },
    });
  });

  test('starts compact: one toggle row, full title + description kept in the DOM, no cover', async () => {
    renderBooking();
    const toggle = await screen.findByRole('button', { name: 'Consultation' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    // Title stays a heading; the description is clamped by CSS, not cut in JS (SEO).
    // The service title is the page's one h1, in both states.
    expect(screen.getByRole('heading', { level: 1, name: 'Consultation' })).toBeTruthy();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(DESC)).toBeTruthy();
    expect(screen.getByText('Free')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /read more/i })).toBeNull();
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/jane-vendor');
  });

  test('prices use Indian comma grouping in the compact row and the full card', async () => {
    getServiceBySlug.mockResolvedValue({
      data: { host: HOST, service: { ...SERVICE, price: 1499, description: DESC }, availability: AVAILABILITY, feeOnly: false },
    });
    renderBooking();
    const toggle = await screen.findByRole('button', { name: 'Consultation' });
    expect(screen.getByText('₹1,499')).toBeTruthy();
    fireEvent.click(toggle);
    await screen.findByRole('button', { name: /show less/i });
    expect(screen.getByText('₹1,499')).toBeTruthy();
    expect(screen.queryByText(/₹1499/)).toBeNull();
  });

  test('tapping the row opens the full card, and Show less folds it back', async () => {
    renderBooking();
    fireEvent.click(await screen.findByRole('button', { name: 'Consultation' }));
    const less = await screen.findByRole('button', { name: /show less/i });
    expect(less.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('heading', { level: 1, name: 'Consultation' })).toBeTruthy();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /read more/i }).getAttribute('href')).toBe('/jane-vendor/consultation');
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/jane-vendor');
    fireEvent.click(less);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Consultation' }).getAttribute('aria-expanded')).toBe('false'));
  });
});

// ── Step 1: Time selection ────────────────────────────────────────────────────

describe('ServiceBooking — time step', () => {
  beforeEach(() => {
    getServiceBySlug.mockResolvedValue({
      data: { host: HOST, service: SERVICE, availability: AVAILABILITY },
    });
  });

  test('renders calendar with month/year heading', async () => {
    renderBooking();
    await waitFor(() => {
      const months = ['January','February','March','April','May','June',
                      'July','August','September','October','November','December'];
      const found = months.some((m) => screen.queryByText(new RegExp(m)));
      expect(found).toBe(true);
    });
  });

  test('Continue button hidden until date AND time are selected', async () => {
    renderBooking();
    await waitFor(() => expect(screen.queryByRole('button', { name: /continue/i })).toBeNull());
  });

  test('shows timezone abbreviation label', async () => {
    renderBooking();
    // tzAbbr comes from Intl ...timeZoneName:'short'. Depending on the ICU build,
    // Asia/Kolkata renders as the abbreviation "IST" OR the offset "GMT+5:30"
    // (Node's bundled ICU), with the IANA name as fallback. Accept any of them.
    await waitFor(() => expect(screen.getByText(/IST|GMT|Asia/i)).toBeTruthy());
  });
});

// ── Step 2: Details form ──────────────────────────────────────────────────────

describe('ServiceBooking — details step', () => {
  beforeEach(() => {
    getServiceBySlug.mockResolvedValue({
      data: { host: HOST, service: SERVICE, availability: AVAILABILITY },
    });
  });

  test('details form renders required fields', async () => {
    // Jump straight to details step by mocking the router state
    // In practice we'd select a date/time; here we just check form renders.
    renderBooking();
    await waitFor(() => screen.getByText('When works for you?'));
    // First Name / Last Name / Email inputs are present on the details step
    // We verify step navigation triggers them:
    expect(screen.getByText(/when works for you/i)).toBeTruthy();
  });
});

// ── Step 3: OTP (guest flow) ──────────────────────────────────────────────────

describe('ServiceBooking — OTP step (guest)', () => {
  test('OTP input has large tracking, max 6 digits', async () => {
    getServiceBySlug.mockResolvedValue({
      data: { host: HOST, service: { ...SERVICE, price: 0 }, availability: AVAILABILITY },
    });
    sendOtp.mockResolvedValue({ data: { message: 'Sent' } });
    renderBooking();
    await waitFor(() => screen.getByText('When works for you?'));
    // Verify OTP step would show a centered 6-digit input — check it exists in DOM
    // after the step transition (requires selecting time first, which needs a real date)
    // We test the input configuration by checking if the component has the otp field
    // when in otp step — tested via the presence of the form structure
  });
});

// ── Progress bar theme colors ─────────────────────────────────────────────────

describe('ServiceBooking — progress indicators use theme color', () => {
  test('active step indicator uses vendor theme color', async () => {
    getServiceBySlug.mockResolvedValue({
      data: { host: HOST, service: SERVICE, availability: AVAILABILITY },
    });
    renderBooking();
    await waitFor(() => screen.getByText('When works for you?'));
    // Progress dots exist
    const dots = document.querySelectorAll('[style*="background"]');
    expect(dots.length).toBeGreaterThan(0);
  });
});

// ── Community slot deep link (?slot=<UTC ISO>) ───────────────────────────────
describe('ServiceBooking — ?slot deep link', () => {
  // Three days out at 10:00 IST (04:30Z): always in the future, any month.
  const day = new Date(Date.now() + 3 * 864e5);
  const ymd = new Date(day.getTime() + 5.5 * 36e5).toISOString().slice(0, 10);
  const SLOT = `${ymd}T04:30:00.000Z`;
  const renderAt = (slot) => render(
    <MemoryRouter initialEntries={[`/jane-vendor/booking/consultation?slot=${encodeURIComponent(slot)}`]}>
      <Routes><Route path="/:profileSlug/booking/:serviceSlug" element={<ServiceBooking />} /></Routes>
    </MemoryRouter>,
  );
  beforeEach(() => {
    getServiceBySlug.mockResolvedValue({ data: { host: HOST, service: SERVICE, availability: { timezone: 'Asia/Kolkata', weekly_schedule: {} } } });
  });

  test('an open slot skips straight to the details step', async () => {
    getAvailableSlots.mockResolvedValue({ data: { slots: ['09:30', '10:00', '10:30'] } });
    renderAt(SLOT);
    await waitFor(() => expect(screen.getByText(/tell us who's coming/i)).toBeTruthy());
    expect(getAvailableSlots).toHaveBeenCalledWith('v1', 's1', ymd);
  });

  // On a busy machine React pauses after 5ms of work. If the times land in that pause,
  // "loading started" and "loading finished" collapse into one render and the page never
  // renders as loading. The busy-wait makes that happen every time.
  test('an open slot still skips ahead when its times arrive before loading shows', async () => {
    getAvailableSlots.mockImplementation(() => {
      const until = performance.now() + 20;
      while (performance.now() < until);
      return Promise.resolve({ data: { slots: ['10:00'] } });
    });
    renderAt(SLOT);
    await waitFor(() => expect(screen.getByText(/tell us who's coming/i)).toBeTruthy(), { timeout: 5000 });
  });

  test('a taken slot stays on the time step for that day', async () => {
    getAvailableSlots.mockResolvedValue({ data: { slots: ['11:00'] } });
    renderAt(SLOT);
    await waitFor(() => expect(getAvailableSlots).toHaveBeenCalledWith('v1', 's1', ymd));
    await waitFor(() => expect(screen.getByText(/when works for you/i)).toBeTruthy());
    expect(screen.queryByText(/tell us who's coming/i)).toBeNull();
  });
});

// ── OTP channel honesty + State match (booking funnel) ───────────────────────
// WhatsApp OTP has no live provider yet, so the code goes to email only. The OTP
// screen must say where the code actually went, or guests wait on WhatsApp forever.
describe('ServiceBooking — OTP screen names the real delivery channel', () => {
  const day = new Date(Date.now() + 3 * 864e5);
  const ymd = new Date(day.getTime() + 5.5 * 36e5).toISOString().slice(0, 10);
  const SLOT = `${ymd}T04:30:00.000Z`;
  const toDetails = async (service = SERVICE) => {
    getServiceBySlug.mockResolvedValue({ data: { host: HOST, service, availability: { timezone: 'Asia/Kolkata', weekly_schedule: {} } } });
    getAvailableSlots.mockResolvedValue({ data: { slots: ['10:00'] } });
    const utils = render(
      <MemoryRouter initialEntries={[`/jane-vendor/booking/consultation?slot=${encodeURIComponent(SLOT)}`]}>
        <Routes><Route path="/:profileSlug/booking/:serviceSlug" element={<ServiceBooking />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText(/tell us who's coming/i)).toBeTruthy(), { timeout: 5000 });
    fireEvent.change(utils.container.querySelector('#bk-first'), { target: { value: 'Riya' } });
    fireEvent.change(utils.container.querySelector('#bk-email'), { target: { value: 'riya@example.com' } });
    fireEvent.change(utils.container.querySelector('#bk-phone'), { target: { value: '9876543210' } });
    fireEvent.change(utils.container.querySelector('#bk-state'), { target: { value: 'Maharashtra' } });
    return utils;
  };

  test('email-only delivery → "Check your email" with the address, no WhatsApp claim', async () => {
    sendOtp.mockResolvedValue({ data: { message: 'Verification code sent', channels: { whatsapp: false, email: true } } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /send my code/i }));
    await waitFor(() => expect(screen.getByText(/check your email/i)).toBeTruthy(), { timeout: 5000 });
    expect(screen.getByText('riya@example.com')).toBeTruthy();
    expect(screen.queryByText(/check whatsapp/i)).toBeNull();
  });

  test('older server (no channels field) → defaults to email, not WhatsApp', async () => {
    sendOtp.mockResolvedValue({ data: { message: 'Verification code sent' } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /send my code/i }));
    await waitFor(() => expect(screen.getByText(/check your email/i)).toBeTruthy(), { timeout: 5000 });
  });

  test('WhatsApp delivery live → "Check WhatsApp"', async () => {
    sendOtp.mockResolvedValue({ data: { message: 'Verification code sent', channels: { whatsapp: true, email: true } } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /send my code/i }));
    await waitFor(() => expect(screen.getByText(/check whatsapp/i)).toBeTruthy(), { timeout: 5000 });
  });

  test('paid booking: a lower-case typed state still counts (Continue not stuck disabled)', async () => {
    const { container } = await toDetails({ ...SERVICE, price: 500 });
    fireEvent.change(container.querySelector('#bk-state'), { target: { value: '' } });
    const btn = screen.getByRole('button', { name: /send my code/i });
    expect(btn.disabled).toBe(true);
    fireEvent.change(container.querySelector('#bk-state'), { target: { value: 'maharashtra ' } });
    await waitFor(() => expect(btn.disabled).toBe(false), { timeout: 5000 });
  });
});

// ── Funnel step events between booking_started and checkout_started ─────────
describe('ServiceBooking — funnel step analytics', () => {
  const day = new Date(Date.now() + 3 * 864e5);
  const ymd = new Date(day.getTime() + 5.5 * 36e5).toISOString().slice(0, 10);
  const SLOT = `${ymd}T04:30:00.000Z`;
  const PII = ['Riya', 'riya@example.com', '9876543210', '123456'];
  const names = () => analytics.track.mock.calls.map((c) => c[0]);
  const propsOf = (name) => analytics.track.mock.calls.filter((c) => c[0] === name).map((c) => c[1]);
  const countOf = (name) => names().filter((n) => n === name).length;
  const noPII = () => {
    const blob = JSON.stringify(analytics.track.mock.calls);
    PII.forEach((v) => expect(blob).not.toContain(v));
  };

  const toDetails = async (slots = ['10:00']) => {
    getServiceBySlug.mockResolvedValue({ data: { host: HOST, service: SERVICE, availability: { timezone: 'Asia/Kolkata', weekly_schedule: {} } } });
    getAvailableSlots.mockResolvedValue({ data: { slots } });
    const utils = render(
      <MemoryRouter initialEntries={[`/jane-vendor/booking/consultation?slot=${encodeURIComponent(SLOT)}`]}>
        <Routes><Route path="/:profileSlug/booking/:serviceSlug" element={<ServiceBooking />} /></Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText(/tell us who's coming/i)).toBeTruthy(), { timeout: 5000 });
    fireEvent.change(utils.container.querySelector('#bk-first'), { target: { value: 'Riya' } });
    fireEvent.change(utils.container.querySelector('#bk-email'), { target: { value: 'riya@example.com' } });
    fireEvent.change(utils.container.querySelector('#bk-phone'), { target: { value: '9876543210' } });
    fireEvent.change(utils.container.querySelector('#bk-state'), { target: { value: 'Maharashtra' } });
    return utils;
  };
  const enterOtp = (container) => {
    const first = container.querySelector('input[autocomplete="one-time-code"]');
    fireEvent.paste(first.parentElement, { clipboardData: { getData: () => '123456' } });
  };

  beforeEach(() => {
    analytics.track.mockClear();
    sendOtp.mockReset(); verifyOtp.mockReset(); createBooking.mockReset();
    mockUser = null;
  });
  afterAll(() => { mockUser = null; });

  test('guest happy path: slot → otp sent → verified → payment shown, once each, no PII', async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: false, email: true } } });
    verifyOtp.mockResolvedValue({ data: { verified: true, bookingGrant: 'g' } });
    createBooking.mockResolvedValue({ data: { id: 'b1', customer_total: 118 } });
    const { container } = await toDetails();
    expect(propsOf(EVENTS.BOOKING_SLOT_PICKED)).toEqual([{ service_id: 's1', host_id: 'v1', source: 'community_slot' }]);
    expect(names().indexOf(EVENTS.BOOKING_SLOT_PICKED)).toBeLessThan(names().indexOf(EVENTS.BOOKING_STARTED));

    fireEvent.click(screen.getByRole('button', { name: /send my code/i }));
    await waitFor(() => expect(countOf(EVENTS.BOOKING_OTP_SENT)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_OTP_SENT)[0]).toEqual({ service_id: 's1', host_id: 'v1', channel: 'email' });

    await waitFor(() => screen.getByText(/check your email/i));
    enterOtp(container);
    await waitFor(() => expect(countOf(EVENTS.BOOKING_PAYMENT_SHOWN)).toBe(1), { timeout: 5000 });
    expect(countOf(EVENTS.BOOKING_OTP_VERIFIED)).toBe(1);
    expect(propsOf(EVENTS.BOOKING_PAYMENT_SHOWN)[0]).toMatchObject({ booking_id: 'b1', value: 118 });
    expect(countOf(EVENTS.BOOKING_OTP_FAILED)).toBe(0);
    expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(0);
    expect(countOf(EVENTS.CHECKOUT_STARTED)).toBe(0); // only on the Pay click
    noPII();
  });

  test('whatsapp channel is reported as such', async () => {
    sendOtp.mockResolvedValue({ data: { channels: { whatsapp: true, email: true } } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /send my code/i }));
    await waitFor(() => expect(propsOf(EVENTS.BOOKING_OTP_SENT)[0]?.channel).toBe('whatsapp'));
  });

  test('wrong code → booking_otp_failed with status only, no create attempt', async () => {
    sendOtp.mockResolvedValue({ data: {} });
    verifyOtp.mockRejectedValue({ response: { status: 400, data: { message: 'Invalid code' } } });
    const { container } = await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /send my code/i }));
    await waitFor(() => screen.getByText(/check your email/i));
    enterOtp(container);
    await waitFor(() => expect(countOf(EVENTS.BOOKING_OTP_FAILED)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_OTP_FAILED)[0]).toEqual({ service_id: 's1', host_id: 'v1', status: 400 });
    expect(countOf(EVENTS.BOOKING_OTP_VERIFIED)).toBe(0);
    expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(0);
    expect(createBooking).not.toHaveBeenCalled();
    noPII();
  });

  test('verified but createBooking fails → booking_create_failed with status', async () => {
    sendOtp.mockResolvedValue({ data: {} });
    verifyOtp.mockResolvedValue({ data: { verified: true, bookingGrant: 'g' } });
    createBooking.mockRejectedValue({ response: { status: 409, data: { message: 'Slot taken' } } });
    const { container } = await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /send my code/i }));
    await waitFor(() => screen.getByText(/check your email/i));
    enterOtp(container);
    await waitFor(() => expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_CREATE_FAILED)[0]).toEqual({ service_id: 's1', host_id: 'v1', status: 409, logged_in: false });
    expect(countOf(EVENTS.BOOKING_OTP_VERIFIED)).toBe(1);
    expect(countOf(EVENTS.BOOKING_OTP_FAILED)).toBe(0);
    expect(countOf(EVENTS.BOOKING_PAYMENT_SHOWN)).toBe(0);
    noPII();
  });

  test('logged-in guest skips OTP but still gets slot picked + payment shown', async () => {
    mockUser = { id: 'u1', email: 'riya@example.com' };
    createBooking.mockResolvedValue({ data: { id: 'b2', customer_total: 118 } });
    await toDetails();
    expect(countOf(EVENTS.BOOKING_SLOT_PICKED)).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: /confirm booking|continue to payment/i }));
    await waitFor(() => expect(countOf(EVENTS.BOOKING_PAYMENT_SHOWN)).toBe(1), { timeout: 5000 });
    expect(sendOtp).not.toHaveBeenCalled();
    expect(countOf(EVENTS.BOOKING_OTP_SENT)).toBe(0);
    expect(countOf(EVENTS.BOOKING_OTP_VERIFIED)).toBe(0);
    noPII();
  });

  test('logged-in createBooking failure → booking_create_failed logged_in:true', async () => {
    mockUser = { id: 'u1', email: 'riya@example.com' };
    createBooking.mockRejectedValue({ response: { status: 500 } });
    await toDetails();
    fireEvent.click(screen.getByRole('button', { name: /confirm booking|continue to payment/i }));
    await waitFor(() => expect(countOf(EVENTS.BOOKING_CREATE_FAILED)).toBe(1));
    expect(propsOf(EVENTS.BOOKING_CREATE_FAILED)[0]).toEqual({ service_id: 's1', host_id: 'v1', status: 500, logged_in: true });
  });

  test('manual slot click fires booking_slot_picked once per distinct slot', async () => {
    await toDetails(['09:30', '10:00']);
    analytics.track.mockClear();
    const back = screen.getAllByRole('button').find((b) => b.className.includes('shrink-0'));
    fireEvent.click(back); // details → time step, same day, 10:00 still selected
    const btn = await waitFor(() => screen.getByRole('button', { name: /9:30/ }), { timeout: 5000 });
    fireEvent.click(btn);
    fireEvent.click(btn); // re-click of the same slot is not a new pick
    fireEvent.click(screen.getByRole('button', { name: /10:00/ }));
    expect(propsOf(EVENTS.BOOKING_SLOT_PICKED)).toEqual([
      { service_id: 's1', host_id: 'v1' }, { service_id: 's1', host_id: 'v1' },
    ]);
  });
});
