import DetailSummary from "../components/common/DetailSummary";
/**
 * CoursePage — public course page at /:username/courses/:slug (v2, on the ServiceDetail
 * shell): maroon hero · trust strip · scrollspy sections · sticky buy card that loses its
 * cover once the hero scrolls away · slim title bar (lg+) · mobile inline card + bottom
 * bar. "Enroll now" goes to the checkout page (/checkout); paying happens there.
 */
import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams, useLocation, Link, useNavigate, Navigate } from "react-router-dom";
import { CalendarDays, Clock, FolderOpen, ListVideo, MonitorPlay, Users } from "lucide-react";
import RenamedHostRedirect from "../components/common/RenamedHostRedirect";
import { getCoursePublic, getCourseContent, getHostCourses } from "../services/api";
import { courseDuration } from "../utils/courseDuration";
import { sampleCourse } from "./catalog/sampleCourse";
import { useAuth } from "../context/AuthContext";
import { useServiceChrome } from "../context/ChromeContext";
import toast from "react-hot-toast";
import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import Dialog from "../components/community/Dialog";
import CourseBuyCard, { CourseMobileBar, courseRating } from "../components/course/CourseBuyCard";
import { useAnyInView } from "../components/common/StickyBuyBar";
import CourseSections, { Avatar } from "../components/course/CourseSections";
import { MtVerifiedIcon } from "../components/service/ServiceDetailLoopParts";
import { SITE_URL, courseMeta, courseGraphJsonLd, coursePath, catalogRobots } from "../utils/seo";
import { catalogFaqs, catalogSections } from "../utils/profileFaqs";
import "../styles/service-detail-upgrade.css";
import "../styles/course-detail.css";
import { toEmbedUrl } from "../utils/embedUrl";
import { SlotPulse } from "../components/loaders/MeeticulousLoader";

