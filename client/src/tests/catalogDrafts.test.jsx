// A refresh half-way through a catalog form: the details come back, and a save or
// Cancel forgets them. One test per form, through the real pages.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { api } = vi.hoisted(() => {
  const ok = (data) => vi.fn(() => Promise.resolve({ data }));
  return { api: {
    getFeatureFlags: ok({ dashboard_v2: true }),
    getMyProducts: ok([]), createProduct: ok({}), updateProduct: ok({}), deleteProduct: ok({}), uploadProductFile: ok({}),
    getMyCourses: ok([]), createCourse: ok({}), updateCourse: ok({}), deleteCourse: ok({}), getCourseBuyers: ok([]),
    getMyMembership: ok({ program: { id: 'p', name: 'Circle', blurb: 'Old blurb', status: 'draft', tiers: [{ id: 't1', name: 'Basic', type: 'paid', price_inr: 99, status: 'draft' }] } }),
    addMembershipTier: ok({}), updateMembershipTier: ok({}), deleteMembershipTier: ok({}), getHostMembers: ok(null),
    saveMembership: ok({ program: { name: 'Circle' } }), publishMembership: ok({}),
    getHostCoupons: ok([]), createHostCoupon: ok({}), updateHostCoupon: ok({}), deleteHostCoupon: ok({}),
    svcCreate: ok({}), svcUpdate: ok({}), uploadImage: ok({}), updateProfile: ok({}), getPriceBenchmark: ok({}), aiGenerateListing: ok({}),
    hostGetCategories: ok({ primary_category: 'coach' }), listServiceCategories: ok({ categories: [{ slug: 'one', name: 'One' }] }), hostSuggestServiceCategory: ok({}),
    getMyKyc: ok({ selling: { ready: true, missing: [] } }),
  } };
});
vi.mock('../services/api', () => api);
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'host-1', plan: 'pro' }, updateUser: vi.fn() }) }));
vi.mock('../context/FeatureContext', () => ({ useFeature: () => true }));
vi.mock('../components/common/FeatureGate', () => ({ default: ({ children }) => children }));
vi.mock('../components/common/ThumbnailCropper', () => ({ default: () => null }));
vi.mock('../components/dashboard/SellerKycNotice', () => ({ default: () => null }));
vi.mock('../pages/catalog/useProductGate', () => ({ default: () => ({ canCreate: true, plansLoaded: true }) }));
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ flags: { dashboard_v2: true }, on: () => true }) }));

import ServiceForm from '../pages/services/ServiceForm';
import ProductEditor from '../pages/catalog/ProductEditor';
import CourseEditor from '../pages/catalog/CourseEditor';
import TierEditor from '../pages/catalog/TierEditor';
import HostCoupons from '../pages/HostCoupons';
import Memberships from '../pages/Memberships';

const open = (Page, path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path={path} element={<Page />} /><Route path="*" element={<p>elsewhere</p>} /></Routes>
  </MemoryRouter>,
);
const FORMS = [
  ['service', ServiceForm, '/dashboard/service/add-new', () => screen.findByPlaceholderText(/SEO Consultancy/)],
  ['product', ProductEditor, '/dashboard/product/add-new', () => screen.findByPlaceholderText(/UI Component Kit/)],
  ['course', CourseEditor, '/dashboard/course/add-new', () => screen.findByPlaceholderText(/Build Your First Website/)],
  ['membership tier', TierEditor, '/dashboard/memberships/tier/add-new', () => screen.findByPlaceholderText(/Inner circle/)],
  ['discount', HostCoupons, '/dashboard/coupon/add-new', () => screen.findByPlaceholderText('WELCOME10')],
];

beforeEach(() => { localStorage.clear(); });

