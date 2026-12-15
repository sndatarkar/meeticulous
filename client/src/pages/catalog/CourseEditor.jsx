// Add / edit a video course on its own route, like services:
//   /dashboard/course/add-new     /dashboard/course/edit/:id
// Replaces the side-drawer editor on the Courses page. Same fields and calls.
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { getMyCourses, createCourse, updateCourse, deleteCourse, getCourseBuyers } from '../../services/api';
import { useFeature } from '../../context/FeatureContext';
import ThumbnailCropper from '../../components/common/ThumbnailCropper';
import { FormField, Input, Textarea, ConfirmSheet, SegmentedControl } from '../../components/dashboard/ui';
import { EditorPage, EditorSection, KeptError, KeptSkeleton, IconAction, quietBtn } from './KeptKit';
import SellerKycNotice from '../../components/dashboard/SellerKycNotice';

const emptyLesson = () => ({ title: '', video_url: '', is_preview: false });
const emptyForm = { title: '', description: '', price: '', compare_price: '', thumbnail_url: '', delivery_mode: 'watch', access_url: '', lessons: [emptyLesson()] };
const MODES = [
  { value: 'watch', label: 'Watch on Meeticulous' },
  { value: 'online', label: 'Online access (Google Drive)' },
];
// The filled field is cream, and so is a lesson's card: white + a hairline here, or
// the fields read as plain text. `!` because cn() joins classes, it doesn't merge them.
const onCream = '!bg-white ring-1 ring-neutral-300';
const isHttps = (u) => /^https:\/\/\S+$/i.test((u || '').trim());

const fromRow = (c) => ({
  title: c.title, description: c.description || '',
  price: c.price == null ? '' : String(c.price),
  compare_price: c.compare_price == null ? '' : String(c.compare_price),
  thumbnail_url: c.thumbnail_url || '',
  delivery_mode: c.delivery_mode === 'online' ? 'online' : 'watch',
  access_url: c.access_url || '',
  lessons: (c.course_lessons || []).length
    ? [...c.course_lessons].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)).map((l) => ({ title: l.title, video_url: l.video_url || '', is_preview: !!l.is_preview }))
    : [emptyLesson()],
});

/** Creation is open on every plan (pricing v2 §4 item 1 — courses earn the
 *  `courses` commission rate instead), behind an admin kill-switch (fail-open). */
export function useCourseGate() {
  const coursesOn = useFeature('course_purchase');
  return { coursesOn, canCreate: coursesOn };
}

