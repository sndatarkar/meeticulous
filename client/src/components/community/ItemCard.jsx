import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Lightbulb, Lock, Megaphone, MessagesSquare, Pin, X,
} from 'lucide-react';
import { relTime } from '../../utils/relTime';
import AuthorChip from './AuthorChip';
import IdentityBadge from './IdentityBadge';
import LikeButton from './LikeButton';
import BookmarkButton from './BookmarkButton';
import ShareButton from './ShareButton';
import CommentCount from './CommentCount';
import LinkifiedText, { extractFirstUrl } from './LinkifiedText';
import PostMenu from './PostMenu';
import {
  CREATIVE_MAX_CHARS, CREATIVE_THEMES, CreativeTextCard, LinkPreviewCard, PollCard,
  SensitivePostCover, ServiceEmbedCard, SlotDropCard, detectContentWarning,
} from './PostEmbeds';

// Feed cards show the first BODY_PREVIEW chars, then an inline "see more" link. Inline so
// the truncation costs no extra row — a link on its own line is a whole band of dead height.
const BODY_PREVIEW = 256;

const SPACE_ICONS = { updates: Megaphone, help: CircleHelp, ideas: Lightbulb, 'host-corner': Briefcase, general: MessagesSquare };
export function SpaceIcon({ spaceKey, size = 20 }) {
  const Icon = SPACE_ICONS[spaceKey] || MessagesSquare;
  return <Icon size={size} aria-hidden="true" />;
}

export const TOMBSTONE = { deleted: '[deleted]', removed: '[removed]' };

// A thread body often opens by repeating its own title ("hey there i'm new" / "hey
// there i'm new.... Please help"), which printed the same sentence twice in a row.
// Drop the repeat under the title; the stored post is untouched. Pure, tested.
export const bodyAfterTitle = (title, body) => {
  const t = String(title || '').trim();
  const b = String(body || '');
  if (!t || !b.toLowerCase().startsWith(t.toLowerCase())) return b;
  const rest = b.slice(t.length).replace(/^[\s.,;:!?…-]+/, '');
  return rest || b;
};

