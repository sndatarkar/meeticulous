// PostHog follows the Analytics toggle: nothing before Accept, nothing after Reject,
// and no id left behind (founder, 2026-12-23).
import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const { ph } = vi.hoisted(() => ({ ph: {
  init: vi.fn(), capture: vi.fn(), identify: vi.fn(), reset: vi.fn(), set_config: vi.fn(),
  startSessionRecording: vi.fn(), stopSessionRecording: vi.fn(),
} }));
vi.mock('posthog-js', () => ({ default: ph }));

const tick = () => new Promise((r) => setTimeout(r, 0));
const events = () => ph.capture.mock.calls.map(([e]) => e);
let bus;
beforeEach(async () => {
  vi.resetModules();
  Object.values(ph).forEach((f) => f.mockClear());
  vi.stubEnv('VITE_ANALYTICS_DEBUG', 'true');
  vi.stubEnv('VITE_POSTHOG_PROJECT_TOKEN', 'phc_test');
  for (const k of ['VITE_GA4_MEASUREMENT_ID', 'VITE_FB_PIXEL_ID', 'VITE_CLARITY_PROJECT_ID', 'VITE_GTM_CONTAINER_ID']) vi.stubEnv(k, '');
  localStorage.clear(); sessionStorage.clear();
  window.history.replaceState(null, '', '/pricing');
  bus = await import('../index');
});
afterEach(() => vi.unstubAllEnvs());
const { track } = { track: () => bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {}) };

it('no choice yet: never loads, never captures', async () => {
  bus.analytics.page({ path: '/pricing' }); track();
  bus.initAnalytics(); await tick(); track(); await tick();
  expect(ph.init).not.toHaveBeenCalled();
  expect(ph.capture).not.toHaveBeenCalled();
});

it('Reject, or Marketing only: never loads', async () => {
  bus.initAnalytics();
  bus.analytics.setConsent(false); await tick();
  bus.analytics.setConsent({ analytics: false, marketing: true }); track(); await tick();
  expect(ph.init).not.toHaveBeenCalled();
});

it('Accept: loads, counts the current page once, and replays nothing from before', async () => {
  track(); bus.initAnalytics();
  bus.analytics.setConsent(true); await tick();
  expect(ph.init).toHaveBeenCalledTimes(1);
  expect(events()).toEqual(['$pageview']);
  track();
  expect(events()).toEqual(['$pageview', 'plan_viewed']);
});

it('a returning visitor who accepted: early events arrive once, on the page they happened on', async () => {
  localStorage.setItem('mt_cookie_consent', '{"analytics":true,"marketing":false}');
  bus.analytics.page({ path: '/pricing' });
  window.history.replaceState(null, '', '/about');
  bus.initAnalytics(); await tick();
  expect(ph.capture).toHaveBeenCalledTimes(1);
  expect(ph.capture.mock.calls[0][1]).toMatchObject({ $pathname: '/pricing', $current_url: `${window.location.origin}/pricing` });
});

it('withdrawing stops it and removes the saved id; accepting again starts fresh', async () => {
  bus.initAnalytics(); bus.analytics.setConsent(true); await tick();
  const beforeSend = ph.init.mock.calls[0][1].before_send;
  localStorage.setItem('ph_phc_test_posthog', '{"distinct_id":"abc"}');
  ph.capture.mockClear();
  bus.analytics.setConsent(false); track(); await tick();
  expect(ph.capture).not.toHaveBeenCalled();
  expect(beforeSend({ event: '$autocapture', properties: {} })).toBeNull(); // its own automatic events too
  expect(ph.reset).toHaveBeenCalled();
  expect(ph.set_config).toHaveBeenLastCalledWith({ disable_persistence: true });
  expect(Object.keys(localStorage).filter((k) => /^(__)?ph_/.test(k))).toEqual([]);
  bus.analytics.setConsent(true); track(); await tick();
  expect(ph.set_config).toHaveBeenLastCalledWith({ disable_persistence: false });
  expect(beforeSend({ event: 'x', properties: {} })).not.toBeNull();
  expect(events()).toContain('plan_viewed');
  expect(ph.init).toHaveBeenCalledTimes(1);
});

it('withdrawn while the script is still loading: it never starts', async () => {
  bus.initAnalytics(); bus.analytics.setConsent(true); bus.analytics.setConsent(false); await tick();
  expect(ph.init).not.toHaveBeenCalled();
});

it('an id saved before this rule existed is removed for anyone who has not accepted', async () => {
  localStorage.setItem('ph_phc_test_posthog', '{}'); localStorage.setItem('keep', '1');
  bus.initAnalytics(); await tick();
  expect(localStorage.getItem('ph_phc_test_posthog')).toBeNull();
  expect(localStorage.getItem('keep')).toBe('1');
});

it('refusing stops a running session replay at once', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  window.history.replaceState(null, '', '/dashboard');
  bus.initAnalytics(); bus.analytics.setConsent(true); await tick();
  bus.analytics.syncReplay('/dashboard');
  expect(ph.startSessionRecording).toHaveBeenCalled();
  bus.analytics.setConsent(false);
  expect(ph.stopSessionRecording).toHaveBeenCalled();
});

it('the page shell opens no connection to PostHog', () => {
  expect(readFileSync('index.html', 'utf8')).not.toMatch(/href="[^"]*POSTHOG/i);
});
