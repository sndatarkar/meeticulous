/**
 * Course page v2 (service-detail shell): learner proof, no ratings, Enroll → checkout,
 * preview only for is_preview lessons, delivery-mode strip, no emoji anywhere.
 */
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getCoursePublic: vi.fn(),
  getCourseContent: vi.fn().mockRejectedValue(new Error('not owned')),
  getHostCourses: vi.fn().mockResolvedValue({ data: [] }),
  resolveUsername: vi.fn().mockResolvedValue({ data: { found: true, current: 'jane' } }),
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import { getCoursePublic } from '../services/api';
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

beforeEach(() => vi.clearAllMocks());

test('shows "Just launched" under 10 learners and "64 learners" at 64', async () => {
  const { unmount } = renderAt(course({ purchase_count: 9 }));
  await ready();
  expect(screen.getByTestId('cd-learners').textContent).toMatch(/Just launched/);
  expect(screen.getByTestId('cd-learners').textContent).toMatch(/Be one of the first/);
  expect(screen.getByTestId('cd-learners').textContent).not.toMatch(/9/);
  unmount();
  renderAt(course({ purchase_count: 64 }));
  await ready();
  expect(screen.getByTestId('cd-learners').textContent).toMatch(/64\s+learners/);
});

test('never renders a rating number, only "No ratings yet"', async () => {
  renderAt(course({ purchase_count: 64 }));
  await ready();
  expect(screen.getByText('No ratings yet')).toBeTruthy();
  expect(screen.getByText('New course', { selector: '.cd-strip *' })).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/\b[0-5]\.\d\b/);
  expect(document.body.textContent).not.toMatch(/rating(s)? \(/i);
});

test('Enroll now goes to /jane/courses/ux-101/checkout', async () => {
  renderAt(course());
  await ready();
  fireEvent.click(screen.getAllByRole('button', { name: 'Enroll now' })[0]);
  await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/courses/ux-101/checkout'));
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
