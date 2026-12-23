import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { House, Lock, SquarePen } from 'lucide-react';
import { getSpaces } from '../../services/communityApi';
import { SpaceIcon } from '../../components/community/ItemCard';
import FeedSkeleton from '../../components/community/CommunitySkeleton';
import CommunityAd from '../../components/community/CommunityAd';
import CommunityTopics from '../../components/community/CommunityTopics';
import { useFeature } from '../../context/FeatureContext';
import { useAuth } from '../../context/AuthContext';
import CommunityProfileRail from '../../components/community/CommunityProfileRail';
import CommunityNavbar from '../../components/community/CommunityNavbar';
import '../../styles/community-v2.css';

export const SITE_DESC = 'Questions, tips and updates from hosts and guests on Meeticulous, appointment booking infrastructure for independent professionals.';
export const TITLE_SUFFIX = ' — Meeticulous Community'; // same suffix as server prerenderCommunity.js
export const flat = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// Cursor-paged list for the feed and space pages. `status` is the FIRST page's HTTP status
// (200 / 404 gate closed / 0 network); a later page failing just stops paging.
export function useCursorList(fetchPage, key) {
  const [s, setS] = useState({ items: [], cursor: null, loading: true, status: null, data: null });
  const req = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(async (cursor) => {
    const id = ++req.current;
    setS((p) => (cursor ? { ...p, loading: true } : { items: [], cursor: null, loading: true, status: null, data: null }));
    try {
      const data = await fetchPage(cursor);
      if (id !== req.current) return;
      setS((p) => ({ items: cursor ? [...p.items, ...(data.items || [])] : data.items || [], cursor: data.next_cursor || null, loading: false, status: 200, data }));
    } catch (e) {
      if (id !== req.current) return;
      if (cursor) toast.error("Couldn't load more. Try again later.");
      setS((p) => ({ ...p, loading: false, cursor: null, status: cursor ? p.status : e?.response?.status || 0 }));
    }
  }, [key]);
  useEffect(() => { load(null); }, [load]);
  const loadMore = useCallback(() => { if (s.cursor) load(s.cursor); }, [load, s.cursor]);
  return { ...s, hasMore: !!s.cursor, loadMore, reload: () => load(null) };
}

const navCls = (on) => `flex h-10 items-center gap-3 rounded-full px-3 text-sm no-underline transition-colors ${
  on ? 'bg-white font-semibold text-maroon' : 'font-medium text-ink hover:bg-pink-100 hover:text-maroon'}`;

const LOCK_LABEL = { hosts: 'Hosts post here', official: 'Team posts only' };

// Module-level cache so spaces render immediately across route changes without layout shift.
let cachedSpaces = null;

// Right-rail 2-column space button: 12px radius, calm cream ground, blush when active.
const spaceTileCls = (on) => `flex h-9 min-w-0 items-center gap-2 rounded-xl px-2.5 text-[12.5px] no-underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose ${
  on ? 'bg-blush font-semibold text-maroon' : 'bg-cream font-medium text-ink hover:bg-blush/50 hover:text-maroon'}`;

