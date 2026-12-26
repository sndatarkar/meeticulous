import PetalSpinner from '../components/common/PetalSpinner';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, BriefcaseBusiness, Check, Clock, GraduationCap, Layers, Pencil, ShoppingBag } from 'lucide-react';
import { getProfileReviewPage, getHostProfile } from '../services/api';
import useDocumentMeta from '../hooks/useDocumentMeta';
import { closedReason, isClosedCode } from '../utils/fetchError';
import HostPageClosed from '../components/common/HostPageClosed';
import { Avatar, ReviewCard, ReviewStar } from '../components/ListingReviews';

const filters = { All: Layers, Product: ShoppingBag, Service: BriefcaseBusiness, Course: GraduationCap };
const ratings = [5, 4, 3, 2, 1];

async function profileData(username) {
  const { data: profile } = await getHostProfile(username);
  return { host: profile.host };
}

export default function ProfileReviews() {
  const { profileSlug } = useParams();
  return <Reviews key={profileSlug} username={profileSlug} />;
}

function Reviews({ username }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('All');
  const [rating, setRating] = useState(null);
  const [expanded, expand] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [{ data: first }, { host }] = await Promise.all([
        getProfileReviewPage(username, 0), profileData(username),
      ]);
      const reviews = first.reviews;
      let page = first;
      for (let index = 1; page.hasMore && !cancelled; index++) {
        ({ data: page } = await getProfileReviewPage(username, index));
        reviews.push(...page.reviews);
      }
      reviews.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      if (!cancelled) setData({ host, reviews, off: first.reviews_off });
    }
    load().catch((err) => { if (!cancelled) setFailed(closedReason(err) || true); });
    return () => { cancelled = true; };
  }, [username]);

  const reviews = data?.reviews || [];
  const typed = filter === 'All' ? reviews : reviews.filter(r => r.kind === filter);
  const matches = rating ? typed.filter(r => Number(r.rating) === rating) : typed;
  const visible = expanded ? matches : matches.slice(0, 6);
  const host = data?.host;
  useDocumentMeta({ title: host?.name && `Reviews for ${host.name} — Meeticulous` });
  const title = filter === 'All' ? 'All reviews' : filter + ' reviews';

  if (isClosedCode(failed)) return <HostPageClosed code={failed} />;
  if (data?.off) return (
    <div className="grid min-h-[60vh] place-items-center bg-cream px-5 text-center text-ink">
      <div>
        <h1 className="font-heading text-2xl font-extrabold !text-ink">This host doesn&apos;t take reviews</h1>
        <p className="mt-2 text-sm text-[var(--fg-2)]">{host.name || username} has turned guest reviews off for their page.</p>
        <Link to={`/${username}`} className="mt-5 inline-flex min-h-11 items-center gap-1 rounded-full bg-maroon px-5 text-sm font-semibold text-white hover:bg-maroon-dark">
          Visit profile <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream text-ink">
      <div className="mx-auto max-w-[1064px] px-3 py-6 sm:px-8 sm:py-10">
        <h1 className="sr-only">{host ? `Reviews for ${host.name || username}` : 'Reviews'}</h1>
        <div role="group" aria-label="Filter reviews" className="mb-4 flex gap-1 overflow-x-auto sm:gap-2.5">
          {Object.entries(filters).map(([kind, Icon]) => (
            <button type="button" key={kind} aria-pressed={filter === kind}
              onClick={() => { setFilter(kind); setRating(null); expand(false); }}
              className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full border-2 px-2 text-xs font-semibold sm:px-4 sm:text-sm ${filter === kind
                ? 'border-maroon bg-maroon text-white' : 'border-maroon-100 bg-white text-[var(--fg-2)] hover:bg-blush'}`}>
              <Icon size={16} aria-hidden="true" className="hidden min-[375px]:block" />{kind}
            </button>
          ))}
        </div>
        {failed ? <p role="alert">Unable to load reviews. Please refresh the page.</p> : !data ? (
          <div role="status" className="grid min-h-64 place-items-center">
            <PetalSpinner size={44} color="var(--mt-maroon)" label="Loading reviews" />
          </div>
        ) : (
          <div className="rounded-xl border-2 border-maroon-100 bg-white p-4 sm:p-7">
            <div className="grid items-center gap-5 border-b-2 border-maroon-100 pb-6 md:grid-cols-[330px_1fr] md:gap-8">
              <div className="rounded-xl border-2 border-maroon-100 bg-cream p-4 sm:p-5">
                <div className="flex items-center gap-4">
                  <div className="relative shrink-0">
                    <Avatar large review={{ profiles: host }} />
                    {host.is_verified && <span aria-label="Verified" className="absolute bottom-0 right-0 rounded-full border-2 border-white bg-maroon p-0.5 text-white"><Check size={16} /></span>}
                  </div>
                  <div className="min-w-0 break-words">
                    <h2 className="!mb-0 font-heading text-xl font-extrabold !text-ink">{host.name || username}</h2>
                    <p className="text-sm text-[var(--fg-2)]">{host.profession}</p>
                    {host.created_at && <p className="mt-2 flex items-center gap-2 text-xs">
                      <Clock size={16} className="text-maroon" />
                      Hosting since {new Date(host.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </p>}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 border-t-2 border-maroon-100 pt-4 text-xs font-semibold sm:text-sm">
                  <Link to="/user/reviews" className="flex min-h-10 flex-auto items-center justify-center gap-1 rounded-full bg-maroon px-2 text-white hover:bg-maroon-dark">
                    Leave a review <Pencil size={16} />
                  </Link>
                  <Link to={`/${username}`} className="flex min-h-10 flex-auto items-center justify-center gap-1 rounded-full border-2 border-maroon-100 bg-blush px-2 text-maroon">
                    Visit profile <ArrowRight size={16} />
                  </Link>
                </div>
              </div>
              <div role="group" aria-label="Filter by rating" className="grid gap-0.5">
                {ratings.map(n => {
                  const count = typed.filter(r => Number(r.rating) === n).length;
                  return (
                    <button key={n} type="button" aria-pressed={rating === n} aria-label={n + (n === 1 ? ' star, ' : ' stars, ') + count + (count === 1 ? ' review' : ' reviews')}
                      onClick={() => { setRating(rating === n ? null : n); expand(false); }}
                      className="flex min-h-10 items-center gap-3 rounded-xl px-2 hover:bg-cream aria-pressed:bg-blush">
                      <span className="flex gap-0.5">{[1, 2, 3, 4, 5].map(i =>
                        <ReviewStar key={i} size={16} className={i <= n ? 'text-maroon' : 'text-maroon-100'} />)}</span>
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-maroon-50">
                        <span className="block h-full rounded-full bg-maroon" style={{ width: (count / (typed.length || 1)) * 100 + '%' }} />
                      </span>
                      <span className="min-w-8 text-right text-sm font-semibold tabular-nums">{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="my-4 flex flex-wrap items-center gap-2">
              <h2 aria-live="polite" className="!mb-0 font-heading text-base font-extrabold !text-ink">{title} ({matches.length})</h2>
              {rating && <button type="button" onClick={() => { setRating(null); expand(false); }}
                className="flex items-center gap-1 rounded-full bg-blush px-2 py-1.5 text-xs font-semibold text-maroon">
                {rating} <ReviewStar size={16} /> <span className="ml-1 underline">All ratings</span>
              </button>}
              {matches.length > 6 && <button type="button" aria-expanded={expanded} aria-controls="review-list"
                className="rounded-full border-2 border-maroon-100 bg-cream px-2 py-1.5 text-xs font-semibold text-maroon underline"
                onClick={() => expand(!expanded)}>{expanded ? 'Hide' : 'Show all'}</button>}
            </div>
            <div id="review-list" className="listing-reviews columns-1 gap-3.5 sm:columns-2 lg:columns-3">
              {visible.map(review => (
                <ReviewCard full key={review.id} review={review} />
              ))}
            </div>
            {!visible.length && <p>No matching reviews.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
