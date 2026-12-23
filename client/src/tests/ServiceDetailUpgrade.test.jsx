import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import ServiceDetail from '../pages/ServiceDetail';

vi.mock('../services/api', () => ({
  svcGetPublicByProfile: vi.fn(),
  getAvailableSlots: vi.fn(),
}));

vi.mock('../services/prerenderData', () => ({
  prerendered: vi.fn(() => null),
}));

vi.mock('../context/ChromeContext', () => ({
  useMinimalFooter: vi.fn(),
  useServiceChrome: vi.fn(),
  useHostFooterColor: vi.fn(),
}));

vi.mock('../components/common/Seo', () => ({
  default: () => null,
}));

vi.mock('../components/common/PoweredByMeeticulous', () => ({
  default: () => null,
}));

import { svcGetPublicByProfile, getAvailableSlots } from '../services/api';

const makePayload = (overrides = {}) => ({
  service: {
    id: 'svc-1',
    slug: 'startup-tax-health-check',
    title: 'Startup Tax & GST Health Check',
    short_description: 'Actionable tax audit.',
    long_description: '<p>Full overview.</p>',
    duration: 45,
    meeting_mode: 'online',
    type: '1-on-1',
    category_label: 'Tax Advisory',
    price: 2499,
    price_on_request: false,
    total_bookings: 142,
    included_items: ['45-min Google Meet audit'],
    excluded_items: [],
    faqs: [{ question: 'How do I join?', answer: 'Via Google Meet.' }],
    ...(overrides.service || {}),
  },
  vendor: {
    id: 'host-1',
    name: 'Priya Sharma, FCA',
    username: 'priyasharma',
    profession: 'Chartered Accountant',
    tagline: 'Startup Tax Advisor',
    bio: '11 years advising bootstrapped SaaS founders, creators, and D2C studios on GST, TDS, ESOP structuring, and cross-border payouts. Ex-Big 4, now running an independent advisory practice for growing Indian teams.',
    is_verified: true,
    theme_color: '#15803D',
    created_at: '2024-01-01T00:00:00Z',
    ...(overrides.vendor || {}),
  },
  totalServices: 4,
  totalBookings: 248,
  reviews: [{ id: 'r1', rating: 5, comment: 'Great session', created_at: '2026-11-28T00:00:00Z', profiles: { name: 'Rohan' } }],
  avgRating: 4.9,
  ratingBreakdown: [{ star: 5, count: 1 }],
  bookingFee: 57.82,
  bookingFeeBreakdown: { platformFee: 49, tax: 8.82 },
  moreServices: [],
  ...overrides,
});

const renderPage = (initialPath = '/priyasharma/startup-tax-health-check') =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/:profileSlug/:serviceSlug" element={<ServiceDetail />} />
        <Route path="/:profileSlug/booking/:serviceSlug" element={<div data-testid="booking-page">Booking Flow</div>} />
      </Routes>
    </MemoryRouter>,
  );

describe('ServiceDetail back link', () => {
  it('shows Back to booking only when opened from the checkout', async () => {
    svcGetPublicByProfile.mockResolvedValue({ data: makePayload() });
    getAvailableSlots.mockResolvedValue({ data: { slots: [] } });
    const path = '/priyasharma/startup-tax-health-check';
    const { unmount } = renderPage({ pathname: path, state: { fromBooking: true } });
    expect((await screen.findByRole('link', { name: 'Back to booking' })).getAttribute('href')).toBe('/priyasharma/booking/startup-tax-health-check');
    unmount();
    renderPage(path);
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: 'Back to booking' })).toBeNull();
  });
});

