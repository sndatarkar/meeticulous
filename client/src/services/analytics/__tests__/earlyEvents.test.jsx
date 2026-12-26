// The bus boots a few seconds after the page opens. Events from that gap must reach GA4
// and the Pixel once, describe the page they happened on, and exist only with consent.
import { StrictMode } from 'react';
import { it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../adapters/posthog', () => ({ default: { name: 'posthog', consent: 'analytics', init: vi.fn(), track: vi.fn(), page: vi.fn(), replay: vi.fn() } }));
vi.mock('../adapters/firstParty', () => ({ default: { name: 'firstParty', consent: null, init: vi.fn(), track: vi.fn() } }));

const go = (path, title = 'Page') => { window.history.replaceState(null, '', path); document.title = title; };
const ga = () => (window.dataLayer || []).map((c) => Array.from(c)).filter((c) => c[0] === 'event');
const fb = () => (window.fbq?.queue || []).map((c) => Array.from(c)).filter((c) => String(c[0]).startsWith('track'));
const pageViews = () => ga().filter((c) => c[1] === 'page_view');
const url = (p) => window.location.origin + p;

let bus;
const returningVisitor = () => localStorage.setItem('mt_cookie_consent', '{"analytics":true,"marketing":true}');
beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('VITE_ANALYTICS_DEBUG', 'true');
  vi.stubEnv('VITE_GA4_MEASUREMENT_ID', 'G-FAKE');
  vi.stubEnv('VITE_FB_PIXEL_ID', '1');
  vi.stubEnv('VITE_CLARITY_PROJECT_ID', 'c1');
  vi.stubEnv('VITE_GTM_CONTAINER_ID', '');
  localStorage.clear();
  document.head.innerHTML = '<script></script>';
  for (const k of ['fbq', '_fbq', 'gtag', 'dataLayer', 'clarity']) delete window[k];
  go('/pricing?utm_source=ig&utm_campaign=launch', 'Pricing');
  bus = await import('../index');
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

it('sends the landing page to GA4 once with its campaign tags, and one Pixel PageView', () => {
  returningVisitor();
  bus.analytics.page({ path: '/pricing' });
  bus.initAnalytics();
  expect(pageViews()).toEqual([['event', 'page_view', expect.objectContaining({
    path: '/pricing',
    page_location: url('/pricing?utm_source=ig&utm_campaign=launch'),
    page_title: 'Pricing',
    page_referrer: '',
  })]]);
  expect(fb()).toEqual([['track', 'PageView']]);
});

it('delivers an early allowed event once, even if boot runs twice', () => {
  returningVisitor();
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  bus.initAnalytics();
  bus.initAnalytics();
  expect(ga().filter((c) => c[1] === 'plan_viewed')).toHaveLength(1);
  expect(fb().filter((c) => c[1] === 'plan_viewed')).toHaveLength(1);
});

it('keeps each GA4 event on its own page and drops Pixel events from a page already left', () => {
  returningVisitor();
  bus.analytics.page({ path: '/pricing' });
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  go('/about', 'About');
  bus.analytics.page({ path: '/about' });
  bus.initAnalytics();
  expect(pageViews().map((c) => c[2].page_location)).toEqual([url('/pricing?utm_source=ig&utm_campaign=launch'), url('/about')]);
  expect(pageViews().map((c) => c[2].page_title)).toEqual(['Pricing', 'About']);
  expect(ga().find((c) => c[1] === 'plan_viewed')[2].page_location).toContain('/pricing');
  expect(fb()).toEqual([['track', 'PageView']]); // the page the visitor is on now
});

it('an early view of a private page reaches GA4 as a route pattern and the Pixel not at all', () => {
  returningVisitor();
  go('/dr-asha/pcos?token=SECRET&utm_source=ig', 'Book PCOS consultation');
  bus.analytics.page({ path: '/dr-asha/pcos' });
  bus.analytics.track(bus.EVENTS.SERVICE_VIEWED, { service_id: 's1' });
  bus.initAnalytics();
  expect(JSON.stringify(window.dataLayer.map((c) => Array.from(c)))).not.toMatch(/pcos|asha|SECRET/i);
  expect(pageViews()[0][2].page_location).toBe(url('/:username/:slug?utm_source=ig'));
  expect(fb()).toEqual([]);
});

it('never replays what happened before the visitor accepted', () => {
  bus.analytics.page({ path: '/pricing' });
  bus.analytics.setConsent(true);
  bus.initAnalytics();
  expect(ga().map((c) => c[1])).toEqual(['page_view']); // the new view made on accepting
  expect(fb()).toEqual([['track', 'PageView']]); // init()'s own view, after consent
});

it('queues per category: Analytics alone never feeds the Pixel later', () => {
  bus.analytics.setConsent({ analytics: true, marketing: false });
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  bus.analytics.setConsent(true);
  bus.initAnalytics();
  expect(ga().filter((c) => c[1] === 'plan_viewed')).toHaveLength(1);
  expect(fb()).toEqual([['track', 'PageView']]);
});

it('discards the queue when consent is withdrawn before boot, even if given again', () => {
  returningVisitor();
  bus.analytics.page({ path: '/pricing' });
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  bus.analytics.setConsent(false);
  bus.analytics.setConsent(true);
  bus.initAnalytics();
  expect(ga().map((c) => c[1])).toEqual(['page_view']); // from accepting again
  expect(fb()).toEqual([['track', 'PageView']]);
});

it('loads no consented tool before boot', () => {
  returningVisitor();
  bus.analytics.page({ path: '/pricing' });
  expect(window.gtag).toBeUndefined();
  expect(window.fbq).toBeUndefined();
  expect(window.clarity).toBeUndefined();
});

it('after boot, a navigation sends one view of the new page to each tool', () => {
  returningVisitor();
  bus.analytics.page({ path: '/pricing' });
  bus.initAnalytics();
  go('/about', 'About');
  bus.analytics.page({ path: '/about' });
  expect(pageViews()).toHaveLength(2);
  expect(fb()).toHaveLength(2);
  const sets = window.dataLayer.map((c) => Array.from(c)).filter((c) => c[0] === 'set');
  expect(sets.at(-1)[1].page_location).toBe(url('/about'));
});

it('AnalyticsBridge in StrictMode sends GA4 one event per page: the landing page at the 4s boot, then each navigation', async () => {
  // Same module registry as the reset bus, so React and the router match the component.
  const { render, screen, fireEvent } = await import('@testing-library/react');
  const { MemoryRouter, Link } = await import('react-router-dom');
  const { default: AnalyticsBridge } = await import('../../../components/common/AnalyticsBridge');
  const { default: posthog } = await import('../adapters/posthog');
  const { default: firstParty } = await import('../adapters/firstParty');
  posthog.track.mockClear();
  firstParty.track.mockClear();
  vi.useFakeTimers();
  returningVisitor();
  render(<StrictMode><MemoryRouter initialEntries={['/pricing?utm_source=ig']}><AnalyticsBridge /><Link to="/about">About</Link></MemoryRouter></StrictMode>);
  expect(window.gtag).toBeUndefined();
  vi.advanceTimersByTime(4000);
  expect(ga().map((c) => [c[1], c[2].path])).toEqual([['page_view', '/pricing']]);
  expect(fb()).toEqual([['track', 'PageView']]);

  go('/about', 'About');
  fireEvent.click(screen.getByText('About'));
  expect(ga().map((c) => [c[1], c[2].path])).toEqual([['page_view', '/pricing'], ['page_view', '/about']]);
  // Other tools keep page_viewed. (This PostHog stand-in has no pre-boot queue.)
  expect(posthog.track.mock.calls).toEqual([['page_viewed', { path: '/about' }]]);
  expect(firstParty.track.mock.calls).toEqual([['page_viewed', { path: '/pricing' }], ['page_viewed', { path: '/about' }]]);
});

it('accepting sends GA4 one view of the current page, with its campaign tags', () => {
  bus.analytics.page({ path: '/pricing' });
  bus.initAnalytics();
  expect(ga()).toEqual([]);
  bus.analytics.setConsent(true);
  expect(ga()).toEqual([['event', 'page_view', { path: '/pricing' }]]);
  const sets = window.dataLayer.map((c) => Array.from(c)).filter((c) => c[0] === 'set');
  expect(sets.at(-1)[1].page_location).toBe(url('/pricing?utm_source=ig&utm_campaign=launch'));
  expect(fb()).toEqual([['track', 'PageView']]);
});

it('the view on accepting describes the page the visitor is on, not earlier ones', () => {
  bus.analytics.page({ path: '/pricing' });
  bus.initAnalytics();
  go('/dr-asha/pcos', 'Book PCOS consultation');
  bus.analytics.page({ path: '/dr-asha/pcos' });
  bus.analytics.setConsent(true);
  expect(pageViews().map((c) => c[2].path)).toEqual(['/:username/:slug']);
  expect(JSON.stringify(window.dataLayer.map((c) => Array.from(c)))).not.toMatch(/pcos|asha/i);
});

it('saving choices again, or turning Analytics off and on, does not count the page twice', () => {
  bus.analytics.page({ path: '/pricing' });
  bus.initAnalytics();
  bus.analytics.setConsent({ analytics: true, marketing: false });
  bus.analytics.setConsent(true);
  bus.analytics.setConsent(false);
  bus.analytics.setConsent(true);
  expect(pageViews()).toHaveLength(1);
});

it('a returning visitor who saves choices before boot is still counted once', () => {
  returningVisitor();
  bus.analytics.page({ path: '/pricing' });
  bus.analytics.setConsent(true);
  bus.initAnalytics();
  expect(pageViews()).toHaveLength(1);
});

it('refusing Analytics, or accepting Marketing only, sends GA4 nothing', () => {
  bus.analytics.page({ path: '/pricing' });
  bus.initAnalytics();
  bus.analytics.setConsent(false);
  bus.analytics.setConsent({ analytics: false, marketing: true });
  expect(window.gtag).toBeUndefined();
});

it('GA4 gets our details as event_*, never as its own traffic source; other tools keep them', async () => {
  returningVisitor();
  const { default: posthog } = await import('../adapters/posthog');
  const { default: firstParty } = await import('../adapters/firstParty');
  const props = Object.freeze({ source: 'community_slot', medium: 'm', campaign: 'c', term: 't', content: 'x', utm_source: 'ig', service_id: 's1' });
  const renamed = { event_source: 'community_slot', event_medium: 'm', event_campaign: 'c', event_term: 't', event_content: 'x', utm_source: 'ig', service_id: 's1' };
  bus.analytics.track(bus.EVENTS.BOOKING_SLOT_PICKED, props); // waits for boot, sent with its page
  bus.initAnalytics();
  bus.analytics.track(bus.EVENTS.BOOKING_SLOT_PICKED, props);
  bus.analytics.page(props);
  const early = { page_location: url('/pricing?utm_source=ig&utm_campaign=launch'), page_referrer: '', page_title: 'Pricing' };
  expect(ga()).toEqual([
    ['event', 'booking_slot_picked', { ...renamed, ...early }],
    ['event', 'booking_slot_picked', renamed],
    ['event', 'page_view', renamed],
  ]);
  expect(posthog.track).toHaveBeenLastCalledWith('booking_slot_picked', props);
  expect(firstParty.track).toHaveBeenLastCalledWith('booking_slot_picked', props);
});
