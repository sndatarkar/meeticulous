import MobileListingCard from "./catalog/MobileListingCard";
import useIsMobile from "../hooks/useIsMobile";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getMyCourses, updateCourse, deleteCourse } from "../services/api";
import BackButton from "../components/common/BackButton";
import ComingSoonTeaser from "../components/dashboard/ComingSoonTeaser";
import { useAuth } from "../context/AuthContext";
import { Plus, Video, ExternalLink, SquarePen, Copy, Ban, CircleCheck, Trash2 } from "lucide-react";
import useFeatureFlags from "../hooks/useFeatureFlags";
import { useCourseGate } from "./catalog/CourseEditor";
import {
  KeptPage, KeptHeader, KeptEmpty,
  KeptError, KeptSkeleton, primaryBtn,
} from "./catalog/KeptKit";
import toast from "react-hot-toast";
import { toastError } from "../utils/toastError";
import {
  PageHeader, Card, Button,
  StatusBadge, EmptyState, ErrorState, ConfirmSheet, Fab,
} from "../components/dashboard/ui";

// Create and edit live on their own routes (catalog/CourseEditor):
//   /dashboard/course/add-new   /dashboard/course/edit/:id
const ADD = "/dashboard/course/add-new";
const editOf = (c) => `/dashboard/course/edit/${c.id}`;

