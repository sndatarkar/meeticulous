import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CircleHelp, Copy, LayoutGrid, LogOut, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { SORTED_RELEASES } from '../../data/changelog';
import { getPlanBorderLabel } from '../../utils/themeUtils';
import DashboardAvatar from './DashboardAvatar';

const ring = 'focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-rose';

function Glyph({ id, size = 19 }) {
  if (id === 'help') return <CircleHelp size={size} />;
  if (id === 'more') return <LayoutGrid size={size} />;
  const name = { intelligence: 'insights', community: 'chat', messages: 'chat' }[id] || id;
  return <img alt="" width={size} height={size} src={`/nav/app/app-${name}.svg`} />;
}

export default function MobileHostNav({ plan, user, setMode, logout, tabs, items, activeId, attention, onTab, onPick }) {
  const dialog = useRef(null);
  const { pathname } = useLocation();
  const url = user?.username && `meeticulous.com/${user.username}`;
  const close = () => dialog.current?.close();
  useEffect(close, [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText('https://' + url);
      close();
      toast.success('Public link copied');
    } catch { toast.error('Could not copy link'); }
  };
  return <>
    <nav aria-label="Primary" className="mt-hide-while-typing fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-neutral-200 bg-white pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] lg:hidden">
      {[...tabs, { id: 'more', label: 'More' }].map(item => {
        const more = item.id === 'more';
        const active = more ? items.some(i => i.id === activeId) : item.id === activeId;
        return <button key={item.id} type="button" aria-current={active ? 'page' : undefined}
          aria-haspopup={more ? 'dialog' : undefined}
          onClick={() => more ? dialog.current.showModal() : onTab(item)}
          className={`relative flex min-h-[44px] flex-col items-center gap-0.5 rounded-sm py-1 text-[12px] text-muted aria-[current=page]:text-maroon ${ring}`}>
          <span className="text-maroon"><Glyph id={item.id} /></span>
          {item.label}
          {(more ? items.some(attention) : attention(item)) && <span className="absolute top-1 ml-6 h-1.5 w-1.5 rounded-full bg-maroon" />}
        </button>;
      })}
    </nav>
    <dialog ref={dialog} aria-label="More" onClick={e => { if (e.target === e.currentTarget) close(); }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[92dvh] w-full max-w-none overscroll-contain rounded-t-xl border-0 bg-cream p-0 text-ink shadow-2xl backdrop:bg-ink/40">
      <div className="dash-v2 p-4 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
        <button type="button" aria-label="Close More" onClick={close} className={`mx-auto -mt-3 grid h-10 w-20 place-items-center rounded-full ${ring}`}><span className="h-1 w-9 rounded-full bg-neutral-300" /></button>
        <div className="mb-3 rounded-md bg-white p-3">
          <div className="flex items-center gap-2">
            <DashboardAvatar user={user} className="h-10 w-10 rounded-sm" />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-1"><Link to="/dashboard/profile" onClick={close} className={`flex h-10 items-center truncate rounded-xs text-[14px] font-bold text-ink ${ring}`}>{user?.name || user?.username || 'Host'}</Link>
                {plan === 'free' ? (
                  <Link to="/dashboard/upgrade" aria-label="Free plan, upgrade to Pro" className={`grid h-10 shrink-0 place-items-center rounded-full ${ring}`}><span className="rounded-full bg-marigold/35 px-1.5 text-[12px] font-semibold text-ink">Free</span></Link>
                ) : (
                  <span className="shrink-0 rounded-full bg-marigold/35 px-1.5 py-px text-[12px] font-semibold text-ink">{getPlanBorderLabel(plan)}</span>
                )}
              </div>
              <div className="truncate text-[12px] text-muted">{url}</div>
            </div>
            <Link to="/user" onClick={() => setMode('traveling')} className={`flex h-10 shrink-0 items-center rounded-full bg-cream px-3 text-[12px] font-medium text-maroon no-underline ${ring}`}>Switch to Guest</Link>
          </div>
          {url && <div className="mt-2.5 flex items-center rounded-sm border border-pink-200 bg-pink-50 text-maroon">
            <Link className={`flex h-10 flex-1 items-center rounded-sm pl-3 text-[13px] ${ring}`} to={'/' + user.username}>View public page</Link>
            <button type="button" aria-label="Copy public link" onClick={copy} className={`grid h-10 w-11 place-items-center border-l border-pink-200 ${ring}`}><Copy size={13} /></button>
          </div>}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {items.map(item => <button type="button" key={item.id} onClick={() => { close(); onPick(item); }}
            aria-current={item.id === activeId ? 'page' : undefined}
            className={`flex min-h-[44px] items-center gap-2 rounded-sm bg-white p-2 text-[13px] aria-[current=page]:text-maroon ${ring}`}>
            <span className="grid h-7 w-7 place-items-center rounded-lg border border-pink-200 bg-pink-50 text-maroon"><Glyph id={item.id} size={15} /></span>
            {item.label}
          </button>)}
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-neutral-200 px-1 pt-2.5">
          <Link to="/changelog" className={`flex h-10 items-center gap-1.5 rounded-xs text-[12px] text-muted ${ring}`}><Sparkles size={13} />What’s new · v{SORTED_RELEASES[0]?.version}</Link>
          <button type="button" onClick={() => { close(); logout({ to: '/' }); }} className={`flex h-10 items-center gap-1.5 rounded-xs px-2 text-[13px] text-red-600 ${ring}`}><LogOut size={13} />Sign Out</button>
        </div>
      </div>
    </dialog>
  </>;
}
