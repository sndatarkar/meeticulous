// Reactions, and loading the comments (shown by BlogComments). Both stay hidden until
// the API says they are open (v3.257 applied).
import { useEffect, useRef, useState } from 'react';
import { CircleQuestionMark, Flame, Frown, Heart, Lightbulb, Meh } from 'lucide-react';
import { getBlogComments, setBlogReaction } from '../../services/api';
import { toastError } from '../../utils/toastError';

// Loads once the reader is near the end, so a bounce (and the prerender) costs no request.
// `ready` is false until the element `ref` goes on has rendered.
export const useBlogComments = (slug, ready) => {
  const ref = useRef(null);
  const [state, setState] = useState({ open: false, comments: [] });
  useEffect(() => {
    let alive = true;
    setState({ open: false, comments: [] });
    if (!ready || !ref.current) return undefined;
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      getBlogComments(slug)
        .then(({ data }) => { if (alive) setState({ open: !!data.open, comments: data.comments || [] }); })
        .catch(() => { /* the article stands on its own without comments */ });
    }, { rootMargin: '600px 0px' });
    io.observe(ref.current);
    return () => { alive = false; io.disconnect(); };
  }, [slug, ready]);
  return { ref, ...state };
};

const REACTIONS = [
  { key: 'heart', label: 'Loved it', Icon: Heart },
  { key: 'fire', label: 'On fire', Icon: Flame },
  { key: 'idea', label: 'Gave me an idea', Icon: Lightbulb },
  { key: 'okay', label: 'It was okay', Icon: Meh },
  { key: 'question', label: 'Still have a question', Icon: CircleQuestionMark },
  { key: 'sad', label: 'Missed the mark', Icon: Frown },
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

export const BlogReactions = ({ slug }) => {
  const [picked, setPicked] = useState(() => read(pickKey(slug)));
  const [saving, setSaving] = useState(false);
  const pick = async (key) => {
    if (saving) return;
    const before = picked;
    const next = picked === key ? null : key;
    setPicked(next);
    setSaving(true);
    try {
      await setBlogReaction(slug, { reaction: next, visitor_id: visitorId() });
      write(pickKey(slug), next);
    } catch (e) {
      setPicked(before);
      toastError(e, 'Could not save your reaction');
    } finally { setSaving(false); }
  };
  return (
    <section aria-label="Reactions" className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 py-7">
      <div>
        <p className="mt-overline text-muted">Reactions</p>
        <h2 className="mt-1 font-display text-[23px] font-bold tracking-tight text-ink">How was this article?</h2>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {REACTIONS.map(({ key, label, Icon }) => (
          <button key={key} type="button" aria-label={label} title={label} aria-pressed={picked === key} onClick={() => pick(key)}
            className={`grid h-11 w-11 place-items-center rounded-full border transition-[color,background-color,transform] duration-150 active:scale-95 ${
              picked === key ? 'border-rose bg-blush text-maroon' : 'border-transparent text-muted hover:bg-blush hover:text-maroon'}`}>
            <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
};
