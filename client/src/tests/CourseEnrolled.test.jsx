/**
 * /:username/courses/:slug/enrolled — the checkout success page, plus the
 * /user/courses card links it sends buyers to.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getCoursePublic: vi.fn(),
  getCourseContent: vi.fn(),
  getPurchasedCourses: vi.fn(),
  getFeatureFlags: vi.fn().mockResolvedValue({ data: { review_submission: true } }),
}));
const auth = vi.hoisted(() => ({ user: null, loading: false }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

import { getCoursePublic, getCourseContent, getPurchasedCourses } from '../services/api';
import CourseEnrolled from '../pages/CourseEnrolled';
import MyCourses from '../pages/MyCourses';

const course = (over = {}) => ({
  id: 'c1', slug: 'ux-101', title: 'UX 101', host_id: 'h1', delivery_mode: 'watch',
  thumbnail_url: 'https://img/x.jpg', profiles: { name: 'Jane Doe', username: 'jane' }, ...over,
});

const renderAt = (state) => render(
  <MemoryRouter initialEntries={[{ pathname: '/jane/courses/ux-101/enrolled', state }]}>
    <Routes>
      <Route path="/:username/courses/:slug/enrolled" element={<CourseEnrolled />} />
      <Route path="/:username/courses/:slug" element={<div>course page</div>} />
    </Routes>
  </MemoryRouter>,
);
const ready = () => screen.findByRole('heading', { level: 1, name: /You're enrolled\./ });
const href = (name) => screen.getByRole('link', { name }).getAttribute('href');

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { id: 'u1', name: 'Riya' };
  auth.loading = false;
  getCoursePublic.mockResolvedValue({ data: course() });
  getCourseContent.mockResolvedValue({ data: { delivery_mode: 'watch', access_url: null, google_email: null } });
});

test('not owned → back to the course page', async () => {
  getCourseContent.mockRejectedValue({ response: { status: 403 } });
  renderAt();
  expect(await screen.findByText('course page')).toBeTruthy();
});

test('signed out → back to the course page without asking the API', async () => {
  auth.user = null;
  renderAt();
  expect(await screen.findByText('course page')).toBeTruthy();
  expect(getCourseContent).not.toHaveBeenCalled();
});

test('watch course: title, host, Start watching to the course page', async () => {
  renderAt();
  await ready();
  expect(screen.getByText('UX 101')).toBeTruthy();
  expect(href('Jane Doe')).toBe('/jane');
  expect(href(/Start watching/)).toBe('/jane/courses/ux-101');
  expect(screen.queryByRole('link', { name: /Open the folder/ })).toBeNull();
});

test('online course: shows the Google email and an external folder link', async () => {
  getCourseContent.mockResolvedValue({ data: { delivery_mode: 'online', access_url: 'https://drive.google.com/f', google_email: 'riya@gmail.com' } });
  renderAt();
  await ready();
  expect(screen.getByText('riya@gmail.com')).toBeTruthy();
  expect(screen.getByText('Your host shares the folder with this email. It usually arrives within a day.')).toBeTruthy();
  const folder = screen.getByRole('link', { name: /Open the folder/ });
  expect(folder.getAttribute('href')).toBe('https://drive.google.com/f');
  expect(folder.getAttribute('target')).toBe('_blank');
  expect(folder.getAttribute('rel')).toBe('noopener noreferrer');
  expect(screen.queryByRole('link', { name: /Start watching/ })).toBeNull();
});

test('online course without a link yet: no folder button', async () => {
  getCourseContent.mockResolvedValue({ data: { delivery_mode: 'online', access_url: null, google_email: 'riya@gmail.com' } });
  renderAt();
  await ready();
  expect(screen.queryByRole('link', { name: /Open the folder/ })).toBeNull();
});

test('no router state → no receipt block, no Invoices link', async () => {
  renderAt();
  await ready();
  expect(screen.queryByRole('region', { name: 'Receipt' })).toBeNull();
  expect(screen.queryByText(/receipt is on its way/)).toBeNull();
  expect(screen.queryByRole('link', { name: 'Invoices' })).toBeNull();
});

test('paid state → receipt block, email note and dashboard links', async () => {
  renderAt({ amount_paid: 799, discount: 200, code: 'SAVE200', paid_at: '2026-12-11T10:00:00Z', receipt_email: 'r@x.com' });
  await ready();
  expect(screen.getByRole('region', { name: 'Receipt' })).toBeTruthy();
  expect(screen.getByText('₹799')).toBeTruthy();
  expect(screen.getByText('Promo (SAVE200)')).toBeTruthy();
  expect(screen.getByText('−₹200')).toBeTruthy();
  expect(screen.getByText('Billing email: r@x.com')).toBeTruthy();
  expect(href('Go to My courses')).toBe('/user/courses');
  expect(href('Invoices')).toBe('/user/invoices');
  expect(screen.queryByText(/Contact Jane Doe/)).toBeNull(); // no host contact link for now
});

test('free state → Free, no Invoices, no receipt promise even with an email', async () => {
  renderAt({ amount_paid: 0, discount: 0, code: null, paid_at: '2026-12-11T10:00:00Z', receipt_email: 'buyer@example.com' });
  await ready();
  expect(screen.getByText('Free')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Invoices' })).toBeNull();
  expect(screen.queryByText(/receipt is on its way/)).toBeNull();
  expect(href('Go to My courses')).toBe('/user/courses');
});

test('is noindex with the course page as canonical', async () => {
  renderAt();
  await ready();
  await waitFor(() => expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toMatch(/\/jane\/courses\/ux-101$/);
});

describe('MyCourses cards', () => {
  const renderLib = () => render(<MemoryRouter><MyCourses /></MemoryRouter>);

  test('watch → course page; online → Open folder or the shared-to email', async () => {
    getPurchasedCourses.mockResolvedValue({ data: [
      { id: 'a', title: 'Watch one', slug: 'w', delivery_mode: 'watch', profiles: { username: 'jane', name: 'Jane' } },
      { id: 'b', title: 'Folder one', slug: 'f', delivery_mode: 'online', access_url: 'https://drive/f', google_email: 'r@gmail.com', profiles: { username: 'jane', name: 'Jane' } },
      { id: 'c', title: 'Pending one', slug: 'p', delivery_mode: 'online', access_url: null, google_email: 'r@gmail.com', profiles: { username: 'jane', name: 'Jane' } },
    ] });
    renderLib();
    expect((await screen.findByText('Watch one')).closest('a').getAttribute('href')).toBe('/jane/courses/w');
    const folder = screen.getByRole('link', { name: /Open folder/ });
    expect(folder.getAttribute('href')).toBe('https://drive/f');
    expect(folder.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getAllByRole('link', { name: /Open folder/ })).toHaveLength(1);
    expect(screen.getByText('Shared to r@gmail.com')).toBeTruthy();
  });
});
