import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Bell, ChevronDown, Clock, House, LayoutGrid, Plus, Search, UserRound, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getNotifications } from '../../services/api';
import { isHost } from '../../utils/roleRoutes';
import DashboardAccount, { isGuestView } from '../common/DashboardAccount';
import { AUDIENCES, useRailPrefs, useTopics } from './FeedRail';
import useFocusTrap from './useFocusTrap';
import useRequireLogin, { loginHref } from './useRequireLogin';
import useSheet from './useSheet';

const POPULAR_SEARCHES = ['pricing', 'no-shows', 'getting more bookings'];
const RECENT_KEY = 'mt_community_recent';
const ring = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';
const readRecent = () => {
  try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(r) ? r.slice(0, 5) : []; } catch { return []; }
};
const writeRecent = (list) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* private mode */ } };
const countLabel = (n) => `${n} ${n === 1 ? 'post' : 'posts'}`;

const Brand = () => (
  <Link to="/community" aria-label="Meeticulous Circle" className={`flex shrink-0 items-center gap-2 rounded-xs no-underline ${ring}`}>
    <img src="/brand/meeticulous-wordmark.svg" alt="" width="110" height="18" className="h-[18px] w-auto" />
    <span className="rounded-full bg-blush px-2 py-0.5 text-[12px] font-semibold text-maroon">Circle</span>
  </Link>
);

// Everyone / Hosts / Guests.
const AudienceSwitch = ({ value, onChange, sheet }) => (
  <div role="group" aria-label="Show posts from" className={sheet ? 'mb-3 grid grid-cols-3 rounded-full border border-neutral-200 bg-white p-1' : 'inline-flex rounded-sm border border-neutral-200 bg-cream p-0.5'}>
    {AUDIENCES.map((a) => {
      const on = value === a.key;
      return (
        <button key={a.key} type="button" aria-pressed={on} onClick={() => onChange(a.key)}
          className={`!min-h-0 font-medium transition-colors ${ring} ${sheet
            ? `h-10 rounded-full text-[13px] ${on ? 'bg-maroon text-white' : 'text-muted'}`
            : `h-[30px] rounded-xs px-2.5 text-[12.5px] ${on ? 'bg-white text-maroon shadow-sm' : 'text-muted hover:text-ink'}`}`}>
          {a.label}
        </button>
      );
    })}
  </div>
);

const SearchForm = ({ initial, onSearch, inputRef, autoFocus }) => {
  const [value, setValue] = useState(initial);
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState(readRecent);
  const box = useRef(null);
  useEffect(() => { setValue(initial); }, [initial]);

  const run = (text) => {
    const q = text.trim();
    setOpen(false);
    setValue(q);
    if (q) setRecent((prev) => { const next = [q, ...prev.filter((x) => x !== q)].slice(0, 5); writeRecent(next); return next; });
    onSearch(q);
  };
  const row = `flex h-10 w-full !min-h-0 items-center gap-2.5 rounded-sm px-2.5 text-left text-[13.5px] text-ink hover:bg-pink-50 hover:text-maroon ${ring}`;

  return (
    <div ref={box} className="relative w-full min-w-0 lg:max-w-[320px]"
      onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <form role="search" onSubmit={(e) => { e.preventDefault(); run(value); }}
        className="flex h-10 items-center gap-2.5 rounded-sm border border-neutral-200 bg-cream px-3 transition-colors focus-within:border-maroon focus-within:bg-white lg:h-9">
        <Search size={15} className="shrink-0 text-muted" aria-hidden="true" />
        <input ref={inputRef} type="search" enterKeyHint="search" maxLength={80} value={value} aria-label="Search the community"
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={autoFocus} onChange={(e) => setValue(e.target.value)} onFocus={() => setOpen(true)}
          placeholder="Search posts, topics, hosts..."
          className="h-6 min-h-0 min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 text-[16px] leading-6 text-ink outline-none placeholder:text-muted focus:border-0 focus:shadow-none focus:outline-none focus:ring-0 lg:text-[13px]" />
      </form>
      {open && (
        <div className="mt-pop mt-nav-overlay absolute inset-x-0 top-[calc(100%+8px)] z-50 rounded-lg border border-neutral-200 bg-white p-2">
          {recent.length > 0 && (
            <>
              <div className="flex items-center justify-between px-2.5 pt-1 text-[12px] font-semibold">
                <span className="text-muted">Recent</span>
                <button type="button" onClick={() => { setRecent([]); writeRecent([]); }} className={`!min-h-0 rounded-xs text-maroon ${ring}`}>Clear all</button>
              </div>
              {recent.map((q) => <button key={q} type="button" onClick={() => run(q)} className={row}><Clock size={15} className="shrink-0 text-muted" aria-hidden="true" /><span className="truncate">{q}</span></button>)}
            </>
          )}
          <p className="m-0 px-2.5 pt-1 text-[12px] font-semibold text-muted">Popular searches</p>
          {POPULAR_SEARCHES.map((q) => <button key={q} type="button" onClick={() => run(q)} className={row}><Search size={15} className="shrink-0 text-muted" aria-hidden="true" /><span className="truncate">{q}</span></button>)}
        </div>
      )}
    </div>
  );
};

