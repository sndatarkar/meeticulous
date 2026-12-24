import { isValidHex } from './themeUtils';

// The host's face, name and colour, remembered per username for this tab. Pages a guest
// reaches from a host (profile, service, product, course, booking) save it once their data
// loads, so the next one paints the host's header and loader colour from its first frame
// instead of Meeticulous maroon and an empty bar.
const key = (slug) => `bas_host:${String(slug || '').toLowerCase()}`;

export function rememberHost(slug, host) {
  if (!slug || !host) return;
  const { name, profile_image, is_verified, theme_color, username } = host;
  try {
    sessionStorage.setItem(key(slug), JSON.stringify({ name, profile_image, is_verified, theme_color, username }));
  } catch { /* private mode */ }
}

// The host's page is shut: nothing of theirs may show again, not even in a loader.
export function forgetHost(slug) {
  try { sessionStorage.removeItem(key(slug)); } catch { /* private mode */ }
}

// The edge marks the shell it sends for a host that is gone (client/middleware.js profile404),
// so a page they were remembered on does not paint them before the API answers.
const isGone = (slug) => typeof document !== 'undefined'
  && document.querySelector('meta[name="mt-host-gone"]')?.getAttribute('content') === String(slug).toLowerCase();

export function hostSeed(slug) {
  if (!slug || isGone(slug)) return null;
  try {
    return JSON.parse(sessionStorage.getItem(key(slug))) || null;
  } catch { return null; }
}

// The host's colour for a loader, or undefined (the loader's own brand colours).
export function hostSeedColor(slug) {
  const c = hostSeed(slug)?.theme_color;
  return isValidHex(c) ? c : undefined;
}
