import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

// Page transitions for the public site (View Transitions API). A same-site link tap
// is taken over in the capture phase and replayed as navigate() inside
// document.startViewTransition, so the browser cross-fades old page → new page
// (animations live in index.css, ::view-transition-*).
//
// ponytail: BrowserRouter is not a data router, so <Link viewTransition> isn't
// available; intercepting the click is the smallest way in. No <Link> in the app
// passes state/replace (checked 2026-12-10), so replaying the bare URL loses nothing.
//
// Skipped: browsers without the API, reduced motion, modified clicks, new tabs,
// downloads, other origins, same-page links (hash/query), files, /api, and the
// consoles (dashboards already animate with PageTransition; two would stack).
const CONSOLE = /^\/(dashboard|user|admin|super-dashboard|host-lab)(\/|$)/;
const FILE_OR_API = /^\/api\/|\.[a-z0-9]{2,5}$/i;

export default function useViewTransitionLinks() {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const done = useRef(null);

  // The new route committed: let it paint, then release the frozen old frame.
  useEffect(() => {
    const finish = done.current;
    done.current = null;
    if (finish) requestAnimationFrame(() => finish());
  }, [pathname, search, hash]);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    const onClick = (e) => {
      if (reduce?.matches || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download') || a.hasAttribute('data-no-transition')) return;
      const url = new URL(a.href, window.location.href);
      const here = window.location.pathname;
      if (url.origin !== window.location.origin || url.pathname === here) return;
      if (FILE_OR_API.test(url.pathname) || CONSOLE.test(url.pathname) || CONSOLE.test(here)) return;

      e.preventDefault();
      document.startViewTransition(() => new Promise((resolve) => {
        done.current = resolve;
        setTimeout(resolve, 400); // a slow lazy route never freezes the screen
        navigate(url.pathname + url.search + url.hash);
      }));
    };

    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [navigate]);
}
