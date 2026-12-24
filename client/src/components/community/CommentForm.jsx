import { useEffect, useId, useRef, useState } from 'react';
import { CircleAlert, CornerDownRight } from 'lucide-react';
import { createComment } from '../../services/communityApi';
import { analytics, EVENTS } from '../../services/analytics';
import { useAuth } from '../../context/AuthContext';
import { useFeature } from '../../context/FeatureContext';
import { Avatar } from './AuthorChip';
import useMentionSuggest from './useMentionSuggest';
import { errCode, errorCopy, fmtCount } from './communityErrors';

const MAX = 2000; // mirrors LIMITS.COMMENT in server/services/community/text.js
// The counter is noise until it can tell you something: show it only in the last stretch
// before the cap (or once you are over it).
const COUNTER_FROM = MAX - 200;

const runWrite = (write) => write();

// Reply box. `parent` = the comment being answered (null = the post itself): that box opens
// inside the comment's own thread, so there can be two of these on the page. `focusTick`
// bumps each time a Reply button is pressed so the box scrolls into view and takes focus.
// `onCreated(comment)` receives the saved comment so the page can append it without a refetch.
//
// At rest this is one pill. The label, hint, counter and Reply button only appear once you
// mean to write — five pieces of chrome in front of an empty box asked people to read the
// form before they had anything to say.
//
// A box inside a thread unmounts as soon as its reply is handed over, while the request is
// still running. So the page owns what has to outlive it: `guard` (the house-rules dialog),
// `draft` {text, error} with `onDraft(text)`, and `onFailed(parent, text, error)`, which
// brings the box back with what was typed.
export default function CommentForm({ itemId, parent, focusTick = 0, guard = runWrite, draft, onDraft, onCreated, onSettle, onFailed, onCancel, onOpenChange }) {
  const { user } = useAuth();
  const v2 = useFeature('community_v2');
  const uid = useId();
  const [body, setBody] = useState(draft?.text || '');
  const [err, setErr] = useState(draft?.error || '');
  const [busy, setBusy] = useState(false);
  const [banned, setBanned] = useState(false);
  const [open, setOpen] = useState(!!parent);
  const box = useRef(null);
  const root = useRef(null);
  const mention = useMentionSuggest({ value: body, setValue: setBody, inputRef: box });
  // The @mention list gets the keys first: Escape closes it before it closes the box.
  const onKeyDown = (e) => {
    if (v2) mention.onKeyDown(e);
    if (e.defaultPrevented) return;
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit(e);
    else if (e.key === 'Escape' && parent) { e.preventDefault(); onCancel?.(); }
  };
  const bodyProps = v2
    ? { onChange: mention.onChange, ...mention.aria }
    : { onChange: (e) => setBody(e.target.value) };

  useEffect(() => {
    if (!focusTick) return;
    setOpen(true);
    root.current?.scrollIntoView?.({ block: parent ? 'nearest' : 'center', behavior: 'smooth' });
    box.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTick]);

  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { onDraft?.(body); }, [body]);

  const over = body.length > MAX;
  const ready = body.trim() && !over && !busy && !banned;
  const who = parent?.author?.profile_url ? `@${parent.author.profile_url.replace(/^\//, '')}` : parent?.author?.display_name;
  // Keep the box open while there is a draft, an error or a reply target to lose.
  const collapse = () => { if (!body.trim() && !err && !parent) setOpen(false); };

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setErr('');
    const text = body.trim();
    // Optimistic: drop the reply in now, reconcile with the server copy, roll back on failure.
    const tempId = `temp-${Date.now()}`;
    const temp = {
      id: tempId,
      body: text,
      author: {
        id: user?.id,
        display_name: user?.name || 'You',
        avatar_url: user?.profile_image || null,
        role: user?.role || 'host',
        badge: null,
        profile_url: user?.username && !user.page_closed ? `/${user.username}` : null,
      },
      created_at: new Date().toISOString(),
      like_count: 0,
      viewer: { liked: false },
      parent_id: parent?.id || null,
      pending: true,
    };
    onCreated(temp);
    setBody('');
    if (!parent) setOpen(false);
    setBusy(true);
    try {
      const { comment } = await guard(() => createComment(itemId, { body: text, ...(parent && { parent_id: parent.id }) }));
      analytics.track(EVENTS.COMMUNITY_REPLY_CREATED, { item: itemId });
      onSettle?.(tempId, comment);
    } catch (e2) {
      onSettle?.(tempId, null);
      const message = e2?.cancelled ? '' : errorCopy(e2, user);
      if (parent) onFailed?.(parent, text, message);
      setBody(text); // restore the draft (covers terms-gate cancel too)
      setOpen(true);
      if (errCode(e2) === 'COMMUNITY_BANNED') setBanned(true);
      setErr(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form ref={root} onSubmit={submit} className={`mt-composer-inline ${open ? 'mt-composer-inline--open' : ''}`}>
      <Avatar author={{ display_name: user?.name, avatar_url: user?.profile_image, role: user?.role }} size={parent ? 's' : 'm'} />
      {/* focusout on the wrapper, not the textarea: blurring straight onto the Reply button
          would otherwise unmount it before the click landed. */}
      <div
        className={`min-w-0 flex-1 ${err ? 'mt-field--error' : ''}`}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) collapse(); }}
      >
        {parent && (
          <div className="mt-field-foot mb-2">
            <span className="mt-post__meta inline-flex items-center gap-2"><CornerDownRight size={14} aria-hidden="true" />Replying to {who}</span>
            <button type="button" onClick={onCancel} className="mt-btn mt-btn--ghost mt-btn--s">Cancel</button>
          </div>
        )}
        <div className="mt-composer-inline__box">
          <label className="sr-only" htmlFor={`${uid}-body`}>Your reply</label>
          {/* One word everywhere: the box, the button and the count all say "reply". */}
          <textarea
            ref={box}
            id={`${uid}-body`}
            rows={open ? 3 : 1}
            value={body}
            placeholder="Write a reply…"
            aria-describedby={err ? `${uid}-err` : undefined}
            onFocus={() => setOpen(true)}
            onKeyDown={onKeyDown}
            {...bodyProps}
          />
          {v2 && mention.list}
          {open && (
            <div className="mt-composer-inline__tools">
              {(body.length >= COUNTER_FROM || over) && (
                <span aria-live="polite" className={`mt-counter ${over ? 'mt-counter--over' : ''}`}>{fmtCount(body.length)} / {fmtCount(MAX)}</span>
              )}
              <button type="submit" className={`mt-btn mt-btn--s ${body.length >= COUNTER_FROM || over ? '' : 'ml-auto'}`} disabled={!ready}>Reply</button>
            </div>
          )}
        </div>
        {open && (
          <div className="mt-field-foot mt-2">
            {err
              ? <span id={`${uid}-err`} role="alert" className="mt-hint mt-hint-row"><CircleAlert size={16} aria-hidden="true" />{err}</span>
              : <span className="mt-hint">Be kind. No phone numbers or emails.</span>}
          </div>
        )}
      </div>
    </form>
  );
}
