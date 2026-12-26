/**
 * A host's page can be closed: visitors see that it is closed, a buyer keeps what
 * they paid for with nothing for sale, and the host closes it from settings.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  const mocked = Object.fromEntries(Object.entries(actual).map(([k, v]) => [k, typeof v === 'function' ? vi.fn(() => Promise.resolve({ data: {} })) : v]));
  return mocked;
});
const auth = vi.hoisted(() => ({ value: { user: null } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import * as api from '../services/api';
import toast from 'react-hot-toast';
import ProductPurchase from '../pages/ProductPurchase';
import ProductCheckout from '../pages/ProductCheckout';
import CoursePage from '../pages/CoursePage';
import CourseEnrolled from '../pages/CourseEnrolled';
import { visibilityHint } from '../components/dashboard/ProfileVisibility';
import CourseCheckout from '../pages/CourseCheckout';
import ServiceDetail from '../pages/ServiceDetail';
import ServiceBooking from '../pages/ServiceBooking';
import HostProfile from '../pages/HostProfile';
import ProfileReviews from '../pages/ProfileReviews';
import AccountPane from '../pages/settings/AccountPane';
import MyMembership from '../pages/MyMembership';
import ProfileSetup from '../pages/ProfileSetup';
import GatedPostCard from '../components/community/GatedPostCard';

const closed = (extra) => Promise.reject({ response: { status: 404, data: { code: 'HOST_PAGE_CLOSED', message: 'This host has closed their page.', ...extra } } });
const HOST = { name: 'Jane Doe', username: 'jane', social_links: {} };
const PRODUCT = { id: 'p1', slug: 'brand-kit', title: 'Brand kit', type: 'template', price: 499, description: 'Fonts and colours.', profiles: HOST, total: 499 };
const COURSE = { id: 'c1', slug: 'ux-101', title: 'UX 101', price: 999, lesson_count: 1, course_lessons: [{ id: 'a', title: 'One' }], profiles: HOST, total: 999 };

const at = (path, route, el) => render(
  <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={el} /></Routes></MemoryRouter>,
);
const gone = async () => {
  await screen.findByText('The host has closed this page.');
  await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
};

beforeEach(() => { vi.clearAllMocks(); auth.value = { user: null }; });

describe('a visitor on a closed host', () => {
  test.each([
    ['profile', 'getHostProfile', '/jane', '/:profileSlug', <HostProfile />],
    ['service page', 'svcGetPublicByProfile', '/jane/call', '/:profileSlug/:serviceSlug', <ServiceDetail />],
    ['booking', 'getServiceBySlug', '/jane/booking/call', '/:profileSlug/booking/:serviceSlug', <ServiceBooking />],
    ['course', 'getCoursePublic', '/jane/courses/ux-101', '/:username/courses/:slug', <CoursePage />],
    ['course checkout', 'getCoursePublic', '/jane/courses/ux-101/checkout', '/:username/courses/:slug/checkout', <CourseCheckout />],
  ])('%s shows the closed page', async (_, fn, path, route, el) => {
    api[fn].mockImplementation(() => closed());
    at(path, route, el);
    await gone();
    expect(screen.queryByLabelText('Email you bought with')).toBeNull();
  });

  test('reviews page shows the closed page', async () => {
    api.getHostProfile.mockImplementation(() => closed());
    api.getProfileReviewPage.mockImplementation(() => closed());
    at('/jane/review', '/:profileSlug/review', <ProfileReviews />);
    await gone();
  });

  test.each([
    ['product', '/jane/products/brand-kit', '/:profileSlug/products/:productSlug', <ProductPurchase />],
    ['product checkout', '/jane/products/brand-kit/checkout', '/:profileSlug/products/:productSlug/checkout', <ProductCheckout />],
  ])('%s also offers the lost-link form', async (_, path, route, el) => {
    api.getProductPublic.mockImplementation(() => closed({ product_id: 'p1' }));
    api.resendProductLink.mockResolvedValue({ data: { message: 'A new link is on its way.' } });
    at(path, route, el);
    await gone();
    fireEvent.change(screen.getByLabelText('Email you bought with'), { target: { value: 'Buyer@x.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send my code' }));
    fireEvent.change(await screen.findByLabelText('6-digit code'), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Get my link' }));
    await waitFor(() => expect(api.resendProductLink).toHaveBeenCalledWith({ product_id: 'p1', buyer_email: 'buyer@x.com', otp: '123456' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('A new link is on its way.'), { timeout: 3000 }); // after the green boxes
  });
});

describe('a buyer of a closed host', () => {
  test('the download link opens the product, with nothing for sale', async () => {
    api.getProductPublic.mockResolvedValue({ data: { ...PRODUCT, page_closed: true, moreProducts: [] } });
    at('/jane/products/brand-kit?dl=tok', '/:profileSlug/products/:productSlug', <ProductPurchase />);
    expect(await screen.findByRole('button', { name: 'Download Brand kit' })).toBeTruthy();
    expect(api.getProductPublic).toHaveBeenCalledWith('jane', 'brand-kit', 'tok');
    expect(screen.queryByText(/buy now/i)).toBeNull();
    expect(document.body.textContent).not.toContain('₹');
    expect(document.querySelector('a[href^="/jane"]')).toBeNull();
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
  });

  test('a course they paid for opens with the player and no other courses', async () => {
    auth.value = { user: { id: 'u1' } };
    api.getCoursePublic.mockResolvedValue({ data: { ...COURSE, page_closed: true } });
    api.getCourseContent.mockResolvedValue({ data: { course_lessons: COURSE.course_lessons } });
    at('/jane/courses/ux-101', '/:username/courses/:slug', <CoursePage />);
    expect((await screen.findAllByText('You own this course')).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /enroll now/i })).toBeNull();
    expect(api.getHostCourses).not.toHaveBeenCalled();
    // Their name is still shown, but nothing links to the closed page.
    expect(screen.getAllByText('Jane Doe').length).toBeGreaterThan(0);
    expect([...document.querySelectorAll('a[href^="/jane"]')].map((l) => l.getAttribute('href'))).toEqual([]);
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toMatch(/noindex/));
  });
});

describe('settings: profile visibility', () => {
  const user = { id: 'h1', name: 'Jane', is_indexable: false, page_closed: false, token: 't' };
  const open = () => {
    const updateUser = vi.fn();
    auth.value = { user, updateUser };
    render(<MemoryRouter><AccountPane /></MemoryRouter>);
    return updateUser;
  };
  const pickClosed = () => {
    fireEvent.click(screen.getByRole('button', { name: /profile visibility|hidden/i }));
    fireEvent.click(screen.getByRole('option', { name: 'Closed — page and new sales off' }));
  };

  test('closing asks first, then saves only page_closed', async () => {
    api.updateProfile.mockResolvedValue({ data: { ...user, page_closed: true } });
    open();
    pickClosed();
    const dialog = within(await screen.findByRole('dialog'));
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    fireEvent.click(dialog.getByRole('button', { name: 'Close my page' }));
    expect(document.getElementById('acct-visibility').textContent).toContain('Closed — page and new sales off');
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(api.updateProfile).toHaveBeenCalledWith({ page_closed: true }));
  });

  test('when closing is not available yet, says so and sets the select back', async () => {
    api.updateProfile.mockRejectedValue({ response: { status: 503, data: { code: 'PAGE_CLOSE_UNAVAILABLE', message: "Closing your page isn't available yet. Your other changes were saved." } } });
    const updateUser = open();
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Jane D' } });
    pickClosed();
    fireEvent.click(await screen.findByRole('button', { name: 'Close my page' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Closing your page isn't available yet. Your other changes were saved."));
    expect(updateUser).toHaveBeenCalledWith(expect.objectContaining({ name: 'Jane D', page_closed: false }));
    expect(document.getElementById('acct-visibility').textContent).toContain('Hidden — reachable only by direct link');
  });
});

test('a locked post by a closed host offers no join link', () => {
  render(<MemoryRouter><GatedPostCard item={{ id: 'i', created_at: '2026-12-01T00:00:00Z', lock: { tier_open: false, tier_name: 'Pro' }, author: { display_name: 'Mina', role: 'host', profile_url: null } }} /></MemoryRouter>);
  expect(screen.queryByRole('link')).toBeNull();
});

test('a free product claimed before on a now closed page offers the link again', async () => {
  auth.value = { user: { id: 'u1', name: 'Riya', email: 'r@x.com' } };
  api.getProductPublic.mockResolvedValue({ data: { ...PRODUCT, price: 0, total: 0 } });
  api.freeDownloadProduct.mockRejectedValue({ response: { status: 409, data: { code: 'HOST_PAGE_CLOSED', message: "This host isn't taking new bookings or orders." } } });
  at('/jane/products/brand-kit/checkout', '/:profileSlug/products/:productSlug/checkout', <ProductCheckout />);
  fireEvent.change(await screen.findByLabelText(/mobile number/i, { selector: 'input' }), { target: { value: '9876543210' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Get my download' })[0]);
  expect(await screen.findByText('Get your link again')).toBeTruthy();
  expect(toast.error).toHaveBeenCalledWith("This host isn't taking new bookings or orders.");
});

test('the member page of a closed host offers no way to join again', async () => {
  auth.value = { user: { id: 'u1' } };
  api.getMyMembershipWith.mockResolvedValue({ data: { open: false, subscription: { id: 's1', status: 'cancelled', paid: false, host: { name: 'Jane', username: 'jane', page_closed: true }, tier: { name: 'Friends', type: 'free' } } } });
  at('/user/memberships/jane', '/user/memberships/:username', <MyMembership />);
  await screen.findByText('Member since');
  expect(screen.queryByRole('link', { name: 'Join again' })).toBeNull();
});

test('the full profile form never resends an unchanged page_closed', async () => {
  auth.value = { user: { id: 'h1', name: 'Jane', username: 'jane', page_closed: false, social_links: {} }, updateUser: vi.fn() };
  api.updateProfile.mockResolvedValue({ data: {} });
  api.getCategories.mockResolvedValue({ data: [] }); // CategoriesSection lists these
  const { container } = render(<MemoryRouter><ProfileSetup /></MemoryRouter>);
  fireEvent.submit(container.querySelector('form'));
  await waitFor(() => expect(api.updateProfile).toHaveBeenCalled());
  expect(api.updateProfile.mock.calls[0][0]).not.toHaveProperty('page_closed');
  expect(api.updateProfile.mock.calls[0][0]).not.toHaveProperty('is_indexable');
});

describe('a signed-out course buyer on a closed page', () => {
  const signIn = () => screen.findByRole('link', { name: 'Sign in to open it.' });
  const back = (link) => new URL(link.getAttribute('href'), 'https://x').searchParams.get('redirect');

  test('is offered sign-in that returns to the course page', async () => {
    api.getCoursePublic.mockImplementation(() => closed());
    at('/jane/courses/ux-101', '/:username/courses/:slug', <CoursePage />);
    const link = await signIn();
    expect(link.getAttribute('href')).toMatch(/^\/login\?as=guest&/);
    expect(back(link)).toBe('/jane/courses/ux-101');
  });

  test('returns to /enrolled when the link they followed was that one', async () => {
    api.getCoursePublic.mockImplementation(() => closed());
    render(
      <MemoryRouter initialEntries={['/jane/courses/ux-101/enrolled']}>
        <Routes>
          <Route path="/:username/courses/:slug" element={<CoursePage />} />
          <Route path="/:username/courses/:slug/enrolled" element={<CourseEnrolled />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(back(await signIn())).toBe('/jane/courses/ux-101/enrolled');
  });

  test('signed in without a purchase gets no sign-in line', async () => {
    auth.value = { user: { id: 'u9' } };
    api.getCoursePublic.mockImplementation(() => closed());
    at('/jane/courses/ux-101', '/:username/courses/:slug', <CoursePage />);
    await gone();
    expect(screen.queryByRole('link', { name: 'Sign in to open it.' })).toBeNull();
  });
});

test('each visibility choice has its own hint', () => {
  expect(visibilityHint({ is_indexable: true })).toBe('Guests can find you on Meeticulous and on Google.');
  expect(visibilityHint({ is_indexable: false })).toMatch(/^Hidden removes you/);
  expect(visibilityHint({ page_closed: true, is_indexable: true })).toMatch(/^Your page, services/);
});
