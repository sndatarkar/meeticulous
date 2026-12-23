import { useState } from 'react';
import { CornerDownRight, Minus, Plus } from 'lucide-react';
import { relTime } from '../../utils/relTime';
import AuthorChip, { Avatar } from './AuthorChip';
import IdentityBadge from './IdentityBadge';
import LikeButton from './LikeButton';
import CommentCount from './CommentCount';
import CommunityIcon from './CommunityIcons';
import LinkifiedText from './LinkifiedText';
import { TOMBSTONE } from './ItemCard';
import MoreMenu from './MoreMenu';
import EditBox from './EditBox';
import { ConfirmDialog } from './Dialog';

const GONE_NOTE = { deleted: 'This reply was deleted by its author', removed: 'Removed by a moderator' };

// How deep we indent before flattening. Past this, replies render at the last indent
// level with a "Replying to X" breadcrumb instead — so a long back-and-forth can't push
// content off a phone screen. 3 levels reads as a thread without overflowing.
const MAX_DEPTH = 3;

// Nested reply tree. Replies carry parent_id (flat from the API); we group them into a
// tree and indent children under their parent, oldest first, with the accepted answer's
// whole subtree pinned to the top. A tombstone (deleted/removed) is kept ONLY when it has
// a visible descendant, so the child's thread context still reads; a childless tombstone
// is dropped (its row would exceed the visible comment_count in the heading). `onReply(comment)`
// opens the reply form (`renderComposer(comment)`) inside that comment's thread, `replyTargetId`
// being the comment it is open under; logged-out visitors are sent to log in first. Own replies get
// Edit / Delete (confirmed) in a More menu; others get Report. The question author
// (`canAccept`) can mark one reply as the answer. `newKey` = the row that was just posted, which
// fades in from blush. All handlers are optional.
export default function CommentList({ comments, acceptedId, viewerId, canAccept, onReply, onEdit, onDelete, onReport, onAccept, replyTargetId, renderComposer, newKey }) {
  const [collapsed, setCollapsed] = useState({});
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);

  const byId = new Map(comments.map((c) => [c.id, c]));
  // Children grouped by parent, preserving input order (oldest first). A reply whose parent
  // isn't in this page (deep pagination) is treated as a root so it never disappears.
  const kids = new Map();
  const roots = [];
  for (const c of comments) {
    const hasParent = c.parent_id && byId.has(c.parent_id);
    if (hasParent) (kids.get(c.parent_id) || kids.set(c.parent_id, []).get(c.parent_id)).push(c);
    else roots.push(c);
  }
  const childrenOf = (id) => kids.get(id) || [];

  // A node renders if it's visible, or it's a tombstone with at least one renderable
  // descendant (recursive — a tombstone under a tombstone still shows if a live reply
  // hangs below). Memoised across the render so the check isn't recomputed per node.
  const renderableCache = new Map();
  const isRenderable = (c) => {
    if (renderableCache.has(c.id)) return renderableCache.get(c.id);
    let ok;
    if (!TOMBSTONE[c.status]) ok = true;
    else ok = childrenOf(c.id).some(isRenderable);
    renderableCache.set(c.id, ok);
    return ok;
  };

  // Live replies anywhere below a comment: what "Show N replies" promises.
  const countBelow = (id) => childrenOf(id).reduce((n, k) => n + (TOMBSTONE[k.status] ? 0 : 1) + countBelow(k.id), 0);
  const toggle = (id) => setCollapsed((m) => ({ ...m, [id]: !m[id] }));
  // A saved reply keeps the key of the row it was typed as, so it isn't rebuilt mid-fade.
  const keyOf = (c) => c.client_key || c.id;

  const accepted = acceptedId ? comments.find((c) => c.id === acceptedId && !TOMBSTONE[c.status]) : null;

  const actionsRow = (c) => (!c.pending && (
    <div className="mt-comment__actions">
      <LikeButton targetType="comment" id={c.id} liked={c.viewer?.liked} count={c.like_count} compact />
      <CommentCount
        compact
        active={replyTargetId === c.id}
        label={`Reply to ${c.author?.display_name || 'this comment'}`}
        onClick={() => { setCollapsed((m) => ({ ...m, [c.id]: false })); onReply?.(c); }}
      />
      {canAccept && c !== accepted && !TOMBSTONE[c.status] && (
        <button type="button" onClick={() => onAccept?.(c)} className="mt-bare-mini">Mark as answer</button>
      )}
      <span className="ml-auto">
        <MoreMenu
          label="More actions for this reply"
          items={c.author?.id && c.author.id === viewerId
            ? [{ label: 'Edit', onSelect: () => setEditing(c.id) }, { label: 'Delete', onSelect: () => setDeleting(c) }]
            : [{ label: 'Report reply', onSelect: () => onReport?.(c) }]}
        />
      </span>
    </div>
  ));

  // Render one comment and (recursively) its renderable children. `depth` drives the indent;
  // `flattened` is true once we pass MAX_DEPTH — then we stop indenting and show the breadcrumb
  // so lineage is still clear. Tombstones render as a slim placeholder but still nest children.
  const renderNode = (c, depth, flattened) => {
    const children = childrenOf(c.id).filter(isRenderable);
    const parent = c.parent_id && byId.get(c.parent_id);
    const isAccepted = c === accepted;

    const composer = replyTargetId === c.id && !TOMBSTONE[c.status] ? renderComposer?.(c) : null;
    const isCollapsed = !!collapsed[c.id] && !composer;
    const below = children.length ? countBelow(c.id) : 0;
    const replies = `${below} ${below === 1 ? 'reply' : 'replies'}`;

    // The column under the avatar: the rail down to the replies, which is also the button
    // that folds them away. With only a reply box below there is nothing to fold.
    const rail = (author) => (
      <div className="mt-comment__rail">
        {/* Nested replies take the small avatar: the step down reads as depth without
            spending another 8px of indent on a phone. */}
        <Avatar author={author} size={depth ? 's' : 'm'} />
        {children.length > 0 && (
          <button
            type="button"
            className="mt-thread-toggle"
            aria-expanded={!isCollapsed}
            aria-label={isCollapsed ? `Expand thread, ${replies}` : `Collapse thread, ${replies}`}
            onClick={() => toggle(c.id)}
          >
            <span className="mt-thread-node">
              {isCollapsed ? <Plus size={12} aria-hidden="true" /> : <Minus size={12} aria-hidden="true" />}
            </span>
          </button>
        )}
        {!children.length && composer && <span className="mt-thread-line" aria-hidden="true" />}
      </div>
    );
    const showReplies = isCollapsed && (
      <button type="button" onClick={() => toggle(c.id)} className="mt-bare-mini self-start" data-active="true">
        <Plus size={14} aria-hidden="true" />Show {replies}
      </button>
    );

    const node = TOMBSTONE[c.status] ? (
      <div id={`c-${c.id}`} className="mt-comment mt-comment--gone">
        {rail(null)}
        <div className="mt-comment__main">
          <span className="mt-post__name text-muted">{TOMBSTONE[c.status]}</span>
          <span className="mt-post__meta">{GONE_NOTE[c.status]} · {relTime(c.created_at)}</span>
          {showReplies}
        </div>
      </div>
    ) : (
      <div id={`c-${c.id}`} className={`mt-comment ${isAccepted ? 'mt-comment--accepted' : ''} ${newKey && newKey === keyOf(c) ? 'mt-reply-new' : ''}`}>
        {rail(c.author)}
        <div className="mt-comment__main">
          {/* Match the avatar height (32px nested / 40px root) so the author name row is
              always vertically centered next to the photo at every reply depth. */}
          <div className={`flex items-center ${depth ? 'min-h-8' : 'min-h-10'}`}>
            <AuthorChip
              author={c.author}
              avatar={false}
              meta={`${relTime(c.created_at)}${c.edited_at ? ' · edited' : ''}`}
              badge={<IdentityBadge author={c.author} />}
            />
          </div>
          {/* Breadcrumb only when the reply was flattened (indent no longer shows its parent)
              and the parent is a real, visible comment. Nested replies skip it — the indent is the cue. */}
          {flattened && parent && !TOMBSTONE[parent.status] && (
            <span className="mt-post__meta inline-flex items-center gap-2">
              <CornerDownRight size={14} aria-hidden="true" />
              Replying to <a href={`#c-${parent.id}`} className="font-medium text-maroon no-underline">{parent.author?.display_name}</a>
            </span>
          )}
          {isAccepted && (
            <span className="mt-badge mt-badge--s mt-badge--success self-start"><CommunityIcon name="solved" active size={16} />Accepted answer</span>
          )}
          {editing === c.id ? (
            <EditBox initial={{ body: c.body }} max={2000} onCancel={() => setEditing(null)} onSave={async (v) => { await onEdit(c, v.body); setEditing(null); }} />
          ) : (
            <p className="mt-post__body"><LinkifiedText text={c.body} /></p>
          )}
          {/* A still-saving reply has a temp id the server would 400 on, so hide every action. */}
          {actionsRow(c)}
          {showReplies}
        </div>
      </div>
    );

    // Indent the child list along the rail — unless we've hit the cap, then render the
    // children at this same level (flattened) so the thread can't run off a narrow screen.
    const childFlattened = flattened || depth + 1 > MAX_DEPTH;
    const shown = isCollapsed ? [] : children;
    return (
      <li key={keyOf(c)} className="list-none">
        {depth > 0 && !flattened && <span className="mt-child-elbow" aria-hidden="true" />}
        <div className={`mt-thread ${depth ? 'mt-thread--nested' : ''} ${isAccepted ? 'mt-thread--accepted' : ''}`}>
          {node}
          {(shown.length > 0 || composer) && (
            <ol className={`mt-thread-kids ${childFlattened ? 'mt-thread-kids--flat' : ''}`}>
              {shown.map((k) => renderNode(k, depth + 1, childFlattened))}
              {composer && (
                <li key="composer">
                  {!childFlattened && <span className="mt-child-elbow mt-child-elbow--active" aria-hidden="true" />}
                  <div className="mt-nest-composer">{composer}</div>
                </li>
              )}
            </ol>
          )}
        </div>
      </li>
    );
  };

  // Accepted subtree first (pinned to top, pulled out of its natural spot so it isn't
  // rendered twice); then the remaining roots, oldest first.
  const topRoots = accepted
    ? [accepted, ...roots.filter((c) => c.id !== accepted.id)]
    : roots;
  const visibleRoots = topRoots.filter(isRenderable);
  // When the accepted answer is a nested reply, skip it wherever it appears as a descendant
  // (it's shown pinned at top instead). Done by filtering it out of childrenOf results above
  // would be cleaner, but it's always a root in practice; guard anyway:
  const skipId = accepted && !roots.includes(accepted) ? accepted.id : null;
  const renderRoot = (c) => (skipId && c.id === skipId ? null : renderNode(c, 0, false));

  return (
    <>
      <ol className="list-none p-0">
        {visibleRoots.map(renderRoot)}
      </ol>
      {deleting && (
        <ConfirmDialog
          title="Delete this reply?"
          text="It will be replaced by a note that the reply was deleted. This can't be undone."
          busy={busy}
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            setBusy(true);
            try { await onDelete(deleting); } finally { setBusy(false); setDeleting(null); }
          }}
        />
      )}
    </>
  );
}
