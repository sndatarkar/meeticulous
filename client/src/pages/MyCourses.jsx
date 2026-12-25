import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { ExternalLink, Video, ShoppingBag } from "lucide-react";
import ReviewModal from "../components/booking/ReviewModal";
import useFeatureFlags from "../hooks/useFeatureFlags";
import { getPurchasedCourses, getPurchasedProducts } from "../services/api";
import { coursePath, productPath } from "../utils/seo";
import { useRegisterRefresh } from "../components/dashboard/ui/refreshContext";
import { KeptError } from "./catalog/KeptKit";
import { GuestEmpty, LibraryHead, btnPrimary, btnSoft, ring } from "./guest/GuestKit";

// Shared buyer library view. Purchase IDs identify reviews even when a listing was bought twice.
const MyCourses = ({ kind = "course" }) => {
  const product = kind === "product";
  const path = product ? productPath : coursePath;
  const Icon = product ? ShoppingBag : Video;
  const { on } = useFeatureFlags();
  const [editing, setEditing] = useState(null);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => (product ? getPurchasedProducts() : getPurchasedCourses())
    .then(({ data }) => { setItems(data || []); setError(false); })
    .catch(() => setError(true)), [product]);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);

  return (
    <div className="flex flex-col gap-6">
      <LibraryHead />
      {error && !items ? <KeptError what={kind + "s"} onRetry={load} />
        : !items ? (
          <ul aria-hidden="true" className="grid gap-4 sm:grid-cols-2">
            {[0, 1].map((i) => <li key={i} className="aspect-[4/3] animate-pulse rounded-[24px] bg-white" />)}
          </ul>
        ) : items.length === 0 ? (
          <GuestEmpty mascot="ankur" title={product ? "No products yet" : "No courses yet"} sub={product ? "Products you buy will appear here." : "Courses you buy will appear here to watch anytime."}
            action={<Link to="/explore" className={btnPrimary}>Browse creators</Link>} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {items.map((c) => (
              <li key={c.purchase_id || c.id} className="overflow-hidden rounded-[var(--radius-card)] bg-white">
                <Link to={path(c.profiles?.username, c.slug)} className={`block transition hover:bg-pink-50 hover:no-underline ${ring}`}>
                  {c.thumbnail_url ? (
                    <img src={c.thumbnail_url} alt="" className="aspect-video w-full object-cover" />
                  ) : (
                    <div className="grid aspect-video place-items-center bg-pink-50 text-maroon"><Icon className="h-8 w-8" strokeWidth={1.8} /></div>
                  )}
                  <div className="p-5">
                    <h2 className="mb-0 truncate font-display text-[18px] font-bold tracking-[-0.02em] text-ink">{c.title}</h2>
                    <p className="mb-0 mt-1 truncate text-[13px] text-muted">by {c.profiles?.name || "Host"}</p>
                    {c.purchased_at && <time className="text-xs text-muted" dateTime={c.purchased_at}>
                      {product ? "Purchased" : "Enrolled"} {new Date(c.purchased_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}
                    </time>}
                  </div>
                </Link>
                {c.delivery_mode === "online" && (c.access_url || c.google_email) && (
                  <div className="px-5 pb-5">
                    {c.access_url ? (
                      <a href={c.access_url} target="_blank" rel="noopener noreferrer" className={btnSoft}>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open folder
                      </a>
                    ) : (
                      <p className="mb-0 truncate text-sm text-muted">Shared to {c.google_email}</p>
                    )}
                  </div>
                )}
                {on("review_submission") && c.purchase_id && (
                  <div className="px-5 pb-5">
                    {c.reviews_available === false ? (
                      <p className="text-sm text-muted">Reviews are currently unavailable.</p>
                    ) : c.host_reviews_off && !c.review ? (
                      <p className="text-sm text-muted">This host doesn&apos;t take reviews.</p>
                    ) : (
                      <button type="button" className={btnSoft} onClick={() => setEditing(c)}>
                        {c.review ? "Edit review" : "Write a review"}
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      {editing && (
        <ReviewModal open onClose={() => setEditing(null)}
          purchase={{ kind, id: editing.purchase_id, title: editing.title }}
          existing={editing.review} onDone={review => {
            setItems(rows => rows.map(row => row.purchase_id === editing.purchase_id ? { ...row, review } : row));
            setEditing(null);
          }} />
      )}
    </div>
  );
};

export default MyCourses;
