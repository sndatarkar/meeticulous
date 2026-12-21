import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReviewModal from "../components/booking/ReviewModal";
import { ReviewStar } from "../components/ListingReviews";
import useFeatureFlags from "../hooks/useFeatureFlags";
import { getReceivedReviews, getSubmittedReviews } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { isHost } from "../utils/roleRoutes";
import { PageHeading, cn } from "../components/dashboard/ui/v2";
import { KeptSkeleton } from "./catalog/KeptKit";
import { GuestEmpty, btnPrimary, btnSoft, ring } from "./guest/GuestKit";

const fmtDate = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const Stars = ({ n }) => (
  <span className="inline-flex" aria-label={`${n} out of 5`}>
    {[1, 2, 3, 4, 5].map((i) => (
      <ReviewStar key={i} size={16} className={i <= n ? "text-maroon" : "text-neutral-200"} />
    ))}
  </span>
);

const CustomerReviews = () => {
  const { user, mode } = useAuth();
  const canHost = isHost(user);

  const [tab, setTab] = useState(canHost && mode === "hosting" ? "hosting" : "written");
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(null);
  const { on } = useFeatureFlags();
  const written = tab === "written";
  const [data, setData] = useState({ reviews: [], count: 0, avg: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    async function load() {
      if (!written) {
        const direction = tab === "hosting" ? "guest_to_host" : "host_to_guest";
        const result = await getReceivedReviews(direction);
        if (!cancelled) setData(result.data);
        return;
      }
      const rows = [];
      let page = 0;
      while (!cancelled) {
        const result = await getSubmittedReviews(page++);
        rows.push(...result.data.reviews);
        if (!result.data.hasMore) break;
      }
      if (!cancelled) setData({ reviews: rows, count: rows.length });
    }
    load().catch(() => { if (!cancelled) setFailed(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [tab, written]);

  const { reviews, count, avg } = data;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="My Reviews"
        sub={written ? "Reviews you wrote for services, products and courses." : tab === "hosting" ? "What guests say about you as a host." : "What hosts say about you after a session."}
        action={!written && !loading && !failed && count > 0 && (
          <div className="text-right">
            <p className="mb-0 font-display text-[28px] font-extrabold leading-none tracking-[-0.035em] tabular-nums text-ink">{avg}</p>
            <p className="mb-0 mt-1 text-sm text-muted">{count} review{count === 1 ? "" : "s"}</p>
          </div>
        )} />

        <div role="tablist" aria-label="Reviews" className="flex w-fit flex-wrap gap-1 rounded-[var(--btn-radius)] bg-white p-1">
          {[["written", "Written"], ["traveling", canHost ? "As Guest" : "Received"], ...(canHost ? [["hosting", "As Host"]] : [])].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn("h-9 rounded-[var(--btn-radius)] px-4 text-sm font-semibold transition", ring,
                tab === k ? "bg-maroon text-white" : "text-muted hover:bg-blush hover:text-maroon")}>
              {label}
            </button>
          ))}
        </div>

      {loading ? <KeptSkeleton rows={3} />
        : failed ? <p role="alert">Unable to load reviews. Please refresh the page.</p>
        : written && !count ? (
          <GuestEmpty mascot="pal" title="No written reviews yet"
            sub="Review a completed booking or a purchase from your library."
            action={<div className="flex gap-2"><Link to="/user/my-bookings" className={btnPrimary}>Bookings</Link>
              <Link to="/user/courses" className={btnSoft}>Library</Link></div>} />
        ) : count === 0 ? (
          <GuestEmpty mascot="pal" title="No reviews yet"
            sub={tab === "hosting"
              ? "Guests can leave a review after a completed session with you. They'll show up here."
              : "After your sessions, hosts can leave a rating and a note about you. They'll show up here."}
            action={tab === "traveling" && <Link to="/explore" className={btnPrimary}>Book a session</Link>} />
        ) : (
          <ul className="divide-y-2 divide-neutral-200 overflow-hidden rounded-[var(--radius-card)] bg-white">
            {reviews.map((r) => {
              if (written) {
                const kind = r.course_purchase_id ? "course" : r.product_purchase_id ? "product" : "service";
                const title = r.courses?.title || r.products?.title || r.bookings?.services?.title || "Your booking";
                const id = r.course_purchase_id || r.product_purchase_id || r.booking_id;
                return (
                  <li key={r.id} className="px-5 py-4 sm:px-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs capitalize text-muted">{kind} · {fmtDate(r.created_at)}</p>
                        <p className="font-semibold text-ink">{title}</p>
                        <Stars n={r.rating} />
                      </div>
                      {id && on("review_submission") && (
                        <button type="button" className={btnSoft} onClick={() => setEditing({ kind, id, title, review: r })}>
                          Edit review
                        </button>
                      )}
                    </div>
                    {r.comment && <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{r.comment}</p>}
                    {r.status === "hidden" && <p className="text-xs text-muted">Hidden from public view</p>}
                  </li>
                );
              }
              const author = r.profiles || {};
              return (
                <li key={r.id} className="px-5 py-4 sm:px-6">
                  <div className="flex items-center gap-3">
                    {author.profile_image ? (
                      <img src={author.profile_image} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
                    ) : (
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pink-50 font-display text-sm font-extrabold text-maroon">
                        {author.name ? author.name[0].toUpperCase() : "U"}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="mb-0 truncate text-[15px] font-semibold text-ink">{author.name || "Someone"}</p>
                        <span className="whitespace-nowrap text-sm text-faint">{fmtDate(r.created_at)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Stars n={r.rating} />
                        {r.bookings?.services?.title && <p className="mb-0 truncate text-sm text-muted">{r.bookings.services.title}</p>}
                      </div>
                    </div>
                  </div>
                  {r.comment && <p className="mb-0 mt-3 text-sm leading-relaxed text-ink">{r.comment}</p>}
                </li>
              );
            })}
          </ul>
        )}
      {editing && (
        <ReviewModal open onClose={() => setEditing(null)} existing={editing.review}
          purchase={editing.kind === "service" ? null : editing}
          booking={editing.kind === "service" ? { id: editing.id, profiles: { name: editing.title } } : null}
          onDone={saved => {
            setData(current => ({ ...current, reviews: current.reviews.map(row =>
              row.id === editing.review.id ? { ...row, rating: saved.rating, comment: saved.comment } : row) }));
            setEditing(null);
          }} />
      )}
    </div>
  );
};

export default CustomerReviews;