const TopicsMenu = ({ topics, active }) => {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button ref={trigger} type="button" aria-label="Topics" title="Topics" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className={`grid h-9 w-9 !min-h-0 place-items-center rounded-sm transition-colors ${ring} ${open || active ? 'bg-blush text-maroon' : 'bg-cream text-ink hover:text-maroon'}`}>
        <LayoutGrid size={17} aria-hidden="true" />
      </button>
      {open && (
        <div role="group" aria-label="Topics" className="mt-pop mt-nav-overlay absolute right-0 top-[calc(100%+12px)] z-50 w-[340px] origin-top-right rounded-lg border border-neutral-200 bg-white p-3.5">
          <div className="mb-2 flex items-center justify-between px-1 text-[12px]">
            <span className="font-semibold text-muted">Topics</span>
            {active ? <Link to="/community" onClick={() => setOpen(false)} className={`rounded-xs text-maroon ${ring}`}>Reset to For you</Link> : <span className="text-muted">All posts</span>}
          </div>
          {topics.length ? (
            <div className="grid max-h-[60vh] grid-cols-2 gap-1 overflow-y-auto">
              {topics.map((t) => {
                const on = t.tag === active;
                return (
                  <Link key={t.tag} to={`/community?topic=${encodeURIComponent(t.tag)}`} onClick={() => setOpen(false)} aria-current={on ? 'true' : undefined}
                    className={`flex items-center justify-between rounded-sm px-2.5 py-2 no-underline transition-colors hover:no-underline ${ring} ${on ? 'bg-pink-50 text-maroon' : 'text-ink hover:bg-cream'}`}>
                    <span className="min-w-0 leading-tight">
                      <span className="block truncate text-[13px] font-medium">{t.name}</span>
                      {t.count > 0 && <span className="text-[12px] text-muted">{countLabel(t.count)}</span>}
                    </span>
                    {on && <span aria-hidden="true" className="ml-1.5 h-2 w-2 shrink-0 rounded-full bg-maroon" />}
                  </Link>
                );
              })}
            </div>
          ) : <p className="m-0 px-1 py-3 text-[13px] text-muted">No topics yet.</p>}
        </div>
      )}
    </div>
  );
};

