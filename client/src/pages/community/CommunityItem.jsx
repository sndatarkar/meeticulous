import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, LogIn, Plus } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import ErrorPage from '../ErrorPage';
import { acceptAnswer, deleteComment, deleteItem, getComments, getItem, updateComment, updateItem } from '../../services/communityApi';
import { analytics, EVENTS } from '../../services/analytics';
import { useAuth } from '../../context/AuthContext';
import { SITE_URL } from '../../utils/seo';
import { communityBreadcrumbJsonLd, discussionForumPostingJsonLd, headlineOf, qaPageJsonLd } from '../../utils/communitySeo';
import ItemCard from '../../components/community/ItemCard';
import CommentList from '../../components/community/CommentList';
import useRequireLogin, { loginHref } from '../../components/community/useRequireLogin';
import CommentForm from '../../components/community/CommentForm';
import ReportDialog from '../../components/community/ReportDialog';
import MoreMenu from '../../components/community/MoreMenu';
import EditBox from '../../components/community/EditBox';
import { ConfirmDialog } from '../../components/community/Dialog';
import { errorCopy } from '../../components/community/communityErrors';
import useTermsGate from '../../components/community/useTermsGate';
import CommunityLayout, { ListStatus, TITLE_SUFFIX, flat } from './CommunityLayout';

function SpaceCard({ space, onCompose }) {
  return (
    <section className="mt-card mt-card--s" aria-labelledby="space-card-title">
      <span className="mt-card__kicker">Space</span>
      <h2 id="space-card-title" className="mt-card__title">{space.name}</h2>
      {space.description && <p className="mt-card__body">{space.description}</p>}
      {space.post_policy !== 'official' && (
        <button type="button" onClick={() => onCompose('thread')} className="mt-btn mt-btn--secondary mt-btn--s mt-btn--block">
          <Plus size={16} aria-hidden="true" />{space.key === 'help' ? 'Ask a question' : 'Start a thread'}
        </button>
      )}
    </section>
  );
}

