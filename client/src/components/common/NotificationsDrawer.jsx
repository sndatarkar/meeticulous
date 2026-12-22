// Notifications drawer (Kept, founder pick 2026-11-25; restyled as option A
// "grouped by day" 2026-12-11): the bell opens a right-side
// drawer with "Needs your attention" first — the action queue that used to sit on
// Today — then the latest updates and a "See all" link to /dashboard/notifications.
// On phones (2026-11-26) the bell opens that full-screen list instead. Reachable
// from every page; Today keeps one slim line that opens it.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, ChevronRight, X } from 'lucide-react';
import useHostNotifications from '../../hooks/useHostNotifications';
import useIsMobile from '../../hooks/useIsMobile';
import { cn } from '../dashboard/ui/cn';
import { Drawer } from '../dashboard/ui/v2';
import { OPEN_NOTIFICATIONS_EVENT } from '../../utils/attentionQueue';
import {
  AttentionList, SectionTitle, UpdateGroups, UpdatesEmpty, UpdatesError, UpdatesSkeleton, groupByDay,
} from './NotificationParts';

export function NotificationSheet({ onClose, notifs, status, onRetry, onOpen, items, go }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    dialog.focus();
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <dialog ref={ref} aria-label="Notifications" onCancel={onClose}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overscroll-contain rounded-t-xl border-0 bg-white p-0 text-ink shadow-2xl outline-none backdrop:bg-ink/40">
      <div className="p-4 pb-[calc(24px+env(safe-area-inset-bottom,0px))]">
        <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-neutral-300" />
        <div className="mb-3 flex items-center justify-between">
          <span className="text-[14px] font-bold">Notifications</span>
          <button type="button" aria-label="Close notifications" onClick={onClose}
            className="grid h-7 w-7 !min-h-0 place-items-center rounded-full bg-cream text-muted"><X size={14} /></button>
        </div>
        <div className="space-y-2">
          {notifs.map(n => (
            <button key={n.id} type="button" onClick={() => onOpen(n)}
              className="block w-full rounded-sm p-3 text-left !text-[12px] leading-4 odd:bg-pink-50 even:bg-cream">
              <span className="block">{n.title}</span>
              {n.body && <span className="mt-0.5 block text-muted">{n.body}</span>}
            </button>
          ))}
          {!notifs.length && (status === 'loading' ? <UpdatesSkeleton /> :
            status === 'error' ? <UpdatesError onRetry={onRetry} /> :
              !items.length && <UpdatesEmpty />)}
          {!!items.length && <AttentionList items={items} onGo={go} />}
          {(notifs.length > 2 || items.length > 0) && (
            <button type="button" className="w-full text-xs text-maroon" onClick={() => go('/dashboard/notifications')}>See all notifications</button>
          )}
        </div>
      </div>
    </dialog>
  );
}

export default function NotificationsDrawer({ compact = false }) {
  const navigate = useNavigate();
  // Kept (2026-11-26): on a phone the bell opens the full-screen list; the drawer
  // is the desktop surface, with a "See all" link to that same list.
  const phone = useIsMobile('(max-width: 1023px)');
  const [open, setOpen] = useState(false);
  const { notifs, unread, status, items, badge, blink, markSeen, loadNotifs, reload, markRead, markAll } = useHostNotifications();

  useEffect(() => { if (open) reload(); }, [open, reload]);
  useEffect(() => {
    const onOpen = () => (phone && !compact ? navigate('/dashboard/notifications') : setOpen(true));
    window.addEventListener(OPEN_NOTIFICATIONS_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_NOTIFICATIONS_EVENT, onOpen);
  }, [phone, compact, navigate]);

  const go = (to) => { setOpen(false); navigate(to); };
  const onBell = () => (phone && !compact ? navigate('/dashboard/notifications') : setOpen(true));

  // Blinker: pulses while something is waiting that the host hasn't looked at;
  // opening the drawer (or the full list) marks it seen. See useHostNotifications.
  useEffect(() => { if (open) markSeen(); }, [open, markSeen]);

  return (
    <>
      <button type="button" onClick={onBell}
        aria-label={`Notifications${badge ? `, ${badge} waiting` : ''}`} aria-haspopup={phone && !compact ? undefined : 'dialog'} aria-expanded={phone && !compact ? undefined : open}
        className={cn("relative grid place-items-center bg-white text-muted transition-colors hover:text-maroon focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose", compact ? "h-9 w-9 rounded-full shadow-sm" : "h-10 w-10 rounded-sm")}>
        <Bell className={cn('h-[19px] w-[19px]', blink && 'text-maroon')} strokeWidth={1.8} />
        {blink && (
          // Soft pulse behind the badge; off under reduced motion (the badge stays).
          <span aria-hidden="true" className="absolute -right-1 -top-1 h-5 w-5 animate-ping rounded-[8px] bg-maroon/60 motion-reduce:hidden" />
        )}
        {badge > 0 && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-[20px] place-items-center rounded-[8px] bg-maroon px-1 text-[11px] font-semibold tabular-nums text-white ring-2 ring-cream">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </button>

      {compact ? open && (
        <NotificationSheet onClose={() => setOpen(false)} notifs={notifs} items={items} status={status}
          onRetry={loadNotifs} go={go} onOpen={n => { markRead(n); if (n.link) go(n.link); }} />
      ) : <Drawer open={open} onClose={() => setOpen(false)} title="Notifications"
        subtitle={items.length ? `${items.length} need${items.length > 1 ? '' : 's'} your attention` : 'All clear'} width="sm:w-[440px]">
        <div className="flex flex-col gap-6">
          {/* Option A: no "all clear" card when nothing waits; the subtitle says it. */}
          {items.length > 0 && (
            <section aria-labelledby="attention">
              <SectionTitle id="attention">Needs your attention</SectionTitle>
              <AttentionList items={items} onGo={go} />
            </section>
          )}

          <section aria-labelledby="updates">
            <SectionTitle id="updates" action={unread > 0 && (
              <button type="button" onClick={markAll}
                className="rounded-[8px] px-2 py-1 text-[13px] font-semibold text-maroon transition hover:bg-pink-100">
                Mark all read
              </button>
            )}>Updates</SectionTitle>
            {status === 'loading' && notifs.length === 0 ? <UpdatesSkeleton />
              : status === 'error' && notifs.length === 0 ? <UpdatesError onRetry={loadNotifs} />
                : notifs.length === 0 ? <UpdatesEmpty />
                  : (
                    <UpdateGroups className="-mx-2" groups={groupByDay(notifs.slice(0, 8))}
                      onOpen={(x) => { markRead(x); if (x.link) go(x.link); }} />
                  )}
            <Link to="/dashboard/notifications" onClick={() => setOpen(false)}
              className="mt-2 flex min-h-[44px] items-center justify-between rounded-[12px] px-2 text-[14px] font-semibold text-maroon transition-colors hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
              See all notifications <ChevronRight className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </section>
        </div>
      </Drawer>}
    </>
  );
}
