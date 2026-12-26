// Our own team's browsers: GA4 hears "internal", hosts' numbers hear nothing, every other
// tool is unchanged.
import { it, expect, beforeEach, afterEach, vi } from 'vitest';

const spy = (name, consent) => ({ default: { name, consent, init: vi.fn(), track: vi.fn(), page: vi.fn(), identify: vi.fn(), replay: vi.fn() } });
vi.mock('../adapters/posthog', () => spy('posthog', 'analytics'));
vi.mock('../adapters/pixel', () => spy('pixel', 'marketing'));
vi.mock('../adapters/clarity', () => spy('clarity', 'analytics'));
vi.mock('../adapters/gtm', () => spy('gtm', 'marketing'));
vi.mock('../adapters/firstParty', () => spy('firstParty', null));
// AdminLayout's surroundings: only its session check is under test.
vi.mock('../../../services/api', () => ({ adminOpsSummary: () => new Promise(() => {}) }));
vi.mock('../../../components/admin/StackSidebar', () => ({ default: () => null }));
vi.mock('../../../components/admin/CommandPalette', () => ({ default: () => null }));
vi.mock('../../../components/admin/NotificationBell', () => ({ default: () => null }));
vi.mock('../../../components/admin/AdminEscalationRinger', () => ({ default: () => null }));

const calls = () => (window.dataLayer || []).map((c) => Array.from(c));
const names = () => calls().filter((c) => c[0] === 'event').map((c) => [c[1], c[2].traffic_type]);
// What GA4's own automatic events would carry now: the last value given to `set`.
const automatic = () => calls().filter((c) => c[0] === 'set').reduce((all, c) => ({ ...all, ...c[1] }), {}).traffic_type;
const flag = () => localStorage.getItem('mt_team');

let bus;
const open = async (address) => {
  vi.resetModules();
  vi.clearAllMocks();
  delete window.gtag; delete window.dataLayer;
  window.history.replaceState(null, '', address);
  bus = await import('../index');
};
const openAdmin = async (session) => {
  if (session) localStorage.setItem('bas_admin', JSON.stringify(session));
  const { render, screen } = await import('@testing-library/react');
  const { MemoryRouter, Routes, Route } = await import('react-router-dom');
  const { default: AdminLayout } = await import('../../../components/common/AdminLayout');
  render(
    <MemoryRouter initialEntries={['/super-dashboard']}>
      <Routes>
        <Route path="/super-dashboard" element={<AdminLayout>inside</AdminLayout>} />
        <Route path="/backstage" element="login door" />
      </Routes>
    </MemoryRouter>,
  );
  return screen;
};

beforeEach(() => {
  vi.stubEnv('VITE_ANALYTICS_DEBUG', 'true');
  vi.stubEnv('VITE_GA4_MEASUREMENT_ID', 'G-FAKE');
  localStorage.clear();
  localStorage.setItem('mt_cookie_consent', '{"analytics":true,"marketing":true}');
  document.head.innerHTML = '';
});
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it('a signed-in admin marks the browser mid-visit, and it stays marked after sign-out', async () => {
  await open('/');
  bus.initAnalytics();
  bus.analytics.page({ path: '/' });
  expect(automatic()).toBeUndefined();
  const screen = await openAdmin({ type: 'admin', token: 't', permissions: ['*'] });
  expect(screen.getByText('inside')).toBeTruthy();
  expect(flag()).toBe('1');
  expect(automatic()).toBe('internal'); // before any further event of ours
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  expect(names()).toEqual([['page_view', undefined], ['plan_viewed', 'internal']]);

  localStorage.removeItem('bas_admin');
  await open('/pricing');
  bus.analytics.page({ path: '/pricing' });
  bus.initAnalytics();
  expect(names()).toEqual([['page_view', 'internal']]);
});

it.each([
  ['signed out', null],
  ['a host session in the admin slot', { type: 'vendor', token: 't' }],
  ['no token', { type: 'admin' }],
])('a refused admin visit marks nobody: %s', async (_, session) => {
  await open('/');
  const screen = await openAdmin(session);
  expect(screen.getByText('login door')).toBeTruthy();
  expect(flag()).toBeNull();
});

it('the link marks the browser before its first page view, and never reaches GA4 itself', async () => {
  await open('/pricing?mt_team=1&utm_source=ig');
  bus.analytics.page({ path: '/pricing?mt_team=1&utm_source=ig' });
  bus.initAnalytics();
  expect(names()).toEqual([['page_view', 'internal']]);
  const order = calls().map((c) => c[0]);
  const marked = calls().findIndex((c) => c[0] === 'set' && c[1].traffic_type === 'internal');
  expect(marked).toBeGreaterThan(-1);
  expect(marked).toBeLessThan(order.indexOf('config'));
  expect(JSON.stringify(calls())).not.toContain('mt_team');
});

it('the off link clears it, and any other value changes nothing', async () => {
  await open('/?mt_team=1');
  await open('/?mt_team=yes');
  expect(flag()).toBe('1');
  await open('/?mt_team=0');
  bus.initAnalytics();
  bus.analytics.page({ path: '/' });
  expect(flag()).toBeNull();
  expect(names()).toEqual([['page_view', undefined]]);
  expect(automatic()).toBeUndefined();
});

it('cleared in another tab: this one stops sending it', async () => {
  await open('/?mt_team=1');
  bus.initAnalytics();
  bus.analytics.page({ path: '/' });
  localStorage.removeItem('mt_team');
  bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  expect(names()).toEqual([['page_view', 'internal'], ['plan_viewed', undefined]]);
  expect(automatic()).toBeUndefined();
});

it.each([['marked', '/?mt_team=1', 0], ['ordinary', '/', 1]])('%s browser: our own counter, and the tools that must not change', async (_, address, own) => {
  await open(address);
  bus.initAnalytics();
  bus.analytics.page({ path: '/' });
  bus.analytics.track(bus.EVENTS.SERVICE_VIEWED, { host_id: 'h1' });
  const { default: firstParty } = await import('../adapters/firstParty');
  expect(firstParty.init).toHaveBeenCalledTimes(1); // still flushes what it already holds
  expect(firstParty.page).toHaveBeenCalledTimes(own);
  expect(firstParty.track).toHaveBeenCalledTimes(own);
  for (const tool of ['posthog', 'pixel', 'clarity', 'gtm']) {
    const { default: a } = await import(`../adapters/${tool}.js`);
    expect(a.track).toHaveBeenCalledWith('service_viewed', { host_id: 'h1' });
    expect(a.page).toHaveBeenCalledTimes(1);
  }
});

it('blocked storage never throws', async () => {
  const blocked = () => { throw new Error('blocked'); };
  for (const fn of ['getItem', 'setItem', 'removeItem']) vi.spyOn(Storage.prototype, fn).mockImplementation(blocked);
  await open('/?mt_team=1');
  await open('/?mt_team=0');
  expect(() => {
    bus.initAnalytics();
    bus.analytics.markTeam();
    bus.analytics.track(bus.EVENTS.PLAN_VIEWED, {});
  }).not.toThrow();
});