describe('ServiceDetail targeted sidebar, host & section nav upgrade', () => {
  let observerCallbacks;

  beforeEach(() => {
    vi.clearAllMocks();
    observerCallbacks = [];
    window.IntersectionObserver = class {
      constructor(cb) {
        this._cb = cb;
      }
      observe(el) {
        observerCallbacks.push({ el, cb: this._cb });
      }
      disconnect() {}
    };
    window.matchMedia = vi.fn(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    getAvailableSlots.mockResolvedValue({ data: { slots: ['16:30', '18:00'] } });
  });

  afterEach(() => {
    document.documentElement.removeAttribute('style');
  });

  it('sidebar has ONLY BookingCard (zero HostingerCard, zero ProfileCard) with crisp 1-line trust bullets and single booking icon', async () => {
    svcGetPublicByProfile.mockResolvedValue({ data: makePayload() });
    const { container } = renderPage();

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Startup Tax & GST Health Check');
    });

    // Hero eyebrow removed completely
    expect(screen.queryByText(/Tax Advisory/i)).toBeNull();
    expect(screen.queryByText(/1:1 Session/i)).toBeNull();
    // Breadcrumb container carries clean top breathing room
    expect(container.querySelector('.sd-page-container .sd-breadcrumb')).toBeTruthy();

    // HostingerCard and sidebar ProfileCard are completely removed
    expect(screen.queryByText(/Hostinger/i)).toBeNull();
    expect(screen.queryByText(/Buy yourname\.com/i)).toBeNull();
    expect(container.querySelector('.sd-mini-host')).toBeNull();
    expect(screen.queryByText('View full profile')).toBeNull();

    // Crisp 1-line trust bullets
    const trustItems = Array.from(container.querySelectorAll('.sd-trust-list li'));
    expect(trustItems.map((li) => li.textContent.trim())).toEqual([
      'Verified host',
      'Instant confirmation',
      '142 bookings',
      'Auto Google Meet link',
    ]);

    // Bookings row uses ONLY ONE icon (mt-icon-small-color.svg) and no extra SVG
    const bookingsLi = trustItems[2];
    expect(bookingsLi.querySelectorAll('img')).toHaveLength(1);
    expect(bookingsLi.querySelector('img').getAttribute('src')).toBe('/brand/ds/01-logo/icon/mt-icon-small-color.svg');
    expect(bookingsLi.querySelectorAll('svg')).toHaveLength(0);

    // Thumbnail corner pills: duration + green >=4.5 rating pill
    expect(container.querySelector('.sd-thumb-duration-pill')?.textContent).toContain('45 min');
    expect(container.querySelector('.sd-booking-thumb .sd-pill-rating--high')?.textContent).toContain('4.9');

    // Interactive fee popover opens & closes on Escape
    const feeBtn = screen.getByRole('button', { name: 'View fee breakdown' });
    fireEvent.click(feeBtn);
    const feeDialog = screen.getByRole('dialog', { name: 'Price breakdown' });
    expect(feeDialog).toBeTruthy();
    expect(feeDialog.textContent).toContain('₹2,556.82');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Price breakdown' })).toBeNull();
  });

  it('renders offline venue bullet when service.meeting_mode is offline', async () => {
    svcGetPublicByProfile.mockResolvedValue({
      data: makePayload({ service: { meeting_mode: 'offline' } }),
    });
    renderPage();

    await waitFor(() => {
      expect(screen.getAllByText('Venue details on booking').length).toBeGreaterThanOrEqual(2);
    });
    expect(screen.queryByText('Auto Google Meet link')).toBeNull();
  });

  it('never claims "Verified host" when is_verified is null/missing', async () => {
    svcGetPublicByProfile.mockResolvedValue({
      data: makePayload({ vendor: { is_verified: null } }),
    });
    renderPage();
    await waitFor(() => expect(screen.getAllByText('Auto Google Meet link').length).toBeGreaterThan(0));
    expect(screen.queryByText('Verified host')).toBeNull();
  });

  it('renders Dark HostTab (reversed camcal mark, mobile avatar-under rating, bio toggle, 2 CTAs) + soft rose slots + sticky icon section nav', async () => {
    svcGetPublicByProfile.mockResolvedValue({ data: makePayload() });
    const { container } = renderPage();

    await waitFor(() => expect(container.querySelector('.sd-host-card')).toBeTruthy());

    // Dark HostTab uses reversed white+pink camcal mark
    const darkCamcal = container.querySelector('.sd-host-card .sd-camcal-count--dark img');
    expect(darkCamcal?.getAttribute('src')).toBe('/brand/ds/01-logo/icon/mt-icon-color-reversed.svg');

    // Mobile rating pill placed under circular avatar column; desktop rating beside name
    expect(container.querySelector('.sd-host-avatar-col .sd-host-rating-mobile .sd-pill-rating--high')?.textContent).toContain('4.9');
    expect(container.querySelector('.sd-host-name-row .sd-host-rating-desktop .sd-pill-rating--high')?.textContent).toContain('4.9');

    // Primary role only (no "profession · tagline" duplication)
    expect(container.querySelector('.sd-host-role')?.textContent).toBe('Chartered Accountant');

    // Side-by-side actions: Book now + Visit profile (zero "Book a Slot" left on page)
    const actions = container.querySelector('.sd-host-actions');
    expect(actions?.textContent).toContain('Book now');
    expect(actions?.textContent).toContain('Visit profile');
    expect(screen.queryByText(/Book a slot/i)).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Book now/i }).length).toBeGreaterThanOrEqual(4);

    // Bio read-more toggle
    const toggleBtn = screen.getByRole('button', { name: 'Read more' });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggleBtn);
    const hideBtn = screen.getByRole('button', { name: 'Hide' });
    expect(hideBtn.getAttribute('aria-expanded')).toBe('true');

    // Sticky Section Nav with compact icons, single-line pills & horizontal auto-centering
    const sectionNav = container.querySelector('nav.sd-section-nav[aria-label="Sections"]');
    expect(sectionNav).toBeTruthy();
    const navItems = sectionNav.querySelectorAll('.sd-section-nav-item');
    expect(navItems.length).toBeGreaterThanOrEqual(4);
    expect(navItems[0].getAttribute('aria-current')).toBe('true');
    expect(navItems[0].querySelector('.sd-section-nav-ico svg')).toBeTruthy();

    // Tapping a section tab centers it horizontally inside the nav
    const navScrollTo = vi.fn();
    sectionNav.scrollTo = navScrollTo;
    window.scrollTo = vi.fn();
    const hostTabLink = sectionNav.querySelector('[data-nav-id="host"]');
    Object.defineProperty(sectionNav, 'clientWidth', { value: 320, configurable: true });
    Object.defineProperty(hostTabLink, 'offsetLeft', { value: 260, configurable: true });
    Object.defineProperty(hostTabLink, 'offsetWidth', { value: 80, configurable: true });
    fireEvent.click(hostTabLink);
    await waitFor(() => {
      expect(navScrollTo).toHaveBeenCalledWith({ left: 140, behavior: 'smooth' });
    });

    // Soft rose slot pills render and keep onViewAll navigation intact
    await waitFor(() => {
      const slotBtns = container.querySelectorAll('.sd-slot-pill');
      expect(slotBtns.length).toBeGreaterThan(0);
    });
    // The section tray's pills still jump to booking (the mobile card's pills select instead).
    const firstSlot = container.querySelector('.sd-slots-tray .sd-slot-pill');
    fireEvent.click(firstSlot);
    await waitFor(() => expect(screen.getByTestId('booking-page')).toBeTruthy());
  });

  it('mobile card: a tapped time chip is selected (aria-pressed) and the CTA books that time via ?slot=', async () => {
    getAvailableSlots.mockResolvedValue({ data: { slots: ['09:00', '09:30'], timezone: 'Asia/Kolkata' } });
    svcGetPublicByProfile.mockResolvedValue({ data: makePayload() });
    let search = '';
    const Where = () => { search = useLocation().search; return <div data-testid="booking-page">Booking Flow</div>; };
    const { container } = render(
      <MemoryRouter initialEntries={['/priyasharma/startup-tax-health-check']}>
        <Routes>
          <Route path="/:profileSlug/:serviceSlug" element={<ServiceDetail />} />
          <Route path="/:profileSlug/booking/:serviceSlug" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(container.querySelector('.sd-mobile-booking-card .sd-slot-pill')).toBeTruthy());
    const card = container.querySelector('.sd-mobile-booking-card');
    const cta = card.querySelector('.sd-mobile-footer-cta');
    expect(cta.textContent).toBe('Book now');
    const chip = card.querySelector('.sd-slot-pill');
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(chip.className).toMatch(/is-selected/);
    expect(screen.queryByTestId('booking-page')).toBeNull(); // selecting is not navigating
    expect(cta.textContent).toBe('Book 9:00 AM');
    fireEvent.click(cta);
    await waitFor(() => expect(screen.getByTestId('booking-page')).toBeTruthy());
    // 09:00 IST on the chip's day = 03:30 UTC
    expect(decodeURIComponent(search)).toMatch(/^\?slot=\d{4}-\d{2}-\d{2}T03:30:00\.000Z$/);
  });

  it('mobile card: short description under the host line (hidden when empty) and a one-per-row trust list', async () => {
    svcGetPublicByProfile.mockResolvedValue({ data: makePayload() });
    const r = renderPage();
    await waitFor(() => expect(r.container.querySelector('.sd-mobile-booking-card')).toBeTruthy());
    const card = r.container.querySelector('.sd-mobile-booking-card');
    expect(card.querySelector('[data-testid="sd-mobile-booking-desc"]').textContent).toBe('Actionable tax audit.');
    const list = card.querySelector('ul.sd-mobile-trust-list');
    expect([...list.children].every((li) => li.tagName === 'LI')).toBe(true);
    expect(list.textContent).toMatch(/Verified host/);
    expect(list.textContent).toMatch(/142 bookings/);
    r.unmount();
    const bare = makePayload();
    bare.service = { ...bare.service, short_description: '', description: '' };
    svcGetPublicByProfile.mockResolvedValue({ data: bare });
    const b = renderPage();
    await waitFor(() => expect(b.container.querySelector('.sd-mobile-booking-card')).toBeTruthy());
    expect(b.container.querySelector('[data-testid="sd-mobile-booking-desc"]')).toBeNull();
  });

  it('free service: no "Session fee" row, the footer alone says Free', async () => {
    const free = makePayload({ bookingFee: 0, bookingFeeBreakdown: { platformFee: 0, tax: 0 } });
    free.service = { ...free.service, price: 0 };
    svcGetPublicByProfile.mockResolvedValue({ data: free });
    const { container } = renderPage();
    await waitFor(() => expect(container.querySelector('.sd-mobile-booking-card')).toBeTruthy());
    const card = container.querySelector('.sd-mobile-booking-card');
    expect(card.textContent).not.toMatch(/Session fee/);
    expect(card.querySelector('.sd-mobile-price-box')).toBeNull();
    expect(card.querySelector('.sd-mobile-footer-amount').textContent).toBe('Free');
  });

  it('renders mobile 100dvh booking screen, hides floating CTA when in view, and smooth-scrolls from floating bar price side', async () => {
    svcGetPublicByProfile.mockResolvedValue({ data: makePayload() });
    window.scrollTo = vi.fn();
    const { container } = renderPage();

    await waitFor(() => expect(container.querySelector('.sd-mobile-booking-card')).toBeTruthy());

    const mobileCard = container.querySelector('.sd-mobile-booking-card');
    expect(mobileCard.textContent).toContain('Startup Tax & GST Health Check');
    expect(mobileCard.textContent).toContain('with Priya Sharma, FCA · Google Meet');
    expect(mobileCard.textContent).toContain('Platform fee & GST');
    expect(mobileCard.textContent).toContain('₹2,556.82');
    expect(mobileCard.textContent).toContain('Total ₹2,556.82 incl. fee');

    // Floating bar is initially visible; clicking its price side smooth-scrolls to the mobile booking card
    const floatingBar = container.querySelector('.sd-floating-bar');
    expect(floatingBar.getAttribute('aria-hidden')).toBe('false');
    const mobileSection = container.querySelector('.sd-mobile-booking-section');
    mobileSection.getBoundingClientRect = () => ({ top: 820 });
    fireEvent.click(screen.getByRole('button', { name: /Jump to full booking summary/i }));
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 764, behavior: 'smooth' });

    // Trigger IntersectionObserver entry for mobile booking card entering viewport -> floating bar hides
    const mobileObs = observerCallbacks.find((o) => o.el === mobileSection);
    expect(mobileObs).toBeTruthy();
    act(() => {
      mobileObs.cb([{ isIntersecting: true, target: mobileSection }]);
    });
    await waitFor(() => {
      expect(floatingBar.getAttribute('aria-hidden')).toBe('true');
      expect(floatingBar.className).toContain('is-hidden');
    });
  });

  it('cleans up --profile-accent* CSS variables on ServiceDetail unmount', async () => {
    svcGetPublicByProfile.mockResolvedValue({ data: makePayload() });
    const { unmount } = renderPage();

    await waitFor(() => {
      expect(document.documentElement.style.getPropertyValue('--profile-accent')).toBe('#15803D');
    });

    unmount();

    expect(document.documentElement.style.getPropertyValue('--profile-accent')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--profile-accent-text')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--profile-accent-hover')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--profile-accent-light')).toBe('');
    expect(document.documentElement.style.getPropertyValue('--profile-accent-dark')).toBe('');
  });
});