function PhotoLightbox({ photos, index, onClose, onIndex }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && photos.length > 1) onIndex((index + 1) % photos.length);
      else if (e.key === 'ArrowLeft' && photos.length > 1) onIndex((index - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, photos.length, onClose, onIndex]);

  const cur = photos[index];
  if (!cur) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo ${index + 1} of ${photos.length}`}
      onClick={onClose}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/90 p-4"
    >
      {/* Top counter + Close button */}
      <div className="pointer-events-none fixed inset-x-0 top-0 flex items-center justify-between px-5 py-4">
        <span className="pointer-events-auto rounded-full bg-white/15 px-3 py-1 text-[12.5px] font-semibold text-white tabular-nums">
          {index + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lightbox"
          className="pointer-events-auto grid h-10 w-10 place-items-center rounded-xl bg-white/15 text-white transition-colors hover:bg-white/25"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      {photos.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={(e) => { e.stopPropagation(); onIndex((index - 1 + photos.length) % photos.length); }}
            className="fixed left-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={(e) => { e.stopPropagation(); onIndex((index + 1) % photos.length); }}
            className="fixed right-4 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </>
      )}

      <img
        src={cur.url}
        alt={cur.alt || `Photo ${index + 1} of ${photos.length}`}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[86vh] max-w-[92vw] rounded-2xl object-contain"
      />
    </div>
  );
}

// Photo carousel (1 to 10 photos): single full-width image or swipeable/arrow-driven carousel
// with shimmer tiles for uploading drafts, slide counter + dot indicators, and full-screen lightbox.
function Photos({ media, author, preview = false }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState(null);
  const trackRef = useRef(null);

  const list = (media || []).slice(0, 10);
  const n = list.length;

  useEffect(() => {
    if (activeIdx >= n && n > 0) setActiveIdx(n - 1);
  }, [n, activeIdx]);

  if (!n) return null;

  const readyPhotos = list.filter((m) => !m.busy && m.url);

  const slideStep = () => {
    const first = trackRef.current?.firstElementChild;
    return first ? first.offsetWidth + 10 : 330;
  };

  const goTo = (idx) => {
    const clamped = Math.max(0, Math.min(n - 1, idx));
    setActiveIdx(clamped);
    const el = trackRef.current;
    if (el) el.scrollTo({ left: clamped * slideStep(), behavior: 'smooth' });
  };

  const onScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    const step = slideStep();
    if (!step) return;
    const next = Math.round(el.scrollLeft / step);
    if (next !== activeIdx && next >= 0 && next < n) setActiveIdx(next);
  };

  const openAt = (item) => {
    if (preview || item.busy || !item.url) return;
    const idx = readyPhotos.findIndex((p) => p.url === item.url);
    if (idx >= 0) setLightboxIdx(idx);
  };

  // Single photo: natural/horizontal full-width ratio (same as original), click opens Lightbox.
  if (n === 1) {
    const m = list[0];
    return (
      <>
        <div className="overflow-hidden rounded-2xl border border-line bg-cream">
          {m.busy || !m.url ? (
            <div aria-label="Uploading photo 1" className="mt-photo-shimmer h-[280px] w-full" />
          ) : (
            <button
              type="button"
              onClick={() => openAt(m)}
              aria-label={preview ? 'Photo 1 of 1' : 'Open photo 1 of 1'}
              style={{ minHeight: 0 }}
              className={`block w-full bg-cream p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose ${
                preview ? 'cursor-default' : 'cursor-zoom-in'
              }`}
            >
              <img
                src={m.url}
                alt={m.alt || `Photo 1 of 1 from ${author?.display_name || 'a member'}`}
                width={m.width || undefined}
                height={m.height || undefined}
                loading="lazy"
                className="h-auto max-h-[420px] w-full object-cover"
              />
            </button>
          )}
        </div>
        {lightboxIdx !== null && (
          <PhotoLightbox photos={readyPhotos} index={lightboxIdx} onClose={() => setLightboxIdx(null)} onIndex={setLightboxIdx} />
        )}
      </>
    );
  }

  // Multi-photo carousel (2–10 photos): Threads-style 4:5 slides with next-slide peek on the right.
  return (
    <>
      <div className="group relative">
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {list.map((m, i) => (
            <div
              key={m.id || m.url || `slide-${i}`}
              className="aspect-[4/5] h-[360px] shrink-0 snap-start overflow-hidden rounded-2xl border border-line bg-cream sm:h-[410px]"
            >
              {m.busy || !m.url ? (
                <div aria-label={`Uploading photo ${i + 1}`} className="mt-photo-shimmer h-full w-full" />
              ) : (
                <button
                  type="button"
                  onClick={() => openAt(m)}
                  aria-label={preview ? `Photo ${i + 1} of ${n}` : `Open photo ${i + 1} of ${n}`}
                  style={{ minHeight: 0 }}
                  className={`block h-full w-full bg-cream p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-rose ${
                    preview ? 'cursor-default' : 'cursor-zoom-in'
                  }`}
                >
                  <img
                    src={m.url}
                    alt={m.alt || `Photo ${i + 1} of ${n} from ${author?.display_name || 'a member'}`}
                    width={m.width || undefined}
                    height={m.height || undefined}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Top-right slide counter */}
        <span className="pointer-events-none absolute right-3 top-3 z-[5] rounded-full bg-ink/75 px-2.5 py-0.5 text-[11.5px] font-semibold text-white tabular-nums">
          {activeIdx + 1} / {n}
        </span>

        {/* Prev / Next arrows */}
        {activeIdx > 0 && (
          <button
            type="button"
            aria-label="Previous photo"
            style={{ minHeight: 0 }}
            onClick={(e) => { e.stopPropagation(); goTo(activeIdx - 1); }}
            className="absolute left-2.5 top-1/2 z-[5] grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/95 p-0 text-ink shadow-sm transition-colors hover:bg-white"
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
        )}
        {activeIdx < n - 1 && (
          <button
            type="button"
            aria-label="Next photo"
            style={{ minHeight: 0 }}
            onClick={(e) => { e.stopPropagation(); goTo(activeIdx + 1); }}
            className="absolute right-2.5 top-1/2 z-[5] grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/95 p-0 text-ink shadow-sm transition-colors hover:bg-white"
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      {lightboxIdx !== null && (
        <PhotoLightbox
          photos={readyPhotos}
          index={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onIndex={setLightboxIdx}
        />
      )}
    </>
  );
}

// One cell of the action row. Each cell is an equal-width flex child so the row divides the
// card evenly instead of clumping left. Wrapping also keeps a button's sibling terms dialog
// (LikeButton / BookmarkButton render a fragment) out of the row's own flex layout.
function Cell({ children }) {
  return <span className="mt-actionrow__cell">{children}</span>;
}

// One feed/detail card. `detail` = full text, h1 title, Reply action (onReply).
// `actions` (detail only) = node for the More menu, built by the page that owns edit/delete/report.
export default function ItemCard({ item, detail = false, onReply, actions, onHide, onReport, viewerId, canPin = false }) {
  const [cwRevealed, setCwRevealed] = useState(false);

  if (TOMBSTONE[item.status]) {
    return (
      <article data-testid="item-card" className="mt-card mt-card--feed">
        <p className="mt-post__meta">{TOMBSTONE[item.status]}</p>
      </article>
    );
  }

  // Locked membership teaser (M4): body/media/comments are server-withheld; show the
  // author, title, teaser line, lock chip and a Join CTA. The CTA opens the host profile
  // (membership space lands in M5).
  if (item.locked) {
    const chip = item.lock?.audience === 'free_subscribers' ? 'Free subscribers'
      : (item.lock?.tier_name ? `${item.lock.tier_name} members` : 'Members only');
    const cta = item.lock?.audience === 'free_subscribers' ? 'Subscribe free to read'
      : (item.lock?.tier_name ? `Join ${item.lock.tier_name} to unlock` : 'Join to unlock');
    // Open the host's membership space (profile_url is "/<username>") with ?join= so the
    // quick-join sheet opens for the tier this post needs (ProfileMembership).
    const joinKey = item.lock?.audience === 'free_subscribers' ? 'free' : item.lock?.tier_name;
    const joinTo = item.author?.profile_url
      ? `${item.author.profile_url}/membership${joinKey ? `?join=${encodeURIComponent(joinKey)}` : ''}`
      : '#';
    return (
      <article data-testid="item-card" aria-label="Members-only post" className="mt-card mt-card--feed">
        <AuthorChip author={item.author} badge={<IdentityBadge author={item.author} />} />
        <span className="mt-post__chip self-start">
          <Lock size={13} aria-hidden="true" />{chip}
        </span>
        {item.title && <h3 className="mt-post__title">{item.title}</h3>}
        {item.teaser && <p className="mt-post__body text-muted">{item.teaser}…</p>}
        <Link to={joinTo} className="mt-btn mt-btn--primary mt-btn--s self-start gap-2 no-underline">
          <Lock size={15} aria-hidden="true" />{cta}
        </Link>
      </article>
    );
  }

  const thread = item.kind === 'thread';
  const pinned = item.is_pinned && !detail;
  const question = item.format === 'question';
  const isOwn = !!viewerId && item.author?.id === viewerId;
  // Feed cards carry the "⋯" viewer menu; detail keeps its own author edit/delete actions.
  const menu = !detail && onReport ? <PostMenu item={item} onHide={onHide} onReport={onReport} isOwn={isOwn} canPin={canPin} /> : null;
  const label = item.title || item.author?.display_name || 'Post';
  // No "Announcement" tag — the role badge + space carry context now.
  const meta = [relTime(item.created_at), item.edited_at && 'edited'].filter(Boolean).join(' · ');
  const fullBody = bodyAfterTitle(item.title, item.body);
  const long = !detail && typeof fullBody === 'string' && fullBody.length > BODY_PREVIEW;
  const bodyText = long ? `${fullBody.slice(0, BODY_PREVIEW).trimEnd()}…` : fullBody;
  const isCreative = !thread
    && !!item.card_theme
    && !!CREATIVE_THEMES[item.card_theme]
    && !item.media?.length
    && !item.poll
    && !item.service
    && !item.slot_drop
    && typeof fullBody === 'string'
    && fullBody.length <= CREATIVE_MAX_CHARS;
  const contentWarning = item.id !== 'preview' ? detectContentWarning(item) : null;
  const firstLinkUrl = (!isCreative && !item.media?.length && !item.poll && !item.service && !item.slot_drop)
    ? (item.link_preview?.url || extractFirstUrl(fullBody))
    : null;

  const space = item.space && (
    <Link to={`/community/s/${item.space.key}`} className="mt-post__chip">
      <SpaceIcon spaceKey={item.space.key} size={14} />{item.space.name}
    </Link>
  );

  return (
    <article data-testid="item-card" aria-label={pinned ? 'Pinned post' : label} className={`mt-card mt-card--feed ${pinned ? 'mt-card--blush' : ''}`}>
      {pinned && (
        <div className="mt-post__meta flex items-center gap-2 text-maroon">
          <Pin size={14} aria-hidden="true" />{item.space ? `Pinned in ${item.space.name}` : 'Pinned'}
        </div>
      )}

      {/* Threads and posts share one card: identity row, chip row, content. In the feed
          a thread adds its space + activity to the chip row and its title above the body. */}
      <>
          {detail && (question || item.accepted_comment_id) && (
            <div className="flex flex-wrap gap-2">
              {question && <span className="mt-badge mt-badge--s"><CircleHelp size={16} aria-hidden="true" />Question</span>}
              {item.accepted_comment_id && <span className="mt-badge mt-badge--s mt-badge--success"><CircleCheck size={16} aria-hidden="true" />Answered</span>}
            </div>
          )}
          {detail && item.title && (
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-maroon sm:text-4xl">{item.title}</h1>
          )}
          {/* One identity row for both views. The "⋯" is anchored to the card edge and
              never competes with the name for space. */}
          <div className="flex items-center gap-3">
            <AuthorChip author={item.author} meta={meta} badge={<IdentityBadge author={item.author} />} collaborators={item.collaborators || []} />
            {/* Two-line collaboration header: the ⋯ lines up with the author's name
                (line 1), not the middle of both lines. */}
            {menu && <span className={item.collaborators?.length ? 'shrink-0 -mt-3 self-start md:-mt-2' : 'shrink-0'}>{menu}</span>}
          </div>
          {/* Chips sit on their own row: inside the identity line they were what pushed
              the time, and then the handle, onto lines of their own. */}
          {((!detail && (question || thread)) || (detail && !item.title && space)) && (
            <div className="flex flex-wrap items-center gap-2">
              {!detail && question && <span className="mt-badge mt-badge--s"><CircleHelp size={14} aria-hidden="true" />Question</span>}
              {!detail && thread && (
                <>
                  {space}
                  <span className="mt-post__meta">
                    Thread · {item.comment_count || 0} {item.comment_count === 1 ? 'reply' : 'replies'}
                    {item.last_activity_at && <> · last reply {relTime(item.last_activity_at)}</>}
                  </span>
                </>
              )}
              {detail && !item.title && space}
            </div>
          )}
          {contentWarning && !cwRevealed ? (
            <SensitivePostCover warning={contentWarning} onReveal={() => setCwRevealed(true)} />
          ) : (
            <>
              {contentWarning && cwRevealed && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-cream px-3 py-1.5 text-[12px] text-muted">
                  <span>Filtered category: <strong className="font-semibold text-ink">{contentWarning.category}</strong></span>
                  <button
                    type="button"
                    style={{ minHeight: 0 }}
                    onClick={() => setCwRevealed(false)}
                    className="font-semibold text-maroon hover:underline"
                  >
                    Hide again
                  </button>
                </div>
              )}
              {!detail && thread && <Link to={item.url} className="mt-post__title">{item.title}</Link>}
              {isCreative ? (
                <CreativeTextCard theme={item.card_theme} text={fullBody} />
              ) : (thread && !bodyText) ? null : (
                <p className="mt-post__body">
                  <LinkifiedText text={bodyText} />
                  {long && <> <Link to={item.url} className="mt-post__more">see more</Link></>}
                </p>
              )}
              <Photos media={item.media} author={item.author} preview={item.id === 'preview'} />
              {firstLinkUrl && <LinkPreviewCard url={firstLinkUrl} initialPreview={item.link_preview || null} />}
              {item.poll && <PollCard postId={item.id} poll={item.poll} preview={item.id === 'preview'} />}
              {item.service && <ServiceEmbedCard service={item.service} />}
              {item.slot_drop && <SlotDropCard slotDrop={item.slot_drop} />}
            </>
          )}
        </>

      {/* Detail: the card's own edge closes the row, so no second rule under it. */}
      <div className={`mt-actionrow ${detail ? 'mt-actionrow--open' : ''} ${item.id === 'preview' ? 'pointer-events-none opacity-60' : ''}`}>
        <Cell><LikeButton targetType="post" id={item.id} liked={item.viewer?.liked} count={item.like_count} /></Cell>
        <Cell>
          {detail ? (
            <CommentCount count="Reply" label="Reply to this post" onClick={() => onReply?.(null)} />
          ) : (
            <CommentCount
              to={item.url}
              count={item.comment_count}
              label={`${item.comment_count} ${item.comment_count === 1 ? 'reply' : 'replies'}, open ${thread ? 'thread' : 'post'}`}
            />
          )}
        </Cell>
        <Cell><ShareButton item={item} /></Cell>
        {!detail && <Cell><BookmarkButton id={item.id} saved={item.viewer?.saved} count={item.save_count} /></Cell>}
        {detail && actions && <span className="ml-auto pl-3">{actions}</span>}
      </div>
    </article>
  );
}
