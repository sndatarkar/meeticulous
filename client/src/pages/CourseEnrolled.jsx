/**
 * CourseEnrolled — /:username/courses/:slug/enrolled (noindex). Where every checkout
 * success lands (paid verify, free enroll, free with a code, already owned).
 * Ownership is the paywalled /courses/:id/content call: signed out or not owned →
 * back to the course page. The receipt comes from checkout via router state
 * { amount_paid, discount, code, paid_at, receipt_email }; a refresh or direct visit
 * has none, so the receipt block is left out rather than guessed.
 */
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { Check, ExternalLink, Play, ListVideo } from "lucide-react";
import Seo from "../components/common/Seo";
import { getCoursePublic, getCourseContent } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useMinimalFooter } from "../context/ChromeContext";
import { SITE_URL, coursePath } from "../utils/seo";

const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const fmtDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};
const linkCls = "text-sm font-semibold text-maroon hover:underline";

export default function CourseEnrolled() {
  const { username, slug } = useParams();
  const { state } = useLocation();
  const { user, loading: authLoading } = useAuth();
  useMinimalFooter(true);

  const [failedCover, setFailedCover] = useState(null);
  const [view, setView] = useState({ status: "loading" }); // loading | owned | out

  useEffect(() => {
    if (authLoading) return undefined;
    if (!user?.id) { setView({ status: "out" }); return undefined; }
    let live = true;
    (async () => {
      try {
        const { data: course } = await getCoursePublic(username, slug);
        const { data: access } = await getCourseContent(course.id);
        if (live) setView({ status: "owned", course, access: access || {} });
      } catch {
        if (live) setView({ status: "out" });
      }
    })();
    return () => { live = false; };
  }, [username, slug, user?.id, authLoading]);

  const path = coursePath(username, slug);
  if (view.status === "out") return <Navigate to={path} replace />;
  if (view.status === "loading") return <div className="py-20 text-center text-muted">Loading…</div>;

  const { course, access } = view;
  const host = course.profiles || {};
  const hostName = host.name || username;
  const hostPath = `/${host.username || username}`;
  const online = (access.delivery_mode || course.delivery_mode) === "online";
  const receipt = state && state.amount_paid != null ? state : null;
  const paid = Number(receipt?.amount_paid) > 0;
  const discount = Number(receipt?.discount) || 0;
  const paidOn = receipt?.paid_at ? fmtDate(receipt.paid_at) : null;

  return (
    <div className="bg-cream px-4 py-6 text-ink sm:py-10">
      <Seo
        title={`You're enrolled · ${course.title}`}
        description={`${course.title} by ${hostName}.`}
        canonical={`${SITE_URL}${path}`}
        robots="noindex"
      />
      <main className="mx-auto flex max-w-[32rem] flex-col gap-5 rounded-3xl border border-maroon-100 bg-white p-5 shadow-sm sm:p-7">
        <header className="text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-success-bg text-success-fg">
            <Check size={25} strokeWidth={2.5} aria-hidden="true" />
          </div>
          <h1 className="font-heading text-2xl font-bold tracking-tight text-maroon sm:text-3xl">
            You're enrolled.
          </h1>
          <p className="mt-1 text-sm text-muted">
            {online ? "Your course is saved in My courses." : "Your course is ready to watch."}
          </p>
        </header>

        <div className="flex items-center gap-3 border-t border-maroon-100 pt-5">
          <div className="grid aspect-video w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-blush text-maroon sm:w-32">
            {course.thumbnail_url && failedCover !== course.thumbnail_url ? (
              <img src={course.thumbnail_url} alt="" onError={() => setFailedCover(course.thumbnail_url)}
                className="h-full w-full object-cover" />
            ) : <ListVideo size={24} aria-hidden="true" />}
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted">{online ? "Online access" : "Watch on Meeticulous"}</p>
            <h2 className="my-0.5 break-words text-base font-bold leading-snug text-ink sm:text-lg">{course.title}</h2>
            <p className="break-words text-sm text-muted">By <Link to={hostPath} className={linkCls}>{hostName}</Link></p>
          </div>
        </div>

        {receipt && (
          <section aria-label="Receipt" className="flex flex-col gap-2">
            <dl className="rounded-xl bg-blush/40 px-4 text-sm tabular-nums">
              {discount > 0 && (
                <div className="flex justify-between gap-3 border-b border-maroon-100 py-2.5">
                  <dt>Promo{receipt.code ? ` (${receipt.code})` : ""}</dt>
                  <dd className="font-semibold text-success-fg">−{rupees(discount)}</dd>
                </div>
              )}
              {paidOn && (
                <div className="flex justify-between gap-3 border-b border-maroon-100 py-2.5">
                  <dt>Enrollment date</dt>
                  <dd>{paidOn}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between py-2.5">
                <dt className="font-bold">{paid ? "Paid" : "Total"}</dt>
                <dd className="text-base font-bold text-maroon">{paid ? rupees(receipt.amount_paid) : "Free"}</dd>
              </div>
            </dl>
            {paid && receipt.receipt_email && <p className="break-words text-xs text-muted">Billing email: {receipt.receipt_email}</p>}
          </section>
        )}

        <section className="flex flex-col gap-3">
          {online ? (
            <>
              {access.google_email && (
                <p className="text-sm">
                  <span className="block text-xs font-semibold text-muted">Your Google email</span>
                  <span className="break-all font-semibold">{access.google_email}</span>
                </p>
              )}
              <p className="text-base leading-relaxed">Your host shares the folder with this email. It usually arrives within a day.</p>
              {access.access_url && (
                <a href={access.access_url} target="_blank" rel="noopener noreferrer" className="mt-btn mt-btn--block">
                  <ExternalLink size={16} aria-hidden="true" /> Open the folder
                </a>
              )}
            </>
          ) : (
            <Link to={path} state={{ startWatching: true }} className="mt-btn mt-btn--block">
              <Play size={16} aria-hidden="true" /> Start watching
            </Link>
          )}
          <nav aria-label="Next" className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link to="/user/courses" className={linkCls}>Go to My courses</Link>
            {paid && <Link to="/user/invoices" className={linkCls}>Invoices</Link>}
          </nav>
        </section>
      </main>
    </div>
  );
}
