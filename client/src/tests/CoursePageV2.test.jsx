/**
 * Course page v2 (service-detail shell): learner proof, no ratings, Enroll → checkout,
 * preview only for is_preview lessons, delivery-mode strip, no emoji anywhere.
 */
import { render, screen, waitFor, fireEvent, act, within } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getCoursePublic: vi.fn(),
  getCourseContent: vi.fn().mockRejectedValue(new Error('not owned')),
  getHostCourses: vi.fn().mockResolvedValue({ data: [] }),
  resolveUsername: vi.fn().mockResolvedValue({ data: { found: true, current: 'jane' } }),
}));
const auth = vi.hoisted(() => ({ user: null }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: auth.user }) }));

import { getCoursePublic, getCourseContent } from '../services/api';
import CoursePage from '../pages/CoursePage';

const HOST = { name: 'Jane Doe', username: 'jane', profession: 'Designer', is_verified: true, bio: 'I teach UX.' };
const course = (over = {}) => ({
  id: 'c1', slug: 'ux-101', title: 'UX 101', price: 999, total: 999, lesson_count: 2, purchase_count: 0,
  description: 'Learn UX basics.\n\nSecond paragraph.', delivery_mode: 'watch',
  updated_at: '2026-12-01T09:00:00Z', created_at: '2026-11-01T09:00:00Z',
  course_lessons: [{ id: 'a', title: 'One', is_preview: false }, { id: 'b', title: 'Two', is_preview: false }],
  profiles: HOST, ...over,
});

const Where = () => { const l = useLocation(); return <div data-testid="where">{l.pathname}</div>; };
const renderAt = (data) => {
  getCoursePublic.mockResolvedValue({ data });
  return render(
    <MemoryRouter initialEntries={['/jane/courses/ux-101']}>
      <Routes>
        <Route path="/:username/courses/:slug" element={<><CoursePage /><Where /></>} />
        <Route path="/:username/courses/:slug/checkout" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
};
const ready = () => waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'UX 101' })).toBeTruthy());

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = null;
  getCourseContent.mockRejectedValue(new Error('not owned'));
});
afterEach(() => vi.unstubAllGlobals());

test('shows only delivery, reviews, duration and description in that order', async () => {
  const { container } = renderAt(course({ purchase_count: 64, reviews: [5, 4, 3].map((rating, id) =>
    ({ id, rating, created_at: '2026-12-01' })), public_details: { lesson_minutes: [15, 20] } }));
  await ready();
  const strip = container.querySelector('.cd-strip');
  // Every fact is the same: one icon first, then a short label.
  const facts = [...strip.querySelectorAll('.cd-strip-cell')];
  expect(facts.map(el => el.textContent)).toEqual(['Watch here', '4.0 (3)', '35 min']);
  expect(facts.every(el => el.children.length === 2 && el.firstElementChild.matches('svg.lucide'))).toBe(true);
  expect(strip.lastElementChild.textContent).toContain('Every part plays');
  expect(screen.getByRole('link', { name: 'Rated 4.0 out of 5, 3 reviews' })).toBeTruthy();
  expect(strip.querySelector('a').getAttribute('href')).toBe('#reviews');
});

