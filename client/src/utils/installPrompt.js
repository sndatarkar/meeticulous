// Holds Chrome/Android's `beforeinstallprompt` event so the app can offer
// "Install Meeticulous" at its own moment instead of the browser's mini-infobar.
// Imported for side effects in main.jsx: the event can fire before any lazy
// dashboard chunk has loaded, so the listener must be up from the first paint.
let deferred = null;
const subs = new Set();
const emit = () => subs.forEach((fn) => fn(deferred));

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we ask in our own card (InstallPrompt.jsx)
    deferred = e;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });
}

export const getInstallEvent = () => deferred;
export const onInstallEvent = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};
// One-shot: the browser lets the saved event prompt only once.
export const consumeInstallEvent = () => {
  const e = deferred;
  deferred = null;
  emit();
  return e;
};
