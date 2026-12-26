import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getMyCourses } from "../services/api";
import BackButton from "../components/common/BackButton";
import ComingSoonTeaser from "../components/dashboard/ComingSoonTeaser";
import { Plus, Video } from "lucide-react";
import useFeatureFlags from "../hooks/useFeatureFlags";
import { useCourseGate } from "./catalog/CourseEditor";
import { byHostOrder, normalise } from "./catalog/catalogModel";
import ItemCard, { ItemGrid } from "./catalog/ItemCard";
import useItemActions from "./catalog/useItemActions";
import {
  KeptPage, KeptHeader, KeptEmpty,
  KeptError, KeptSkeleton, primaryBtn,
} from "./catalog/KeptKit";
import toast from "react-hot-toast";
import {
  PageHeader, Button, EmptyState, ErrorState, Fab,
} from "../components/dashboard/ui";

// Create and edit live on their own routes (catalog/CourseEditor):
//   /dashboard/course/add-new   /dashboard/course/edit/:id
const ADD = "/dashboard/course/add-new";

const Courses = () => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState([]);
  const [loadError, setLoadError] = useState(false);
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
  const items = courses.map((row) => normalise(row, "course")).filter(Boolean).sort(byHostOrder);
  const actions = useItemActions({ items, onChanged: fetchCourses });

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

  const listing = items.length > 0 && (
    <ItemGrid label="Your courses">
      {items.map((it) => (
        <li key={it.id} className="min-w-0">
          <ItemCard item={it} onOpen={actions.opener(it)} onToggle={() => actions.toggle(it)}
            busy={actions.busyId === it.id} menu={actions.menu(it)} />
        </li>
      ))}
    </ItemGrid>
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

        {actions.dialogs}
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

      {actions.dialogs}

      {canCreate && <Fab onClick={openCreate} icon={Plus} label="New course" iconOnly className="sm:hidden" />}
    </div>
  );
};

export default Courses;
