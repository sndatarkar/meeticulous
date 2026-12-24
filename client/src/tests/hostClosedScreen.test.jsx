/**
 * Every public URL of a closed or suspended host shows one greyed screen: a banner, an avatar
 * with an icon, a heading and a sentence. Nothing of the host, before or after it.
 */
import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return Object.fromEntries(Object.entries(actual).map(([k, v]) => [k, typeof v === 'function' ? vi.fn(() => Promise.resolve({ data: {} })) : v]));
});
const auth = vi.hoisted(() => ({ value: { user: null } }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth.value }));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import * as api from '../services/api';
import ProductPurchase from '../pages/ProductPurchase';
import ProductCheckout from '../pages/ProductCheckout';
import CoursePage from '../pages/CoursePage';
import CourseCheckout from '../pages/CourseCheckout';
import ServiceDetail from '../pages/ServiceDetail';
import ServiceBooking from '../pages/ServiceBooking';
import HostProfile from '../pages/HostProfile';
import ProfileReviews from '../pages/ProfileReviews';
import { EmbedList, EmbedService } from '../pages/embed/EmbedBooking';
import { rememberHost, hostSeed, hostSeedColor } from '../utils/hostSeed';

const REASONS = {
  HOST_SUSPENDED: { heading: 'Account suspended', text: 'This account is suspended for violating Meeticulous policies.', title: 'Account suspended · Meeticulous' },
  HOST_PAGE_CLOSED: { heading: 'This page is closed', text: 'The host has closed this page.', title: 'Page closed · Meeticulous' },
};
const ROUTES = {
  profile: ['/jane', '/:profileSlug', <HostProfile />],
  'products tab': ['/jane/products', '/:profileSlug/products', <HostProfile tab="products" />],
  'courses tab': ['/jane/courses', '/:profileSlug/courses', <HostProfile tab="courses" />],
  membership: ['/jane/membership', '/:profileSlug/membership', <HostProfile tab="membership" />],
  'membership tier': ['/jane/membership/gold', '/:profileSlug/membership/:tierSlug', <HostProfile tab="membership" membershipPage="detail" />],
  'membership checkout': ['/jane/membership/gold/checkout', '/:profileSlug/membership/:tierSlug/checkout', <HostProfile tab="membership" membershipPage="checkout" />],
  badges: ['/jane/badges', '/:profileSlug/badges', <HostProfile tab="badges" />],
  service: ['/jane/call', '/:profileSlug/:serviceSlug', <ServiceDetail />],
  booking: ['/jane/booking/call', '/:profileSlug/booking/:serviceSlug', <ServiceBooking />],
  reviews: ['/jane/review', '/:profileSlug/review', <ProfileReviews />],
  course: ['/jane/courses/ux', '/:username/courses/:slug', <CoursePage />],
  'course checkout': ['/jane/courses/ux/checkout', '/:username/courses/:slug/checkout', <CourseCheckout />],
  product: ['/jane/products/kit', '/:profileSlug/products/:productSlug', <ProductPurchase />],
  'product checkout': ['/jane/products/kit/checkout', '/:profileSlug/products/:productSlug/checkout', <ProductCheckout />],
  'embedded list': ['/embed/jane', '/embed/:profileSlug', <EmbedList />],
  'embedded service': ['/embed/jane/call', '/embed/:profileSlug/:serviceSlug', <EmbedService />],
};
const SEED = { name: 'Jane Doe', profile_image: 'https://x.in/jane.jpg', theme_color: '#123456', username: 'jane' };

const at = ([path, route, el]) => render(<MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={el} /></Routes></MemoryRouter>);
const answer = (code, extra) => {
  for (const fn of ['getHostProfile', 'svcGetPublicByProfile', 'getServiceBySlug', 'getProfileReviewPage', 'getCoursePublic', 'getProductPublic']) {
    api[fn].mockImplementation(() => Promise.reject({ response: { status: 404, data: { code, message: 'x', ...extra } } }));
  }
};
const meta = (sel) => document.querySelector(sel)?.getAttribute('content') || '';

