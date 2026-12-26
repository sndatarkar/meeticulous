import fs from 'node:fs';
import path from 'node:path';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/api', async (orig) => {
  const real = await orig();
  const ok = () => vi.fn(() => Promise.resolve({ data: {} }));
  return { ...Object.fromEntries(Object.keys(real).map((k) => [k, ok()])), default: { get: ok(), post: ok() } };
});
const auth = vi.hoisted(() => ({ user: null, login: () => {}, loginWithOtp: () => {} })); // one object: a new one per render would loop effects
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));

import toast from 'react-hot-toast';
import * as api from '../services/api';
import DetailHostCard from '../components/common/DetailHostCard';
import CourseCheckout from '../pages/CourseCheckout';
import CoursePage from '../pages/CoursePage';
import ProductCheckout from '../pages/ProductCheckout';
import ProductPurchase from '../pages/ProductPurchase';
import ServiceBooking from '../pages/ServiceBooking';

const src = (p) => fs.readFileSync(path.resolve(process.cwd(), p), 'utf8');
const at = (el, route = '/:profileSlug/x/:serviceSlug') => render(
  <MemoryRouter initialEntries={['/asha/x/gone']}><Routes><Route path={route} element={el} /></Routes></MemoryRouter>,
);
const BY_PRODUCT = '/:profileSlug/x/:productSlug';
const BY_COURSE = '/:username/x/:slug';
const PAGES = [
  ['product', <ProductPurchase key="1" />, 'getProductPublic', BY_PRODUCT],
  ['product', <ProductCheckout key="2" />, 'getProductPublic', BY_PRODUCT],
  ['course', <CoursePage key="3" />, 'getCoursePublic', BY_COURSE],
  ['course', <CourseCheckout key="4" />, 'getCoursePublic', BY_COURSE],
  ['service', <ServiceBooking key="5" />, 'getServiceBySlug', undefined],
];
beforeEach(() => {
  vi.clearAllMocks();
  api.resolveUsername.mockResolvedValue({ data: { found: true, current: 'asha' } });
});

describe.each(PAGES)('a %s page (%#)', (what, el, call, route) => {
  it('that is gone says so once and offers the host page', async () => {
    api[call].mockRejectedValue({ response: { status: 404, data: {} } });
    at(el, route);
    expect(await screen.findByRole('heading', { name: `This ${what} isn’t available` })).toBeTruthy();
    expect(screen.getByRole('button', { name: /See the host’s page/ })).toBeTruthy();
    expect(toast.error).not.toHaveBeenCalled();
    await waitFor(() => expect(document.querySelector('meta[name="robots"]')?.content).toMatch(/noindex/));
  });
  it.each([['no reply', new Error('Network Error')], ['a server error', { response: { status: 500 } }]])('that got %s is never called missing', async (_n, err) => {
    api[call].mockRejectedValue(err);
    at(el, route);
    expect(await screen.findByText(`This ${what} didn’t load. Please try again.`)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload' })).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/not found|isn’t available/);
    expect(document.querySelector('meta[name="robots"]')?.content || '').not.toMatch(/noindex/);
  });
});

it('a missing service inside a website widget stays a small line, not a full error page', async () => {
  api.getServiceBySlug.mockRejectedValue({ response: { status: 404, data: {} } });
  at(<ServiceBooking embedded />);
  expect(await screen.findByText('This service isn’t available')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /See the host’s page/ })).toBeNull();
});

it('the host card gives the month hosting began, never a rounded-up year', () => {
  const { container } = render(<MemoryRouter><DetailHostCard vendor={{ name: 'Asha', username: 'asha', created_at: '2026-10-14T00:00:00Z' }} /></MemoryRouter>);
  expect(container.textContent).toContain('Hosting since Oct 2026');
  expect(container.textContent).not.toMatch(/yrs? hosting/);
});

it('no listing page says the code comes by email only', () => {
  for (const f of ['src/pages/ProductPurchase.jsx', 'src/utils/profileFaqs.js', '../server/services/seo/pageContentModel.js'])
    expect(src(f)).not.toMatch(/verify your email|code we send by email|quick email check/i);
});

it('service and help pages show proper names and no stray marks', () => {
  const service = src('src/pages/ServiceDetail.jsx');
  const crumb = service.slice(service.indexOf('sd-breadcrumb'), service.indexOf('</nav>', service.indexOf('sd-breadcrumb')));
  expect(crumb).toMatch(/>Home</);
  expect(crumb).toContain('{vendor.name || vendor.username}');
  expect(crumb).toContain('{service.title}');
  expect(crumb).not.toContain('service.slug');
  expect(service).toMatch(/hidden text-white\/30 sm:inline">\|</);
  expect(src('src/pages/HelpDoc.jsx')).not.toMatch(/<ArrowLeft[^>]*\/> Help/);
});