describe.each(FORMS)('%s form', (_, Page, path, field) => {
  it('brings typed details back after a refresh, and forgets them on Cancel', async () => {
    const first = open(Page, path);
    fireEvent.change(await field(), { target: { value: 'HALFWAY' } });
    first.unmount();

    const second = open(Page, path);
    await waitFor(async () => expect((await field()).value).toBe('HALFWAY'));
    expect(screen.getByRole('button', { name: 'Start fresh' })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Cancel' })[0]);
    second.unmount();

    open(Page, path);
    expect((await field()).value).toBe('');
    expect(screen.queryByRole('button', { name: 'Start fresh' })).toBeNull();
  });
});

it('an untouched service form leaves no draft behind, though its category fills itself in', async () => {
  const { unmount } = open(ServiceForm, '/dashboard/service/add-new');
  await screen.findByLabelText('Category');
  unmount();
  expect(Object.keys(localStorage).filter((k) => k.startsWith('mt_draft:'))).toEqual([]);
});

it('turning a tier on does not wipe an unsaved membership name', async () => {
  open(Memberships, '/dashboard/memberships');
  fireEvent.click(await screen.findByRole('button', { name: 'Manage program' }));
  const name = await screen.findByPlaceholderText(/Inner Circle/);
  await waitFor(() => expect(name.value).toBe('Circle'));
  fireEvent.change(name, { target: { value: 'New name' } });
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.click(screen.getByRole('switch', { name: /Publish Basic/ }));
  await waitFor(() => expect(api.getMyMembership.mock.calls.length).toBeGreaterThan(1));
  await waitFor(() => expect(api.updateMembershipTier).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: 'Manage program' }));
  expect(screen.getByPlaceholderText(/Inner Circle/).value).toBe('New name');
});
it('updates the preview without allowing hosts to change the saved design', async () => {
  api.getMyMembership.mockResolvedValueOnce({ data: { program: {
    name: 'Circle', pass_family: 'mascot',
    tiers: [{ id: 't1', name: 'Premium', type: 'paid', price_inr: 499, pass_colourway: 'pal' }],
  } } });
  render(<MemoryRouter initialEntries={['/edit/t1']}>
    <Routes><Route path="/edit/:id" element={<TierEditor />} /><Route path="*" element={null} /></Routes>
  </MemoryRouter>);
  const card = await screen.findByRole('region', { name: /Premium|Tier name/ });
  expect(card.dataset.pass).toBe('mascot-pal');
  expect(screen.queryByText('Cover image')).toBeNull();
  expect(screen.queryByRole('group', { name: 'Card design' })).toBeNull();
  fireEvent.change(document.getElementById('tier-price'), { target: { value: '599' } });
  expect(card.textContent).toContain('₹599');
  expect(card.dataset.pass).toBe('mascot-pal');
  fireEvent.change(screen.getByPlaceholderText(/Inner circle/), { target: { value: 'Gold' } });
  expect(card.textContent).toContain('Gold');
  const form = document.getElementById('tier-form');
  expect(form.querySelector('#tier-name').required).toBe(true);
  expect(form.querySelector('#tier-price').required).toBe(true);
  expect(form.querySelector('#tier-price-yearly').required).toBe(false);
  expect(form.querySelector('#tier-desc').required).toBe(true);
  expect(form.checkValidity()).toBe(false);
  fireEvent.change(document.getElementById('tier-desc'), { target: { value: 'New description' } });
  expect(form.checkValidity()).toBe(false);
  fireEvent.change(screen.getByLabelText('Perk 1'), { target: { value: 'Member updates' } });
  expect(form.checkValidity()).toBe(true);
  expect(card.textContent).toContain('New description');
  expect(card.textContent).toContain('Member updates');
  fireEvent.change(screen.getByLabelText('Maximum members (optional)'), { target: { value: '50' } });
  const visibility = screen.getByRole('switch', { name: 'Visibility' });
  expect(visibility.getAttribute('aria-checked')).toBe('false');
  fireEvent.click(visibility);
  expect(visibility.getAttribute('aria-checked')).toBe('true');
  fireEvent.submit(document.getElementById('tier-form'));
  await waitFor(() => expect(api.updateMembershipTier).toHaveBeenCalledWith('t1', expect.objectContaining({ name: 'Gold', price_inr: 599, max_members: 50, status: 'live' })));
  expect(api.updateMembershipTier.mock.calls.at(-1)[1]).not.toHaveProperty('cover_url');
  expect(api.updateMembershipTier.mock.calls.at(-1)[1]).not.toHaveProperty('pass_colourway');
});

it('defaults to an unused design for each tier type', async () => {
  api.getMyMembership.mockResolvedValueOnce({ data: { program: {
    name: 'Circle', pass_family: 'mascot',
    tiers: [{ id: 't1', name: 'Premium', type: 'paid', price_inr: 499, position: 1 }],
  } } });
  open(TierEditor, '/dashboard/memberships/tier/add-new');
  const card = await screen.findByRole('region', { name: /Premium|Tier name/ });
  expect(card.dataset.pass).toBe('mascot-rupy');
  fireEvent.click(screen.getByRole('button', { name: 'Free' }));
  expect(card.dataset.pass).toBe('mascot-ankur');
});

it('requires a description and at least one perk on new tiers, with monthly pricing only for paid tiers', async () => {
  open(TierEditor, '/dashboard/memberships/tier/add-new');
  const name = await screen.findByPlaceholderText(/Inner circle/);
  const form = name.form;
  expect(name.required).toBe(true);
  expect(form.querySelector('#tier-price').required).toBe(true);
  expect(form.querySelector('#tier-price-yearly').required).toBe(false);
  fireEvent.change(name, { target: { value: 'Subscriber' } });
  fireEvent.click(screen.getByRole('button', { name: 'Free' }));
  const desc = form.querySelector('#tier-desc');
  expect(desc.required).toBe(true);
  fireEvent.change(desc, { target: { value: 'Community updates' } });
  expect(form.checkValidity()).toBe(false);
  fireEvent.change(screen.getByLabelText('Perk 1'), { target: { value: 'Weekly posts' } });
  expect(form.checkValidity()).toBe(true);
});
