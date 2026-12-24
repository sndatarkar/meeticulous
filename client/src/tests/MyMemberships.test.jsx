// /user/memberships: the member sees where they really stand and can fix it alone.
// Their passes sit in folders (Free, Monthly, Yearly, Past); a folder opens as a gallery.
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, useLocation } from 'react-router-dom';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Riya' } }) }));
vi.mock('../services/api', () => ({
  getMySubscriptions: vi.fn(), cancelMembership: vi.fn(), renewMembershipMandate: vi.fn(), syncMembershipSubscription: vi.fn(),
  joinMembership: vi.fn(), createMembershipSubscription: vi.fn(),
}));
vi.mock('../utils/loadRazorpay', () => ({ default: vi.fn().mockResolvedValue(true) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
const motion = vi.hoisted(() => ({ reduced: false }));
vi.mock('framer-motion', async (load) => ({ ...await load(), useReducedMotion: () => motion.reduced }));
import toast from 'react-hot-toast';
import { getMySubscriptions, cancelMembership, renewMembershipMandate, syncMembershipSubscription } from '../services/api';
import MyMemberships from '../pages/MyMemberships';

const sub = (o) => ({ id: 's1', host_id: 'h1', status: 'active', paid: true, billing_cadence: 'monthly', cancel_at_period_end: false, scheduled_change: null, started_at: '2026-11-02T00:00:00Z', current_period_end: '2027-01-20T00:00:00Z', host: { name: 'Shubham', username: 'snd' }, tier: { name: 'Pro', type: 'paid', price_inr: 499, price_inr_yearly: 4990 }, ...o });
const free = { paid: false, current_period_end: null, tier: { name: 'Friends', type: 'free' } };
const Where = () => <output data-testid="path">{useLocation().pathname}</output>;
const answer = (subs) => getMySubscriptions.mockResolvedValue({ data: { subscriptions: subs } });
const showAll = async (subs) => {
  answer(subs);
  render(<MemoryRouter><MyMemberships /><Where /></MemoryRouter>);
  await screen.findByText(subs.length ? 'Monthly' : 'No memberships yet');
};
const show = (o) => showAll([sub(o)]);
const folder = (name) => screen.getByRole('button', { name: new RegExp(`^Open ${name} folder`) });
const openFolder = (name = 'Monthly') => {
  fireEvent.click(folder(name));
  return within(screen.getByRole('dialog', { name: `${name} memberships` }));
};
let rzp;
beforeEach(() => { vi.clearAllMocks(); rzp = null; window.Razorpay = vi.fn(function R(o) { rzp = o; this.open = vi.fn(); }); });

describe('inside a folder', () => {
  test('active: price, renewal date and every action', async () => {
    await show();
    const g = openFolder();
    expect(g.getByText(/₹499\/mo/)).toBeTruthy();
    expect(g.getByText(/Renews 20 Jan 2027/)).toBeTruthy();
    expect(g.getByRole('link', { name: 'Change plan' }).getAttribute('href')).toBe('/snd/membership');
    expect(g.getByRole('button', { name: 'Payment method' })).toBeTruthy();
    expect(g.getByRole('button', { name: 'Cancel' })).toBeTruthy();
  });
  test('yearly members see the yearly price', async () => {
    await show({ billing_cadence: 'annual' });
    expect(openFolder('Yearly').getByText(/₹4,990\/yr/)).toBeTruthy();
  });
  test('cancelled: says when it ends, offers to keep it or end it now, and no second cancel', async () => {
    await show({ cancel_at_period_end: true });
    const g = openFolder();
    expect(g.getByText(/Cancels 20 Jan 2027/)).toBeTruthy();
    expect(g.queryByText(/Renews/)).toBeNull();
    expect(g.getByRole('button', { name: 'Keep membership' })).toBeTruthy();
    expect(g.queryByRole('button', { name: 'Cancel' })).toBeNull();
    fireEvent.click(g.getByRole('button', { name: 'End now' }));
    expect(await screen.findByText(/not refunded/i)).toBeTruthy();
    cancelMembership.mockResolvedValue({ data: { ok: true, ended: true } });
    fireEvent.click(screen.getByRole('button', { name: 'End membership now' }));
    await waitFor(() => expect(cancelMembership).toHaveBeenCalledWith('h1', { now: true }));
  });
  test('a scheduled change is shown', async () => {
    await show({ scheduled_change: { tier_name: 'Insider', billing_cadence: 'monthly' } });
    expect(openFolder().getByText(/Moves to Insider on 20 Jan 2027/)).toBeTruthy();
  });
  test('keeping it: approve a new AutoPay, then it is confirmed', async () => {
    await show({ cancel_at_period_end: true });
    renewMembershipMandate.mockResolvedValue({ data: { key: 'k', subscription_id: 'sub_9', change: 'period_end' } });
    syncMembershipSubscription.mockResolvedValue({ data: { pending: false, change: 'period_end' } });
    fireEvent.click(openFolder().getByRole('button', { name: 'Keep membership' }));
    await waitFor(() => expect(rzp?.subscription_id).toBe('sub_9'));
    await rzp.handler({});
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
  });
  test('Details opens the membership page; without a username there is none', async () => {
    await showAll([sub(), sub({ id: 's2', host_id: 'h2', host: { name: 'Asha' } })]);
    const details = openFolder().getAllByRole('button', { name: 'Pro pass details' });
    expect(details).toHaveLength(1);
    fireEvent.click(details[0]);
    expect(screen.getByTestId('path').textContent).toBe('/user/memberships/snd');
  });
});

describe('the folders', () => {
  test('Free, Monthly and Yearly by default, no Past; an empty one is not a button', async () => {
    await show();
    for (const t of ['Free', 'Monthly', 'Yearly']) expect(screen.getByText(t)).toBeTruthy();
    expect(screen.queryByText('Past')).toBeNull();
    expect(folder('Monthly').getAttribute('aria-label')).toBe('Open Monthly folder, 1 pass');
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.getAllByText('No passes yet')).toHaveLength(2);
    expect(screen.getAllByText('Empty')).toHaveLength(2);
  });
  test('an ended membership adds Past, and Join again leads back to the host', async () => {
    await showAll([sub(), sub({ id: 's2', host_id: 'h2', status: 'expired', host: { name: 'Asha', username: 'asha' } })]);
    const g = openFolder('Past');
    expect(g.getByRole('link', { name: 'Join again' }).getAttribute('href')).toBe('/asha/membership');
    expect(g.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });
  test('says how many are active and when the next one renews', async () => {
    await showAll([
      sub(), sub({ id: 's2', host_id: 'h2', current_period_end: '2027-01-11T00:00:00Z' }),
      // Neither of these renews, though both end sooner.
      sub({ id: 's3', host_id: 'h3', cancel_at_period_end: true, current_period_end: '2027-01-02T00:00:00Z' }),
      sub({ id: 's4', host_id: 'h4', status: 'canceled', current_period_end: '2027-01-01T00:00:00Z' }),
    ]);
    expect(screen.getByText('3 active · next renewal 11 Jan 2027')).toBeTruthy();
  });
  test('dates are India dates wherever the guest is, like the ones on the pass', async () => {
    vi.stubEnv('TZ', 'America/New_York');
    try {
      await show({ current_period_end: '2027-01-11T20:00:00Z' });
      expect(new Date('2027-01-11T20:00:00Z').getDate()).toBe(11); // the guest's own date
      expect(screen.getByText('1 active · next renewal 12 Jan 2027')).toBeTruthy();
      expect(screen.getByText('Next: 12 Jan')).toBeTruthy();
    } finally { vi.stubEnv('TZ', undefined); }
  });
  test('nothing renews: only the count', async () => {
    await show(free);
    expect(screen.getByText('1 active')).toBeTruthy();
  });
  test('a failed payment asks for it before any folder is opened', async () => {
    await show({ status: 'past_due' });
    expect(screen.getByText('Your payment to Shubham did not go through.')).toBeTruthy();
    renewMembershipMandate.mockResolvedValue({ data: { key: 'k', subscription_id: 'sub_9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pay now' }));
    await waitFor(() => expect(rzp?.subscription_id).toBe('sub_9'));
    const g = openFolder();
    expect(g.getByText('Last payment failed')).toBeTruthy();
    expect(g.getByRole('button', { name: 'Pay now' })).toBeTruthy();
  });
  test('no memberships', async () => {
    await showAll([]);
    expect(screen.queryByText('Monthly')).toBeNull();
  });
});

describe('the gallery', () => {
  test('focus moves to Close, stays inside, and goes back to the folder on Esc', async () => {
    await show();
    const g = openFolder();
    const close = g.getByRole('button', { name: 'Close' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(g.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(document.activeElement, { key: 'Tab' });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(close, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.activeElement).toBe(folder('Monthly'));
  });
  describe('the flight', () => {
    // The gallery measures itself once, to commit the start: note where the cards are then.
    let starts;
    beforeEach(() => {
      starts = [];
      const measure = Element.prototype.getBoundingClientRect;
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rect() {
        if (this.classList.contains('pgal')) starts.push(this.querySelector('.pgal-card').style.transform);
        return measure.call(this);
      });
    });
    afterEach(() => { motion.reduced = false; vi.restoreAllMocks(); });
    const openAndClose = async (detail) => {
      await show();
      fireEvent.click(folder('Monthly'), { detail });
      const dialog = screen.getByRole('dialog');
      const card = dialog.querySelector('.pgal-card');
      const landed = card.style.transform + card.style.opacity;
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
      const back = card.style.transform;
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(document.activeElement).toBe(folder('Monthly'));
      return { landed, back };
    };
    test('opened with a pointer: cards start in the folder, land in place, and go back on close', async () => {
      const { landed, back } = await openAndClose(1);
      expect(starts).toEqual([expect.stringMatching(/^translate\(/)]);
      expect(landed).toBe('');
      expect(back).toMatch(/^translate\(/);
    });
    test('opened by keyboard: none', async () => {
      expect(await openAndClose(0)).toEqual({ landed: '', back: '' });
      expect(starts).toEqual([]);
    });
    test('reduced motion: none', async () => {
      motion.reduced = true;
      expect(await openAndClose(1)).toEqual({ landed: '', back: '' });
      expect(starts).toEqual([]);
    });
  });
  test('Esc with the confirm sheet open closes only the sheet', async () => {
    await show();
    fireEvent.click(openFolder().getByRole('button', { name: 'Cancel' }));
    const sheet = await screen.findByRole('dialog', { name: 'Cancel membership?' });
    fireEvent.keyDown(sheet, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Cancel membership?' })).toBeNull());
    expect(screen.getByRole('dialog', { name: 'Monthly memberships' })).toBeTruthy();
  });
  test.each([['moves to Past', [sub({ status: 'canceled' })]], ['is the last membership', []]])(
    'cancelling the only pass, which %s, closes it and keeps focus on the page', async (_, after) => {
      await show();
      fireEvent.click(openFolder().getByRole('button', { name: 'Cancel' }));
      await screen.findByText(/No more charges/);
      cancelMembership.mockResolvedValue({ data: { ok: true, ended: true } });
      answer(after);
      fireEvent.click(screen.getByRole('button', { name: 'Cancel membership' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(document.activeElement).not.toBe(document.body);
      expect(document.documentElement.style.overflow).toBe('');
    },
  );
  test('fresh data shows in the open gallery, with focus kept inside', async () => {
    await show();
    const g = openFolder();
    fireEvent.click(g.getByRole('button', { name: 'Cancel' }));
    await screen.findByText(/No more charges/);
    cancelMembership.mockResolvedValue({ data: { ok: true } });
    answer([sub({ cancel_at_period_end: true })]);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel membership' }));
    expect(await g.findByRole('button', { name: 'Keep membership' })).toBeTruthy();
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(1));
    expect(document.activeElement).toBe(g.getByRole('button', { name: 'Close' }));
  });
  test('a click outside a card closes it, a click on the card does not', async () => {
    await show();
    const g = openFolder();
    fireEvent.click(g.getByRole('article'));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('dialog'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});

describe('dragging down to close', () => {
  let now;
  beforeEach(() => { now = 0; vi.spyOn(Date, 'now').mockImplementation(() => now); });
  afterEach(() => vi.restoreAllMocks());
  // Press on `el`, move by `dy` px over `ms`, let go; then the click the browser sends.
  const drag = (el, dy, ms, pointerType = 'mouse') => {
    const at = (y) => ({ pointerId: 1, pointerType, button: 0, buttons: 1, clientY: y });
    fireEvent.pointerDown(el, at(100));
    now += ms;
    fireEvent.pointerMove(el, at(100 + dy));
    fireEvent.pointerUp(el, at(100 + dy));
    fireEvent.click(el);
  };
  const mouse = (y, buttons = 1) => ({ pointerId: 1, pointerType: 'mouse', button: 0, buttons, clientY: y });
  // Press and move, without letting go.
  const pull = (el, dy, ms) => { fireEvent.pointerDown(el, mouse(100)); now += ms; fireEvent.pointerMove(el, mouse(100 + dy)); };
  const closes = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const staysOpen = async () => { await new Promise((r) => { setTimeout(r, 20); }); expect(screen.getByRole('dialog')).toBeTruthy(); };

  test('a card, past 110px', async () => { await show(); drag(openFolder().getByRole('article'), 120, 5000); await closes(); });
  test('a quick flick', async () => { await show(); drag(openFolder().getByRole('article'), 40, 100); await closes(); });
  test('a short, slow one settles back', async () => { await show(); drag(openFolder().getByRole('article'), 60, 2000); await staysOpen(); });
  test('a shaky click is not a flick', async () => { await show(); drag(openFolder().getByRole('article'), 4, 20); await staysOpen(); });
  test('touch on a card scrolls, it does not drag', async () => { await show(); drag(openFolder().getByRole('article'), 200, 100, 'touch'); await staysOpen(); });
  test('touch on the header bar drags', async () => { await show(); drag(openFolder().getByRole('heading', { name: 'Monthly memberships' }), 200, 100, 'touch'); await closes(); });
  // A finger is captured by what it pressed; taking the capture to the dialog must not end the drag.
  test('touch on the header bar survives the capture moving to the dialog', async () => {
    await show();
    const title = openFolder().getByRole('heading', { name: 'Monthly memberships' });
    const at = (y) => ({ ...mouse(y), pointerType: 'touch' });
    fireEvent.pointerDown(title, at(100));
    now += 2000;
    fireEvent.pointerMove(title, at(150));
    fireEvent.lostPointerCapture(title, at(150));
    fireEvent.pointerMove(title, at(300));
    fireEvent.pointerUp(title, at(300));
    await closes();
  });
  test('a press on a button never drags', async () => { await show(); drag(openFolder().getByRole('button', { name: 'Pro pass details' }), 200, 100); expect(screen.getByTestId('path').textContent).toBe('/user/memberships/snd'); });
  test.each([
    ['the browser cancels it', (el) => fireEvent.pointerCancel(el, mouse(300))],
    ['the capture is lost', () => fireEvent.lostPointerCapture(screen.getByRole('dialog'), mouse(300))],
    ['the button was let go elsewhere', (el) => fireEvent.pointerMove(el, mouse(400, 0))],
  ])('%s: the card settles back and the drag is over', async (_, end) => {
    await show();
    const card = openFolder().getByRole('article');
    const mover = card.closest('.pgal-card');
    pull(card, 200, 100);
    expect(mover.style.transform).toBe('translateY(200px)');
    end(card);
    expect(mover.style.transform).toBe('');
    fireEvent.pointerMove(card, mouse(500));
    expect(mover.style.transform).toBe('');
    await staysOpen();
  });
  test('the dragged card, and only that one, is on top until it has settled', async () => {
    await showAll([sub(), sub({ id: 's2', host_id: 'h2', host: { name: 'Asha', username: 'asha' } })]);
    const [card, other] = openFolder().getAllByRole('article').map((el) => el.closest('.pgal-card'));
    let settle;
    card.getAnimations = () => [{ finished: new Promise((r) => { settle = r; }) }];
    pull(card, 60, 2000);
    expect(card.hasAttribute('data-lifted')).toBe(true);
    expect(other.hasAttribute('data-lifted')).toBe(false);
    fireEvent.pointerUp(card, mouse(160));
    expect(card.hasAttribute('data-lifted')).toBe(true);
    settle();
    await waitFor(() => expect(card.hasAttribute('data-lifted')).toBe(false));
  });
  test('a finished drag never fires a click', async () => {
    await show();
    const g = openFolder();
    const card = g.getByRole('article');
    pull(card, 60, 2000);
    fireEvent.pointerUp(card, mouse(160));
    fireEvent.click(g.getByRole('button', { name: 'Pro pass details' })); // let go over the button
    expect(screen.getByTestId('path').textContent).toBe('/');
  });
});

test('a member of a host whose page is closed gets no Change plan link, but can still cancel', async () => {
  await show({ host: { name: 'Shubham', username: 'snd', page_closed: true } });
  const g = openFolder();
  expect(g.queryByRole('link', { name: 'Change plan' })).toBeNull();
  expect(g.getByRole('button', { name: 'Cancel' })).toBeTruthy();
});
