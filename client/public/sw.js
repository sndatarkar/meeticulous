/* Meeticulous service worker — Web Push + app icon badge ONLY.
 *
 * Deliberately no fetch handler and no caching: offline mode is not a goal, and a
 * caching SW would serve stale pages over our prerendered HTML. Registered only
 * when the `web_push` flag is on (src/utils/push.js).
 *
 * Payload (server/services/push/webPush.js): { title, body, url, tag, badge }.
 * ponytail: no `badge` (status-bar) icon — Android needs a white-on-transparent
 * mark we don't have as an official asset; it falls back to the browser's.
 * ponytail: no pushsubscriptionchange handler — the app re-syncs its subscription
 * on every load (syncPushSubscription), which covers a rotated endpoint.
 */
const ORIGIN = self.location.origin;
const safePath = (u) => (typeof u === 'string' && u.startsWith('/') && !u.startsWith('//') ? u : '/');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data ? event.data.text() : '' }; }

  const shown = self.registration.showNotification(d.title || 'Meeticulous', {
    body: d.body || '',
    icon: '/web-app-manifest-192x192.png',
    tag: d.tag || undefined,
    data: { url: safePath(d.url) },
  });

  // Badge is best-effort (iOS 16.4+ Home Screen apps, desktop Chrome/Edge).
  const nav = self.navigator;
  const badge = typeof d.badge === 'number' && nav && nav.setAppBadge
    ? (d.badge > 0 ? nav.setAppBadge(d.badge) : nav.clearAppBadge()).catch(() => {})
    : null;

  event.waitUntil(Promise.all([shown, badge]));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(safePath(event.notification.data && event.notification.data.url), ORIGIN).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = wins.find((w) => new URL(w.url).origin === ORIGIN);
    if (win) {
      await win.focus();
      if (win.navigate) { try { await win.navigate(url); return; } catch { /* uncontrolled tab */ } }
      win.postMessage({ type: 'push:navigate', url });
      return;
    }
    await self.clients.openWindow(url);
  })());
});
