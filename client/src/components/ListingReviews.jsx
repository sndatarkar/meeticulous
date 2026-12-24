import { Link } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import './ListingReviews.css';

export function ReviewStar({ size, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      {[0, 60, 120, 180, 240, 300].map(angle => (
        <path key={angle} transform={`rotate(${angle} 12 12)`}
          d="M12 15C9 12 8.5 8 9 5Q9.6 2 12 0.5Q14.4 2 15 5C15.5 8 15 12 12 15Z" />
      ))}
    </svg>
  );
}

function Stars({ rating, size }) {
  return (
    <span className="flex shrink-0 gap-0.5" role="img" aria-label={rating + ' out of 5 stars'}>
      {[1, 2, 3, 4, 5].map(n => (
        <span key={n} style={{ width: size, height: size }}
          className={'grid place-items-center rounded-xs text-white ' + (n <= Math.round(rating) ? 'bg-maroon' : 'bg-neutral-300')}>
          <ReviewStar size={size} />
        </span>
      ))}
    </span>
  );
}

const nameOf = review => review.profiles?.name?.trim() || 'Anonymous';
const dateOf = review => new Date(review.created_at).toLocaleDateString('en-US', { dateStyle: 'long' });

export function Avatar({ review, large }) {
  const [failed, setFailed] = useState(false);
  const image = review.profiles?.profile_image;
  const initials = nameOf(review).split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  return (
    <span aria-hidden="true" className={'grid shrink-0 place-items-center overflow-hidden rounded-full bg-blush font-semibold text-maroon ' +
      (large ? 'h-14 w-14 text-xl' : 'h-9 w-9 text-xs')}>
      {image && !failed ? <img className="h-full w-full object-cover" src={image} alt="" onError={() => setFailed(true)} /> : initials}
    </span>
  );
}

function ReviewDialog({ review, dismiss }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const days = Math.floor((Date.now() - Date.parse(review.created_at)) / 86400000);
  return (
    <dialog ref={ref} className="listing-review-dialog" aria-labelledby="review-author"
      onCancel={dismiss} onClick={e => { if (e.target === e.currentTarget) dismiss(); }}>
      <div>
        <header className="flex items-center gap-4 border-b-2 border-maroon-100 p-5 sm:p-7">
          <Avatar review={review} large />
          <h3 id="review-author" className="min-w-0 flex-1 break-words font-heading text-xl font-extrabold">{nameOf(review)}</h3>
          <button type="button" className="lr-icon" onClick={dismiss} aria-label="Close review"><X size={20} /></button>
        </header>
        <div className="p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <Stars rating={review.rating} size={24} />
            <span className="text-sm text-[var(--fg-3)]">{new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-days, 'day')}</span>
          </div>
          {review.title && <h4 className="mb-2 text-lg font-semibold">{review.title}</h4>}
          {review.comment && <p className="mb-5 whitespace-pre-wrap text-lg text-[var(--fg-2)]">{review.comment}</p>}
          <time dateTime={review.created_at} className="inline-block rounded-full bg-cream px-3 py-2 text-sm">{dateOf(review)}</time>
        </div>
      </div>
    </dialog>
  );
}

export default function ListingReviews({ reviews, username }) {
  const [selected, select] = useState(null);
  const [edges, setEdges] = useState({});
  const rail = useRef(null);
  const total = reviews?.length || 0;

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    el.scrollLeft = 0;
    const update = () => setEdges({ left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
    update();
    const observer = typeof ResizeObserver !== 'undefined' && new ResizeObserver(update);
    if (observer) observer.observe(el);
    el.addEventListener('scroll', update);
    return () => {
      if (observer) observer.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, [total]);

  if (!total) return <p className="rounded-xl border-2 border-maroon-100 p-5 text-sm text-[var(--fg-2)]">No reviews yet.</p>;
  const average = (reviews.reduce((sum, r) => sum + Number(r.rating), 0) / total).toFixed(1);
  const ordered = [...reviews].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const move = direction => rail.current.scrollBy({
    left: direction * (rail.current.lastElementChild.offsetWidth + 16),
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });

  return (
    <div className="listing-reviews lr-carousel">
      <div className="relative lr-stage">
        <div ref={rail} className="lr-rail">
          <div className="lr-summary">
            <strong className="font-heading text-[length:var(--text-h1)] font-extrabold leading-none tracking-tight">{average}</strong>
            <Stars rating={average} size={20} />
            <span className="text-sm text-[var(--fg-2)]">{total} {total === 1 ? 'review' : 'reviews'}</span>
          </div>
          {ordered.map(review => (
            <ReviewCard key={review.id} review={review} onClick={() => select(review)} />
          ))}
        </div>
        {(edges.left || edges.right) && <button type="button" disabled={!edges.left} className="lr-icon lr-prev" aria-label="Previous reviews" onClick={() => move(-1)}><ChevronLeft /></button>}
        {(edges.left || edges.right) && <button type="button" disabled={!edges.right} className="lr-icon lr-next" aria-label="Next reviews" onClick={() => move(1)}><ChevronRight /></button>}
      </div>
      {username && (
        <div className="lr-footer mt-5 flex justify-end border-t-2 border-maroon-100 pt-2 font-semibold">
          <Link className="flex min-h-11 items-center gap-2 hover:text-maroon" to={`/${username}/review`}>
            <span className="lr-desktop-label">View all</span>
            <span className="lr-mobile-label">{total === 1 ? 'All reviews' : 'All ' + total + ' reviews'}</span>
            <ArrowRight size={20} />
          </Link>
        </div>
      )}
      {selected && <ReviewDialog review={selected} dismiss={() => select(null)} />}
    </div>
  );
}

export function ReviewCard({ review, full, onClick }) {
  const content = (
    <>
      {full && <span className="rounded-full bg-blush px-2 py-1 text-xs font-semibold leading-none tracking-wide text-maroon">{review.kind}</span>}
      <span className={full ? 'whitespace-pre-wrap text-base leading-6' : 'line-clamp-3 text-base leading-6'}>{review.comment || review.title || 'Rating only'}</span>
      <span className="lr-byline flex items-center gap-2">
        <Avatar review={review} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{nameOf(review)}</span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <Stars rating={review.rating} size={16} />
            <time className="text-xs text-[var(--fg-3)]" dateTime={review.created_at}>{dateOf(review)}</time>
          </span>
        </span>
      </span>
    </>
  );
  if (full) return <article className="lr-card lr-full">{content}</article>;
  return (
    <button type="button" className="lr-card" aria-haspopup="dialog" onClick={onClick}>
      {content}
    </button>
  );
}
