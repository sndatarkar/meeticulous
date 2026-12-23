// Page crashes go to our own server log, for every visitor: the error, the component
// and the type of page. No cookie, id, browser details or real address.
import { analyticsEnabled } from './index';
import { cleanPath, cleanUrl } from './cleanLocation';

const CHUNK = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|ChunkLoadError/i;

const tidy = (s) => String(s || '')
  .replace(/https?:\/\/[^\s)'"]+/g, (u) => (u.includes('/assets/') ? u.split('?')[0] : cleanUrl(u)))
  .replace(/\S+@\S+\.\S+/g, '[email]');

export function reportCrash(error, componentStack) {
  try {
    if (!analyticsEnabled()) return;
    const raw = String(error?.message || error || '');
    const body = JSON.stringify({
      message: tidy(raw).slice(0, 300),
      stack: tidy(componentStack).trim().split('\n').map((l) => l.trim()).slice(0, 8).join(' | ').slice(0, 500),
      path: cleanPath(window.location.pathname),
      chunk: CHUNK.test(raw),
    });
    fetch('/api/analytics/crash', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, credentials: 'omit',
    })?.catch?.(() => {});
  } catch { /* reporting a crash must never cause one */ }
}
