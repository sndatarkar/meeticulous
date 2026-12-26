// ─────────────────────────────────────────────────────────────────────────────
// DashboardLayoutV2 — the Host Lab shell, on the REAL dashboard.
//
// This is the flat/compact/chevron rail prototyped in pages/hostlab, adopted as
// the actual host dashboard layout behind the `dashboard_v2` flag (ships OFF).
// Unlike the lab it drives EVERYTHING off the live nav model and real pages:
//   · nav rows + sub-pages come from NAV_V2 + its helpers (ConsoleSidebar.jsx),
//     the same real `/dashboard/*` routes ConsoleSidebar serves — not mockData;
//   · topbar notifications, profile and the mobile tab bar are the real
//     components, with real auth and real API calls;
//   · `children` is the real routed page, wrapped unchanged.
//
// Groups: NAV_V2's flat sections are bucketed into Main / Business / Account to
// match the lab's IA. A section with one page is a straight link; a section with
// several expands its pages IN PLACE under a chevron. Collapsed, the rail is
// icon-only and the pages arrive in a hover flyout, so nothing becomes
// unreachable. navParity.test.jsx pins that every NAV route stays reachable.
//
// No command-palette search here: the lab's was mock-backed, and there is no
// /host/search endpoint yet. ponytail: add search when that endpoint lands.
// ─────────────────────────────────────────────────────────────────────────────
import UpgradeWallet from './UpgradeWallet';
import DashboardAccount from './DashboardAccount';
import useIsMobile from '../../hooks/useIsMobile';
import useDocumentMeta from '../../hooks/useDocumentMeta';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Home, CalendarDays, Users, MessagesSquare, Package, CalendarRange,
  CreditCard, TrendingUp, Settings, ChevronRight, PanelLeft, ChartColumn,
  LifeBuoy, Plus, CircleHelp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import useSupportUnread from '../../hooks/useSupportUnread';
import useFeatureFlags from '../../hooks/useFeatureFlags';
import { normalizePlan } from '../../utils/themeUtils';
import { cn } from '../dashboard/ui/cn';
import { PageTransition } from '../dashboard/ui/PageTransition';
import InstallPrompt from './InstallPrompt';
import {
  visibleSections, resolveActive, firstItemTo, isLocked, computeBadges, isLeafSection,
} from './ConsoleSidebar';
import { ProfileMenu } from './DashboardLayout';
import { GROUPS } from './dashboardV2Groups';
import KeptTabBar from './KeptTabBar';
import NotificationsDrawer from './NotificationsDrawer';
import useDashboardChrome from '../../hooks/useDashboardChrome';
import PullToRefresh from '../dashboard/ui/PullToRefresh';
import { RefreshProvider } from '../dashboard/ui/refreshContext';
import '../dashboard/ui/tokens.css';
import firstNameOf from '../../utils/firstName';
import WhatsNew from './WhatsNew';

const RAIL = 224;      // prototype Pro host rail
const RAIL_MIN = 60;   // compact icon-only rail
const RAIL_KEY = 'dashboard:rail';
const ring = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose';

// Monoline glyph per section id — the lab's flat look, keyed by the live NAV_V2
// section ids so adding a section just needs an entry here (falls back to Home).
const ICONS = {
  home: Home, bookings: CalendarDays, clients: Users, messages: MessagesSquare,
  catalog: Package, schedule: CalendarRange, money: CreditCard, grow: TrendingUp,
  intelligence: ChartColumn, community: MessagesSquare,
  settings: Settings,
};
const APP_ICON_FILES = {
  home: 'app-home.svg', bookings: 'app-bookings.svg', clients: 'app-clients.svg',
  catalog: 'app-catalog.svg', schedule: 'app-schedule.svg', intelligence: 'app-insights.svg',
  money: 'app-money.svg', grow: 'app-grow.svg', community: 'app-chat.svg', settings: 'app-settings.svg',
};

/** Collapse state, remembered per viewer. Storage can throw / be cleared, so it
 *  is never trusted and never required. */