export default function CourseEditor() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { state } = useLocation();
  const backTo = state?.from || '/dashboard/courses';
  const { canCreate } = useCourseGate();

  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState(isEdit ? 'loading' : 'ready');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [buyers, setBuyers] = useState(null);
  const [buyersError, setBuyersError] = useState(false);

  const load = () => {
    setStatus('loading');
    getMyCourses()
      .then(({ data }) => {
        const hit = (data || []).find((c) => String(c.id) === String(id));
        if (hit) { setForm(fromRow(hit)); setStatus('ready'); } else setStatus('missing');
      })
      .catch(() => setStatus('error'));
  };
  useEffect(() => { if (isEdit) load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const online = form.delivery_mode === 'online';
  const showBuyers = isEdit && status === 'ready' && online;
  const loadBuyers = () => {
    setBuyersError(false); setBuyers(null);
    getCourseBuyers(id).then(({ data }) => setBuyers(data || [])).catch(() => setBuyersError(true));
  };
  useEffect(() => { if (showBuyers) loadBuyers(); }, [showBuyers, id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Free plan / kill-switch: the list page shows the upgrade teaser instead.
  if (!canCreate) return <Navigate to="/dashboard/courses" replace />;

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));
  const setLesson = (i, field, v) => setForm((s) => ({ ...s, lessons: s.lessons.map((l, idx) => (idx === i ? { ...l, [field]: v } : l)) }));
  const addLesson = () => setForm((s) => ({ ...s, lessons: [...s.lessons, emptyLesson()] }));
  const removeLesson = (i) => setForm((s) => ({ ...s, lessons: s.lessons.filter((_, idx) => idx !== i) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (online && !isHttps(form.access_url)) { toast.error('Add the https link to your Google Drive folder'); return; }
    const price = form.price === '' || form.price == null ? 0 : Number(form.price);
    const compare = form.compare_price === '' || form.compare_price == null ? null : Number(form.compare_price);
    if (compare != null && !(compare > price)) { toast.error('Original price must be more than your price'); return; }
    const lessons = form.lessons
      .filter((l) => l.title.trim() && (online || l.video_url.trim()))
      .map((l) => ({ title: l.title, video_url: l.video_url, is_preview: !online && !!l.is_preview }));
    if (!lessons.length) { toast.error(online ? 'Add at least one part with a title' : 'Add at least one lesson with a title and video link'); return; }
    setSaving(true);
    try {
      const payload = {
        title: form.title, description: form.description,
        price, compare_price: compare,
        thumbnail_url: form.thumbnail_url, lessons,
        delivery_mode: form.delivery_mode,
        access_url: online ? form.access_url.trim() : '',
      };
      if (isEdit) { await updateCourse(id, payload); toast.success('Course updated!'); }
      else { await createCourse(payload); toast.success('Course created!'); }
      navigate(backTo);
    } catch (err) {
      const data = err.response?.data;
      toast.error(data?.message || 'Failed to save', data?.upgrade_required ? { duration: 5000 } : undefined);
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    try { await deleteCourse(id); toast.success('Course deleted'); navigate('/dashboard/courses'); }
    catch { toast.error('Failed to delete'); }
  };

  const page = (body) => (
    <EditorPage back={backTo} backLabel={backTo === '/dashboard/catalog' ? 'Catalog' : 'Courses'}
      title={isEdit ? (form.title.trim() || 'Edit course') : 'New course'}
      sub={isEdit ? 'Changes show on your page as soon as you save.' : 'Guests can buy it as soon as you save.'}
      formId="course-form" saving={saving} saveLabel={isEdit ? 'Save changes' : 'Create course'}
      onCancel={() => navigate(backTo)} onDelete={isEdit && status === 'ready' ? () => setConfirmDelete(true) : undefined}>
      {body}
    </EditorPage>
  );

  if (status === 'loading') return page(<KeptSkeleton rows={4} />);
  if (status === 'error') return page(<KeptError what="course" onRetry={load} />);
  if (status === 'missing') return page(<KeptError what="course (it may have been deleted)" onRetry={() => navigate('/dashboard/courses')} />);

  return page(<>
    <form id="course-form" onSubmit={handleSubmit} className="flex flex-col gap-6">
      <EditorSection title="Details">
        <FormField label="Title" htmlFor="crs-title" className="mb-0">
          <Input id="crs-title" required placeholder="e.g. The Complete Reels Course" value={form.title} onChange={(e) => set('title', e.target.value)} />
        </FormField>
        <FormField label="Description" htmlFor="crs-desc" className="mb-0">
          <Textarea id="crs-desc" rows={4} placeholder="What will buyers learn?" value={form.description} onChange={(e) => set('description', e.target.value)} />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Price (₹) — 0 for free" htmlFor="crs-price" className="mb-0">
            <Input id="crs-price" type="number" inputMode="decimal" min={0} placeholder="0" value={form.price} onChange={(e) => set('price', e.target.value)} />
          </FormField>
          <FormField label="Original price (₹)" htmlFor="crs-compare" className="mb-0"
            hint="Shown struck through next to your price. Leave empty for no discount.">
            <Input id="crs-compare" type="number" inputMode="decimal" min={0} placeholder="Optional" value={form.compare_price} onChange={(e) => set('compare_price', e.target.value)} />
          </FormField>
        </div>
        <SellerKycNotice paid={Number(form.price) > 0} />
      </EditorSection>

      <EditorSection title="Cover image" sub="16:9. Optional — the card shows a course icon without one.">
        <ThumbnailCropper value={form.thumbnail_url} onChange={(url) => set('thumbnail_url', url)} folder="products" />
      </EditorSection>

      <EditorSection title="How buyers get it">
        <SegmentedControl options={MODES} value={form.delivery_mode} onChange={(v) => set('delivery_mode', v)} />
        {online && (
          <FormField label="Folder link" htmlFor="crs-folder" className="mb-0"
            hint="Buyers never see this link before paying. Share the folder with each buyer's Google email, listed below.">
            <Input id="crs-folder" type="url" placeholder="https://drive.google.com/drive/folders/..." value={form.access_url} onChange={(e) => set('access_url', e.target.value)} />
          </FormField>
        )}
      </EditorSection>

      <EditorSection title={online ? 'Parts' : 'Lessons'} sub={online ? 'List what is in the folder. Each part is just a title.' : 'Each lesson is a title and a video link (YouTube, Vimeo, Drive…).'}>
        <ol className="flex flex-col gap-3">
          {form.lessons.map((l, i) => (
            <li key={i} className="rounded-[20px] bg-cream p-3 sm:p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-[13px] font-semibold text-muted">{online ? 'Part' : 'Lesson'} {i + 1}</span>
                {form.lessons.length > 1 && (
                  <span className="ml-auto"><IconAction icon={Trash2} danger label={`Remove ${online ? 'part' : 'lesson'} ${i + 1}`} onClick={() => removeLesson(i)} /></span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                <FormField label={online ? 'Part title' : 'Lesson title'} htmlFor={`crs-l${i}-title`} className="mb-0">
                  <Input id={`crs-l${i}-title`} aria-label={`${online ? 'Part' : 'Lesson'} ${i + 1} title`} className={onCream} placeholder="e.g. Introduction" value={l.title} onChange={(e) => setLesson(i, 'title', e.target.value)} />
                </FormField>
                {!online && (
                  <FormField label="Video link" htmlFor={`crs-l${i}-video`} className="mb-0">
                    <Input id={`crs-l${i}-video`} aria-label={`Lesson ${i + 1} video link`} className={onCream} type="url" placeholder="https://youtube.com/watch?v=..." value={l.video_url} onChange={(e) => setLesson(i, 'video_url', e.target.value)} />
                  </FormField>
                )}
              </div>
              {!online && (
                <label className="mt-2 flex min-h-11 w-fit items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={!!l.is_preview} onChange={(e) => setLesson(i, 'is_preview', e.target.checked)} />
                  Free preview
                </label>
              )}
            </li>
          ))}
        </ol>
        {!online && <p className="text-xs text-muted">Anyone can watch preview parts before buying.</p>}
        <button type="button" onClick={addLesson} className={quietBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add {online ? 'part' : 'lesson'}</button>
      </EditorSection>

      {showBuyers && (
        <EditorSection title="Buyers to share with" sub="Share the Drive folder with each Google email below.">
          {buyersError && <KeptError what="buyers" onRetry={loadBuyers} />}
          {buyers && buyers.length === 0 && <p className="text-sm text-muted">No buyers yet.</p>}
          <ul className="flex flex-col gap-2">
            {(buyers || []).map((b, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-cream px-3 py-2 text-sm text-ink">
                <span className="font-semibold">{b.buyer_name || 'Buyer'}</span>
                <span className="text-muted">·</span>
                <span className="min-w-0 flex-1 truncate">{b.buyer_google_email || 'No Google email'}</span>
                {b.buyer_google_email && (
                  <IconAction icon={Copy} label={`Copy ${b.buyer_google_email}`}
                    onClick={() => navigator.clipboard?.writeText(b.buyer_google_email).then(() => toast.success('Copied'), () => {})} />
                )}
                <span className="text-muted">{b.created_at ? new Date(b.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : ''}</span>
              </li>
            ))}
          </ul>
        </EditorSection>
      )}
    </form>
    <ConfirmSheet open={confirmDelete} title="Delete course?"
      message={`"${form.title}" and its lessons will be permanently deleted. This cannot be undone.`}
      confirmLabel="Delete" danger onConfirm={doDelete} onClose={() => setConfirmDelete(false)} />
  </>);
}
