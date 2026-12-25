/**
 * A host can turn guest reviews off: the switch in settings, and what visitors, past
 * guests and the host then see.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return Object.fromEntries(Object.entries(actual).map(([k, v]) => [k, typeof v === 'function' ? vi.fn(() => Promise.resolve({ data: {} })) : v]));
});
const auth = vi.hoisted(() => ({ value: { user: null } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ on: () => true, flags: {}, loading: false }) }));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import * as api from '../services/api';
import toast from 'react-hot-toast';
import AccountPane from '../pages/settings/AccountPane';
import ProfileSetup from '../pages/ProfileSetup';
import HostProfile from '../pages/HostProfile';
import ProfileReviews from '../pages/ProfileReviews';
import ReviewPage from '../pages/ReviewPage';
import GuestBookingDetail from '../pages/GuestBookingDetail';
import MyCourses from '../pages/MyCourses';
import ProductPurchase from '../pages/ProductPurchase';
import CoursePage from '../pages/CoursePage';
import GrowReviews from '../pages/grow/GrowReviews';

const HOST = { id: 'h1', name: 'Jane Doe', username: 'jane', social_links: {} };
const at = (path, route, el) => render(
  <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={el} /></Routes></MemoryRouter>,
);
const SWITCH = { name: /show and collect guest reviews/i };
beforeEach(() => {
  vi.clearAllMocks(); auth.value = { user: null };
  api.getHostProducts.mockResolvedValue({ data: [] }); api.getHostCourses.mockResolvedValue({ data: [] });
});

describe('the switch', () => {
  const user = { id: 'h1', name: 'Jane', token: 't' };
  const open = (extra) => {
    const updateUser = vi.fn();
    auth.value = { user: { ...user, ...extra }, updateUser };
    render(<MemoryRouter><AccountPane /></MemoryRouter>);
    return updateUser;
  };

  test('is on for a host who never touched it, and saves only itself', async () => {
    api.updateProfile.mockResolvedValue({ data: { ...user, reviews_enabled: false } });
    open();
    const toggle = screen.getByRole('switch', SWITCH);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    fireEvent.click(toggle);
    expect(toggle.textContent).toMatch(/Nothing is deleted/);
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith({ reviews_enabled: false }));
  });

  test('when it is not available yet: keeps the rest, says so and goes back to on', async () => {
    api.updateProfile.mockRejectedValue({ response: { status: 503, data: { code: 'REVIEWS_SETTING_UNAVAILABLE', message: "Turning reviews off isn't available yet. Your other changes were saved." } } });
    const updateUser = open();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Jane D' } });
    fireEvent.click(screen.getByRole('switch', SWITCH));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Turning reviews off isn't available yet. Your other changes were saved."));
    expect(updateUser.mock.calls[0][0]).toMatchObject({ name: 'Jane D' });
    expect(updateUser.mock.calls[0][0].reviews_enabled).toBeUndefined();
    expect(screen.getByRole('switch', SWITCH).getAttribute('aria-checked')).toBe('true');
  });

  test('sits beside Discovery & privacy in the profile editor, and is sent only when changed', async () => {
    auth.value = { user: { ...user, username: 'jane', role: 'host' }, updateUser: vi.fn() };
    api.getCategories.mockResolvedValue({ data: [] });
    api.updateProfile.mockResolvedValue({ data: user });
    const { container } = render(<MemoryRouter><ProfileSetup /></MemoryRouter>);
    fireEvent.click(await screen.findByText('Booking & privacy'));
    expect(await screen.findByText('Discovery & privacy')).toBeTruthy();
    const save = () => fireEvent.submit(container.querySelector('form'));
    save();
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(1));
    expect(api.updateProfile.mock.calls[0][0]).not.toHaveProperty('reviews_enabled');
    fireEvent.click(screen.getByRole('switch', SWITCH));
    save();
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledTimes(2));
    expect(api.updateProfile.mock.calls[1][0].reviews_enabled).toBe(false);
  });
});

describe('a visitor', () => {
  test.each([[true, 0], [undefined, 1]])('profile with reviews_off=%s: rating cell shown %i or more times', async (reviews_off, min) => {
    api.getHostProfile.mockResolvedValue({ data: { host: { ...HOST, reviews_off }, services: [], reviews: [], avgRating: 0 } });
    api.getHostTestimonials.mockResolvedValue({ data: [] });
    api.getHostReviews.mockResolvedValue({ data: { reviews: [], count: 0, avg: 0 } });
    at('/jane', '/:profileSlug', <HostProfile />);
    expect((await screen.findAllByText('Bookings')).length).toBeGreaterThan(0);
    const cells = screen.queryAllByText('Rating').length;
    if (min) expect(cells).toBeGreaterThan(0); else expect(cells).toBe(0);
  });

  test('the reviews page says the host takes none and asks for nothing', async () => {
    api.getHostProfile.mockResolvedValue({ data: { host: HOST } });
    api.getProfileReviewPage.mockResolvedValue({ data: { name: 'Jane Doe', reviews: [], hasMore: false, reviews_off: true } });
    at('/jane/review', '/:profileSlug/review', <ProfileReviews />);
    expect(await screen.findByRole('heading', { name: "This host doesn't take reviews" })).toBeTruthy();
    expect(screen.queryByText(/leave a review/i)).toBeNull();
    expect(screen.getByRole('link', { name: /visit profile/i }).getAttribute('href')).toBe('/jane');
  });

  test.each([
    ['product', () => api.getProductPublic, '/jane/products/kit', '/:profileSlug/products/:productSlug', ProductPurchase, { id: 'p1', slug: 'kit', title: 'Kit', type: 'template', price: 499, total: 499 }],
    ['course', () => api.getCoursePublic, '/jane/courses/ux', '/:username/courses/:slug', CoursePage, { id: 'c1', slug: 'ux', title: 'UX', price: 999, total: 999, lesson_count: 1, course_lessons: [{ id: 'a', title: 'One' }] }],
  ])('%s page: a Reviews section while on, none while off', async (_k, load, path, route, Page, item) => {
    for (const reviews_off of [undefined, true]) {
      load().mockResolvedValue({ data: { ...item, profiles: HOST, reviews: [], reviews_off } });
      const { unmount } = at(path, route, <Page />);
      expect((await screen.findAllByRole('heading', { name: item.title })).length).toBeGreaterThan(0);
      expect(screen.queryAllByRole('heading', { name: 'Reviews' }).length).toBe(reviews_off ? 0 : 1);
      if (reviews_off) expect(document.body.textContent).not.toMatch(/reviews/i);
      unmount();
    }
  });
});

describe('a past guest', () => {
  const booking = { id: 'b1', status: 'completed', scheduled_at: '2026-06-01T10:00:00Z', services: { title: 'Consultation' }, profiles: HOST, host_reviews_off: true };
  beforeEach(() => { auth.value = { user: { id: 'g1', role: 'customer' } }; api.getGuestBookings.mockResolvedValue({ data: [booking] }); });

  test('an old review link says the host takes none', async () => {
    api.getBookingReview.mockResolvedValue({ data: null });
    at('/review/b1', '/review/:bookingId', <ReviewPage />);
    expect(await screen.findByRole('heading', { name: "This host doesn't take reviews" })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /submit/i })).toBeNull();
  });

  test('a review they already left can still be edited', async () => {
    api.getBookingReview.mockResolvedValue({ data: { id: 'r', rating: 4, comment: 'Good' } });
    at('/review/b1', '/review/:bookingId', <ReviewPage />);
    expect(await screen.findByRole('button', { name: 'Update review' })).toBeTruthy();
  });

  test('the booking page offers no review', async () => {
    api.getBookingReview.mockResolvedValue({ data: null });
    at('/user/my-bookings/b1', '/user/my-bookings/:id', <GuestBookingDetail />);
    expect(await screen.findByText('Download invoice')).toBeTruthy();
    await waitFor(() => expect(api.getBookingReview).toHaveBeenCalled());
    expect(screen.queryByText('Write a review')).toBeNull();
  });

  test('the library offers none either, but keeps Edit', async () => {
    const row = { title: 'UX', slug: 'ux', profiles: HOST, host_reviews_off: true };
    api.getPurchasedCourses.mockResolvedValue({ data: [{ ...row, id: 'a', purchase_id: 'a' }, { ...row, id: 'b', purchase_id: 'b', review: { id: 'r', rating: 5 } }] });
    render(<MemoryRouter><MyCourses kind="course" /></MemoryRouter>);
    expect(await screen.findByText("This host doesn't take reviews.")).toBeTruthy();
    expect(screen.queryByText('Write a review')).toBeNull();
    expect(screen.getByText('Edit review')).toBeTruthy();
  });
});

test('Grow → Reviews tells the host only they can see it', async () => {
  auth.value = { user: { id: 'h1', reviews_enabled: false } };
  api.getMyTestimonials.mockResolvedValue({ data: [{ id: 't', quote: 'Kind words', author_name: 'A' }] });
  api.getReceivedReviews.mockResolvedValue({ data: { reviews: [], count: 0, avg: 0 } });
  render(<MemoryRouter><GrowReviews /></MemoryRouter>);
  expect(await screen.findByText('Kind words')).toBeTruthy();
  expect(screen.getByText('Guest reviews are off for your page')).toBeTruthy();
  expect(document.body.textContent).not.toMatch(/on your page/i);
});