const useRailState = () => {
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(RAIL_KEY) === '1'; } catch { return false; }
  });
  const toggle = () => setCollapsed((v) => {
    try { localStorage.setItem(RAIL_KEY, v ? '0' : '1'); } catch { /* not worth caring about */ }
    return !v;
  });
  return [collapsed, toggle];
};

const Icon = ({ id, className, strokeWidth = 2.2, icons = ICONS }) => {
  if (icons === ICONS && APP_ICON_FILES[id]) return <img src={`/nav/app/${APP_ICON_FILES[id]}`} alt="" aria-hidden="true" className={cn('h-[14px] w-[14px] shrink-0', className)} />;
  const El = icons[id] || Home;
  return <El className={className} strokeWidth={strokeWidth} />;
};

const Badge = ({ n, on }) => (
  <span className={cn('ml-auto grid min-h-[16px] min-w-[16px] place-items-center rounded-full px-1 text-[10px] font-bold leading-none', on ? 'bg-white text-maroon' : 'bg-rose text-white')}>
    {n > 99 ? '99+' : n}
  </span>
);

/** One section row. A multi-page section carries a chevron that expands it in
 *  place; the row itself still navigates to the section's first page, so the
 *  chevron is never the only way in. */
const NavRow = ({ section, plan, badges, activeTo, expanded, onToggle, onNavigate, collapsed, icons }) => {
  const landing = firstItemTo(section, plan);
  const multi = !isLeafSection(section);
  const attention = section.items.some((i) => (i.badgeKey ? badges[i.badgeKey] || 0 : 0) > 0);
  const sectionActive = section.items.some((i) => i.to === activeTo);

  if (collapsed) {
    return (
      <li className="group/row relative">
        <NavLink
          to={landing || '#'}
          onClick={onNavigate}
          title={section.label}
          className={cn('relative mx-auto grid h-9 w-9 place-items-center rounded-[10px] transition', ring,
            sectionActive ? 'bg-white text-maroon shadow-[var(--shadow-sm)]' : 'text-muted hover:bg-white/70 hover:text-ink')}
        >
          <Icon id={section.id} icons={icons} className="h-5 w-5" />
          {attention && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-rose" />}
        </NavLink>
        <div className="pointer-events-none absolute left-full top-0 z-50 hidden pl-1.5 group-hover/row:block group-focus-within/row:block">
          <div className="pointer-events-auto min-w-[150px] overflow-hidden rounded-sm border-2 border-neutral-200 bg-white py-1 dash-elev-3">
            <p className="px-2.5 py-1 text-[12px] font-bold text-ink">{section.label}</p>
            {multi && (
              <ul className="border-t-2 border-neutral-200 pt-1">
                {section.items.filter((pg) => !pg.railHidden).map((pg) => (
                  <li key={pg.to}>
                    <NavLink
                      to={isLocked(pg, plan) ? '#' : pg.to}
                      onClick={isLocked(pg, plan) ? (e) => e.preventDefault() : onNavigate}
                      className={cn('block px-2.5 py-1 text-[12px] transition', ring,
                        pg.to === activeTo ? 'bg-blush font-semibold text-maroon' : 'font-medium text-ink/55 hover:bg-cream hover:text-ink')}
                    >
                      {pg.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </li>
    );
  }

  return (
    <li>
      <div className="relative">
        <NavLink
          to={landing || '#'}
          onClick={multi && !icons ? (event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            onToggle(section.id);
          } : onNavigate}
          aria-expanded={multi && !icons ? expanded : undefined}
          className={cn('flex h-[33px] items-center gap-2 rounded-sm px-2 text-[12.5px] font-medium transition', ring,
            multi && 'pr-9',
            // Kept: the active row is a white pill with maroon text — never a solid
            // maroon block, which was the loudest thing on every page.
            sectionActive ? 'bg-white font-semibold text-maroon shadow-[var(--shadow-sm)]' : 'text-ink hover:bg-white/70')}
        >
          <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-xs border', sectionActive ? 'border-pink bg-blush' : 'border-pink-200 bg-pink-50')}>
            <Icon id={section.id} icons={icons} className="h-[14px] w-[14px]" />
          </span>
          <span className="flex-1 truncate">{section.label}</span>
          {/* isNew: a section being promoted (Community, 2026-11-26). Kept badge: 8px, a word. */}
          {section.isNew && <span className="shrink-0 rounded-xs bg-blush px-1.5 py-px text-[12px] font-semibold leading-4 text-maroon">New</span>}
          {attention && <span className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-rose" />}
        </NavLink>
        {multi && (
          <button
            type="button"
            onClick={() => onToggle(section.id)}
            aria-expanded={expanded}
            aria-label={`${expanded ? 'Collapse' : 'Expand'} ${section.label}`}
            className={cn('absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-[10px] text-faint transition hover:text-ink', ring)}
          >
            <ChevronRight className={cn('h-3.5 w-3.5 transition-transform', expanded ? '-rotate-90' : 'rotate-90')} strokeWidth={2} />
          </button>
        )}
      </div>

      {multi && expanded && (
        <ul className="mb-0.5 ml-7 flex flex-col">
          {section.items.filter((pg) => !pg.railHidden).map((pg) => {
            const locked = isLocked(pg, plan);
            const count = pg.badgeKey ? badges[pg.badgeKey] || 0 : 0;
            return (
              <li key={pg.to} className="group/sub relative">
                <NavLink
                  to={locked ? '#' : pg.to}
                  onClick={locked ? (e) => e.preventDefault() : onNavigate}
                  className={cn('flex h-6 items-center rounded-xs px-2 text-[12px] transition', ring,
                    pg.addTo && !locked && 'pr-8',
                    pg.to === activeTo ? 'font-semibold text-maroon' : 'text-muted hover:bg-white/70 hover:text-ink',
                    locked && 'cursor-default text-ink/30 hover:bg-transparent')}
                >
                  <span className="truncate">{pg.label}</span>
                  {locked && <span className="ml-auto rounded-[6px] bg-blush px-2 text-[12px] font-semibold text-maroon">Pro</span>}
                  {count > 0 && <Badge n={count} />}
                </NavLink>
                {/* Optional "add new" shortcut (e.g. Catalog types): shows on row hover or
                    focus, and always on touch, where nothing hovers. */}
                {pg.addTo && !locked && (
                  <NavLink to={pg.addTo} onClick={onNavigate} aria-label={pg.addLabel || `Add ${pg.label}`} title={pg.addLabel || `Add ${pg.label}`}
                    className={cn('absolute right-0.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-[8px] text-faint opacity-0 transition hover:bg-white hover:text-maroon focus-visible:opacity-100 group-hover/sub:opacity-100 [@media(hover:none)]:opacity-100', ring)}>
                    <Plus className="h-3.5 w-3.5" strokeWidth={2.6} />
                  </NavLink>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
};

const SidebarBody = ({ sections, plan, badges, activeTo, onNavigate, collapsed = false, groups = GROUPS, icons, host }) => {
  const location = useLocation();
  const active = resolveActive(location.pathname, sections);
  const [newsOpen, setNewsOpen] = useState(false);
  const [open, setOpen] = useState(() => active.sectionId || null);
  const [upgradeOpen, setUpgradeOpen] = useState(true);
  const openSection = open ? sections.find((section) => section.id === open) : null;
  const accordionOpen = !!openSection && !isLeafSection(openSection);
  useEffect(() => { if (active.sectionId) setOpen(active.sectionId); }, [active.sectionId]);

  const byId = (id) => sections.find((s) => s.id === id);

  return (
    <>
      <div className="dash-noscrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-2 py-1">
      <nav aria-label="Dashboard sections" className={cn('flex flex-1 flex-col gap-2', host && !accordionOpen && !collapsed && plan === 'free' && upgradeOpen && !newsOpen && 'host-wallet-nav')}>
        {groups.map((group, i) => {
          const rows = group.ids.map(byId).filter(Boolean);
          if (rows.length === 0) return null;
          return (
            <div key={group.label}>
              {collapsed
                ? i > 0 && <div className="mx-auto mb-1.5 h-px w-6 bg-neutral-200" />
                : <p className="mb-0 px-2 pb-1 text-[12px] font-medium text-muted">{group.label}</p>}
              <ul className="flex flex-col gap-px">
                {rows.map((section) => (
                  <NavRow
                    key={section.id}
                    section={section}
                    plan={plan}
                    badges={badges}
                    activeTo={activeTo}
                    collapsed={collapsed}
                    icons={icons}
                    expanded={open === section.id}
                    onToggle={(id) => setOpen((o) => (o === id ? null : id))}
                    onNavigate={onNavigate}
                  />
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      {host && plan === 'free' && !collapsed && !accordionOpen && upgradeOpen && !newsOpen && (
        <UpgradeWallet onNavigate={onNavigate} onDismiss={() => setUpgradeOpen(false)} />
      )}
      </div>

      <div className="shrink-0 border-t border-neutral-200 px-2 py-1.5">
        <WhatsNew collapsed={collapsed} ring={ring} onOpenChange={setNewsOpen} />
      </div>
    </>
  );
};

/* Topbar — help, notifications and the profile card (top-right corner, founder
 * pick). Desktop shows the card with your name; phones show just the avatar. */
const greetingFor = (h = new Date().getHours()) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening');

// Same 56px height as the rail header, so the logo, the greeting and the profile
// card sit on one line (founder pick, 2026-11-25).
const TopbarV2 = ({ user, plan, planStyle, initial, logout, onHome, home = '/dashboard', helpTo = '/dashboard/chat', showBell = true, accountMenu = null, railCollapsed, toggleRail }) => (
  <header className="sticky top-0 z-30 flex h-12 shrink-0 items-center gap-2 border-b border-neutral-200 bg-cream px-4 pt-[env(safe-area-inset-top,0px)] sm:px-6 lg:px-8">
    {/* The rail toggle sits in the topbar on both consoles, so it never covers the rail. */}
    <button type="button" aria-label={railCollapsed ? 'Expand navigation' : 'Collapse navigation'} onClick={toggleRail}
      className={cn('dash-v2 hidden h-8 w-8 !min-h-0 shrink-0 place-items-center rounded-sm bg-white text-muted transition-colors hover:text-maroon lg:grid', ring)}>
      <PanelLeft size={16} />
    </button>
    {/* Mobile: the logo still goes home; Today also has its own tab now (founder, 2026-11-25). */}
    <Link to={home} title="Meeticulous — Home" aria-label="Meeticulous — Home"
      className="group/home grid justify-items-center gap-1 rounded-[12px] p-1 transition active:scale-95 lg:hidden">
      <img src="/brand/meeticulous-icon.svg" alt="Meeticulous" className="h-8 w-8 object-contain" />
    </Link>
    {/* Today's heading lives in the topbar: "Good evening, Riya". Other pages keep
        their own page titles. */}
    {/* Phones: the greeting is a small line and the name gets its own, so the name —
        the personal part — is never what truncates (founder, 2026-11-27). Desktop keeps
        one line. */}
    {onHome && (
      <h1 className="mb-0 flex min-w-0 flex-col font-display font-extrabold tracking-[-0.03em] text-maroon lg:flex-row lg:items-baseline lg:gap-1.5 lg:text-[24px]">
        <span className="font-sans text-[12.5px] font-medium leading-tight tracking-normal text-muted lg:font-display lg:text-[24px] lg:font-extrabold lg:tracking-[-0.03em] lg:text-maroon">
          {greetingFor()}{user?.name ? ',' : ''}
        </span>
        {user?.name && <span className="truncate text-[19px] leading-tight lg:text-[24px]">{firstNameOf(user.name)}</span>}
      </h1>
    )}
    <div className="ml-auto flex shrink-0 items-center gap-2">
      {/* Kept: the lifebuoy opens the dashboard's Help hub (founder, 2026-11-26). */}
      <Link to={helpTo} title="Help" aria-label="Help"
        className={cn('grid h-10 w-10 place-items-center rounded-[12px] bg-white text-muted transition-colors hover:text-maroon', ring)}>
        <LifeBuoy className="h-[19px] w-[19px]" strokeWidth={1.8} />
      </Link>
      {showBell && <NotificationsDrawer />}
      {accountMenu || (<>
      <div className="hidden lg:block">
        <ProfileMenu user={user} plan={plan} planStyle={planStyle} initial={initial} logout={logout} identity
          triggerClassName="flex h-12 max-w-[260px] items-center gap-2.5 rounded-[14px] bg-white py-1.5 pl-1.5 pr-3 transition hover:bg-pink-100"
          chevronClassName="h-4 w-4 shrink-0 text-faint" />
      </div>
      <div className="lg:hidden"><ProfileMenu user={user} plan={plan} planStyle={planStyle} initial={initial} logout={logout} /></div>
      </>)}
    </div>
  </header>
);

/**
 * `config` (optional) re-points the shell at another console — the guest space
 * (/user/*) passes GUEST_SHELL from guestNav.js. Omitted, every value below is the
 * host dashboard's own, so the host renders exactly as before.
 *   { home, sections, groups, icons, helpTo, showBell, AccountMenu, tabBar }
 */
const DashboardLayoutV2 = ({ children, config = null }) => {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();

  const [railCollapsed, toggleRail] = useRailState();

  // The window scrolls in this shell (<main> is min-h, not a scroll container), so
  // reset the window on navigation, not <main>.
  useEffect(() => { window.scrollTo({ top: 0 }); }, [pathname]);
  useDashboardChrome();

  const plan = normalizePlan(user?.plan);
  const initial = (user?.name || user?.email || 'U').trim().charAt(0).toUpperCase();
  const { flags } = useFeatureFlags();
  // The v2 shell IS the redesigned grouping, so the rail always uses NAV_V2
  // regardless of the separate console_v2 flag (navFor keys off console_v2).
  // Forcing it here keeps Clients/Schedule/Grow — which only exist as their own
  // sections in NAV_V2 — on the rail even when console_v2 is off. navParity's
  // GROUPS-coverage test pins that every NAV_V2 section has a bucket.
  const sections = config?.sections || visibleSections({ user, plan, flags: { ...flags, console_v2: true } });
  const home = config?.home || '/dashboard';
  const chatUnread = useSupportUnread();
  const badges = { ...computeBadges(user), chatUnread };
  const { to: activeTo, sectionId } = resolveActive(pathname, sections);
  const phone = useIsMobile('(max-width: 1023px)');
  const hostMobile = phone && !config;
  const section = sections.find(s => s.id === sectionId);
  const page = section?.items.find(item => item.to === activeTo);
  const mobileTitle = pathname === '/dashboard/chat' ? 'Help' :
    pathname === '/dashboard/notifications' ? 'Notifications' : section?.label || 'Today';
  useDocumentMeta({ title: `${page?.label || mobileTitle} — Meeticulous` });

  return (
    <RefreshProvider>
      <div className="dash min-h-[100dvh] bg-cream">
        {/* index.css's unlayered `button{min-height:40px}` / input/select floors
            would bloat every compact control here, exactly as in the lab. Lifted
            only under .dash-v2; nothing here relies on the floor (controls are
            ≥24px, the WCAG 2.2 AA target min). */}
        <style>{`
          .dash-v2 button { min-height: 0; }
          .dash-v2 input, .dash-v2 select { min-height: 0; }
          @media (max-height: 716px) {
            .host-wallet-nav { gap: 3px; }
            .host-wallet-nav > div > ul { gap: 0; }
            .host-wallet-nav > div > p { padding-bottom: 0; line-height: 16px; }
            .host-wallet-nav + div { padding-top: 0; padding-bottom: 0; }
            .host-wallet-nav li > div > a { height: 27px; }
          }
        `}</style>

        {/* Desktop rail */}
        <aside
          className="dash-v2 group/rail fixed bottom-0 left-0 top-0 z-40 hidden flex-col border-r border-neutral-200 bg-neutral-100 transition-[width] duration-200 lg:flex"
          style={{ width: railCollapsed ? RAIL_MIN : RAIL }}
        >
          <div className={cn('flex h-12 shrink-0 items-center', railCollapsed ? 'justify-center px-0' : 'gap-2.5 px-4')}>
            <Link to={home} aria-label="Meeticulous — Home" className={cn('grid shrink-0 place-items-center rounded-xs', ring)}>
              <img src="/brand/meeticulous-icon.svg" alt="" aria-hidden="true" className="h-7 w-7 object-contain" />
            </Link>
            {!railCollapsed && <span className="flex-1 truncate font-display text-[17px] font-extrabold tracking-[-0.02em] text-maroon">Meeticulous</span>}
          </div>
          <SidebarBody host={!config} sections={sections} plan={plan} badges={badges} activeTo={activeTo} collapsed={railCollapsed} groups={config?.groups} icons={config?.icons} />
        </aside>


        {/* Content — offset by the fixed rail on lg+. */}
        <div className={cn('transition-[padding] duration-200', railCollapsed ? 'lg:pl-[60px]' : 'lg:pl-[224px]')}>
          {hostMobile ? (
            <header className="sticky top-0 z-30 flex shrink-0 items-center gap-2 bg-cream px-4 pb-[7px] pt-[calc(7px+env(safe-area-inset-top,0px))] lg:hidden">
              {pathname === home && <img src="/brand/meeticulous-icon.svg" alt="" width="26" height="26" />}
              <span className="mr-auto text-[17px] font-bold tracking-tight text-ink">{mobileTitle}</span>
              <NotificationsDrawer compact />
            </header>
          ) : !config ? (
            <header className="dash-v2 sticky top-0 z-30 flex h-12 items-center gap-2.5 border-b border-neutral-200 bg-cream px-4">
              <button type="button" aria-label={railCollapsed ? 'Expand navigation' : 'Collapse navigation'}
                onClick={toggleRail} className="grid h-8 w-8 place-items-center rounded-sm bg-white text-muted">
                <PanelLeft size={16} />
              </button>
              <span className="text-sm font-bold text-maroon">{section?.label || mobileTitle}</span>
              {page && !page.railHidden && !isLeafSection(section) && (
                <span className="truncate text-sm text-ink"><span className="mr-2 text-faint">/</span>{page.label}</span>
              )}
              <Link to="/dashboard/chat" aria-label="Help" className="ml-auto grid h-8 w-8 place-items-center rounded-sm bg-white text-muted"><CircleHelp size={16} /></Link>
              <NotificationsDrawer />
              <DashboardAccount guest={false} signOutTo="/" />
            </header>
          ) : (
          <TopbarV2 user={user} plan={plan} initial={initial} logout={logout} onHome={pathname === home} home={home}
            helpTo={config?.helpTo} showBell={config?.showBell ?? true} accountMenu={config?.AccountMenu ? <config.AccountMenu /> : null} railCollapsed={railCollapsed} toggleRail={toggleRail} />
          )}
          <div className="min-h-[calc(100dvh-48px)]">
            {/* No scrollerRef: the window scrolls here. Passing <main> made scrollTop read 0
                on every drag, so scrolling back UP on a phone was hijacked into a refresh. */}
            <PullToRefresh>
              {/* Bottom room = the tab bar plus the home-indicator inset, so the last row
                  scrolls fully clear of the fixed bar on notched phones too. */}
              <div className="mx-auto w-full max-w-[1240px] px-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-2 sm:px-6 lg:mx-0 lg:px-8 lg:pb-12 lg:pt-4">
                {/* No shell KYC strip (founder call, 2026-11-26): the verify ask lives in
                    Today's setup checklist + the bell, and inside Money's balance. A strip
                    on every page said it twice. */}
                <PageTransition>{children}</PageTransition>
              </div>
            </PullToRefresh>
          </div>
        </div>

        <KeptTabBar config={config?.tabBar} hostMobile={hostMobile} />
        {!pathname.startsWith('/dashboard/product/') && <InstallPrompt />}
      </div>
    </RefreshProvider>
  );
};

export default DashboardLayoutV2;
