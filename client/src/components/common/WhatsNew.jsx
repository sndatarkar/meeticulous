import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { SORTED_RELEASES } from '../../data/changelog';

// "What's new" in the dashboard sidebar footer: a pink dot until the newest
// release has been seen (opening this panel or visiting /changelog), and a
// small panel with its first three lines that links to the full page.
const SEEN_KEY = 'mt:changelog-seen';
const latest = SORTED_RELEASES[0];

const readSeen = () => { try { return localStorage.getItem(SEEN_KEY); } catch { return latest?.version; } };
const markSeen = () => { try { localStorage.setItem(SEEN_KEY, latest?.version || ''); } catch { /* private mode */ } };

const WhatsNew = ({ collapsed, ring = '' }) => {
  const [unread, setUnread] = useState(false);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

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
        className={`relative flex w-full items-center gap-1.5 rounded-xs px-1.5 py-1 text-left text-[11px] font-semibold text-ink/50 transition hover:bg-blush hover:text-maroon ${ring}`}>
        <Sparkles className="h-3 w-3 shrink-0" strokeWidth={2.4} />
        What&rsquo;s new
        <span className="ml-auto font-medium text-ink/40">v{latest.version}</span>
        {unread && <span className="h-2 w-2 rounded-full bg-pink" aria-label="unread" />}
      </button>
      {open && (
        <div role="dialog" aria-label="What's new"
          className="absolute bottom-full left-0 z-50 mb-2 w-72 origin-bottom-left rounded-lg bg-white p-4 shadow-lg ring-2 ring-blush">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-maroon">
            v{latest.version}{latest.name ? ` · ${latest.name}` : ''} · {latest.date}
          </p>
          <p className="mt-1 font-display text-base font-extrabold tracking-[-0.02em] text-ink">{latest.title}</p>
          <ul className="mt-2 space-y-1.5 text-[13px] leading-snug text-ink/80">
            {latest.points.slice(0, 3).map((p) => <li key={p}>{p}</li>)}
          </ul>
          <a href={`/changelog/${latest.version}`} target="_blank" rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1 text-[13px] font-semibold text-maroon hover:underline">
            Read the full release <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.2} />
          </a>
        </div>
      )}
    </div>
  );
};

export default WhatsNew;
