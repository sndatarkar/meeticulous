// Each adapter keeps tokens, service names and contact details away from its vendor.
import { describe, it, expect, beforeEach, vi } from 'vitest';

const go = (path) => window.history.replaceState(null, '', path);
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv('VITE_GA4_MEASUREMENT_ID', 'G-FAKE');
  vi.stubEnv('VITE_FB_PIXEL_ID', '1');
  vi.stubEnv('VITE_CLARITY_PROJECT_ID', 'c1');
  vi.stubEnv('VITE_GTM_CONTAINER_ID', 'GTM-FAKE');
  document.head.innerHTML = '<script></script>';
  delete window.fbq; delete window._fbq; delete window.clarity; delete window.gtag; delete window.dataLayer;
  go('/pricing');
});
const load = async (n) => (await import(`../adapters/${n}.js`)).default;
const calls = (q) => q.map((c) => Array.from(c));

it('GA4 gets the route pattern and no page title on a booking page', async () => {
  const ga4 = await load('ga4');
  go('/dr-asha/booking/pcos?utm_source=ig'); document.title = 'Book PCOS consultation';
  ga4.init(); ga4.page({ path: '/:username/booking/:slug' });
  const s = JSON.stringify(calls(window.dataLayer));
  expect(s).not.toMatch(/pcos|dr-asha/i);
  expect(s).toContain('/:username/booking/:slug?utm_source=ig');
});

it('Pixel stays silent on addresses it would leak, and turns off its automatic events', async () => {
  const pixel = await load('pixel');
  go('/manage-booking/SECRET'); pixel.init();
  expect(window.fbq.disablePushState).toBe(true);
  expect(calls(window.fbq.queue)).toContainEqual(['set', 'autoConfig', false, '1']);
  pixel.page(); pixel.track('booking_paid', { event_id: 'p' });
  expect(calls(window.fbq.queue).filter((c) => c[0].startsWith('track'))).toEqual([]);
  go('/pricing'); pixel.page();
  expect(calls(window.fbq.queue)).toContainEqual(['track', 'PageView']);
});

it('Clarity does not load on a private address and stops when the visitor reaches one', async () => {
  const clarity = await load('clarity');
  go('/dr-asha/pcos'); clarity.init();
  expect(window.clarity).toBeUndefined();
  go('/pricing'); clarity.page();
  expect(window.clarity).toBeTypeOf('function');
  go('/dr-asha/pcos'); clarity.page();
  expect(calls(window.clarity.q)).toContainEqual(['stop']);
});

it('GTM never receives email or name', async () => {
  const gtm = await load('gtm');
  gtm.init(); gtm.identify('u1', { email: 'a@b.com', name: 'Asha', role: 'host' });
  expect(JSON.stringify(window.dataLayer)).not.toMatch(/a@b\.com|Asha/);
});
