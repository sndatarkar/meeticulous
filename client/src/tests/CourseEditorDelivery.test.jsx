/**
 * Host course editor: delivery mode (watch / online), folder link, free-preview
 * lessons, buyers list.
 */
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getMyCourses: vi.fn(),
  createCourse: vi.fn(),
  updateCourse: vi.fn(),
  deleteCourse: vi.fn(),
  getCourseBuyers: vi.fn(),
  getMyKyc: vi.fn(() => Promise.resolve({ data: { selling: { ready: true, missing: [] } } })),
}));
vi.mock('../context/FeatureContext', () => ({ useFeature: () => true }));
vi.mock('../components/common/ThumbnailCropper', () => ({ default: () => null }));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

import toast from 'react-hot-toast';
import { getMyCourses, createCourse, updateCourse, getCourseBuyers } from '../services/api';
import CourseEditor from '../pages/catalog/CourseEditor';

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/dashboard/course/add-new" element={<CourseEditor />} />
      <Route path="/dashboard/course/edit/:id" element={<CourseEditor />} />
      <Route path="/dashboard/courses" element={<div>list</div>} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => { vi.clearAllMocks(); });

describe('CourseEditor delivery', () => {
  it('online mode hides lesson video inputs and requires the folder link', async () => {
    renderAt('/dashboard/course/add-new');
    expect(await screen.findByLabelText('Lesson 1 video link')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /Online access/ }));
    expect(screen.queryByLabelText('Lesson 1 video link')).toBeNull();
    expect(screen.getByLabelText('Folder link')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Reels' } });
    fireEvent.change(screen.getByLabelText('Part 1 title'), { target: { value: 'Intro' } });
    fireEvent.submit(document.getElementById('course-form'));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(createCourse).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Folder link'), { target: { value: 'http://drive.google.com/x' } });
    fireEvent.submit(document.getElementById('course-form'));
    expect(createCourse).not.toHaveBeenCalled();
  });

  it('payload carries delivery_mode, access_url and is_preview', async () => {
    createCourse.mockResolvedValue({ data: {} });
    renderAt('/dashboard/course/add-new');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Reels' } });
    fireEvent.change(screen.getByLabelText('Lesson 1 title'), { target: { value: 'Intro' } });
    fireEvent.change(screen.getByLabelText('Lesson 1 video link'), { target: { value: 'https://youtu.be/a' } });
    fireEvent.click(screen.getByLabelText('Free preview'));
    fireEvent.submit(document.getElementById('course-form'));
    await waitFor(() => expect(createCourse).toHaveBeenCalled());
    const body = createCourse.mock.calls[0][0];
    expect(body.delivery_mode).toBe('watch');
    expect(body.lessons[0]).toMatchObject({ title: 'Intro', video_url: 'https://youtu.be/a', is_preview: true });
  });

  it('online payload carries delivery_mode and access_url', async () => {
    createCourse.mockResolvedValue({ data: {} });
    renderAt('/dashboard/course/add-new');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Reels' } });
    fireEvent.click(screen.getByRole('tab', { name: /Online access/ }));
    fireEvent.change(screen.getByLabelText('Part 1 title'), { target: { value: 'Intro' } });
    fireEvent.change(screen.getByLabelText('Folder link'), { target: { value: 'https://drive.google.com/drive/folders/abc' } });
    fireEvent.submit(document.getElementById('course-form'));
    await waitFor(() => expect(createCourse).toHaveBeenCalled());
    expect(createCourse.mock.calls[0][0]).toMatchObject({
      delivery_mode: 'online', access_url: 'https://drive.google.com/drive/folders/abc',
    });
  });

  it('payload carries compare_price (null when empty) and rejects one not above the price', async () => {
    createCourse.mockResolvedValue({ data: {} });
    renderAt('/dashboard/course/add-new');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Reels' } });
    fireEvent.change(screen.getByLabelText('Lesson 1 title'), { target: { value: 'Intro' } });
    fireEvent.change(screen.getByLabelText('Lesson 1 video link'), { target: { value: 'https://youtu.be/a' } });
    fireEvent.change(screen.getByLabelText(/^Price/), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText('Original price (₹)'), { target: { value: '400' } });
    fireEvent.submit(document.getElementById('course-form'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Original price must be more than your price'));
    expect(createCourse).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Original price (₹)'), { target: { value: '800' } });
    fireEvent.submit(document.getElementById('course-form'));
    await waitFor(() => expect(createCourse).toHaveBeenCalledTimes(1));
    expect(createCourse.mock.calls[0][0]).toMatchObject({ price: 500, compare_price: 800 });
  });

  it('compare_price is null when the field is empty', async () => {
    createCourse.mockResolvedValue({ data: {} });
    renderAt('/dashboard/course/add-new');
    fireEvent.change(await screen.findByLabelText('Title'), { target: { value: 'Reels' } });
    fireEvent.change(screen.getByLabelText('Lesson 1 title'), { target: { value: 'Intro' } });
    fireEvent.change(screen.getByLabelText('Lesson 1 video link'), { target: { value: 'https://youtu.be/a' } });
    fireEvent.submit(document.getElementById('course-form'));
    await waitFor(() => expect(createCourse).toHaveBeenCalled());
    expect(createCourse.mock.calls[0][0].compare_price).toBeNull();
  });

  it('a failed buyers fetch shows an error with retry, not "No buyers yet."', async () => {
    getMyCourses.mockResolvedValue({ data: [{ id: 'c1', title: 'R', price: 0, delivery_mode: 'online', access_url: 'https://x.y', course_lessons: [] }] });
    getCourseBuyers.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ data: [] });
    renderAt('/dashboard/course/edit/c1');
    expect(await screen.findByText(/couldn't load your buyers/i)).toBeTruthy();
    expect(screen.queryByText('No buyers yet.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /try again|retry/i }));
    expect(await screen.findByText('No buyers yet.')).toBeTruthy();
  });

  it('edit + online lists buyers to share with', async () => {
    getMyCourses.mockResolvedValue({ data: [{
      id: 'c1', title: 'Reels', price: 100, delivery_mode: 'online', access_url: 'https://drive.google.com/f',
      course_lessons: [{ title: 'Intro', video_url: '', sort_order: 0, is_preview: false }],
    }] });
    getCourseBuyers.mockResolvedValue({ data: [{ buyer_name: 'Asha', buyer_google_email: 'asha@gmail.com', created_at: '2026-12-01T10:00:00Z' }] });
    renderAt('/dashboard/course/edit/c1');
    expect(await screen.findByText('asha@gmail.com')).toBeTruthy();
    expect(screen.getByText('Buyers to share with')).toBeTruthy();
    expect(updateCourse).not.toHaveBeenCalled();
  });

  it('shows the empty state when there are no buyers', async () => {
    getMyCourses.mockResolvedValue({ data: [{ id: 'c1', title: 'R', price: 0, delivery_mode: 'online', access_url: 'https://x.y', course_lessons: [] }] });
    getCourseBuyers.mockResolvedValue({ data: [] });
    renderAt('/dashboard/course/edit/c1');
    expect(await screen.findByText('No buyers yet.')).toBeTruthy();
  });
});