const Sheet = ({ title, sheet, onClose, children }) => {
  const { ref, onKeyDown } = useFocusTrap(onClose);
  return (
    <div className="mt-bsheet lg:hidden" data-phase={sheet.phase}>
      <div className="mt-bsheet__scrim" onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={title} onKeyDown={onKeyDown} className="mt-bsheet__panel !bg-cream">
        <div className="mt-bsheet__grip" />
        <div className="mb-2 flex items-center justify-between pl-1">
          <h2 className="m-0 truncate font-sans text-[15px] font-bold !text-ink">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-muted ${ring}`}><X size={16} aria-hidden="true" /></button>
        </div>
        {children}
      </div>
    </div>
  );
};

const sheetRow = `flex min-h-[44px] w-full items-center rounded-sm bg-white px-3.5 text-left text-[14px] font-medium no-underline hover:no-underline ${ring}`;
const tab = (on) => `flex min-h-[48px] flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[12px] font-medium no-underline hover:no-underline ${ring} ${on ? 'text-maroon' : 'text-muted'}`;

/**
 * Community ("Circle") chrome: the desktop bar, the phone bar, the phone bottom bar and its
 * two sheets. Audience, topics and search live here so the feed opens straight at the post box.
 */
export default function CommunityNavbar({ active, spaces, onCompose }) {
  const { user, mode, setMode, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const requireLogin = useRequireLogin();
  const topics = useTopics(true);
  const [prefs, save] = useRailPrefs();
  const [unread, setUnread] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(null); // 'topics' | 'profile'
  const [searching, setSearching] = useState(false); // phone search field
  const searchRef = useRef(null);
  const topicsSheet = useSheet(sheetOpen === 'topics');
  const profileSheet = useSheet(sheetOpen === 'profile');

  const onFeed = location.pathname === '/community';
  const query = onFeed ? params.get('q') || '' : '';
  const topic = onFeed && !query ? params.get('topic') : null;
  const audience = AUDIENCES.find((a) => a.key === prefs.audience);
  const guest = isGuestView(user, mode);
  const close = () => setSheetOpen(null);

  // Unread community alerts, for the bell and the bottom bar.
  useEffect(() => {
    if (!user) { setUnread(0); return undefined; }
    let live = true;
    getNotifications(user.is_host ? 'host' : 'guest')
      .then((res) => {
        if (live) setUnread((res.data?.notifications || []).filter((x) => typeof x.type === 'string' && x.type.startsWith('COMMUNITY') && !x.read_at).length);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [user, active]);

  // ⌘K / Ctrl-K focuses the search.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchRef.current?.focus(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const search = (q) => { setSearching(false); navigate(q ? `/community?q=${encodeURIComponent(q)}` : '/community'); };
  // The filter only means something on the feed, so choosing one elsewhere goes there.
  const setAudience = (key) => { save({ audience: key }); if (!onFeed) navigate('/community'); };
  const togglePin = (t) => save({ pins: prefs.pins.includes(t) ? prefs.pins.filter((x) => x !== t) : [...prefs.pins, t] });
  // Pages without their own composer (Alerts) still get a working "+".
  const compose = () => { if (onCompose) onCompose('post'); else if (requireLogin()) navigate('/community/new'); };
  const switchRole = () => { close(); setMode(guest ? 'hosting' : 'traveling'); navigate(guest ? '/dashboard' : '/user'); };

  const badge = unread > 9 ? '9+' : unread;
  const alertsLabel = unread ? `Alerts, ${unread} unread` : 'Alerts';
  const pinnedFirst = [...topics].sort((a, b) => prefs.pins.includes(b.tag) - prefs.pins.includes(a.tag));

  return (
    <>
      <header className="mt-sitenav sticky top-0 z-40 px-2.5 lg:px-4">
        {/* Desktop */}
        <div className="mx-auto hidden h-14 max-w-[1360px] items-center justify-between gap-4 rounded-b-xl border border-t-0 border-neutral-200 bg-white px-5 lg:flex">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Brand />
            <SearchForm initial={query} onSearch={search} inputRef={searchRef} />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <AudienceSwitch value={prefs.audience} onChange={setAudience} />
            {user ? (
              <>
                <Link to="/community/new" aria-label="Add post" title="Add post" className={`grid h-9 w-9 place-items-center rounded-sm bg-maroon text-white transition-colors hover:bg-maroon-dark hover:text-white ${ring}`}><Plus size={18} aria-hidden="true" /></Link>
                <TopicsMenu topics={topics} active={topic} />
                <Link to="/community/alerts" aria-label={alertsLabel} title="Alerts" aria-current={active === 'alerts' ? 'page' : undefined}
                  className={`relative grid h-9 w-9 place-items-center rounded-sm transition-colors ${ring} ${active === 'alerts' ? 'bg-blush text-maroon' : 'bg-cream text-ink hover:text-maroon'}`}>
                  <Bell size={17} aria-hidden="true" />
                  {unread > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-maroon px-1 text-[10px] font-bold text-white ring-2 ring-white">{badge}</span>}
                </Link>
                <DashboardAccount />
              </>
            ) : (
              <>
                <Link to={loginHref(location)} className={`flex h-9 items-center rounded-full bg-cream px-4 text-[13px] font-medium text-ink no-underline transition-colors hover:bg-blush hover:no-underline ${ring}`}>Sign in</Link>
                <Link to="/become-a-host" className={`flex h-9 items-center rounded-full bg-maroon px-4 text-[13px] font-medium text-white no-underline transition-colors hover:bg-maroon-dark hover:text-white hover:no-underline ${ring}`}>Join Circle</Link>
              </>
            )}
          </div>
        </div>

        {/* Phone */}
        <div className="rounded-b-xl border border-t-0 border-neutral-200 bg-white px-3 pt-[env(safe-area-inset-top,0px)] lg:hidden">
          <div className="flex h-[54px] items-center justify-between gap-2">
            {searching ? (
              <>
                <SearchForm initial={query} onSearch={search} autoFocus />
                <button type="button" aria-label="Close search" onClick={() => setSearching(false)} className={`grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-cream text-ink ${ring}`}><X size={17} aria-hidden="true" /></button>
              </>
            ) : (
              <>
                <Brand />
                <div className="flex items-center gap-1.5">
                  <button type="button" aria-label="Search the community" onClick={() => setSearching(true)} className={`grid h-10 w-10 place-items-center rounded-sm bg-cream text-ink ${ring}`}><Search size={17} aria-hidden="true" /></button>
                  <button type="button" aria-label={`Showing ${audience.label}. Filter and pin topics`} aria-haspopup="dialog" onClick={() => setSheetOpen('topics')}
                    className={`inline-flex h-10 items-center gap-1 rounded-full bg-blush px-3 text-[12.5px] font-medium text-maroon ${ring}`}>{audience.label}<ChevronDown size={13} aria-hidden="true" /></button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <nav aria-label="Community" className="mt-hide-while-typing fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
        <Link to="/community" aria-current={active === 'feed' && !topic ? 'page' : undefined} className={tab(active === 'feed' && !topic)}><House size={21} aria-hidden="true" />Feed</Link>
        <button type="button" aria-haspopup="dialog" onClick={() => setSheetOpen('topics')} className={tab(!!topic)}><LayoutGrid size={21} aria-hidden="true" />Topics</button>
        <div className="flex flex-1 justify-center">
          <button type="button" onClick={compose} aria-label="Add post" className="-mt-4 grid h-[52px] w-[52px] place-items-center rounded-full bg-maroon text-white shadow-md ring-4 ring-white transition-transform active:scale-[0.97] motion-reduce:transition-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-rose"><Plus size={24} strokeWidth={2.4} aria-hidden="true" /></button>
        </div>
        <Link to="/community/alerts" aria-label={alertsLabel} aria-current={active === 'alerts' ? 'page' : undefined} className={tab(active === 'alerts')}>
          <span className="relative">
            <Bell size={21} aria-hidden="true" />
            {unread > 0 && <span aria-hidden="true" className="absolute -right-2 -top-1 min-w-[16px] rounded-full bg-maroon px-1 text-center text-[10px] font-semibold leading-4 text-white">{badge}</span>}
          </span>
          Alerts
        </Link>
        <button type="button" aria-haspopup="dialog" onClick={() => setSheetOpen('profile')} className={tab(false)}><UserRound size={21} aria-hidden="true" />Profile</button>
      </nav>

      {topicsSheet.mounted && (
        <Sheet title="Filter & pin topics" sheet={topicsSheet} onClose={close}>
          <AudienceSwitch sheet value={prefs.audience} onChange={setAudience} />
          <div className="space-y-1">
            {topic && <Link to="/community" onClick={close} className={`${sheetRow} text-maroon hover:text-maroon`}>Reset to For you</Link>}
            {pinnedFirst.map((t) => {
              const pinned = prefs.pins.includes(t.tag);
              return (
                <div key={t.tag} className="flex items-center rounded-sm bg-white pr-1.5">
                  <Link to={`/community?topic=${encodeURIComponent(t.tag)}`} onClick={close} aria-current={t.tag === topic ? 'true' : undefined}
                    className={`flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 rounded-sm px-3 text-[14px] font-medium no-underline hover:no-underline ${ring} ${t.tag === topic ? 'text-maroon' : 'text-ink'}`}>
                    <span className="truncate">{t.name}</span>
                    {t.count > 0 && <span className="shrink-0 text-[12px] font-normal text-muted">{countLabel(t.count)}</span>}
                  </Link>
                  <button type="button" aria-pressed={pinned} aria-label={`Pin ${t.name}`} onClick={() => togglePin(t.tag)} className={`grid h-10 min-w-[60px] place-items-center rounded-full ${ring}`}>
                    <span className={`rounded-full px-2.5 py-1 text-[12px] font-medium ${pinned ? 'bg-blush text-maroon' : 'bg-cream text-muted'}`}>{pinned ? 'Pinned' : 'Pin'}</span>
                  </button>
                </div>
              );
            })}
          </div>
          {spaces.length > 0 && (
            <nav aria-label="Spaces" className="mt-4">
              <p className="mb-2 px-1 text-[12px] font-semibold text-muted">Spaces</p>
              <div className="flex flex-wrap gap-2">
                {spaces.map((s) => (
                  <Link key={s.key} to={`/community/s/${s.key}`} onClick={close} aria-current={active === s.key ? 'page' : undefined}
                    className={`inline-flex h-10 items-center rounded-full px-4 text-[13px] font-medium no-underline hover:no-underline ${ring} ${active === s.key ? 'bg-maroon text-white' : 'bg-white text-ink'}`}>{s.name}</Link>
                ))}
              </div>
            </nav>
          )}
        </Sheet>
      )}

      {profileSheet.mounted && (
        <Sheet title={user ? user.name || user.username || (guest ? 'Guest' : 'Host') : 'Account'} sheet={profileSheet} onClose={close}>
          {user ? (
            <div className="space-y-1.5">
              <Link to={guest ? '/user' : '/dashboard'} onClick={close} className={`${sheetRow} text-ink`}>{guest ? 'Open Guest Space' : 'Open Host Dashboard'}</Link>
              {isHost(user)
                ? <button type="button" onClick={switchRole} className={`${sheetRow} text-maroon`}>Switch to {guest ? 'Host' : 'Guest'}</button>
                : <Link to="/become-a-host" onClick={close} className={`${sheetRow} text-maroon`}>Become a Host</Link>}
              <button type="button" onClick={() => { close(); logout(); }} className={`${sheetRow} text-red-600`}>Sign Out</button>
            </div>
          ) : (
            <div className="space-y-2">
              <Link to={loginHref(location)} onClick={close} className="mt-btn mt-btn--block">Sign in</Link>
              <Link to="/become-a-host" onClick={close} className="mt-btn mt-btn--secondary mt-btn--block">Join Circle — Free</Link>
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
