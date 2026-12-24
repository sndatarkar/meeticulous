/**
 * CourseEnrolled — /:username/courses/:slug/enrolled (noindex). The course checkout's
 * success screen, on the shared checkout frame: tick and heading on one line, a
 * host-colour ticket, two boxes for the key details, a short "what happens next".
 * Every checkout success lands here (paid verify, free enroll, free with a code, already owned).
 * Ownership is the paywalled /courses/:id/content call: signed out or not owned →
 * back to the course page. The receipt comes from checkout via router state
 * { amount_paid, discount, code, paid_at, receipt_email }; a refresh or direct visit
 * has none, so the receipt is left out rather than guessed.
 */
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { Check, FolderOpen, ListVideo, PlayCircle, ReceiptText } from "lucide-react";
import Seo from "../components/common/Seo";
import CheckoutFrame from "../components/checkout/CheckoutFrame";
import { getCoursePublic, getCourseContent } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { isValidHex, DEFAULT_THEME_COLOR, applyProfileTheme } from "../utils/themeUtils";
import firstNameOf from "../utils/firstName";
import { SITE_URL, coursePath } from "../utils/seo";

const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const fmtDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export default function CourseEnrolled() {
  const { username, slug } = useParams();
  const { state, pathname } = useLocation();
  const { user, loading: authLoading } = useAuth();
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

  const themeColor = view.course?.profiles?.theme_color;
  useEffect(() => {
    if (view.course) applyProfileTheme(document.documentElement, isValidHex(themeColor) ? themeColor : DEFAULT_THEME_COLOR);
  }, [view.course, themeColor]);

  const path = coursePath(username, slug);
  if (view.status === "out") return <Navigate to={path} replace state={{ from: pathname }} />;
  if (view.status === "loading") return <div className="py-20 text-center text-muted">Loading…</div>;

  const { course, access } = view;
  const host = course.profiles || {};
  const hostName = host.name || username;
  const online = (access.delivery_mode || course.delivery_mode) === "online";
  const receipt = state && state.amount_paid != null ? state : null;
  const paid = Number(receipt?.amount_paid) > 0;
  const discount = Number(receipt?.discount) || 0;
  const on = fmtDate(receipt?.paid_at) || null;
  const parts = course.lesson_count ?? course.course_lessons?.length;
  const first = user?.name ? firstNameOf(user.name) : "";
  const icon = { size: 20, strokeWidth: 2, "aria-hidden": true };

  const summary = (
    <>
      {/* The course picture across the top of the summary (founder, 2026-12-18). */}
      <div className="ck-cover">
        {course.thumbnail_url ? <img src={course.thumbnail_url} alt="" /> : <ListVideo size={40} strokeWidth={1.8} aria-hidden="true" />}
      </div>
      <div className="ck-what">
        <div className="ck-what__head">
          <div>
            <p>{course.title}</p>
            <p>{parts > 0 ? `${parts} parts · ` : ""}{online ? "Google Drive folder" : "Watch on Meeticulous"}</p>
          </div>
        </div>
      </div>
      {receipt && (
        <>
          <div className="ck-lines">
            {discount > 0 && <div className="ck-good"><span>Discount{receipt.code ? ` (${receipt.code})` : ""}</span><span>−{rupees(discount)}</span></div>}
            {on && <div><span>Enrolled on</span><span>{on}</span></div>}
          </div>
          <div className="ck-sumtotal">
            <span>{paid ? "Paid" : "Total"}{paid && <small>Inclusive of all taxes</small>}</span>
            <b>{paid ? rupees(receipt.amount_paid) : "Free"}</b>
          </div>
        </>
      )}
    </>
  );

  const action = online
    ? (access.access_url
      ? <a className="ck-go" href={access.access_url} target="_blank" rel="noopener noreferrer">Open the folder</a>
      : <Link className="ck-go" to="/user/courses">Go to My courses</Link>)
    : <Link className="ck-go" to={path} state={{ startWatching: true }}>Start watching</Link>;

  return (
    <>
      <Seo title={`You're enrolled · ${course.title}`} description={`${course.title} by ${hostName}.`} canonical={`${SITE_URL}${path}`} robots="noindex" />
      <CheckoutFrame byline="Courses by" host={{ ...host, name: hostName }} back={{ to: course.page_closed ? "/user/courses" : `/${host.username || username}`, label: "Close", close: true }}
        progress={1} total={receipt ? (paid ? rupees(receipt.amount_paid) : "Free") : "Yours"} sheetTitle="Your course" stepKey="enrolled"
        summary={summary} action={action}
        note={<p className="ck-next">{online ? "Saved in My courses, with the folder link." : "Pick up where you left off, any time, from My courses."}</p>}>
        <div className="ck-donehead">
          <span className="ck-tick" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
          <h2 className="ck-done">{receipt ? "You’re enrolled." : "It’s already yours."}</h2>
        </div>
        <p className="ck-see">Happy learning{first ? `, ${first}` : ""}.</p>
        <div className="ck-ticket">
          <div className="ck-ticket__top">
            <span className="ck-dot">Enrolled</span>
            <span>{online ? "Google Drive folder" : "Watch on Meeticulous"}</span>
          </div>
          <div className="ck-ticket__when">
            <div><small>Parts</small><b>{parts > 0 ? parts : "All"}</b><span>{online ? "in the shared folder" : "ready to watch"}</span></div>
            <div><small>{receipt ? (paid ? "Paid" : "Price") : "Access"}</small><b>{receipt ? (paid ? rupees(receipt.amount_paid) : "Free") : "Open"}</b><span>{on ? (paid ? `on ${on}` : `enrolled ${on}`) : "in My courses"}</span></div>
          </div>
          <p className="ck-ticket__what">{course.title} by {hostName}</p>
        </div>
        <div className="ck-boxes">
          {online ? (
            <div className="ck-box">
              <FolderOpen {...icon} />
              <b>Course folder</b>
              <span>Shared with your Google email</span>
              {access.access_url
                ? <a className="ck-link ck-link--plain" href={access.access_url} target="_blank" rel="noopener noreferrer">Open it</a>
                : <span>Usually within a day</span>}
            </div>
          ) : (
            <div className="ck-box">
              <PlayCircle {...icon} />
              <b>Where to watch</b>
              <span>On Meeticulous, any device</span>
              <Link className="ck-link ck-link--plain" to="/user/courses">My courses</Link>
            </div>
          )}
          <div className="ck-box">
            <ReceiptText {...icon} />
            <b>{paid ? "Receipt" : "Your course"}</b>
            <span>{paid ? `${rupees(receipt.amount_paid)} paid${on ? ` · ${on}` : ""}` : receipt ? "Free, nothing to pay" : "In My courses"}</span>
            {/* No Meeticulous invoice for a course (goods carry no Platform Fee). */}
            <Link className="ck-link ck-link--plain" to="/user/courses">Open My courses</Link>
          </div>
        </div>
        <ul className="ck-after">
          {receipt && (receipt.receipt_phone || receipt.receipt_email) && (
            <li><b>Now:</b> your confirmation and course link are on the way{receipt.receipt_phone ? <> on WhatsApp to {receipt.receipt_phone}</> : null}{receipt.receipt_phone && receipt.receipt_email ? " and" : ""}{receipt.receipt_email ? <> to {receipt.receipt_email}</> : null}.</li>
          )}
          {online
            ? <li><b>Within a day:</b> {hostName} shares the Drive folder with {access.google_email || "your Google email"}.</li>
            : <li><b>Any time:</b> every part is unlocked. Start now or come back later.</li>}
          <li><b>Later:</b> open the link from WhatsApp or email, or find it in My courses.</li>
        </ul>
      </CheckoutFrame>
    </>
  );
}
