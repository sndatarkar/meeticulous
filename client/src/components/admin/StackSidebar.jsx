// client/src/components/admin/StackSidebar.jsx
// The 3-level stacked admin sidebar — ONE column, push/pop, no second lane.
// Reads the NAV tree only (never hardcodes a link). Clicking an AREA or MODULE
// replaces the list in place and adds a `‹ back` affordance; a LEAF navigates.
// The open depth is derived from the URL on every route change, so deep links,
// refresh and the browser Back button all land at the right level.
//
// Every row carries an icon. On desktop the column folds to a 72px icon rail
// (`collapsed`); names then show on hover and stay in the accessible name.
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import Ic from './Ic';
import { IC } from './adminNav';
import { itemActive, rollupBadge, formatBadge, resolveChain } from './navHelpers';

// key → node index for every branch (areas + modules) in the visible tree.
const indexBranches = (nav) => {
  const map = {};
  const walk = (nodes) => (nodes || []).forEach(n => {
    if (n.children) { if (n.key) map[n.key] = n; walk(n.children); }
  });
  walk(nav);
  return map;
};

const DANGER = 'var(--adm-danger)';

// One row: a branch (button that pushes) or a leaf (Link that navigates).
const NavRow = ({ node, area, pathname, counts, onNavigate, onOpen, collapsed }) => {
  const isBranch = !!node.children;
  const active = !isBranch && itemActive(pathname, node);
  const count = rollupBadge(node, counts);
  const cls = `relative w-full flex items-center gap-2.5 rounded-lg ${collapsed ? 'justify-center px-0 h-10' : 'px-2.5 py-2'} text-left text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--mt-rose)]/40 ${active ? 'font-semibold' : 'text-white/80 hover:text-white hover:bg-white/[0.06]'}`;

  const icon = node.icon
    ? <Ic d={IC[node.icon]} size={16} strokeWidth={active ? 2.1 : 1.75}
        style={active ? { color: 'var(--pink-400)' } : undefined}
        className={active ? '' : 'text-white/50'} />
    : <span className="w-[14px] flex-shrink-0" aria-hidden="true" />; // L3 leaf: keep indent, drop glyph

  const inner = collapsed ? (
    <>
      {icon}
      <span className="sr-only">{node.label}{count > 0 ? `, ${count} waiting` : ''}</span>
      {count > 0 && <span className="absolute right-2.5 top-2 w-[7px] h-[7px] rounded-full" style={{ background: DANGER }} />}
    </>
  ) : (
    <>
      {icon}
      <span className="flex-1 truncate">{node.label}</span>
      {isBranch ? (
        <>
          {count > 0 && <span className="w-[7px] h-[7px] rounded-full flex-shrink-0" style={{ background: DANGER }} />}
          <Ic d={IC.chevR} size={15} className="text-white/40 flex-shrink-0" />
        </>
      ) : count > 0 && (
        <span className="min-w-5 h-5 px-1.5 flex items-center justify-center rounded-full bg-red-600 text-[12px] leading-none font-bold text-white flex-shrink-0">
          {formatBadge(count)}
        </span>
      )}
    </>
  );

  if (isBranch) return <button type="button" title={collapsed ? node.label : undefined} onClick={() => onOpen(node.key)} className={cls}>{inner}</button>;
  return (
    <Link to={node.to} title={collapsed ? node.label : undefined} onClick={onNavigate} aria-current={active ? 'page' : undefined}
      className={cls} style={active ? { background: 'rgba(255,159,176,0.14)', color: 'var(--pink-200)' } : undefined}>
      {inner}
    </Link>
  );
};

// One panel = the current level's header + its rows (with optional group labels).
const Panel = ({ node, area, isRoot, pathname, counts, onNavigate, onOpen, onBack, collapsed }) => {
  let lastGroup = null;
  return (
    <div className="adm-stack-panel absolute inset-0 flex flex-col overflow-y-auto" style={{ scrollbarWidth: 'thin' }}>
      <div className={`h-11 flex items-center gap-1.5 px-1.5 flex-shrink-0 sticky top-0 z-[1] bg-[var(--maroon-900)] ${collapsed ? 'justify-center' : ''}`}>
        {isRoot ? !collapsed && (
          <span className="px-2 text-[12px] font-bold text-white/50 select-none">Meeticulous Admin</span>
        ) : (
          <>
            <button type="button" onClick={onBack} aria-label="Back" title={collapsed ? `Back from ${node.label}` : undefined}
              className="w-[30px] h-[30px] rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors">
              <Ic d={IC.chevL} size={17} strokeWidth={2.1} />
            </button>
            {!collapsed && <span className="text-[13px] font-bold text-white truncate">{node.label}</span>}
          </>
        )}
      </div>
      <nav className="px-2 pb-4 flex flex-col gap-0.5">
        {(node.children || []).map(child => {
          const grp = child.group && child.group !== lastGroup ? child.group : null;
          if (child.group) lastGroup = child.group;
          return (
            <div key={child.key || child.to} style={{ display: 'contents' }}>
              {grp && !collapsed && <p className="px-2.5 pt-3.5 pb-1 text-[12px] font-bold text-white/50 select-none">{grp}</p>}
              <NavRow node={child} area={area} pathname={pathname} counts={counts} onNavigate={onNavigate} onOpen={onOpen} collapsed={collapsed} />
            </div>
          );
        })}
      </nav>
    </div>
  );
};

