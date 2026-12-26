import { lazy } from 'react';

/**
 * Drop-in replacement for React.lazy that survives two real-world failure modes
 * of route-level code splitting:
 *
 *   1. Transient network blips while fetching a chunk → retry a couple of times
 *      with a short backoff before giving up.
 *   2. Stale chunk after a deploy → the open tab references old hash-named JS
 *      files (e.g. /assets/Earnings-OLDHASH.js) that Vercel has already purged,
 *      so the dynamic import() 404s forever. A retry can't fix that — only a
 *      full page reload pulls a fresh index.html with the current hashes. We do
 *      that ONCE, guarded by sessionStorage so we never loop.
 *
 * If both the retries and the one-shot reload fail, the rejection propagates to
 * the nearest ErrorBoundary instead of unmounting the tree into a white screen.
 */

const RELOAD_FLAG = 'bas:chunk-reload';

// Matches the messages browsers throw when a dynamically-imported module can't
// be fetched/evaluated. Kept broad on purpose — wording differs across engines.
function isChunkLoadError(err) {
  const msg = (err && (err.message || String(err))) || '';
  return (
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /error loading dynamically imported module/i.test(msg) ||
    /Importing a module script failed/i.test(msg) ||
    /'?text\/html'? is not a valid JavaScript MIME type/i.test(msg) ||
    /ChunkLoadError/i.test(msg)
  );
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Every lazy page, in the order App.jsx creates them. That order is the same in every
// browser running one build, so its index names a chunk inside that build's saved HTML.
const chunks = [];
const used = new Set();
let bootCount = Infinity; // chunks created later (inside a page) load in no fixed order

/** Indexes of the chunks this page has shown. scripts/prerender.mjs saves them in the HTML. */
export const usedChunks = () => [...used].filter((i) => i < bootCount);

/**
 * On a prerendered page: load the chunks it was saved with, then let main.jsx render.
 * React clears the saved page on its first commit. If the route's chunk is still on its
 * way, that commit holds only the loader: the page collapses and is pushed back a moment
 * later (layout shift up to 1.3 on slow phones). Loaded first, the real page replaces the
 * saved one in a single step. Returns null when the HTML was not prerendered.
 */
export function preloadSavedPage() {
  bootCount = chunks.length;
  let ids;
  try {
    ids = JSON.parse(document.getElementById('__bas_lazy')?.textContent || 'null');
  } catch { /* not readable: start as usual */ }
  if (!Array.isArray(ids)) return null;
  // allSettled: a chunk that fails is asked for again by the page itself, which shows the error.
  return Promise.allSettled(ids.map((i) => chunks[i]?.()));
}

/**
 * @param {() => Promise<{ default: React.ComponentType<any> }>} factory
 * @param {number} retries  transient-failure retries before escalating
 */
export default function lazyWithRetry(factory, retries = 2) {
  let loaded = null;
  const load = async () => {
    loaded = await loadWithRetry(factory, retries);
    return loaded;
  };
  const index = chunks.push(load) - 1;
  return lazy(() => {
    used.add(index);
    // Already here: answer React in the same tick, so it renders the page and not the loader.
    return loaded ? { then: (resolve) => resolve(loaded) } : load();
  });
}

async function loadWithRetry(factory, retries) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      const mod = await factory();
      // Success — clear the reload guard so future stale-chunk events can
      // trigger their own one-shot reload.
      sessionStorage.removeItem(RELOAD_FLAG);
      return mod;
    } catch (err) {
      const last = attempt === retries;

      if (!last && !isChunkLoadError(err)) {
        // Non-chunk error (e.g. a real bug in the module) — don't waste
        // retries, hand it straight to the ErrorBoundary.
        throw err;
      }

      if (last) {
        // Stale-chunk after deploy: one full reload pulls the new build.
        if (isChunkLoadError(err) && !sessionStorage.getItem(RELOAD_FLAG)) {
          sessionStorage.setItem(RELOAD_FLAG, '1');
          window.location.reload();
          // Hang this promise — the reload tears the page down anyway, so we
          // must NOT resolve/reject (that would flash the ErrorBoundary first).
          return new Promise(() => {});
        }
        throw err;
      }

      // Transient: brief backoff, then retry.
      await delay(300 * (attempt + 1));
    }
  }
  // Unreachable — the loop either returns or throws.
  throw new Error('lazyWithRetry: exhausted retries');
}