beforeEach(() => {
  vi.clearAllMocks();
  auth.value = { user: { id: 'u9' } }; // signed in: the course page adds its sign-in line only for signed-out people
  sessionStorage.clear();
  document.head.innerHTML = '';
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} };
});

describe.each(Object.entries(REASONS))('%s', (code, { heading, text, title }) => {
  test.each(Object.entries(ROUTES))('%s: the heading and the sentence, nothing else', async (_name, route) => {
    // What a page baked at build time leaves in <head>.
    document.head.innerHTML = '<link rel="canonical" href="https://meeticulous.com/jane"><meta property="og:url" content="https://meeticulous.com/jane"><meta property="og:title" content="Jane Doe"><meta property="og:image" content="https://x.in/jane.jpg"><meta name="description" content="Jane Doe"><script type="application/ld+json">{"name":"Jane Doe"}</script>';
    rememberHost('jane', SEED);
    answer(code);
    const { container } = at(route);
    await screen.findByRole('heading', { level: 1, name: heading });
    expect(container.textContent).toBe(heading + text);
    expect(container.querySelectorAll('a, button, img, input, nav')).toHaveLength(0);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelector('svg').closest('[aria-hidden="true"]')).toBeTruthy();
    expect(container.innerHTML).not.toMatch(/jane|#123456|404|not found/i);
    await waitFor(() => expect(document.title).toBe(title));
    expect(meta('meta[name="robots"]')).toMatch(/noindex/);
    expect(meta('meta[property="og:title"]')).toBe(title);
    expect(document.head.innerHTML).not.toMatch(/jane/i);
    expect(document.querySelector('link[rel="canonical"], script[type="application/ld+json"]')).toBeNull();
    expect(hostSeed('jane')).toBeNull(); // the next loader has nothing of theirs to show
  });
});

test('a page the host closed never hints at a suspension', async () => {
  answer('HOST_PAGE_CLOSED');
  at(ROUTES.profile);
  await screen.findByText('The host has closed this page.');
  expect(document.documentElement.outerHTML).not.toMatch(/suspend|violat|polic/i);
});

test.each(['product', 'product checkout'])('%s: the lost-link form follows the text, and only that', async (name) => {
  answer('HOST_SUSPENDED', { product_id: 'p1' });
  const { container } = at(ROUTES[name]);
  await screen.findByText('Account suspended');
  expect(screen.getByLabelText('Email you bought with')).toBeTruthy();
  expect(container.querySelectorAll('a, img')).toHaveLength(0);
});

test('checkout opened by someone who already bought keeps the reason', async () => {
  api.getProductPublic.mockResolvedValue({ data: { id: 'p1', slug: 'kit', title: 'Brand kit', price: 499, page_closed: true, closed_code: 'HOST_SUSPENDED', profiles: SEED } });
  const { container } = at(ROUTES['product checkout']);
  await screen.findByText('Account suspended');
  expect(container.innerHTML).not.toMatch(/Brand kit|Jane|499/);
});

test('any other missing host still gets the usual page', async () => {
  answer(undefined);
  at(ROUTES.profile);
  expect(await screen.findByText(/pulled a vanishing act/)).toBeTruthy();
});

describe('first paint', () => {
  const mark = (slug) => { document.head.innerHTML = `<meta name="mt-host-gone" content="${slug}">`; };

  test('the edge says this host is gone: nothing remembered is painted while the page loads', () => {
    rememberHost('jane', SEED);
    mark('jane');
    for (const fn of ['svcGetPublicByProfile', 'getProductPublic', 'getCoursePublic', 'getServiceBySlug']) api[fn].mockImplementation(() => new Promise(() => {}));
    for (const name of ['service', 'product', 'course', 'booking']) {
      const { container, unmount } = at(ROUTES[name]);
      expect(container.innerHTML).not.toMatch(/Jane Doe|jane\.jpg|#123456/);
      unmount();
    }
    expect(hostSeedColor('Jane')).toBeUndefined();
  });

  test('other hosts keep theirs', () => {
    rememberHost('ravi', { ...SEED, name: 'Ravi' });
    mark('jane');
    expect(hostSeed('ravi').name).toBe('Ravi');
  });
});