export default function CommunityItem() {
  const { slug } = useParams();
  const { user } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  const requireLogin = useRequireLogin();
  // Author writes hit requireTerms too: route COMMUNITY_TERMS_REQUIRED (e.g. after a terms
  // version bump) through the same house-rules dialog instead of a generic toast.
  const [guard, termsDialog] = useTermsGate();
  const [s, setS] = useState({ loading: true, status: null });
  const [more, setMore] = useState(false);
  const [replyTo, setReplyTo] = useState(null); // comment whose thread has the reply box open
  const [postOpen, setPostOpen] = useState(false); // the post's own reply box is open
  const [tick, setTick] = useState(0);
  const [nestTick, setNestTick] = useState(0);
  const [newKey, setNewKey] = useState(null); // the reply that just landed, highlighted briefly
  // Unsent replies by comment id. Only one box is open inside the threads at a time, so
  // moving to another comment (or Escape) must not throw away what was typed.
  const drafts = useRef({});
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [reporting, setReporting] = useState(null);
  const [pendingScroll, setPendingScroll] = useState(null);

  const load = useCallback(() => {
    let live = true;
    setS({ loading: true, status: null });
    getItem(slug)
      .then((d) => live && setS({ loading: false, status: 200, item: d.item, space: d.space, comments: d.comments || [], cursor: d.next_comment_cursor }))
      .catch((e) => live && setS({ loading: false, status: e?.response?.status || 0 }));
    return () => { live = false; };
  }, [slug]);
  useEffect(load, [load]);

  const item = s.item;
  useEffect(() => {
    if (!item) return;
    if (item.url !== loc.pathname) navigate(item.url, { replace: true }); // wrong t/p prefix
    analytics.track(EVENTS.COMMUNITY_VIEWED, { space: item.space?.key || null, item: item.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const loadMore = async () => {
    setMore(true);
    try {
      const d = await getComments({ slug, cursor: s.cursor });
      setS((p) => ({ ...p, comments: [...p.comments, ...(d.comments || [])], cursor: d.next_cursor }));
    } catch {
      setS((p) => ({ ...p, cursor: null }));
    } finally {
      setMore(false);
    }
  };

  const repliesLocked = s.space?.reply_policy === 'hosts' && !!user && !user.is_host;
  const openReply = useRef(null); // replyTo as it is now, for a request that finishes later
  openReply.current = replyTo;
  const reply = (c) => {
    if (!requireLogin()) return;
    if (!c) { setTick((t) => t + 1); return; }
    if (repliesLocked) { toast('Only hosts can reply in this space.'); return; }
    setReplyTo(c.id);
    setNestTick((t) => t + 1);
  };
  const cancelReply = () => {
    const id = replyTo;
    setReplyTo(null);
    // The box takes focus with it when it goes; hand it back to the comment's Reply button.
    document.getElementById(`c-${id}`)?.querySelector('.mt-bare-mini[title="Reply"]')?.focus();
  };
  const compose = (kind = 'post') => {
    if (!requireLogin()) return;
    const sp = s.item?.space?.key || s.space?.key;
    const q = new URLSearchParams();
    if (kind && kind !== 'post') q.set('kind', kind);
    if (sp) q.set('space', sp);
    const qs = q.toString();
    navigate(`/community/new${qs ? `?${qs}` : ''}`);
  };
  const report = (target) => { if (requireLogin()) setReporting(target); };

  // A new reply is appended in place (no refetch) and scrolled to once it has rendered. One
  // posted inside a thread lands where its box was, so the page should barely move.
  const added = (comment) => {
    setS((p) => ({ ...p, comments: [...p.comments, comment], item: { ...p.item, comment_count: p.item.comment_count + 1 } }));
    if (comment.parent_id) {
      delete drafts.current[comment.parent_id];
      setReplyTo(null);
    }
    setNewKey(comment.id);
    setPendingScroll(comment);
  };
  useEffect(() => {
    if (!newKey) return undefined;
    const t = setTimeout(() => setNewKey(null), 1000);
    return () => clearTimeout(t);
  }, [newKey]);
  // A reply inside a thread didn't save: put its box back with the text and the reason. If
  // another box has been opened since, leave that one alone and keep the text for later.
  const replyFailed = (c, text, error) => {
    drafts.current[c.id] = { text, error };
    if (openReply.current && openReply.current !== c.id) {
      if (error) toast.error(`${error} Your reply to ${c.author?.display_name || 'that comment'} is kept: press Reply there to try again.`);
      return;
    }
    setReplyTo(c.id);
    setNestTick((t) => t + 1);
  };
  useEffect(() => {
    if (!pendingScroll) return;
    const el = document.getElementById(`c-${pendingScroll.id}`);
    el?.scrollIntoView?.({ block: pendingScroll.parent_id ? 'nearest' : 'center', behavior: 'smooth' });
    setPendingScroll(null);
  }, [pendingScroll]);

  const patchComment = (id, patch) => setS((p) => ({ ...p, comments: p.comments.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
  // Reconcile an optimistic reply with the server copy, or drop it (and its count) on failure.
  const settle = (tempId, real) => {
    if (real) {
      setS((p) => ({ ...p, comments: p.comments.map((c) => (c.id === tempId ? { ...c, ...real, pending: false, client_key: tempId } : c)) }));
    } else {
      setS((p) => ({ ...p, comments: p.comments.filter((c) => c.id !== tempId), item: { ...p.item, comment_count: Math.max(0, p.item.comment_count - 1) } }));
    }
  };
  const editComment = async (c, body) => {
    const prev = { body: c.body, edited_at: c.edited_at };
    patchComment(c.id, { body, edited_at: new Date().toISOString() }); // optimistic
    try {
      const { comment } = await guard(() => updateComment(c.id, { body }));
      patchComment(c.id, { body: comment.body, edited_at: comment.edited_at }); // reconcile
    } catch (e) {
      patchComment(c.id, prev); // roll back; EditBox surfaces the error / NOT_EDITABLE toast
      if (e?.cancelled) return; // user declined the terms dialog; nothing was saved
      throw e;
    }
  };
  const removeComment = async (c) => {
    const prev = { status: c.status, body: c.body };
    patchComment(c.id, { status: 'deleted', body: '' }); // optimistic
    try {
      await guard(() => deleteComment(c.id));
    } catch (e) {
      patchComment(c.id, prev); // roll back
      if (!e?.cancelled) toast.error(errorCopy(e, user));
    }
  };
  const markAnswer = async (c) => {
    const prev = item.accepted_comment_id;
    setS((p) => ({ ...p, item: { ...p.item, accepted_comment_id: c.id } })); // optimistic
    try {
      const d = await guard(() => acceptAnswer(item.id, c.id));
      setS((p) => ({ ...p, item: { ...p.item, accepted_comment_id: d.accepted_comment_id } })); // reconcile
    } catch (e) {
      setS((p) => ({ ...p, item: { ...p.item, accepted_comment_id: prev } })); // roll back
      if (!e?.cancelled) toast.error(errorCopy(e, user));
    }
  };
  const saveItem = async (v) => {
    try {
      const d = await guard(() => updateItem(item.id, v));
      setS((p) => ({ ...p, item: { ...p.item, ...d.item } }));
      setEditing(false);
    } catch (e) {
      if (e?.cancelled) { setEditing(false); return; } // declined terms; drop the edit
      throw e; // EditBox surfaces NOT_EDITABLE / other errors inline
    }
  };
  const removeItem = async () => {
    try {
      await guard(() => deleteItem(item.id));
      toast.success('Deleted');
      navigate('/community', { replace: true });
    } catch (e) {
      if (!e?.cancelled) toast.error(errorCopy(e, user));
      setConfirmDel(false);
    }
  };

  if (s.status === 404) return <ErrorPage code={404} />;

  if (s.status === 410) {
    return (
      <CommunityLayout active={null} onCompose={compose}>
        <Seo title={`This post was removed${TITLE_SUFFIX}`} description="This post is no longer available." robots="noindex,follow" />
        <div className="mt-card items-start">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-maroon">This post was removed.</h1>
          <p className="text-sm text-muted">It's no longer available. There's plenty more to read in the community.</p>
          <Link to="/community" className="mt-btn no-underline">Back to the community</Link>
        </div>
      </CommunityLayout>
    );
  }

  if (!item) {
    return <CommunityLayout active={null} onCompose={compose}><ListStatus list={{ ...s, items: [], reload: load }} /></CommunityLayout>;
  }

  const own = !!user && !!item.author?.id && item.author.id === user.id;
  const questionOwner = own && item.format === 'question';
  const itemMenu = (
    <MoreMenu
      label="More actions for this post"
      items={own
        ? [{ label: 'Edit', onSelect: () => setEditing(true) }, { label: 'Delete', onSelect: () => setConfirmDel(true) }]
        : [{ label: item.kind === 'thread' ? 'Report thread' : 'Report post', onSelect: () => report({ type: 'post', id: item.id }) },
          ...(item.author?.id ? [{ label: 'Report author', onSelect: () => report({ type: 'member', id: item.author.id }) }] : [])]}
    />
  );
  const label = item.title || flat(item.body).slice(0, 60);
  const space = s.space || item.space;
  return (
    <CommunityLayout active={item.space?.key || 'feed'} onCompose={compose} aside={s.space && <SpaceCard space={s.space} onCompose={compose} />}>
      <Seo
        title={`${label}${TITLE_SUFFIX}`}
        description={flat(item.body).slice(0, 155) || headlineOf(item)}
        canonical={`${SITE_URL}${item.url}`}
        robots={item.is_indexable ? 'index,follow' : 'noindex,follow'}
        image={item.media?.[0]?.url || ogCard('community-default')}
        ogType="article"
        jsonLd={[
          // Google: a Q&A page uses QAPage instead of (not alongside) DiscussionForumPosting.
          qaPageJsonLd(item, s.comments, SITE_URL) || discussionForumPostingJsonLd(item, s.comments, SITE_URL),
          communityBreadcrumbJsonLd(item, item.space, SITE_URL),
        ]}
      />

      {/* Phones get a back arrow to the parent (the space, else the feed), 44px tap target.
          No "Community > Space" text trail on post pages (founder 2026-12-20). */}
      <nav aria-label="Back" className="-my-2 flex items-center lg:hidden">
        <Link to={space ? `/community/s/${space.key}` : '/community'} aria-label={`Back to ${space ? space.name : 'Community'}`}
          className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink no-underline hover:bg-pink-100">
          <ChevronLeft size={20} aria-hidden="true" />
        </Link>
      </nav>

      {!item.title && <h1 className="sr-only">{headlineOf(item)}</h1>}
      {editing ? (
        <div className="mt-card gap-4 p-5 sm:p-6">
          <EditBox initial={item} max={item.kind === 'thread' ? 10000 : 1000} withTitle={item.kind === 'thread'} onSave={saveItem} onCancel={() => setEditing(false)} />
        </div>
      ) : (
        <ItemCard item={item} detail onReply={reply} replying={postOpen} actions={itemMenu} />
      )}

      {/* The composer sits directly under the post, where someone who has just finished
          reading already is. It answers the post only; replying to a comment opens a box inside
          that comment's thread (renderComposer below). */}
      {/* Locked post: the server withholds its replies and refuses new ones, so there is no reply
          box, count or list. A member who is logged out also lands here: give them the way in. */}
      {item.locked && (user ? <p className="mt-nudge">Replies are for members.</p> : (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-blush p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="text-sm text-ink">Already a member? Log in to read the full post and its replies.</p>
          <Link to={loginHref(loc)} className="mt-btn no-underline"><LogIn size={20} aria-hidden="true" />Log in</Link>
        </div>
      ))}
      {!item.locked && user && repliesLocked && (
        <p className="mt-nudge">Only hosts can reply in this space.</p>
      )}
      {!item.locked && user && !repliesLocked && (
        <CommentForm itemId={item.id} parent={null} focusTick={tick} guard={guard} onCreated={added} onSettle={settle} onOpenChange={setPostOpen} />
      )}

      {!item.locked && !user && (
        <div className="flex flex-col items-start gap-4 rounded-xl bg-blush p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="text-sm text-ink">Join the conversation. It takes a minute.</p>
          <Link to={loginHref(loc)} className="mt-btn no-underline"><LogIn size={20} aria-hidden="true" />Log in to reply</Link>
        </div>
      )}

      {/* A section label, not a second headline: in the post title's display style it
          competed with the title, and the global h2 size + margin left a ~50px hole above
          the first reply. */}
      {!item.locked && (
        <h2 className="mt-post__name mb-0 mt-3 text-[15px]">
          {item.comment_count} {item.comment_count === 1 ? 'reply' : 'replies'}
        </h2>
      )}
      {!item.locked && !s.comments.length && <p className="mt-post__meta py-4 text-center">No replies yet.</p>}
      <CommentList
        comments={s.comments}
        acceptedId={item.accepted_comment_id}
        viewerId={user?.id}
        canAccept={questionOwner}
        onReply={reply}
        onEdit={editComment}
        onDelete={removeComment}
        onReport={(c) => report({ type: 'comment', id: c.id })}
        onAccept={markAnswer}
        replyTargetId={replyTo}
        newKey={newKey}
        renderComposer={(c) => (
          <CommentForm
            key={c.id}
            itemId={item.id}
            parent={c}
            focusTick={nestTick}
            guard={guard}
            draft={drafts.current[c.id]}
            onDraft={(text) => { drafts.current[c.id] = { text }; }}
            onCreated={added}
            onSettle={settle}
            onFailed={replyFailed}
            onCancel={cancelReply}
          />
        )}
      />
      {s.cursor && (
        <button type="button" onClick={loadMore} disabled={more} className="mt-btn mt-btn--secondary mt-btn--s self-center">
          {more ? 'Loading…' : 'Show more replies'}
        </button>
      )}

      {termsDialog}
      {reporting && <ReportDialog target={reporting} onClose={() => setReporting(null)} />}
      {confirmDel && (
        <ConfirmDialog title="Delete this post?" text="It will disappear from the community. This can't be undone." onConfirm={removeItem} onClose={() => setConfirmDel(false)} />
      )}
    </CommunityLayout>
  );
}
