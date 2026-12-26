/**
 * The phone Catalog had no Delete (2026-12-26). Phone and desktop now share one card
 * and one action list; these hold them to it, and to what Delete is allowed to say.
 */
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const api = vi.hoisted(() => Object.fromEntries([
  'svcGetAll', 'svcToggle', 'svcDuplicate', 'svcDelete', 'getMyProducts', 'updateProduct', 'deleteProduct',
  'getMyCourses', 'getHostCoupons', 'deleteHostCoupon', 'getMyMembership', 'updateMembershipTier', 'deleteMembershipTier', 'reorderCatalog',
].map((k) => [k, vi.fn()])));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
vi.mock('../services/api', async (orig) => ({ ...(await orig()), ...api }));
vi.mock('react-hot-toast', () => ({ default: toast }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { username: 'asha' } }) }));
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ flags: { course_purchase: true, coupons: true, community_memberships: true, dashboard_v2: true } }) }));

import CatalogV2 from '../pages/CatalogV2';
import { normalise, publicPath, tierRows } from '../pages/catalog/catalogModel';
import { stateWord } from '../pages/catalog/itemFacts';

const screenIs = (phone) => {
  window.matchMedia = (query) => ({ matches: phone && query.includes('max-width'), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
};
const realMatchMedia = window.matchMedia;
const svc = (over) => ({ id: 's1', title: 'Portfolio review', price: 0, duration: 60, meeting_mode: 'online', is_active: true, slug: 'portfolio-review', total_bookings: 0, sort_order: 1, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  api.svcGetAll.mockResolvedValue({ data: [svc(), svc({ id: 's2', title: 'Career call', slug: 'career-call', total_bookings: 14, sort_order: 2 })] });
  api.getMyProducts.mockResolvedValue({ data: [{ id: 'p1', title: 'Resume pack', type: 'pdf', price: 499, is_active: true, slug: 'resume-pack', purchase_count: 0 }] });
  api.getMyCourses.mockResolvedValue({ data: [] });
  api.getHostCoupons.mockResolvedValue({ data: [{ id: 'c1', code: 'NEWYEAR20', discount_type: 'percent', discount_value: 20, active: true, times_redeemed: 0 }] });
  api.getMyMembership.mockResolvedValue({ data: { program: { status: 'live', tiers: [{ id: 't1', name: 'Inner circle', type: 'paid', price_inr: 499, status: 'live' }] } } });
  for (const k of ['svcToggle', 'svcDelete', 'updateMembershipTier', 'reorderCatalog', 'deleteProduct']) api[k].mockResolvedValue({ data: {} });
});
afterEach(() => { window.matchMedia = realMatchMedia; });

const openMenu = async (name) => {
  fireEvent.click(await screen.findByRole('button', { name: `More actions for ${name}` }));
};
const names = (box, role) => within(box).getAllByRole(role).map((b) => b.textContent.trim());

describe('phone Catalog', () => {
  beforeEach(() => { screenIs(true); render(<MemoryRouter><CatalogV2 /></MemoryRouter>); });

  it('gives every type of item a menu with Delete', async () => {
    for (const title of ['Portfolio review', 'Resume pack', 'Inner circle', 'NEWYEAR20']) {
      await openMenu(title);
      const sheet = await screen.findByRole('dialog', { name: title });
      expect(within(sheet).getByRole('button', { name: 'Delete' })).toBeInTheDocument();
      fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByRole('dialog', { name: title })).toBeNull());
    }
  });

  it('deletes only after the host confirms', async () => {
    await openMenu('Portfolio review');
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const ask = await screen.findByRole('dialog', { name: 'Delete service?' });
    expect(api.svcDelete).not.toHaveBeenCalled();
    fireEvent.click(within(ask).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.svcDelete).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Service deleted'));
  });

  it('offers to hide a booked service instead of deleting it', async () => {
    await openMenu('Career call');
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    const ask = await screen.findByRole('dialog', { name: "This service can't be deleted" });
    expect(ask.textContent).toContain('14 bookings use this service');
    fireEvent.click(within(ask).getByRole('button', { name: 'Hide it' }));
    await waitFor(() => expect(api.svcToggle).toHaveBeenCalledWith('s2'));
    expect(api.svcDelete).not.toHaveBeenCalled();
  });

  it('says a service was hidden when the server kept it for its bookings', async () => {
    api.svcDelete.mockResolvedValue({ data: { deactivated: true, message: 'Hidden, not deleted.' } });
    await openMenu('Portfolio review');
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Delete service?' })).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Hidden, not deleted.'));
    expect(toast.success).not.toHaveBeenCalledWith('Service deleted');
  });

  it('offers Archive when the server refuses to delete a tier with members', async () => {
    api.deleteMembershipTier.mockRejectedValue({ response: { status: 409, data: { archive: true, message: 'This tier has 6 members.' } } });
    await openMenu('Inner circle');
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Delete tier?' })).getByRole('button', { name: 'Delete' }));
    const kept = await screen.findByRole('dialog', { name: "This tier can't be deleted" });
    expect(kept.textContent).toContain('This tier has 6 members.');
    fireEvent.click(await within(kept).findByRole('button', { name: 'Archive it' }));
    await waitFor(() => expect(api.updateMembershipTier).toHaveBeenCalledWith('t1', { status: 'archived' }));
  });

  it('moves an item up or down', async () => {
    await openMenu('Portfolio review');
    expect(await screen.findByRole('button', { name: 'Move up' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
    await waitFor(() => expect(api.reorderCatalog).toHaveBeenCalledWith('service', ['s2', 's1']));
  });
});

it('desktop has the same actions, in a menu', async () => {
  screenIs(false);
  render(<MemoryRouter><CatalogV2 /></MemoryRouter>);
  await openMenu('Portfolio review');
  expect(names(screen.getByRole('menu'), 'menuitem')).toEqual(['Edit', 'View on your page', 'Copy link', 'Duplicate', 'Delete']);
  expect(screen.getByRole('menuitem', { name: 'View on your page' })).toHaveAttribute('href', '/asha/booking/portfolio-review');
});

it('a tier in a draft membership is not called live, and has no public page', () => {
  const [row] = tierRows({ status: 'draft', tiers: [{ id: 't', name: 'Inner circle', type: 'free', status: 'live' }] });
  const item = normalise(row, 'membership');
  expect(stateWord(item)).toBe('Ready, membership not live');
  expect(publicPath(item, 'asha')).toBeNull();
  expect(publicPath({ ...item, programLive: true }, 'asha')).toBe('/asha/membership/inner-circle');
});
