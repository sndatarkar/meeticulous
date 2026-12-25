// Reactions, and loading the comments (shown by BlogComments). Both stay hidden until
// the API says they are open (v3.257 applied).
import { useEffect, useRef, useState } from 'react';
import { getBlogComments, setBlogReaction } from '../../services/api';
import { toastError } from '../../utils/toastError';
import CommunityIcon from '../community/CommunityIcons';
import useClickFx from '../community/useClickFx';

// Loads once the reader is near the end, so a bounce (and the prerender) costs no request.
// `ready` is false until the element `ref` goes on has rendered.
export const useBlogComments = (slug, ready) => {
  const ref = useRef(null);
  const [state, setState] = useState({ open: false, comments: [], reactions: {} });
  useEffect(() => {
    let alive = true;
    setState({ open: false, comments: [], reactions: {} });
    if (!ready || !ref.current) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      getBlogComments(slug)
        .then(({ data }) => { if (alive) setState({ open: !!data.open, comments: data.comments || [], reactions: data.reactions || {} }); })
        .catch(() => { /* the article stands on its own without comments */ });
    }, { rootMargin: '600px 0px' });
    io.observe(ref.current);
    return () => { alive = false; io.disconnect(); };
  }, [slug, ready]);
  return { ref, ...state };
};

// `icon` names both the drawing and its click effect.
const REACTIONS = [
  { key: 'heart', label: 'Loved it', icon: 'like' },
  { key: 'fire', label: 'On fire', icon: 'fire' },
  { key: 'idea', label: 'Gave me an idea', icon: 'idea' },
  { key: 'okay', label: 'It was okay', icon: 'okay' },
  { key: 'question', label: 'Still have a question', icon: 'question' },
  { key: 'sad', label: 'Missed the mark', icon: 'sad' },
];
const VISITOR_KEY = 'mt_blog_visitor';
const pickKey = (slug) => `mt_blog_reaction:${slug}`;
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => {
  try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch { /* storage blocked */ }
};
// Random and per browser: it only stops one reader counting twice.
const visitorId = () => {
  const id = read(VISITOR_KEY) || crypto.randomUUID();
  write(VISITOR_KEY, id);
  return id;
};

const Reaction = ({ label, icon, active, count, onPick }) => {
  const { trigger, fx } = useClickFx(icon);
  return (
    <button type="button" className="mt-bare-action" title={label} aria-label={count > 0 ? `${label}, ${count}` : label}
      aria-pressed={active} data-active={active} onClick={() => { if (!active) trigger(); onPick(); }}>
      <CommunityIcon name={icon} active={active} size={28} fx={fx} />
      {/* Nobody yet = no number, not a "0". A new key replays the tick when the count changes. */}
      <span className="mt-reactions__count">{count > 0 && <span key={count} className="fx-count-tick">{count}</span>}</span>
    </button>
  );
};

export const BlogReactions = ({ slug, totals = {} }) => {
  const [picked, setPicked] = useState(() => read(pickKey(slug)));
  const saved = useRef(picked); // what the server last accepted
  const wanted = useRef(picked); // the reader's newest pick
  const sending = useRef(false);
  const [initial] = useState(picked); // the pick the loaded totals already include

  // One request at a time, always ending on the newest pick: two in flight could land in
  // the wrong order. A press during a save is never ignored, it goes out next.
  const pick = async (key) => {
    wanted.current = wanted.current === key ? null : key;
    setPicked(wanted.current);
    if (sending.current) return;
    sending.current = true;
    try {
      while (wanted.current !== saved.current) {
        const next = wanted.current;
        await setBlogReaction(slug, { reaction: next, visitor_id: visitorId() });
        saved.current = next;
        write(pickKey(slug), next);
      }
    } catch (e) {
      wanted.current = saved.current;
      setPicked(saved.current);
      toastError(e, 'Could not save your reaction');
    } finally { sending.current = false; }
  };
  // Totals can be a minute old, so the reader's own earlier pick may be missing: count it at least once.
  const countOf = (key) => {
    const others = Math.max(0, (totals[key] || 0) - (initial === key ? 1 : 0));
    return others + (picked === key ? 1 : 0);
  };
  return (
    <section aria-label="Reactions" className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 py-7">
      <div>
        <p className="mt-overline text-muted">Reactions</p>
        <h2 className="mt-1 font-display text-[23px] font-bold tracking-tight text-ink">How was this article?</h2>
      </div>
      <div className="mt-reactions">
        {REACTIONS.map(({ key, label, icon }) => (
          <Reaction key={key} label={label} icon={icon} active={picked === key} count={countOf(key)} onPick={() => pick(key)} />
        ))}
      </div>
    </section>
  );
};