// Shell: spaces rail (desktop) or chip row (mobile), the main column, optional right rail.
// `active` = 'feed' or a space key. `onCompose(kind)` backs the "New post" button.
export default function CommunityLayout({ active, onCompose, aside, footer, children }) {
  const v2 = useFeature('community_v2');
  const { user } = useAuth();
  const [spaces, setSpaces] = useState(() => cachedSpaces || []);
  const [spacesLoaded, setSpacesLoaded] = useState(() => cachedSpaces !== null);
  // Phone status bar takes the white of the v2 header (as the dashboard's takes its
  // cream), not index.html's marketing maroon — a maroon band over a white bar read as
  // a different app. Restored on unmount.
  useEffect(() => {
    if (!v2) return undefined;
    const meta = document.querySelector('meta[name="theme-color"]');
    const prev = meta?.getAttribute('content');
    meta?.setAttribute('content', '#ffffff');
    return () => { if (meta && prev != null) meta.setAttribute('content', prev); };
  }, [v2]);
  // The right rail always shows: it carries the ad slot (every audience has a deck,
  // including logged-out guests), plus any page-supplied `aside` above it.
  const showRail = true;
  useEffect(() => {
    let live = true;
    getSpaces()
      .then((d) => {
        const list = d.spaces || [];
        cachedSpaces = list;
        if (live) { setSpaces(list); setSpacesLoaded(true); }
      })
      .catch(() => { if (live) setSpacesLoaded(true); });
    return () => { live = false; };
  }, []);

  return (
    <div className={`min-h-screen overflow-x-clip bg-cream ${v2 ? `community-v2 ${footer ? 'pb-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:pb-0' : 'pb-[calc(6rem+env(safe-area-inset-bottom,0px))]'}` : 'pb-16'}`}>
      {/* Sticky shell wrapper: when `footer` (end-of-feed finale) sits below this div,
          the sticky topbar, left rail, middle feed, and right rail all scroll up and
          out of view together as the finale rises in. */}
      <div className="relative">
      {v2 && <CommunityNavbar active={active} spaces={spaces} onCompose={onCompose} />}

      <nav aria-label="Spaces" className={`gap-3 overflow-x-auto px-5 py-4 lg:hidden ${v2 ? 'hidden' : 'flex'}`}>
        <Link to="/community" aria-current={active === 'feed' ? 'page' : undefined} className={`mt-tag shrink-0 no-underline ${active === 'feed' ? 'mt-tag--selected' : ''}`}>All</Link>
        {spaces.map((s) => (
          <Link key={s.key} to={`/community/s/${s.key}`} aria-current={active === s.key ? 'page' : undefined} className={`mt-tag shrink-0 no-underline ${active === s.key ? 'mt-tag--selected' : ''}`}>
            {s.name}
          </Link>
        ))}
      </nav>

      {/* Columns: left profile rail 320 (matches HostProfile.jsx) · main feed · right rail 300 (Spaces + Ad).
          Both rails are sticky and engineered to fit above the fold without scrolling. */}
      <div className={`mx-auto gap-6 px-4 lg:grid lg:px-6 lg:pt-5 ${
        v2
          ? 'pt-3 max-w-[1380px] lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_300px]'
          : `max-w-7xl lg:grid-cols-[15rem_minmax(0,46rem)] lg:justify-center ${showRail ? 'xl:grid-cols-[15rem_minmax(0,46rem)_20rem]' : ''}`
      }`}>
        <aside aria-label="Community profile" className={`sticky hidden flex-col gap-3.5 self-start lg:flex ${v2 ? 'lg:top-[80px]' : 'top-24'}`}>
          {v2 ? (
            <>
              <CommunityProfileRail user={user} />
              <footer className="flex flex-col items-center gap-2.5 px-2 pt-1.5 text-center text-[12px] text-muted">
                <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 leading-snug">
                  <Link to="/about" className="text-muted no-underline transition-colors hover:text-maroon hover:underline">About</Link>
                  <Link to="/community/guidelines" className="text-muted no-underline transition-colors hover:text-maroon hover:underline">Guidelines</Link>
                  <Link to="/help" className="text-muted no-underline transition-colors hover:text-maroon hover:underline">Help Center</Link>
                  <Link to="/privacy" className="text-muted no-underline transition-colors hover:text-maroon hover:underline">Privacy</Link>
                  <Link to="/terms" className="text-muted no-underline transition-colors hover:text-maroon hover:underline">Terms</Link>
                  <Link to="/become-a-host" className="text-muted no-underline transition-colors hover:text-maroon hover:underline">Become a Host</Link>
                  <Link to="/contact" className="text-muted no-underline transition-colors hover:text-maroon hover:underline">Contact</Link>
                </div>
                <div className="flex items-center justify-center gap-1.5 text-[12px] leading-none text-ink">
                  <img src="/brand/meeticulous-wordmark.svg" alt="Meeticulous" width="78" height="13" className="relative top-[0.5px] h-[13px] w-auto" />
                  <span className="text-muted">Meeticulous.com © {new Date().getFullYear()}</span>
                </div>
              </footer>
            </>
          ) : (
            <>
              <button type="button" onClick={() => onCompose?.('post')} className="mt-btn mt-btn--block">
                <SquarePen size={20} aria-hidden="true" />New post
              </button>
              <nav aria-label="Spaces" className="flex flex-col gap-1">
                <Link to="/community" aria-current={active === 'feed' ? 'page' : undefined} className={navCls(active === 'feed')}>
                  <House size={20} aria-hidden="true" />Feed
                </Link>
                <span className="mt-card__kicker px-3 pb-1 pt-3">Spaces</span>
                {spaces.map((s) => (
                  <Link key={s.key} to={`/community/s/${s.key}`} aria-current={active === s.key ? 'page' : undefined} className={navCls(active === s.key)}>
                    <SpaceIcon spaceKey={s.key} />
                    <span className="min-w-0 flex-1 truncate">{s.name}</span>
                    {LOCK_LABEL[s.post_policy] && <Lock size={16} role="img" aria-label={LOCK_LABEL[s.post_policy]} className="text-neutral-500" />}
                  </Link>
                ))}
              </nav>
              <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 text-xs">
                <Link to="/community/guidelines" className="text-muted">Guidelines</Link>
                <Link to="/help" className="text-muted">Help centre</Link>
              </div>
            </>
          )}
        </aside>

        <div className={`flex min-w-0 flex-col ${v2 ? 'gap-3' : 'gap-5'}`}>{children}</div>

        {showRail && (
          <aside aria-label="Spaces and featured" className={`sticky hidden flex-col gap-3.5 self-start xl:flex ${v2 ? 'lg:top-[80px]' : 'top-24'}`}>
            {aside}
            {v2 && (
              <section aria-label="Community spaces" className="rounded-3xl bg-white p-3.5">
                <nav aria-label="Spaces" className="grid grid-cols-2 gap-1.5">
                  <Link to="/community" aria-current={active === 'feed' ? 'page' : undefined} className={spaceTileCls(active === 'feed')}>
                    <House size={15} className="shrink-0" aria-hidden="true" />
                    <span className="truncate">All feed</span>
                  </Link>
                  {!spacesLoaded && spaces.length === 0
                    ? Array.from({ length: 5 }, (_, i) => (
                      <div key={`sp-sk-${i}`} aria-hidden="true" className="mt-photo-shimmer h-9 rounded-xl" />
                    ))
                    : spaces.map((s) => (
                      <Link key={s.key} to={`/community/s/${s.key}`} aria-current={active === s.key ? 'page' : undefined} className={spaceTileCls(active === s.key)}>
                        <SpaceIcon spaceKey={s.key} size={15} />
                        <span className="truncate">{s.name}</span>
                      </Link>
                    ))}
                </nav>
              </section>
            )}
            <CommunityAd />
            {!v2 && <CommunityTopics rail />}
          </aside>
        )}
      </div>
      </div>

      {footer}

      {/* Mobile "New post" FAB: v1 only. v2 drops it (overlapped content); posting
          lives in the inline composer + the full-screen composer (M4). */}
      {!v2 && (
        <button type="button" onClick={() => onCompose?.('post')} className="mt-btn mt-fab lg:hidden">
          <SquarePen size={20} aria-hidden="true" />New post
        </button>
      )}

    </div>
  );
}

// First-page loading skeleton or error card for a useCursorList-shaped object.
export function ListStatus({ list }) {
  if (list.loading && !list.items.length) {
    return (
      <div aria-live="polite" aria-busy="true">
        <span className="sr-only">Loading</span>
        <FeedSkeleton />
      </div>
    );
  }
  if (list.status !== 200) {
    return (
      <div role="alert" className="mt-card items-start">
        <p className="text-sm text-ink">We couldn't load this right now.</p>
        <button type="button" onClick={list.reload} className="mt-btn mt-btn--secondary mt-btn--s">Try again</button>
      </div>
    );
  }
  return null;
}

// Warm empty state: illustration, one heading, one line, one action.
export function EmptyState({ illo, title, script, text, action }) {
  return (
    <div className="mt-card items-center px-6 py-12 text-center">
      <img src={`/brand/ds/04-illustrations/${illo}`} alt="" width="240" height="160" className="h-auto w-60" />
      <h2 className="font-display text-2xl font-extrabold tracking-tight text-maroon">
        {title}{script && <> <span className="font-serif font-normal italic text-rose">{script}</span></>}
      </h2>
      <p className="max-w-sm text-sm text-muted">{text}</p>
      {action}
    </div>
  );
}