// Only http(s) links are safe to embed / open.
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? u : null);
const MODE = {
  watch: { label: "Watch on Meeticulous", strip: "Watch here", line: "Every part plays on this page once you enroll. No new app, no extra login." },
  online: { label: "Online access", strip: "Drive access", line: "Shared with the Google email you give at checkout, so the folder opens only for you." },
};
// "Updated Dec 2026" (UTC, so build box and browser agree).
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const updatedMonth = (ts) => {
  const d = new Date(ts || "");
  return !ts || Number.isNaN(d.getTime()) ? "" : `Updated ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
// Hero subtitle: the description's first paragraph, at most 220 characters.
const subtitle = (desc) => {
  const p = String(desc || "").split(/\n\s*\n/)[0].trim();
  return p.length > 220 ? `${p.slice(0, 219).trimEnd()}…` : p;
};

const CoursePage = () => {
  // slug may be an old id / legacy slug — the payload's slug is canonical and the
  // page replaces the URL with it (below).
  const { username, slug } = useParams();
  const sample = import.meta.env.DEV && username === 'studio-demo' && slug === sampleCourse.slug;
  const [searchParams] = useSearchParams();
  const { pathname, state } = useLocation();
  // The old singular /:u/course/:slug path renders this page too (App.jsx).
  const legacyPath = !pathname.includes('/courses/');
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState(null); // paywalled lessons, if access granted
  const [more, setMore] = useState([]);
  const [active, setActive] = useState(0);
  const [preview, setPreview] = useState(null);
  const [heroInView, setHeroInView] = useState(true);
  const [motionOK, setMotionOK] = useState(true);
  const endCardRef = useRef(null);
  const playerRef = useRef(null);
  useServiceChrome(!!course);

  useEffect(() => {
    if (!loading && content && state?.startWatching) {
      playerRef.current?.scrollIntoView?.({ block: "start" });
    }
  }, [loading, content, state?.startWatching]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = sample ? { data: sampleCourse } : await getCoursePublic(username, slug);
        if (!alive) return;
        setCourse(data);
        if (!sample && user?.id) {
          try {
            const { data: c } = await getCourseContent(data.id);
            if (alive) setContent(c);
          } catch { /* not purchased — show the buy card */ }
        }
      } catch {
        toast.error("Course not found");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [username, slug, user?.id, sample]);

  // More from host: other active courses, max 4. Optional; a failure just hides it.
  useEffect(() => {
    if (sample || !course?.id) return undefined;
    let alive = true;
    (async () => {
      try {
        const { data } = await getHostCourses(username);
        if (alive) setMore((Array.isArray(data) ? data : []).filter((c) => c.id !== course.id).slice(0, 4));
      } catch { /* section stays hidden */ }
    })();
    return () => { alive = false; };
  }, [course?.id, username, sample]);

  // Collapse the card cover + show the slim bar once the reader leaves the top 5%
  // of the page (same signal as ServiceDetail's BookingCard).
  useEffect(() => {
    if (!course) return undefined;
    const onScroll = () => {
      const pct = window.scrollY / (document.documentElement.scrollHeight - window.innerHeight);
      setHeroInView(!(pct >= 0.05));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [course]);

  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setMotionOK(!mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  // Mobile bottom bar: hidden while the end card's price + CTA is on screen, so two
  // identical Enroll buttons never show at once.
  // loading too: for a signed-in guest the course lands while loading is still true
  // (content fetch pending), so the card (and this ref) only mount on the next render.
  const buyInView = useAnyInView(() => [
    endCardRef.current?.querySelector(".cd-end-buy .cd-ctas"),
  ], [course, loading, content]);

  if (loading) return <div className="min-h-[60vh] flex items-center justify-center"><SlotPulse size={48} label="Loading course" /></div>;
  if (!course) return <RenamedHostRedirect username={username}><div className="py-20 text-center text-ink/50">Course not found</div></RenamedHostRedirect>;

  // An id or legacy slug in the URL → the canonical slug URL.
  if (course.slug && (course.slug !== slug || legacyPath)) return <Navigate to={coursePath(username, course.slug)} replace />;

  const host = course.profiles || {};
  const path = coursePath(username, course.slug || slug);
  const online = (content?.delivery_mode || course.delivery_mode) === "online";
  const mode = MODE[online ? "online" : "watch"];
  const owned = !!content;
  const lessons = (owned ? content.course_lessons : course.course_lessons) || [];
  const partsCount = Number(course.lesson_count ?? lessons.length) || 0;
  const parts = `${partsCount} part${partsCount === 1 ? "" : "s"}`;
  const previewLesson = (course.course_lessons || []).find((l) => l.is_preview && safeUrl(l.video_url)) || null;
  const meta = courseMeta({ course, host });
  const faqs = catalogFaqs({ kind: "course", host, item: course });
  const sections = catalogSections({ kind: "course", host, item: course });
  const updated = updatedMonth(course.updated_at);
  const learners = Number(course.purchase_count) || 0;
  const rating = courseRating(course);
  const sub = subtitle(course.description);
  const minutes = course.public_details?.lesson_minutes;
  const duration = minutes?.length === partsCount && partsCount && minutes.every(n => n > 0)
    ? minutes.reduce((sum, n) => sum + n, 0) : null;
  const shareUrl = `${typeof window !== "undefined" ? window.location.origin : SITE_URL}${path}`;

  const enroll = () => sample ? toast('Local sample only. Try a free preview.') : navigate(`${path}/checkout`);
  const openPreview = (l = previewLesson) => l && setPreview(l);
  const showPlayer = () => playerRef.current?.scrollIntoView?.({ behavior: motionOK ? "smooth" : "auto", block: "start" });
  const play = (i) => { setActive(i); showPlayer(); };

  // End-of-page mobile card only: who made it, how it is rated, when it was updated, what is in it.
  const endMeta = (
    <>
      <div className="cd-end-host">
        <Avatar host={host} />
        <Link to={`/${username}`}>{host.name}</Link>
        {host.is_verified === true && <span role="img" aria-label="Verified host" className="sd-host-verified-ico"><MtVerifiedIcon size={16} /></span>}
      </div>
      <div className="cd-end-meta">
        {updated && <span><CalendarDays size={16} aria-hidden="true" /><time dateTime={course.updated_at}>{updated}</time></span>}
        <span><ListVideo size={16} aria-hidden="true" />{parts} · {mode.label}</span>
      </div>
    </>
  );

  const card = (compact, end = false) => (
    <CourseBuyCard end={end} endMeta={end ? endMeta : null}
      course={course} online={online} parts={parts} rating={rating} previewLesson={previewLesson}
      onPreview={() => openPreview()} onEnroll={enroll} onWatch={showPlayer}
      content={content} isHost={!!user?.id && user.id === course.host_id} shareUrl={shareUrl} compact={compact} motionOK={motionOK}
    />
  );
  const current = lessons[active];

  return (
    <div className={`cd-page min-h-screen bg-canvas${heroInView ? "" : " is-scrolled"}`}>
      <Seo
        title={meta.title}
        description={meta.description}
        canonical={`${SITE_URL}${path}`}
        image={course.thumbnail_url || ogCard("online-course-default")}
        robots={catalogRobots(host, searchParams.get("preview") === "1")}
        jsonLd={[courseGraphJsonLd({ course, username, siteUrl: SITE_URL, faqs })]}
      />

      <DetailSummary visible={!heroInView} title={course.title} badge={Number(course.price) > 0 ? "Paid course" : "Free course"}>
        by {host.name} · {parts} · {mode.label}
      </DetailSummary>

      <div className="app-container cd-grid">
        <div className="cd-band" aria-hidden="true">
          <img src="/brand/ds/02-ee/mt-ee-pink.svg" alt="" />
        </div>

        <header className="cd-hero">
          <nav aria-label="Breadcrumb" className="cd-crumbs">
            <Link to={`/${username}`}>{host.name || username}</Link>
            <span aria-hidden="true">/</span>
            <Link to={`/${username}/courses`}>Courses</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{course.title}</span>
          </nav>
          <h1 className="cd-title">{course.title}</h1>
          {sub && <p className="cd-sub">{sub}</p>}
          <div className="cd-by">
            <span>Created by</span>
            <Avatar host={host} />
            <Link to={`/${username}`}>{host.name}</Link>
            {host.is_verified === true && <span role="img" aria-label="Verified host" className="sd-host-verified-ico"><MtVerifiedIcon size={16} /></span>}
          </div>
          <div className="cd-meta">
            {updated && <span><CalendarDays size={16} aria-hidden="true" /><time dateTime={course.updated_at}>{updated}</time></span>}
            <span><ListVideo size={16} aria-hidden="true" />{parts}</span>
            <span><MonitorPlay size={16} aria-hidden="true" />{mode.label}</span>
          </div>
        </header>

        <aside className="cd-aside hidden lg:block" aria-label="Enroll">
          <div className="cd-sticky">{card(!heroInView)}</div>
        </aside>

        <div className="cd-body">
          <div className="cd-strip-wrap hidden lg:block"><div className="cd-strip">
            <div className="cd-strip-mode">
              {online ? <FolderOpen size={26} aria-hidden="true" /> : <MonitorPlay size={26} aria-hidden="true" />}
              <span>{mode.strip}</span>
            </div>
            <p className="cd-strip-line">{mode.line}</p>
            {duration && (
              <div className="cd-strip-cell">
                <Clock size={20} aria-hidden="true" />
                <span className="sr-only">Duration</span>
                <strong>{courseDuration(duration)}</strong>
              </div>
            )}
            <div className="cd-strip-cell">
              <ListVideo size={20} aria-hidden="true" />
              <strong>{parts}</strong>
            </div>
            {rating && (
              <div className="cd-strip-cell">
                <strong>{rating.avg.toFixed(1)}/5</strong>
                <span>{rating.count.toLocaleString("en-IN")} ratings</span>
              </div>
            )}
            <div className="cd-strip-cell" data-testid="cd-learners">
              <Users size={20} aria-hidden="true" className="text-ink" />
              {learners >= 10 ? (
                <><strong>{learners.toLocaleString("en-IN")}</strong> <span>learners</span></>
              ) : (
                <span className="cd-strip-first">Be one of the first learners</span>
              )}
            </div>
          </div></div>

          {owned && !online && (
            <div ref={playerRef} className="cd-player scroll-mt-32">
              <div className="cd-frame">
                {safeUrl(current?.video_url)
                  ? <iframe title={current.title} src={toEmbedUrl(safeUrl(current.video_url))} allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen />
                  : <span>No video for this part yet</span>}
              </div>
              <div className="cd-player-body">
                <h2>{current?.title}</h2>
                {safeUrl(current?.video_url) && (
                  <a href={safeUrl(current.video_url)} target="_blank" rel="noopener noreferrer">Open in new tab</a>
                )}
              </div>
            </div>
          )}

          <CourseSections
            course={course} host={host} username={username} online={online} partsCount={partsCount}
            lessons={lessons} owned={owned} active={active} onPlay={play} onPreview={openPreview}
            sections={sections} faqs={faqs} summary={meta.description} moreCourses={more} motionOK={motionOK}
          />

          {/* Mobile (< lg): full buy card at the page end, like the service page's 100svh card. */}
          <section ref={endCardRef} className="cd-end lg:hidden" aria-label="Enroll">{card(false, true)}</section>
        </div>
      </div>

      <CourseMobileBar course={course} hidden={buyInView} onEnroll={enroll} content={content} online={online} onWatch={showPlayer} />

      {preview && (
        <Dialog title={preview.title} onClose={() => setPreview(null)}>
          <div className="cd-dialog-frame">
            <iframe title={preview.title} src={toEmbedUrl(safeUrl(preview.video_url))} allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen />
          </div>
        </Dialog>
      )}
    </div>
  );
};

export default CoursePage;
