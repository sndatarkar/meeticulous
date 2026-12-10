// Runs the REAL public/sw.js against a fake ServiceWorkerGlobalScope: what it shows
// for a push, and which page each tap (body vs button) opens. sw.js can't import
// modules, so it's evaluated as a script with `self` injected.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test, vi, beforeEach } from 'vitest';

const SW_SOURCE = readFileSync(resolve(__dirname, '../../public/sw.js'), 'utf8');
const ORIGIN = 'https://meeticulous.com';

function loadSw({ windows = [] } = {}) {
  const listeners = {};
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type, fn) => { listeners[type] = fn; },
    skipWaiting: vi.fn(),
    registration: { showNotification: vi.fn(() => Promise.resolve()) },
    navigator: { setAppBadge: vi.fn(() => Promise.resolve()), clearAppBadge: vi.fn(() => Promise.resolve()) },
    clients: {
      claim: vi.fn(),
      matchAll: vi.fn(() => Promise.resolve(windows)),
      openWindow: vi.fn(() => Promise.resolve()),
    },
  };
  new Function('self', SW_SOURCE)(self);
  const fire = async (type, event) => {
    let pending;
    listeners[type]({ ...event, waitUntil: (p) => { pending = p; } });
    await pending;
  };
  return { self, fire };
}

const pushEvent = (payload) => ({ data: { json: () => payload, text: () => JSON.stringify(payload) } });

describe('sw.js push', () => {
  let sw;
  beforeEach(() => { sw = loadSw(); });

  test('shows title, body, ee icon + badge icon, and sets the app badge', async () => {
    await sw.fire('push', pushEvent({ title: 'New booking', body: 'Priya', url: '/dashboard/bookings', tag: 'BOOKING_NEW:1', badge: 4 }));
    const [title, opts] = sw.self.registration.showNotification.mock.calls[0];
    expect(title).toBe('New booking');
    expect(opts).toMatchObject({ body: 'Priya', icon: '/icons/ee/ee-192.png', badge: '/icons/ee/ee-badge-96.png', tag: 'BOOKING_NEW:1', image: undefined, actions: [] });
    expect(opts.data.url).toBe('/dashboard/bookings');
    expect(sw.self.navigator.setAppBadge).toHaveBeenCalledWith(4);
  });

  test('passes an https image and up to 2 buttons; keeps each button url in data', async () => {
    await sw.fire('push', pushEvent({
      title: 'Offer', body: 'x', url: '/',
      image: 'https://meeticulous.com/og-image.png',
      actions: [{ action: 'a0', title: 'Claim', url: '/pricing' }, { action: 'a1', title: 'Later', url: '//evil.example' }, { action: 'a2', title: 'Extra', url: '/x' }],
    }));
    const opts = sw.self.registration.showNotification.mock.calls[0][1];
    expect(opts.image).toBe('https://meeticulous.com/og-image.png');
    expect(opts.actions).toEqual([{ action: 'a0', title: 'Claim' }, { action: 'a1', title: 'Later' }]);
    expect(opts.data.actions).toEqual({ a0: '/pricing', a1: '/' }); // protocol-relative link neutralised
  });

  test('drops a non-https image', async () => {
    await sw.fire('push', pushEvent({ title: 'x', image: 'http://meeticulous.com/a.png' }));
    expect(sw.self.registration.showNotification.mock.calls[0][1].image).toBeUndefined();
  });

  test('badge 0 clears the app badge', async () => {
    await sw.fire('push', pushEvent({ title: 'x', badge: 0 }));
    expect(sw.self.navigator.clearAppBadge).toHaveBeenCalled();
  });
});

describe('sw.js notificationclick', () => {
  const click = (action, data) => ({ action, notification: { close: vi.fn(), data } });
  const data = { url: '/dashboard', actions: { a0: '/pricing', a1: '/dashboard/bookings' } };

  test('body tap opens the main link', async () => {
    const sw = loadSw();
    await sw.fire('notificationclick', click('', data));
    expect(sw.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/dashboard`);
  });

  test('button tap opens that button\'s link', async () => {
    const sw = loadSw();
    await sw.fire('notificationclick', click('a1', data));
    expect(sw.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/dashboard/bookings`);
  });

  test('an open tab is focused and navigated instead of opening a new one', async () => {
    const win = { url: `${ORIGIN}/`, focus: vi.fn(() => Promise.resolve()), navigate: vi.fn(() => Promise.resolve()) };
    const sw = loadSw({ windows: [win] });
    await sw.fire('notificationclick', click('a0', data));
    expect(win.focus).toHaveBeenCalled();
    expect(win.navigate).toHaveBeenCalledWith(`${ORIGIN}/pricing`);
    expect(sw.self.clients.openWindow).not.toHaveBeenCalled();
  });

  test('unknown button falls back to the main link', async () => {
    const sw = loadSw();
    await sw.fire('notificationclick', click('a9', data));
    expect(sw.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/dashboard`);
  });
});

describe('sw.js marketing tracking', () => {
  const trk = { r: 'rcpt-1', t: 'sig' };
  const sentBodies = () => fetch.mock.calls.map(([url, init]) => ({ url, ...JSON.parse(init.body) }));
  beforeEach(() => { vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({ ok: true }))); });

  test('campaign thumbnail replaces the ee icon; trk kept, optout button has no page', async () => {
    const sw = loadSw();
    await sw.fire('push', pushEvent({
      title: 'Offer', url: '/pricing', icon: 'https://meeticulous.com/t.png', trk,
      actions: [{ action: 'a0', title: 'See plans', url: '/pricing' }, { action: 'optout', title: 'Turn off offers' }],
    }));
    const opts = sw.self.registration.showNotification.mock.calls[0][1];
    expect(opts.icon).toBe('https://meeticulous.com/t.png');
    expect(opts.data.trk).toEqual(trk);
    expect(opts.data.actions).toEqual({ a0: '/pricing' });
    expect(opts.actions.map((a) => a.action)).toEqual(['a0', 'optout']);
  });

  test('tap reports a click with the button, then opens the page', async () => {
    const sw = loadSw();
    await sw.fire('notificationclick', { action: 'a0', notification: { close: vi.fn(), data: { url: '/', actions: { a0: '/pricing' }, trk } } });
    expect(sentBodies()).toEqual([{ url: `${ORIGIN}/api/push/event`, r: 'rcpt-1', t: 'sig', type: 'click', action: 'a0' }]);
    expect(sw.self.clients.openWindow).toHaveBeenCalledWith(`${ORIGIN}/pricing`);
  });

  test('"Turn off offers" reports optout and opens nothing', async () => {
    const sw = loadSw();
    await sw.fire('notificationclick', { action: 'optout', notification: { close: vi.fn(), data: { url: '/', actions: {}, trk } } });
    expect(sentBodies()[0]).toMatchObject({ type: 'optout' });
    expect(sw.self.clients.openWindow).not.toHaveBeenCalled();
  });

  test('swipe away reports dismiss; booking alerts (no trk) report nothing', async () => {
    const sw = loadSw();
    await sw.fire('notificationclose', { notification: { data: { trk } } });
    expect(sentBodies()[0]).toMatchObject({ type: 'dismiss' });
    fetch.mockClear();
    await sw.fire('notificationclose', { notification: { data: { url: '/' } } });
    await sw.fire('notificationclick', { action: '', notification: { close: vi.fn(), data: { url: '/dashboard' } } });
    expect(fetch).not.toHaveBeenCalled();
  });
});
