/* Meeticulous service worker — Web Push + app icon badge ONLY.
 *
 * Deliberately no fetch handler and no caching: offline mode is not a goal, and a
 * caching SW would serve stale pages over our prerendered HTML. Registered only
 * when the `web_push` flag is on (src/utils/push.js).
 *
 * Payload (server/services/push/webPush.js): { title, body, url, tag, badge, image, actions, icon, trk }.
 * Marketing pushes carry trk = { r, t } (signed recipient id): tap / dismiss / the
 * 'optout' button are reported to /api/push/event so each campaign leaves data.
 * image + actions (≤2 buttons) render on Android/desktop; iOS ignores both, so the
 * title/body must carry the message on their own.
 * Icons: the ee app icon in the alert, and the white ee mark as Android's
 * status-bar badge (Android uses only its alpha, so it must be white-on-transparent).
 * ponytail: no pushsubscriptionchange handler — the app re-syncs its subscription
 * on every load (syncPushSubscription), which covers a rotated endpoint.
 */
const ORIGIN = self.location.origin;
const httpsUrl = (u) => (typeof u === 'string' && u.startsWith('https://') ? u : undefined);
// Best-effort report for marketing pushes; keepalive lets it finish after the SW sleeps.
const report = (trk, type, action) => (trk && trk.r && trk.t
  ? fetch(`${ORIGIN}/api/push/event`, {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ r: trk.r, t: trk.t, type, action: action || '' }),
  }).catch(() => {})
  : Promise.resolve());
const safePath = (u) => (typeof u === 'string' && u.startsWith('/') && !u.startsWith('//') ? u : '/');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch { d = { body: event.data ? event.data.text() : '' }; }

  // Buttons: [{ action: 'a0', title, url }] → shown as { action, title }; each url
  // kept in data so the click handler can open the button's own page.
  const actions = Array.isArray(d.actions) ? d.actions.slice(0, 2) : [];
  const actionUrls = {};
  for (const a of actions) if (a.action !== 'optout') actionUrls[a.action] = safePath(a.url);

  const shown = self.registration.showNotification(d.title || 'Meeticulous', {
    body: d.body || '',
    // Campaign thumbnail, else the ee. Android already shows the ee badge in the
    // header, so a default ee icon there appears twice: skip it on Android.
    icon: httpsUrl(d.icon) || (/Android/i.test(self.navigator.userAgent) ? undefined : '/icons/ee/ee-192.png'),
    badge: '/icons/ee/ee-badge-96.png',
    image: httpsUrl(d.image),
    actions: actions.map((a) => ({ action: a.action, title: String(a.title) })),
    tag: d.tag || undefined,
    data: { url: safePath(d.url), actions: actionUrls, trk: d.trk || null },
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
  // A button tap carries event.action ('a0'/'a1'); the body tap has action ''.
  const data = event.notification.data || {};
  // "Turn off offers": record it and stop — no page opens.
  if (event.action === 'optout') { event.waitUntil(report(data.trk, 'optout')); return; }
  const reported = report(data.trk, 'click', event.action);
  const target = (event.action && data.actions && data.actions[event.action]) || data.url;
  const url = new URL(safePath(target), ORIGIN).href;
  event.waitUntil(Promise.all([reported, (async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = wins.find((w) => new URL(w.url).origin === ORIGIN);
    if (win) {
      await win.focus();
      if (win.navigate) { try { await win.navigate(url); return; } catch { /* uncontrolled tab */ } }
      win.postMessage({ type: 'push:navigate', url });
      return;
    }
    await self.clients.openWindow(url);
  })()]));
});

// Swiped away without a tap (Android / desktop; iOS never fires this).
self.addEventListener('notificationclose', (event) => {
  const data = event.notification.data || {};
  event.waitUntil(report(data.trk, 'dismiss'));
});