test('no rating number until 3+ ratings: never "0.0/5" or "No ratings yet"', async () => {
  const { container, unmount } = renderAt(course({ purchase_count: 64 }));
  await ready();
  expect(container.querySelector('.cd-slim-pill').textContent).toBe('Paid course');
  expect(document.body.textContent).not.toMatch(/0\.0\/5|No ratings yet/);
  expect(document.body.textContent).not.toMatch(/\b[0-5]\.\d\b/);
  expect(document.body.textContent).not.toMatch(/rating(s)? \(/i);
  unmount();
  // Two ratings: still too few to show a score.
  const two = renderAt(course({ avg_rating: 4.5, rating_count: 2 }));
  await ready();
  expect(two.container.querySelector('.cd-strip').textContent).not.toMatch(/4\.5/);
  two.unmount();
  const many = renderAt(course({ avg_rating: 4.6, rating_count: 12 }));
  await ready();
  expect(many.container.querySelector('.cd-strip').textContent).toContain('4.6 (12)');
});

test('no cover: a designed fallback (pattern + mark + title), never an empty block', async () => {
  const { container } = renderAt(course({ thumbnail_url: null }));
  await ready();
  const ph = container.querySelector('.cd-card [data-testid="cd-cover-fallback"]');
  expect(ph).toBeTruthy();
  expect(ph.textContent).toBe('UX 101');
  expect(ph.querySelector('img').getAttribute('src')).toBe('/brand/ds/04-illustrations/mt-camcal-white.svg');
});

test('access promise is positive and does not say "as long as it is on Meeticulous"', async () => {
  renderAt(course());
  await ready();
  expect(document.body.textContent).not.toMatch(/as long as it is on Meeticulous/);
  expect(screen.getAllByText('Pay once, rewatch any time').length).toBeGreaterThan(0);
});

test('a free course never mentions paying', async () => {
  renderAt(course({ price: 0 }));
  await ready();
  expect(screen.getAllByText('Rewatch any time').length).toBeGreaterThan(0);
  expect(document.body.textContent).not.toMatch(/Pay once/);
});

test('price block: no fee note; compare price struck through with a floored percent chip', async () => {
  const { unmount, container } = renderAt(course({ compare_price: 1499 }));
  await ready();
  expect(document.body.textContent).not.toMatch(/No platform fee added/);
  const was = container.querySelector('.cd-card s');
  expect(was.textContent).toBe('₹1,499');
  // (1499 - 999) / 1499 = 33.36% → floored, never overstated
  expect(container.querySelector('.cd-card .cd-price-off').textContent).toBe('33% off');
  unmount();
  const r = renderAt(course());
  await ready();
  expect(r.container.querySelector('s')).toBeNull();
  expect(r.container.querySelector('.cd-price-off')).toBeNull();
});

test('nav pills and sections share one order; access steps are an ordered list', async () => {
  const { container } = renderAt(course());
  await ready();
  const pills = [...container.querySelectorAll('.sd-section-nav a')].map((a) => a.getAttribute('href').slice(1));
  const secs = [...container.querySelectorAll('[data-cd-section]')].map((s) => s.id);
  expect(pills).toEqual(['content', 'learn', 'includes', 'access', 'host', 'faq', 'reviews']);
  expect(secs).toEqual(pills);
  expect(container.querySelector('#access ol.cd-steps li')).toBeTruthy();
});

test('clicking a pill keeps it active and centres it in the pill row', async () => {
  window.scrollTo = vi.fn();
  const rowScroll = vi.fn();
  const { container } = renderAt(course());
  await ready();
  const nav = container.querySelector('.sd-section-nav');
  nav.scrollTo = rowScroll;
  const pill = container.querySelector('.sd-section-nav a[href="#faq"]');
  fireEvent.click(pill);
  expect(pill.getAttribute('aria-current')).toBe('true');
  expect(window.scrollTo).toHaveBeenCalled();
  await waitFor(() => expect(rowScroll).toHaveBeenCalledWith(expect.objectContaining({ left: expect.any(Number) })));
});

test('host section uses the service-page host card with course facts', async () => {
  const { container } = renderAt(course());
  await ready();
  const card = container.querySelector('#host .sd-host-card');
  expect(card.textContent).toMatch(/Jane Doe/);
  expect(card.textContent).toMatch(/2 parts/);
  expect(card.textContent).toMatch(/Watch on Meeticulous/);
  expect(card.querySelector('[aria-label="Verified host"]')).toBeTruthy();
});

test('Enroll now goes to /jane/courses/ux-101/checkout', async () => {
  renderAt(course());
  await ready();
  fireEvent.click(screen.getAllByRole('button', { name: 'Enroll now' })[0]);
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/courses/ux-101/checkout'));
});

test('Watch here opens the public outline without exposing locked videos', async () => {
  renderAt(course({ course_lessons: [{ id: 'a', title: 'Locked', is_preview: false, video_url: 'https://player.example/private' }] }));
  await ready();
  fireEvent.click(screen.getByRole('button', { name: 'Watch here' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByText('Locked')).toBeTruthy();
  expect(dialog.querySelector('iframe')).toBeNull();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('preview button only when a lesson is_preview', async () => {
  const { unmount } = renderAt(course());
  await ready();
  expect(screen.queryByRole('button', { name: /preview/i })).toBeNull();
  expect(screen.getAllByRole('img', { name: 'Unlocks after enrolling' })).toHaveLength(2);
  unmount();
  renderAt(course({ course_lessons: [{ id: 'a', title: 'One', is_preview: true, video_url: 'https://player.example/a' }, { id: 'b', title: 'Two', is_preview: false }] }));
  await ready();
  expect(screen.getAllByRole('button', { name: /Preview this course/ }).length).toBeGreaterThan(0);
  expect(screen.getAllByRole('button', { name: 'Watch the free preview' }).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Watch here' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getByTitle('One').getAttribute('src')).toBe('https://player.example/a');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('button', { name: 'Preview: One' }));
  const frame = await screen.findByTitle('One');
  expect(frame.getAttribute('src')).toBe('https://player.example/a');
  expect(screen.getAllByRole('img', { name: 'Unlocks after enrolling' })).toHaveLength(1);
});

test('online mode shows "Drive access" strip', async () => {
  renderAt(course({ delivery_mode: 'online' }));
  await ready();
  expect(screen.getByText('Drive access')).toBeTruthy();
  expect(screen.getByText(/Shared with the Google email you give at checkout/)).toBeTruthy();
  expect(screen.getAllByText('Folder shared to your Google account').length).toBeGreaterThan(0);
  expect(screen.queryByText('Watch here')).toBeNull();
});

test('no element text contains an emoji', async () => {
  renderAt(course({ course_lessons: [{ id: 'a', title: 'One', is_preview: true, video_url: 'https://p/a' }] }));
  await ready();
  expect(document.body.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
});

test('signed-in guest: only the end card hides the mobile enrollment bar', async () => {
  auth.user = { id: 'u1' };
  const observers = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb) { this.cb = cb; this.els = []; observers.push(this); }
    observe(el) { this.els.push(el); }
    disconnect() {}
  });
  const { container } = renderAt(course());
  await ready();
  expect(container.querySelector('.cd-mobile-card')).toBeNull();
  const cta = container.querySelector('.cd-end-buy .cd-ctas');
  const obs = observers.find((o) => o.els.includes(cta));
  expect(obs).toBeTruthy();
  act(() => obs.cb([{ isIntersecting: true, target: cta }]));
  expect(container.querySelector('.mt-buybar').className).toMatch(/is-hidden/);
});

test('bottom bar shows price + Enroll while the end card CTA is off screen', async () => {
  const observers = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb) { this.cb = cb; this.els = []; observers.push(this); }
    observe(el) { this.els.push(el); }
    disconnect() {}
  });
  const { container } = renderAt(course());
  await ready();
  const obs = observers.find((o) => o.els.some((el) => el.closest?.('.cd-end-buy')));
  expect(obs).toBeTruthy();
  act(() => obs.cb(obs.els.map((target) => ({ isIntersecting: false, target }))));
  const bar = container.querySelector('.mt-buybar');
  expect(bar.className).not.toMatch(/is-hidden/);
  expect(bar.textContent).toMatch(/Pay once, rewatch any time/);
  fireEvent.click(within(bar).getByRole('button', { name: 'Enroll now' }));
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/courses/ux-101/checkout'));
});

test('mobile end card: full buy card after the last section, Enroll links to checkout', async () => {
  const { container } = renderAt(course({ compare_price: 1499 }));
  await ready();
  const end = container.querySelector('.cd-end');
  expect(end).toBeTruthy();
  expect(end.className).toMatch(/lg:hidden/);
  expect(end.querySelector('.sd-booking-thumb-pills')).toBeNull();
  expect(end.querySelector('.sd-booking-thumb-collapse').style.maxHeight).toBe('');
  expect(end.compareDocumentPosition(container.querySelector('.cd-main'))).toBe(Node.DOCUMENT_POSITION_PRECEDING);
  expect(end.textContent).toMatch(/₹999/);
  expect(end.textContent).toMatch(/33% off/);
  expect(end.querySelector('[aria-label="Copy link"]')).toBeNull(); // no share row on phones
  expect(end.querySelectorAll('.sd-trust-list li').length).toBe(3);
  expect(end.textContent).not.toMatch(/0\.0\/5/); // no score until 3+ ratings
  expect(end.textContent).toMatch(/Updated/);
  expect(end.textContent).toMatch(/\d+ parts?/);
  expect(end.querySelector('.cd-end-host a').getAttribute('href')).toBe('/jane');
  // price + Enroll sit together in the bottom group, after the trust list
  const buyGroup = end.querySelector('.cd-end-buy');
  expect(buyGroup.textContent).toMatch(/₹999/);
  expect(end.querySelector('.sd-trust-list').compareDocumentPosition(buyGroup)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  fireEvent.click(end.querySelector('.cd-ctas button'));
  expect(screen.getByTestId('where').textContent).toBe('/jane/courses/ux-101/checkout');
});

test('summary keeps its three facts and the line when duration and reviews are missing', async () => {
  const { container } = renderAt(course());
  await ready();
  const strip = container.querySelector('.cd-strip');
  expect(strip.textContent).toMatch(/Watch here/);
  expect(strip.textContent).toMatch(/Every part plays on this page/);
  expect(strip.textContent).not.toMatch(/No ratings yet|0\.0\/5/);
  expect([...strip.querySelectorAll('.cd-strip-cell')].map(el => el.textContent)).toEqual(['Watch here', 'No reviews', 'Your pace']);
  expect(strip.textContent).not.toMatch(/learners|parts/);
});

test('enrolled playback opens only in a dialog and remembers the selected lesson', async () => {
  auth.user = { id: 'u2' };
  getCourseContent.mockResolvedValue({ data: course({ course_lessons: [
    { id: 'a', title: 'One', video_url: 'https://player.example/a' },
    { id: 'b', title: 'Two', video_url: 'https://player.example/b' },
  ] }) });
  const { container } = renderAt(course());
  await ready();
  expect(container.querySelector('iframe')).toBeNull();
  const action = container.querySelector('.mt-buybar button');
  expect(action.textContent).toContain('Start watching');
  for (const [button, title] of [[action, 'One'], [screen.getByLabelText('Play: Two'), 'Two'], [screen.getByText('Watch here'), 'Two']]) {
    fireEvent.click(button);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByTitle(title).tagName).toBe('IFRAME');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(container.querySelector('iframe')).toBeNull();
  }
});

describe('online course, owned', () => {
  const owned = (google_email) => getCourseContent.mockResolvedValue({ data: {
    id: 'c1', title: 'UX 101', delivery_mode: 'online', access_url: 'https://drive.example/f', google_email,
    course_lessons: [{ id: 'a', title: 'One' }],
  } });

  test('the host sees the buyer note, decided by host_id', async () => {
    auth.user = { id: 'h1' };
    owned(null);
    renderAt(course({ delivery_mode: 'online', host_id: 'h1' }));
    expect((await screen.findAllByText('Buyers get this link after paying')).length).toBeGreaterThan(0);
  });

  test('a buyer without a stored Google email gets the neutral line', async () => {
    auth.user = { id: 'u2' };
    owned(null);
    renderAt(course({ delivery_mode: 'online', host_id: 'h1' }));
    expect((await screen.findAllByText('Your host shares the folder with the Google email you gave at checkout.')).length).toBeGreaterThan(0);
    expect(screen.queryByText('Buyers get this link after paying')).toBeNull();
  });

  test('a buyer with an email sees it', async () => {
    auth.user = { id: 'u2' };
    owned('g@example.com');
    renderAt(course({ delivery_mode: 'online', host_id: 'h1' }));
    expect((await screen.findAllByText('Shared with g@example.com')).length).toBeGreaterThan(0);
  });
});

test('free course shows authored details and sanitized overview', async () => {
  const { container } = renderAt(course({ price: 0, total: 0, public_details: {
    language: 'Hindi', lesson_minutes: [15, 20], overview: '<p>Welcome learners</p><script>bad()</script>',
    audience: ['Designers'], outcomes: ['Test a prototype'], prerequisites: ['A browser'],
    included_items: ['Exercise files'], important_note: 'Bring a notebook',
    faqs: [{ question: 'Can I follow along?', answer: 'Yes, use the files.' }],
  } }));
  await ready();
  expect(container.querySelector('.cd-slim-pill').textContent).toBe('Free course');
  const stats = container.querySelector('.cd-strip').textContent;
  expect(stats).toContain('35 min');
  expect(stats).not.toContain('Hindi');
  for (const text of ['Welcome learners', '35 min', '15 min', 'Test a prototype', 'A browser', 'Designers', 'Exercise files', 'Bring a notebook', 'Can I follow along?']) {
    expect(container.textContent).toContain(text);
  }
  expect(container.querySelector('a[href="#includes"]')).toBeTruthy();
  expect(container.textContent).not.toMatch(/bad\(\)|Instant access after payment/);
});
