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
const ready = () => screen.findByRole('heading', { name: /You’re enrolled\.|It’s already yours\./ });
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

test('watch course: success pattern, Start watching to the course page', async () => {
  renderAt();
  await ready();
  expect(screen.getByText('UX 101 by Jane Doe')).toBeTruthy();
  expect(screen.getByText('Courses by')).toBeTruthy();
  expect(screen.getByText('Where to watch')).toBeTruthy();
  expect(href('Start watching')).toBe('/jane/courses/ux-101');
  expect(href('Close')).toBe('/jane');
  expect(screen.queryByRole('link', { name: /Open the folder/ })).toBeNull();
});

test('online course: the folder box and an external folder link', async () => {
  getCourseContent.mockResolvedValue({ data: { delivery_mode: 'online', access_url: 'https://drive.google.com/f', google_email: 'riya@gmail.com' } });
  renderAt();
  await ready();
  expect(screen.getByText('Course folder')).toBeTruthy();
  expect(screen.getByText(/shares the Drive folder with riya@gmail\.com/)).toBeTruthy();
  const folder = screen.getByRole('link', { name: 'Open the folder' });
  expect(folder.getAttribute('href')).toBe('https://drive.google.com/f');
  expect(folder.getAttribute('target')).toBe('_blank');
  expect(folder.getAttribute('rel')).toBe('noopener noreferrer');
  expect(screen.queryByRole('link', { name: 'Start watching' })).toBeNull();
});

test('online course without a link yet: no folder button, My courses instead', async () => {
  getCourseContent.mockResolvedValue({ data: { delivery_mode: 'online', access_url: null, google_email: 'riya@gmail.com' } });
  renderAt();
  await ready();
  expect(screen.queryByRole('link', { name: /Open the folder|Open it/ })).toBeNull();
  expect(screen.getByText('Usually within a day')).toBeTruthy();
  expect(href('Go to My courses')).toBe('/user/courses');
});

test('no router state (refresh, or already owned) → "It’s already yours.", no receipt', async () => {
  renderAt();
  await screen.findByRole('heading', { name: 'It’s already yours.' });
  expect(screen.queryByText('Receipt')).toBeNull();
  expect(screen.queryByRole('link', { name: 'Invoice' })).toBeNull();
  expect(screen.queryByText(/^Now:/)).toBeNull();
});

test('paid state → ticket amount, receipt box, WhatsApp + email note', async () => {
  renderAt({ amount_paid: 799, discount: 200, code: 'SAVE200', paid_at: '2026-12-11T10:00:00Z', receipt_email: 'r@x.com', receipt_phone: '+91 98765 43210' });
  await ready();
  expect(screen.getByRole('heading', { name: 'You’re enrolled.' })).toBeTruthy();
  expect(screen.getAllByText('₹799').length).toBeGreaterThan(0);
  expect(screen.getByText('Receipt')).toBeTruthy();
  expect(screen.getByText('₹799 paid · 11 Dec')).toBeTruthy();
  // No Meeticulous invoice comes with a course: no Invoice link, no invoice promise.
  expect(screen.queryByRole('link', { name: 'Invoice' })).toBeNull();
  expect(href('Open My courses')).toBe('/user/courses');
  const now = screen.getByText(/^Now:/).closest('li');
  expect(now.textContent).toMatch(/on WhatsApp to \+91 98765 43210 and to r@x\.com\.$/);
  expect(screen.queryByText(/invoice/i)).toBeNull();
  expect(screen.getByText(/Happy learning, Riya/)).toBeTruthy();
});

test('free state → Free, no Invoice, no invoice promise', async () => {
  renderAt({ amount_paid: 0, discount: 0, code: null, paid_at: '2026-12-11T10:00:00Z', receipt_email: 'buyer@example.com' });
  await ready();
  expect(screen.getAllByText('Free').length).toBeGreaterThan(0);
  expect(screen.getByText('Free, nothing to pay')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Invoice' })).toBeNull();
  expect(screen.queryByText(/with your invoice/)).toBeNull();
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
