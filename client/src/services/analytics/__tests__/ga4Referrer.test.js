// GA4 hears once per page load where the visitor came from. After that every event names
// the page before it on our site, so an old tab cannot start a second "google / organic".
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('../adapters/posthog', () => ({ default: { name: 'posthog', consent: 'analytics', init: vi.fn(), track: vi.fn(), page: vi.fn(), replay: vi.fn() } }));
vi.mock('../adapters/firstParty', () => ({ default: { name: 'firstParty', consent: null, init: vi.fn(), track: vi.fn() } }));

const GOOGLE = 'https://www.google.com/';
const url = (p) => window.location.origin + p;
const go = (path) => window.history.replaceState(null, '', path);
// What GA4 receives: each event with the page fields in force when it was sent.
const received = () => {
  let page = {};
  const out = [];
  (window.dataLayer || []).map((c) => Array.from(c)).forEach(([cmd, a, b]) => {
    if (cmd === 'set') page = { ...page, ...a };
    if (cmd === 'event') out.push({ name: a, ...page, ...b });
  });
  return out;
};
const referrers = () => received().map((e) => [e.name, e.page_referrer]);

let bus;
// Both calls AnalyticsBridge makes per page. GA4 must hear only the first.
const view = (path) => { bus.analytics.page({ path }); bus.analytics.track(bus.EVENTS.PAGE_VIEWED, { path }); };
const land = async (path, referrer, { consent = true } = {}) => {
  vi.spyOn(document, 'referrer', 'get').mockReturnValue(referrer);
  go(path);
  if (consent) localStorage.setItem('mt_cookie_consent', '{"analytics":true,"marketing":false}');
  bus = await import('../index');
  view(path);
};
const visit = (path) => { go(path); view(path); };

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_ANALYTICS_DEBUG', 'true');
  vi.stubEnv('VITE_GA4_MEASUREMENT_ID', 'G-FAKE');
  localStorage.clear();
  document.head.innerHTML = '<script></script>';
  delete window.gtag; delete window.dataLayer;
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it('sends the outside source on the landing page only, then the previous page on our site', async () => {
  await land('/pricing', GOOGLE);
  bus.initAnalytics();
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  visit('/about');
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  visit('/explore?q=yoga'); // a new search on the same page counts as a page view too
  visit('/explore?q=chess');
  visit('/pricing'); // back on the landing page: still not a new arrival
  expect(referrers()).toEqual([
    ['page_view', GOOGLE],
    ['plan_viewed', GOOGLE],
    ['page_view', url('/pricing')],
    ['plan_viewed', url('/pricing')],
    ['page_view', url('/about')],
    ['page_view', url('/explore')],
    ['page_view', url('/explore')],
  ]);
});

it('a landing event sent after the visitor moved on keeps its source and campaign tags', async () => {
  await land('/pricing?utm_source=ig&utm_campaign=launch', GOOGLE);
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  visit('/about');
  bus.initAnalytics();
  const landing = url('/pricing?utm_source=ig&utm_campaign=launch');
  expect(received().map((e) => [e.name, e.page_location, e.page_referrer])).toEqual([
    ['page_view', landing, GOOGLE],
    ['plan_viewed', landing, GOOGLE],
    ['page_view', url('/about'), landing],
  ]);
});

it.each([['after', true], ['before', false]])('consent accepted on page 2, %s boot: the first view GA4 gets has the real source', async (_, bootFirst) => {
  await land('/pricing', GOOGLE, { consent: false });
  if (bootFirst) bus.initAnalytics();
  visit('/about');
  bus.analytics.setConsent({ analytics: true, marketing: false });
  bus.initAnalytics();
  visit('/explore');
  expect(received().map((e) => [e.page_location, e.page_referrer])).toEqual([
    [url('/about'), GOOGLE],
    [url('/explore'), url('/about')],
  ]);
});

it('never sends a private address as the previous page', async () => {
  await land('/dr-asha/pcos?token=SECRET', GOOGLE);
  bus.initAnalytics();
  visit('/dr-ravi/knee'); // same route pattern, another page
  expect(referrers().at(-1)).toEqual(['page_view', url('/:username/:slug')]);
  expect(JSON.stringify(received())).not.toMatch(/asha|pcos|SECRET/);
});

describe('our own steps are not a traffic source', () => {
  it.each([
    ['Google sign-in', '/auth/google/done', 'https://accounts.google.com/', 'own'],
    ['Google calendar connect', '/dashboard', 'https://accounts.google.com/', 'own'],
    ['LinkedIn sign-in', '/auth/linkedin/done', 'https://www.linkedin.com/', 'own'],
    ['Search Console', '/pricing', 'https://search.google.com/', 'own'],
    ['a LinkedIn post', '/pricing', 'https://www.linkedin.com/', 'real'],
    ['Google search', '/pricing', GOOGLE, 'real'],
    ['a lookalike host', '/pricing', 'https://accounts.google.com.example.org/', 'real'],
    ['no referrer', '/pricing', '', 'real'],
  ])('%s', async (_, path, referrer, kind) => {
    await land(path, referrer);
    bus.initAnalytics();
    expect(referrers()).toEqual([['page_view', kind === 'own' ? url('/') : referrer]]);
  });

  it('LinkedIn sign-in, with consent accepted only after the return page', async () => {
    await land('/auth/linkedin/done', 'https://www.linkedin.com/', { consent: false });
    bus.initAnalytics();
    visit('/dashboard');
    bus.analytics.setConsent({ analytics: true, marketing: false });
    expect(referrers()).toEqual([['page_view', url('/')]]);
  });
});