const Courses = () => {
  const navigate = useNavigate();
  const mobile = useIsMobile("(max-width: 1023px)"); // phones and tablets: cards; the table needs a laptop
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loadError, setLoadError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [fetched, setFetched] = useState(false); // first load finished (Kept skeleton)
  // Kept look (dashboard_v2). Same data and handlers; only the shell differs.
  const { flags } = useFeatureFlags();
  const kept = !!flags?.dashboard_v2;
  const { canCreate } = useCourseGate();

  const fetchCourses = async () => {
    setLoadError(false);
    try {
      const { data } = await getMyCourses();
      setCourses(data || []);
    } catch {
      setLoadError(true);
      toast.error("Failed to load courses");
    } finally {
      setFetched(true);
    }
  };
  useEffect(() => { fetchCourses(); }, []);

  const openCreate = () => navigate(ADD);
  const openEdit = (c) => navigate(editOf(c));

  const doDelete = async () => {
    if (!confirmDelete) return;
    try {
      await deleteCourse(confirmDelete.id);
      toast.success("Course deleted");
      setConfirmDelete(null);
      fetchCourses();
    } catch (err) {
      // 409 when it has sold: the server says to hide it instead.
      toastError(err, "Could not delete");
      setConfirmDelete(null);
    }
  };
  const handleToggle = async (c) => {
    try {
      await updateCourse(c.id, { is_active: !c.is_active });
      fetchCourses();
    } catch { toast.error("Failed to update"); }
  };

  // Kill-switch off → coming-soon teaser. Courses are open on every plan
  // (pricing v2 §4 item 1), so there is no plan lock here any more.
  const lockedBody = (
    <ComingSoonTeaser
      feature="courses"
      title="Sell video courses"
      blurb="Package your expertise into a structured video course and sell it from your profile — buy once, watch anytime."
    />
  );
  if (!canCreate) {
    if (kept) {
      return (
        <KeptPage pinned={false}>
          <KeptHeader title="Courses" sub="Video lessons a guest buys once and watches any time." />
          {lockedBody}
        </KeptPage>
      );
    }
    return (
      <div className="mx-auto max-w-4xl">
        <BackButton hasUnsavedChanges={false} />
        <PageHeader title="Video Courses" subtitle="Sell structured video courses — buy once, watch anytime." />
        {lockedBody}
      </div>
    );
  }

  const priceOf = (c) => (Number(c.price) ? `₹${Number(c.price).toLocaleString("en-IN")}` : "Free");
  // Guest total comes from the server (guest_total, pricingEngine). Never computed here.
  const guestOf = (c) => (Number(c.guest_total) > Number(c.price) ? `Guests pay ₹${Number(c.guest_total).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : null);
  const contentLabel = (c) => {
    const count = c.course_lessons?.length || 0;
    const drive = c.delivery_mode === "online";
    return [count + " " + (drive ? "part" : "lesson") + (count === 1 ? "" : "s"), drive ? "Drive" : "Video"].join(" · ");
  };
  const actionClass = "inline-flex items-center justify-center rounded-lg p-2.5 transition-colors sm:p-1.5";
  const listing = courses.length > 0 && (
    mobile ? (
        <div className="space-y-3">
          {courses.map(item => (
            <MobileListingCard key={item.id} item={item} price={priceOf(item)}
              publicUrl={user?.username && item.slug && `/${user.username}/courses/${item.slug}`}
              onEdit={() => openEdit(item)}
              onDuplicate={() => navigate(ADD, { state: { duplicateId: item.id } })}
              onToggle={() => handleToggle(item)} onDelete={() => setConfirmDelete(item)}>
              {guestOf(item) && <span>{guestOf(item)}</span>}
              <span>{contentLabel(item)}</span>
              <span>{item.purchase_count || 0} {Number(item.purchase_count) === 1 ? "enrollment" : "enrollments"}</span>
            </MobileListingCard>
          ))}
          <p className="px-1 pt-1 text-xs text-ink/40">Disabled courses are hidden from your public profile.</p>
        </div>
      ) : (
          <Card padded={false} className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table aria-label="Your courses" className="block w-full text-left text-sm sm:table">
                    <thead className="hidden sm:table-header-group">
                      <tr className="border-b bg-blush/40 text-xs uppercase tracking-wider text-muted">
                        <th className="w-12 px-4 py-3">Thumb</th>
                        <th className="px-4 py-3">Title</th>
                        <th className="px-4 py-3">Content</th>
                        <th className="px-4 py-3">Price</th>
                        <th className="hidden px-4 py-3 xl:table-cell">Enrollments</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="hidden px-4 py-3 min-[1400px]:table-cell">Created</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="block divide-y divide-maroon/5 sm:table-row-group">
                      {courses.map(c => (
                        <tr key={c.id} className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 p-3 transition-colors hover:bg-blush/40 sm:table-row ${c.is_active ? "" : "opacity-60"}`}>
                          <td className="row-span-2 sm:px-4 sm:py-3">
                            {c.thumbnail_url
                              ? <img src={c.thumbnail_url} alt="" className="h-10 w-10 rounded-full object-cover" />
                              : <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blush text-xs font-bold text-ink/30">{(c.title || "?").charAt(0).toUpperCase()}</div>}
                          </td>
                          <td className="min-w-0 sm:max-w-[200px] sm:px-4 sm:py-3">
                            <button type="button" onClick={() => openEdit(c)} className="block max-w-full truncate font-medium text-ink hover:text-primary" title={c.title}>{c.title}</button>
                            <p className="truncate text-xs text-ink/40">{c.description}</p>
                          </td>
                          <td className="col-start-2 row-start-2 text-xs text-muted sm:px-4 sm:py-3">{contentLabel(c)}</td>
                          <td className="col-start-3 row-start-1 text-right font-semibold text-primary sm:px-4 sm:py-3 sm:text-left">
                            {priceOf(c)}
                            {guestOf(c) && <p className="text-xs font-normal text-muted">{guestOf(c)}</p>}
                          </td>
                          <td className="col-span-3 text-xs text-muted sm:hidden xl:table-cell xl:px-4 xl:py-3">
                            {c.purchase_count || 0}<span className="sm:hidden"> {Number(c.purchase_count) === 1 ? "enrollment" : "enrollments"}</span>
                          </td>
                          <td className="col-start-3 row-start-2 text-right sm:px-4 sm:py-3 sm:text-left">
                            <StatusBadge status={c.is_active ? "active" : "disabled"} label={c.is_active ? "Active" : "Disabled"} />
                          </td>
                          <td className="hidden whitespace-nowrap px-4 py-3 text-xs text-ink/40 min-[1400px]:table-cell">
                            {c.created_at ? new Date(c.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                          </td>
                          <td className="col-span-3 sm:px-4 sm:py-3">
                            <div className="flex min-w-max items-center justify-end gap-1">
                              {c.is_active && user?.username && c.slug && (
                                <a href={`/${user.username}/courses/${c.slug}`} target="_blank" rel="noreferrer" title="View public page" aria-label="View public page" className={`${actionClass} text-ink/40 hover:bg-blush hover:text-maroon`}><ExternalLink size={14} /></a>
                              )}
                              <button title="Edit" aria-label="Edit" onClick={() => openEdit(c)} className={`${actionClass} text-muted hover:bg-blush hover:text-primary`}><SquarePen size={14} /></button>
                              <button title="Duplicate" aria-label="Duplicate" onClick={() => navigate(ADD, { state: { duplicateId: c.id } })} className={`${actionClass} text-ink/40 hover:bg-blush hover:text-ink`}><Copy size={14} /></button>
                              <button title={c.is_active ? "Disable" : "Enable"} aria-label={c.is_active ? "Disable" : "Enable"} onClick={() => handleToggle(c)} className={`${actionClass} ${c.is_active ? "text-rose/70 hover:bg-rose/10" : "text-c-emerald hover:bg-c-emerald/10"}`}>
                                {c.is_active ? <Ban size={14} /> : <CircleCheck size={14} />}
                              </button>
                              <button title="Delete" aria-label="Delete" onClick={() => setConfirmDelete(c)} className={`${actionClass} text-rose/50 hover:bg-rose/10 hover:text-rose-700`}><Trash2 size={14} /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="border-t bg-blush/40 px-4 py-3 text-xs text-ink/40">Disabled courses are hidden from your public profile.</div>
              </Card>
      )
  );
  if (kept) {
    const live = courses.filter((c) => c.is_active).length;
    return (
      <KeptPage>
        <KeptHeader title="Courses"
          sub={!fetched ? "Loading your courses…" : courses.length ? `${courses.length} ${courses.length === 1 ? "course" : "courses"} · ${live} on your page` : "Video lessons a guest buys once and watches any time."}
          action={<button type="button" onClick={openCreate} className={primaryBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add course</button>} />

        {!fetched ? <KeptSkeleton /> : loadError && courses.length === 0 ? (
          <KeptError what="courses" onRetry={fetchCourses} />
        ) : courses.length === 0 ? (
          <KeptEmpty icon={Video} title="No courses yet"
            sub="Teach once, sell many times. A course is a set of video lessons a guest buys and watches at their own pace."
            action={<button type="button" onClick={openCreate} className={primaryBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add a course</button>} />
        ) : (
          listing
        )}

        <ConfirmSheet open={!!confirmDelete} title="Delete course?" message={confirmDelete ? `"${confirmDelete.title}" and its lessons will be permanently deleted. This cannot be undone.` : ""} confirmLabel="Delete" danger onConfirm={doDelete} onClose={() => setConfirmDelete(null)} />
        {fetched && !(loadError && courses.length === 0) && <Fab onClick={openCreate} icon={Plus} label="Add course" iconOnly className="sm:hidden" />}
      </KeptPage>
    );
  }

  return (
    <div className="mx-auto max-w-7xl">
      <BackButton hasUnsavedChanges={false} />
      <PageHeader
        title="Video Courses"
        subtitle="Sell structured video courses — buy once, watch anytime."
        actions={<Button className="hidden sm:inline-flex" onClick={openCreate}><Plus className="h-4 w-4" />Add Course</Button>}
      />

      {loadError && courses.length === 0 ? (
        <ErrorState message="Couldn’t load your courses." onRetry={fetchCourses} />
      ) : courses.length === 0 ? (
        <EmptyState icon={Video} title="No courses yet" description='Click "Add Course" to create your first video course.' />
      ) : (
        listing
      )}

      <ConfirmSheet open={!!confirmDelete} title="Delete course?" message={confirmDelete ? `"${confirmDelete.title}" and its lessons will be permanently deleted. This cannot be undone.` : ""} confirmLabel="Delete" danger onConfirm={doDelete} onClose={() => setConfirmDelete(null)} />

      {canCreate && <Fab onClick={openCreate} icon={Plus} label="New course" iconOnly className="sm:hidden" />}
    </div>
  );
};

export default Courses;
