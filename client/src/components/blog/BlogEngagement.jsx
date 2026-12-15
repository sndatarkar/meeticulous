// Reactions + comments under a blog post. Both stay hidden until the API says they are
// open (v3.257 applied). Comments are public only after an admin approves them.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleQuestionMark, Flame, Frown, Heart, Lightbulb, Meh } from 'lucide-react';
import { getBlogComments, postBlogComment, setBlogReaction } from '../../services/api';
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

const EMPTY = { name: '', role: '', handle: '', body: '', website: '' };
const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const Field = ({ label, optional, textarea, ...input }) => {
  const Control = textarea ? 'textarea' : 'input';
  return (
    <label className="mt-field">
      <span className="mt-label">{label}{optional && <span className="text-muted"> (optional)</span>}</span>
      <span className={`mt-input ${textarea ? 'mt-input--textarea' : ''}`}><Control aria-label={label} {...input} /></span>
    </label>
  );
};

export const BlogComments = ({ slug, comments }) => {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState('');
  const bind = (k) => ({ name: k, value: form[k], onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })) });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await postBlogComment(slug, form);
      setSent(data.message);
      setForm(EMPTY);
    } catch (err) { toastError(err, 'Could not post your comment'); }
    finally { setBusy(false); }
  };

  return (
    <section aria-label="Comments" className="mt-9">
      <form onSubmit={submit} className="grid gap-4 rounded-xl border border-neutral-200 bg-white p-5 sm:p-6">
        <h2 className="font-display text-xl font-extrabold tracking-tight text-maroon">Leave a comment</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required maxLength={80} autoComplete="name" {...bind('name')} />
          <Field label="Role or profession" optional maxLength={80} {...bind('role')} />
        </div>
        <Field label="Meeticulous handle" optional maxLength={60} placeholder="asha-rao" autoCapitalize="none" spellCheck="false" {...bind('handle')} />
        <Field label="Comment" textarea required maxLength={2000} {...bind('body')} />
        {/* Bots fill every field; people never see this one. */}
        <div className="hidden"><input tabIndex={-1} autoComplete="off" aria-label="Leave empty" {...bind('website')} /></div>
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={busy} className="mt-btn">{busy ? 'Posting…' : 'Post comment'}</button>
          <p role="status" className="text-[13px] text-muted">{sent || 'We check every comment before it appears.'}</p>
        </div>
      </form>
      {comments.length > 0 && (
        <ul className="mt-6 space-y-3.5">
          {comments.map((c) => (
            <li key={c.id} className="rounded-lg border border-neutral-200 bg-white px-5 py-4">
              <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                <strong className="font-semibold text-ink">{c.name}</strong>
                {c.role && <span>· {c.role}</span>}
                {c.handle && (
                  <Link to={`/${c.handle}`} rel="ugc" className="inline-flex items-center rounded-full bg-blush px-2 py-0.5 text-xs font-semibold text-maroon">
                    {`meeticulous.com/${c.handle}`}
                  </Link>
                )}
                <time dateTime={c.created_at} className="ml-auto">{fmtDate(c.created_at)}</time>
              </div>
              <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
