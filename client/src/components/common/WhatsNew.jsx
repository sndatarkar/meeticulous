import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { SORTED_RELEASES } from '../../data/changelog';

// "What's new" in the dashboard sidebar footer: a pink dot until the newest
// release has been seen (opening this panel or visiting /changelog), and a
// small panel with its first three lines that links to the full page.
const SEEN_KEY = 'mt:changelog-seen';
const latest = SORTED_RELEASES[0];

const readSeen = () => { try { return localStorage.getItem(SEEN_KEY); } catch { return latest?.version; } };
const markSeen = () => { try { localStorage.setItem(SEEN_KEY, latest?.version || ''); } catch { /* private mode */ } };

const WhatsNew = ({ collapsed, ring = '', onOpenChange }) => {
  const [unread, setUnread] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  useEffect(() => { if (collapsed) setOpen(false); }, [collapsed]);

  useEffect(() => { setUnread(!!latest && readSeen() !== latest.version); }, []);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, [open]);

  if (!latest) return null;
  const dot = unread && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-pink ring-2 ring-white" aria-hidden="true" />;

  if (collapsed) {
    return (
      <a href="/changelog" target="_blank" rel="noreferrer" title={unread ? "What's new — unread" : "What's new"}
        className={`relative mx-auto grid h-7 w-7 place-items-center rounded-sm text-ink/35 transition hover:bg-blush hover:text-maroon ${ring}`}>
        <Sparkles className="h-3.5 w-3.5" strokeWidth={2.2} />{dot}
      </a>
    );
  }

  return (
    <div ref={box} className="relative">
      <button type="button" aria-expanded={open}
        onClick={() => { setOpen((o) => !o); markSeen(); setUnread(false); }}
        className={`relative flex w-full items-center gap-1.5 rounded-xs px-1.5 py-1 text-left text-[12px] font-semibold text-muted transition hover:bg-blush hover:text-maroon ${ring}`}>
        <Sparkles className="h-3 w-3 shrink-0" strokeWidth={2.4} />
        What&rsquo;s new
        <span className="ml-auto font-medium text-muted">v{latest.version}</span>
        {unread && <span className="h-2 w-2 rounded-full bg-pink" aria-label="unread" />}
      </button>
      {open && (
        <div role="dialog" aria-label="What's new"
          className="absolute bottom-full left-2 z-50 mb-2 w-[208px] origin-bottom-left rounded-md border border-neutral-200 bg-white p-2.5 mt-nav-overlay">
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-maroon">What&rsquo;s new · v{latest.version}</p>
              <p className="mt-0.5 truncate text-[12.5px] font-semibold leading-snug text-ink" title={latest.title}>{latest.title}</p>
            </div>
            <button type="button" aria-label="Close What's new" onClick={() => setOpen(false)} className={`grid !min-h-0 h-6 w-6 shrink-0 place-items-center rounded-full border border-neutral-200 text-muted hover:bg-blush hover:text-maroon ${ring}`}>×</button>
          </div>
          {/* Clipped so the panel stays short and leaves the last nav row (Settings) in view. */}
          <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-muted">{latest.points.slice(0, 2).join(' ')}</p>
          <a href={`/changelog/${latest.version}`} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}
            className={`mt-2 block w-full rounded-sm bg-blush py-1 text-center text-[12px] font-medium text-maroon hover:bg-pink-100 hover:no-underline ${ring}`}>
            See full release
          </a>
        </div>
      )}
    </div>
  );
};

export default WhatsNew;
