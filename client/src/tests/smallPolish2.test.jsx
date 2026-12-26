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
vi.mock('../services/opening', () => ({ getOpeningStatus: vi.fn(), getWall: vi.fn() }));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'h', name: 'Asha', role: 'host', is_host: true, plan: 'free' }, logout: vi.fn(), startVendorGoogleAuth: vi.fn() }),
}));

import * as api from '../services/api';
import { getOpeningStatus, getWall } from '../services/opening';
import DashboardLayoutV2 from '../components/common/DashboardLayoutV2';
import OpeningCeremony from '../components/opening/OpeningCeremony';
import ServiceCategoryCard from '../components/services/ServiceCategoryCard';
import Inaugurators from '../pages/Inaugurators';
import Newsletter from '../pages/Newsletter';
import ProfileReviews from '../pages/ProfileReviews';
import ListsIndex from '../pages/lists/ListsIndex';
import GoogleStart from '../pages/onboarding/GoogleStart';
import ServicesDirectory from '../pages/services/ServicesDirectory';
import { featureLines } from '../pages/UpgradePlan';

const src = (p) => fs.readFileSync(path.resolve(process.cwd(), 'src', p), 'utf8');
const at = (url, el, route = '*') => render(<MemoryRouter initialEntries={[url]}><Routes><Route path={route} element={el} /></Routes></MemoryRouter>);
beforeEach(() => {
  document.title = 'before';
  globalThis.IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
});

describe('phone sizes', () => {
  it('the newsletter box keeps its height when the form stacks', () => {
    at('/newsletter', <Newsletter />);
    // `flex-1` in a column makes the height 0-based and squashes the box.
    const box = document.getElementById('newsletter-email').closest('.mt-input');
    expect(box.className.split(' ')).not.toContain('flex-1');
    expect(box.className).toContain('sm:flex-1');
  });
  it.each(['ReviewsFeature', 'GoogleCalendarFeature'])('%s: no section heading is held on one line on a phone', (page) => {
    const headings = src(`pages/features/${page}.jsx`).match(/as="h2"[^>]*className="[^"]*"/g);
    expect(headings.length).toBeGreaterThan(2);
    for (const h of headings) expect(h).not.toMatch(/[" ](whitespace-nowrap|text-\[clamp\(0\.)/);
  });
});

describe('services cards (BRAND_RULES: soft cards, hairline edges)', () => {
  it('have no hard shadow and do not lift', async () => {
    api.getServicesDirectory.mockResolvedValue({ data: { groups: [{ group_label: 'Tech', professions: [{ slug: 'ux-designer', label: 'UX Designer' }] }] } });
    const { container } = at('/services', <><ServicesDirectory /><ServiceCategoryCard service={{ name: 'Audit', slug: 'audit', description: 'x' }} profession="ux-designer" /></>);
    await screen.findByText('UX Designer');
    expect(container.innerHTML).not.toMatch(/shadow-\[\d+px_\d+px_0|border-ink|-translate-y/);
  });
});

describe('the opening wall', () => {
  it('says it is empty when it is empty and closed, and never invites people to a sealed wall', async () => {
    getWall.mockResolvedValue({ openers: [], next_cursor: null });
    getOpeningStatus.mockResolvedValue({ state: 'closed', count: 0 });
    at('/inaugurators', <Inaugurators />);
    expect(await screen.findByText(/The wall is empty/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\b0\b|doors open soon|be the first/);
    expect(screen.queryByLabelText('Search inaugurators by name')).toBeNull();
  });
  it('still counts and searches the names once there are some', async () => {
    getWall.mockResolvedValue({ openers: [{ name: 'Asha', shade: 0, shape: 0 }], next_cursor: null });
    getOpeningStatus.mockResolvedValue({ state: 'closed', count: 1 });
    at('/inaugurators', <Inaugurators />);
    expect(await screen.findByLabelText('Search inaugurators by name')).toBeTruthy();
    expect(screen.queryByText(/The wall is empty/)).toBeNull();
  });
  it('a wall that did not load is not called empty', async () => {
    getWall.mockRejectedValue(new Error('x'));
    getOpeningStatus.mockRejectedValue(new Error('x'));
    at('/inaugurators', <Inaugurators />);
    expect(await screen.findByText(/didn’t load/)).toBeTruthy();
    expect(screen.queryByText(/The wall is empty/)).toBeNull();
  });
  it('Opening sends people to the wall only when it has names', () => {
    const { unmount } = at('/opening', <OpeningCeremony status={{ state: 'closed', count: 0 }} />);
    expect(screen.queryByRole('link', { name: /Inaugurators/ })).toBeNull();
    expect(document.body.textContent).not.toMatch(/wall/);
    unmount();
    at('/opening', <OpeningCeremony status={{ state: 'closed', count: 3 }} />);
    expect(screen.getByRole('link', { name: /Inaugurators/ })).toBeTruthy();
  });
});

describe('words that match the page', () => {
  it('Lists says "Updated every Sunday" only when there are lists', async () => {
    api.getListsIndex.mockResolvedValueOnce({ data: { lists: [] } });
    const { unmount } = at('/lists', <ListsIndex />);
    await screen.findByText(/first lists publish/);
    expect(screen.queryByText('Updated every Sunday')?.className ?? 'invisible').toMatch(/\binvisible\b/);
    unmount();
    api.getListsIndex.mockResolvedValueOnce({ data: { lists: [{ slug: 'a', h1: 'Best A', host_count: 5 }] } });
    at('/lists', <ListsIndex />);
    await screen.findByText('Best A');
    expect(screen.getByText('Updated every Sunday').className).not.toMatch(/\binvisible\b/);
  });
  it('Schedule names the colour it draws', () => {
    expect(src('pages/AvailabilityV2.jsx')).not.toMatch(/time in gold/i);
  });
  it('plan lines start with a capital and spell Google Calendar properly', () => {
    const lines = featureLines({ slug: 'premium', limits: {}, integrations: { calendar_apps: ['google_calendar'] }, support_type: 'priority' });
    expect(lines).toContain('Calendars: Google Calendar');
    expect(lines).toContain('Priority support');
  });
});

describe('names in the browser tab', () => {
  it.each([['/dashboard', 'Today'], ['/dashboard/bookings', 'Bookings'], ['/dashboard/notifications', 'Notifications']])('%s is "%s"', async (url, name) => {
    at(url, <DashboardLayoutV2><p>page</p></DashboardLayoutV2>);
    await waitFor(() => expect(document.title).toBe(`${name} — Meeticulous`));
  });
  it('a host review page carries the host name', async () => {
    api.getProfileReviewPage.mockResolvedValue({ data: { reviews: [], hasMore: false } });
    api.getHostProfile.mockResolvedValue({ data: { host: { name: 'Asha Rao' } } });
    at('/asha/review', <ProfileReviews />, '/:profileSlug/review');
    await waitFor(() => expect(document.title).toBe('Reviews for Asha Rao — Meeticulous'));
  });
});

it('host sign-up shows the official logo, not typed text', () => {
  at('/vendor-register', <GoogleStart />);
  expect(screen.getByRole('img', { name: 'Meeticulous' }).getAttribute('src')).toBe('/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg');
});

it('both editors refuse a paid price under ₹1 before saving', () => {
  for (const f of ['ProductEditor', 'CourseEditor']) expect(src(`pages/catalog/${f}.jsx`)).toMatch(/priceTooLow\(/);
});
