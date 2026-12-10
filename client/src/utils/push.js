// Web Push on the client: service worker, permission, subscription, app badge.
// Server side: server/services/push/webPush.js + /api/push. SW: public/sw.js.
//
// Everything here is best-effort and never throws into the UI: push is a bonus on
// top of the bell, so an unsupported browser simply never shows the Enable card.
import API from '../services/api';

export const pushSupported = () =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// iPadOS reports itself as a Mac; the touch points give it away.
export const isIos = () =>
  typeof navigator !== 'undefined' &&
  (/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

// Opened from the Home Screen icon (iOS only gets push there).
export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

export const devicePlatform = () => (isIos() ? 'ios' : /android/i.test(navigator.userAgent) ? 'android' : 'desktop');

const keyBytes = (base64Url) => {
  const pad = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const raw = atob((base64Url + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export const registerServiceWorker = () =>
  navigator.serviceWorker.register('/sw.js', { scope: '/' });

export async function currentSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration('/');
  return reg ? reg.pushManager.getSubscription() : null;
}

const saveSubscription = (sub) =>
  API.post('/push/subscribe', { subscription: sub.toJSON(), platform: devicePlatform() });

/**
 * Ask permission and register this device. MUST be called from a tap: iOS only
 * shows the permission prompt for a user gesture, so permission is asked FIRST,
 * before any await that could lose the gesture.
 * Resolves { ok: true } or { ok: false, reason }.
 */
export async function enablePush() {
  if (!pushSupported()) return { ok: false, reason: 'unsupported' };
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: permission };
  try {
    const { data } = await API.get('/push/key');
    const reg = await registerServiceWorker();
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription())
      || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(data.publicKey) }));
    await saveSubscription(sub);
    return { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}

/** Stop pushes to THIS device (Turn off, and on logout). */
export async function disablePush() {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await API.delete('/push/subscribe', { data: { endpoint: sub.endpoint } }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch { /* nothing to undo */ }
}

/**
 * On app load (flag on + signed in): keep the SW registered and re-send this
 * device's subscription, so a rotated endpoint or an account switch on a shared
 * phone re-binds to whoever is signed in now.
 */
export async function syncPushSubscription() {
  if (!pushSupported()) return;
  try {
    await registerServiceWorker();
    if (Notification.permission !== 'granted') return;
    const sub = await currentSubscription();
    if (sub) await saveSubscription(sub).catch(() => {});
  } catch { /* best-effort */ }
}

/** "Offers & tips" consent (marketing push). Person-level; booking alerts ignore it. */
export const getMarketingOptIn = () =>
  API.get('/push/preferences').then((r) => r.data.marketing === true).catch(() => false);
export const setMarketingOptIn = (marketing) =>
  API.patch('/push/preferences', { marketing }).then(() => true).catch(() => false);

/** App icon badge = unread count. No-op where unsupported (Android shows a dot). */
export function setAppBadge(count) {
  try {
    if (typeof navigator === 'undefined' || !navigator.setAppBadge) return;
    (count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge()).catch(() => {});
  } catch { /* unsupported */ }
}
