// The pass pickers through the real host forms. The server owns the style lock;
// these check the forms only reflect it and only send a style the host changed.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/api', async (orig) => ({
  ...(await orig()),
  getMyMembership: vi.fn(), saveMembership: vi.fn(), publishMembership: vi.fn(),
  getHostMembers: vi.fn(() => Promise.resolve({ data: { member_count: 0, mrr: 0, members: [] } })),
  updateMembershipTier: vi.fn(), deleteMembershipTier: vi.fn(), addMembershipTier: vi.fn(),
}));
vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() });
  return { default: toast, Toaster: () => null };
});
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'host-1' } }) }));
vi.mock('../context/FeatureContext', () => ({ useFeature: () => true }));
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ flags: { dashboard_v2: true } }) }));
vi.mock('../components/dashboard/SellerKycNotice', () => ({ default: () => null }));

import toast from 'react-hot-toast';
import { getMyMembership, saveMembership, updateMembershipTier } from '../services/api';
import Memberships from '../pages/Memberships';
import TierEditor from '../pages/catalog/TierEditor';

const tier = (over) => ({
  type: 'paid', price_inr: 499, status: 'draft', description: 'For regulars', perks: ['Q&A'], ...over,
});
const program = {
  id: 'p', name: 'Circle', blurb: '', status: 'draft', pass_family: 'stamp',
  tiers: [
    tier({ id: 't1', name: 'Basic', position: 0, pass_colourway: 'emerald' }),
    tier({ id: 't2', name: 'Pro', position: 1, pass_colourway: 'cobalt' }),
  ],
};
const open = { family: false, tiers: [] };
const serve = (style_lock = open) => getMyMembership.mockResolvedValue({ data: { program, style_lock } });
const LOCKED = /Locked, because someone has joined/;
const UNREAD = /couldn't check if anyone has joined/;
const refusal = (message) => ({ response: { status: 409, data: { message, style_locked: true } } });

const manage = async () => {
  const view = render(<MemoryRouter><Memberships /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Manage program' }));
  return view;
};
const editTier = async (path = '/edit/t1') => {
  const view = render(<MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/edit/:id" element={<TierEditor />} /><Route path="/new" element={<TierEditor />} />
      <Route path="*" element={<p>elsewhere</p>} />
    </Routes>
  </MemoryRouter>);
  await screen.findByRole('group', { name: 'Pass colour' });
  return view;
};
const group = (name) => within(screen.getByRole('group', { name }));
const card = () => screen.getByRole('region', { name: /Basic|Tier name|Gold/ });
const save = () => fireEvent.submit(document.getElementById('tier-form'));
const sent = () => updateMembershipTier.mock.calls.at(-1)[1];

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  saveMembership.mockResolvedValue({ data: { program } });
  updateMembershipTier.mockResolvedValue({ data: {} });
});