const STYLE = `
@keyframes admStackIn { from { opacity:0; transform:translateX(10px) } to { opacity:1; transform:none } }
.adm-stack-panel { animation: admStackIn .22s cubic-bezier(.4,0,.2,1) }
@media (prefers-reduced-motion: reduce) { .adm-stack-panel { animation: none } }
`;

const StackSidebar = ({ nav, pathname, counts, onNavigate, onOpenPalette, onLogout, variant = 'desktop', collapsed = false, onToggle }) => {
  const branches = useMemo(() => indexBranches(nav), [nav]);
  const chainKeys = useMemo(() => resolveChain(pathname, nav).chain.map(n => n.key), [pathname, nav]);
  const [openKeys, setOpenKeys] = useState(chainKeys);

  // Snap the open depth to the active route's chain on every navigation, so a deep
  // link or refresh opens at the right level and leaf clicks stay on their panel.
  useEffect(() => { setOpenKeys(chainKeys); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = (key) => setOpenKeys(k => [...k, key]);
  const back = () => setOpenKeys(k => k.slice(0, -1));

  const isRoot = openKeys.length === 0;
  const node = isRoot ? { children: nav } : (branches[openKeys[openKeys.length - 1]] || { children: nav });
  const area = isRoot ? {} : (branches[openKeys[0]] || {});

  const panels = (
    <div className="relative flex-1 overflow-hidden">
      <Panel key={isRoot ? '__root' : openKeys.join('/')}
        node={node} area={area} isRoot={isRoot || node === undefined}
        pathname={pathname} counts={counts} onNavigate={onNavigate} onOpen={open} onBack={back} collapsed={collapsed} />
    </div>
  );

  if (variant === 'drawer') {
    return (
      <div className="flex-1 flex flex-col min-h-0">
        <style>{STYLE}</style>
        {panels}
      </div>
    );
  }

  return (
    <aside className={`hidden lg:flex flex-col ${collapsed ? 'w-[72px]' : 'w-[272px]'} flex-shrink-0 fixed inset-y-0 left-0 z-30 bg-[var(--maroon-900)] border-r border-white/10`}>
      <style>{STYLE}</style>
      <div className={`h-[60px] flex items-center gap-2.5 flex-shrink-0 border-b border-white/10 ${collapsed ? 'justify-center' : 'px-4'}`}>
        <Link to="/super-dashboard" title="Meeticulous Admin" className="flex-shrink-0">
          {/* Official camera+calendar icon, reversed for the maroon rail. Never redraw. */}
          <img src="/brand/ds/01-logo/icon/mt-icon-color-reversed.svg" alt="" width="28" height="28" className="w-7 h-7" />
        </Link>
        {!collapsed && <span className="text-white font-bold text-[13px]">Meeticulous</span>}
        {!collapsed && <span className="ml-auto text-[12px] font-bold text-[var(--pink-200)] bg-white/[0.08] px-2 py-0.5 rounded-full">Admin</span>}
      </div>
      <button type="button" onClick={onOpenPalette} aria-label="Search" title={collapsed ? 'Search' : undefined}
        className={`mx-3 mt-2.5 mb-1.5 h-[34px] rounded-lg border border-white/10 flex items-center gap-2 px-2.5 ${collapsed ? 'justify-center' : ''} text-white/50 hover:text-white hover:border-white/20 transition-colors text-[12.5px]`}>
        <Ic d={IC.search} size={13} />{!collapsed && <><span>Search…</span>
        <span className="ml-auto text-[12px] font-mono border border-white/10 rounded px-1">⌘K</span></>}
      </button>
      {panels}
      <div className="border-t border-white/10 flex-shrink-0 p-2 space-y-0.5">
        <Link to="/dashboard" title={collapsed ? 'Host Dashboard' : undefined} className="flex items-center gap-2.5 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors text-[12.5px] px-2.5 py-2">
          <Ic d={IC.external} size={14} className={collapsed ? 'mx-auto' : ''} /><span className={collapsed ? 'sr-only' : ''}>Host Dashboard</span>
        </Link>
        <button type="button" onClick={onLogout} title={collapsed ? 'Sign out' : undefined}
          className="w-full flex items-center gap-2.5 rounded-lg text-white/60 hover:text-[var(--pink-400)] hover:bg-white/[0.06] transition-colors text-[12.5px] px-2.5 py-2">
          <Ic d={IC.logout} size={14} className={collapsed ? 'mx-auto' : ''} /><span className={collapsed ? 'sr-only' : ''}>Sign out</span>
        </button>
        {onToggle && (
          <button type="button" onClick={onToggle} aria-expanded={!collapsed} title={collapsed ? 'Open menu' : undefined}
            className="w-full flex items-center gap-2.5 rounded-lg text-white/60 hover:text-white hover:bg-white/[0.06] transition-colors text-[12.5px] px-2.5 py-2">
            <Ic d={collapsed ? IC.chevR : IC.chevL} size={14} className={collapsed ? 'mx-auto' : ''} /><span className={collapsed ? 'sr-only' : ''}>{collapsed ? 'Open menu' : 'Collapse menu'}</span>
          </button>
        )}
      </div>
    </aside>
  );
};

export default StackSidebar;
