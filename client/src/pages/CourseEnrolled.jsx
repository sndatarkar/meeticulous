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
import { ExternalLink, Play } from "lucide-react";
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
    <div className="min-h-screen bg-cream text-ink">
      <Seo
        title={`You're enrolled · ${course.title}`}
        description={`${course.title} by ${hostName}.`}
        canonical={`${SITE_URL}${path}`}
        robots="noindex"
      />
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-5 py-10 sm:py-16">
        <h1 className="font-display text-4xl font-extrabold leading-tight tracking-tight text-maroon sm:text-5xl">
          You're enrolled. <span className="font-serif font-normal italic tracking-normal text-rose">See you inside.</span>
        </h1>

        <div className="flex items-center gap-4">
          {course.thumbnail_url ? (
            <img src={course.thumbnail_url} alt="" width={80} height={80} className="h-20 w-20 flex-none rounded-lg object-cover" />
          ) : (
            <span aria-hidden="true" className="h-20 w-20 flex-none rounded-lg bg-maroon" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted">Course · {online ? "Online access" : "Watch on Meeticulous"}</p>
            <p className="break-words text-lg font-bold text-ink">{course.title}</p>
            <p className="text-sm text-muted">By <Link to={hostPath} className="font-semibold text-maroon hover:underline">{hostName}</Link></p>
          </div>
        </div>

        {receipt && (
          <section aria-label="Receipt" className="flex flex-col gap-2">
            <dl className="border-t border-neutral-200 text-sm">
              {discount > 0 && (
                <div className="flex justify-between gap-3 border-b border-neutral-200 py-2.5">
                  <dt>Promo{receipt.code ? ` (${receipt.code})` : ""}</dt>
                  <dd className="font-semibold text-success-fg">−{rupees(discount)}</dd>
                </div>
              )}
              {paidOn && (
                <div className="flex justify-between gap-3 border-b border-neutral-200 py-2.5">
                  <dt>Date</dt>
                  <dd>{paidOn}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between pt-4">
                <dt className="font-bold">{paid ? "Paid" : "Total"}</dt>
                <dd className="font-display text-2xl font-extrabold">{paid ? rupees(receipt.amount_paid) : "Free"}</dd>
              </div>
            </dl>
            {receipt.receipt_email && <p className="text-xs text-muted">A receipt is on its way to {receipt.receipt_email}</p>}
          </section>
        )}

        <section className="flex flex-col gap-4 border-t-2 border-ink pt-6">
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
            <Link to={path} className="mt-btn mt-btn--block">
              <Play size={16} aria-hidden="true" /> Start watching
            </Link>
          )}
          <nav aria-label="Next" className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/user/courses" className={linkCls}>Go to My courses</Link>
            {paid && <Link to="/user/invoices" className={linkCls}>Invoices</Link>}
            {/* ponytail: no guest→host chat exists (/user/chat is Meeticulous support), so the host's page it is. */}
            <Link to={hostPath} className={linkCls}>Contact {hostName}</Link>
          </nav>
        </section>
      </main>
    </div>
  );
}