describe('pass style (program form)', () => {
  it('sends a newly picked family with Save', async () => {
    serve();
    await manage();
    const stamp = group('Pass style').getByRole('button', { name: /Stamp Club/ });
    expect(stamp.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(group('Pass style').getByRole('button', { name: /Mascot Squad/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    await waitFor(() => expect(saveMembership).toHaveBeenCalledWith(expect.objectContaining({ pass_family: 'mascot' })));
  });

  it('does not send the family on an untouched save', async () => {
    serve();
    await manage();
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    await waitFor(() => expect(saveMembership).toHaveBeenCalled());
    expect(saveMembership.mock.calls[0][0]).not.toHaveProperty('pass_family');
  });

  it('is locked, without claiming anyone joined, when the lock could not be read', async () => {
    serve(null);
    await manage();
    expect(group('Pass style').queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText(UNREAD)).toBeInTheDocument();
    expect(screen.queryByText(LOCKED)).toBeNull();
  });

  it('keeps no draft after picking another style and then the saved one', async () => {
    serve();
    await manage();
    const pick = (name) => fireEvent.click(group('Pass style').getByRole('button', { name }));
    pick(/Mascot Squad/);
    expect(localStorage.getItem('mt_draft:host-1:membership')).not.toBeNull();
    pick(/Stamp Club/);
    expect(localStorage.getItem('mt_draft:host-1:membership')).toBeNull();

    // The same after a save, when the picked style has become the saved one.
    saveMembership.mockResolvedValueOnce({ data: { program: { ...program, pass_family: 'mascot' } } });
    pick(/Mascot Squad/);
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    await screen.findByText(/Saved/);
    pick(/Groovy Pop/);
    pick(/Mascot Squad/);
    expect(localStorage.getItem('mt_draft:host-1:membership')).toBeNull();
  });

  it('never sends a family restored from a draft once the program is locked', async () => {
    serve();
    const first = await manage();
    fireEvent.click(group('Pass style').getByRole('button', { name: /Groovy Pop/ }));
    first.unmount();

    serve({ family: true, tiers: [] });
    await manage();
    await screen.findByRole('button', { name: 'Start fresh' });
    expect(group('Pass style').getByText('Stamp Club')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    await waitFor(() => expect(saveMembership).toHaveBeenCalled());
    expect(saveMembership.mock.calls[0][0]).not.toHaveProperty('pass_family');
  });

  it('after a 409, stays locked with the normal text even if the reload fails', async () => {
    serve();
    await manage();
    fireEvent.click(group('Pass style').getByRole('button', { name: /Groovy Pop/ }));
    getMyMembership.mockRejectedValueOnce(new Error('offline'));
    saveMembership.mockRejectedValueOnce(refusal('Your pass style is locked because someone has joined.'));
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    expect(await screen.findByText(LOCKED)).toBeInTheDocument();
    expect(group('Pass style').queryAllByRole('button')).toHaveLength(0);
  });

  it('on a style_locked 409 shows the message, restores the style and keeps the name', async () => {
    serve();
    await manage();
    fireEvent.change(screen.getByPlaceholderText(/Inner Circle/), { target: { value: 'New name' } });
    fireEvent.click(group('Pass style').getByRole('button', { name: /Groovy Pop/ }));
    serve({ family: true, tiers: [] });
    saveMembership.mockRejectedValueOnce(refusal('Your pass style is locked because someone has joined.'));
    fireEvent.click(screen.getByRole('button', { name: 'Save program' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Your pass style is locked');
    await waitFor(() => expect(group('Pass style').queryAllByRole('button')).toHaveLength(0));
    expect(group('Pass style').getByText('Stamp Club')).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Inner Circle/).value).toBe('New name');
  });
});

describe('pass colour (tier editor)', () => {
  it('changes the preview and is sent', async () => {
    serve();
    await editTier();
    expect(card().dataset.pass).toBe('stamp-emerald');
    fireEvent.click(group('Pass colour').getByRole('button', { name: /VIP/ }));
    expect(card().dataset.pass).toBe('stamp-vip');
    save();
    await waitFor(() => expect(updateMembershipTier).toHaveBeenCalled());
    expect(sent().pass_colourway).toBe('vip');
  });

  it('keeps no draft after picking another colour and then the saved one', async () => {
    serve();
    await editTier();
    fireEvent.click(group('Pass colour').getByRole('button', { name: /VIP/ }));
    fireEvent.click(group('Pass colour').getByRole('button', { name: /Emerald/ }));
    expect(localStorage.getItem('mt_draft:host-1:tier:edit:t1')).toBeNull();
  });

  it('saves other fields of a tier with no stored colour without sending one', async () => {
    getMyMembership.mockResolvedValue({ data: {
      program: { ...program, tiers: [tier({ id: 't1', name: 'Basic', position: 0, pass_colourway: null })] },
      style_lock: { family: true, tiers: ['t1'] },
    } });
    await editTier();
    fireEvent.change(document.getElementById('tier-name'), { target: { value: 'Gold' } });
    save();
    await waitFor(() => expect(updateMembershipTier).toHaveBeenCalled());
    expect(sent().name).toBe('Gold');
    expect(sent()).not.toHaveProperty('pass_colourway');
  });

  // Archived tiers hold their colour but no slot, so all four can be taken.
  it.each([
    ['the usual one when free', ['emerald'], 'stamp-mustard'],
    ['the fourth when the usual three are taken', ['emerald', 'mustard', 'cobalt'], 'stamp-vip'],
    ['the first when all four are taken', ['emerald', 'mustard', 'cobalt', 'vip'], 'stamp-emerald'],
  ])('starts a new tier on %s', async (_, taken, expected) => {
    getMyMembership.mockResolvedValue({ data: { style_lock: open, program: { ...program,
      tiers: taken.map((c, i) => tier({ id: c, name: c, position: i, pass_colourway: c, status: 'archived' })) } } });
    await editTier('/new');
    expect(card().dataset.pass).toBe(expected);
  });

  it('does not claim anyone joined when the lock could not be read', async () => {
    serve(null);
    await editTier();
    expect(group('Pass colour').queryAllByRole('button')).toHaveLength(0);
    expect(screen.getByText(UNREAD)).toBeInTheDocument();
  });

  it('after a 409, stays locked with the normal text even if the reload fails', async () => {
    serve();
    await editTier();
    fireEvent.click(group('Pass colour').getByRole('button', { name: /VIP/ }));
    getMyMembership.mockRejectedValueOnce(new Error('offline'));
    updateMembershipTier.mockRejectedValueOnce(refusal('locked'));
    save();
    expect(await screen.findByText(LOCKED)).toBeInTheDocument();
    expect(group('Pass colour').queryAllByRole('button')).toHaveLength(0);
  });

  it('says which tier already uses a colour, and still lets it be picked', async () => {
    serve();
    await editTier();
    const cobalt = group('Pass colour').getByRole('button', { name: /Cobalt/ });
    expect(cobalt.textContent).toContain('Also on Pro');
    fireEvent.click(cobalt);
    expect(cobalt.getAttribute('aria-pressed')).toBe('true');
    expect(card().dataset.pass).toBe('stamp-cobalt');
  });

  it('locked: shows the colour, and never sends one restored from a draft', async () => {
    serve();
    const first = await editTier();
    fireEvent.click(group('Pass colour').getByRole('button', { name: /Mustard/ }));
    first.unmount();

    serve({ family: true, tiers: ['t1'] });
    await editTier();
    await screen.findByRole('button', { name: 'Start fresh' });
    expect(screen.getByText(/Locked, because someone has joined/)).toBeInTheDocument();
    expect(group('Pass colour').queryAllByRole('button')).toHaveLength(0);
    expect(card().dataset.pass).toBe('stamp-emerald');
    save();
    await waitFor(() => expect(updateMembershipTier).toHaveBeenCalled());
    expect(sent()).not.toHaveProperty('pass_colourway');
  });

  it('on a style_locked 409 shows the message, restores the colour and keeps the name', async () => {
    serve();
    await editTier();
    fireEvent.change(document.getElementById('tier-name'), { target: { value: 'Gold' } });
    fireEvent.click(group('Pass colour').getByRole('button', { name: /VIP/ }));
    serve({ family: true, tiers: ['t1'] });
    updateMembershipTier.mockRejectedValueOnce(refusal('This tier\'s colour is locked because someone has joined it.'));
    save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/colour is locked/)));
    await waitFor(() => expect(group('Pass colour').queryAllByRole('button')).toHaveLength(0));
    expect(card().dataset.pass).toBe('stamp-emerald');
    expect(document.getElementById('tier-name').value).toBe('Gold');
  });
});
