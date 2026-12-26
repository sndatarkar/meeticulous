import { RichEditor, TagInput, FAQBuilder } from '../../components/dashboard/ListingFields';
import { overviewHtml, overviewText } from '../../utils/productOverview';
// Add / edit a video course on its own route, like services:
//   /dashboard/course/add-new     /dashboard/course/edit/:id
// Replaces the side-drawer editor on the Courses page. Same fields and calls.
import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import { Copy, Plus, Trash2 } from 'lucide-react';
import { getMyCourses, createCourse, updateCourse, deleteCourse, getCourseBuyers } from '../../services/api';
import { useFeature } from '../../context/FeatureContext';
import ThumbnailCropper from '../../components/common/ThumbnailCropper';
import { FormField, FieldError, FieldErrors, Input, Textarea, ConfirmSheet, SegmentedControl, useFieldErrors } from '../../components/dashboard/ui';
import { EditorPage, EditorSection, KeptError, KeptSkeleton, IconAction, quietBtn } from './KeptKit';
import { courseDuration } from '../../utils/courseDuration';
import { priceTooLow } from '../../utils/minPrice';
import { sampleCourse } from './sampleCourse';
import useFormDraft from '../../hooks/useFormDraft';
import SellerKycNotice from '../../components/dashboard/SellerKycNotice';

const emptyDetails = { overview: '', language: '', outcomes: [], included_items: [], audience: [], prerequisites: [], faqs: [], important_note: '' };
const detailLists = [
  ['outcomes', "What you'll learn", 'e.g. Build a portfolio'],
  ['included_items', "What's included", 'e.g. Workbook and templates'],
  ['audience', 'Who this course is for', 'e.g. First-time founders'],
  ['prerequisites', 'Prerequisites', 'e.g. Basic Excel skills'],
];
const emptyLesson = () => ({ minutes: '', title: '', video_url: '', is_preview: false });
const emptyForm = { ...emptyDetails, title: '', description: '', price: '', compare_price: '', thumbnail_url: '', delivery_mode: 'watch', access_url: '', lessons: [emptyLesson()] };
const MODES = [
  { value: 'watch', label: 'Watch on Meeticulous' },
  { value: 'online', label: 'Online access (Google Drive)' },
];
// The filled field is cream, and so is a lesson's card: white + a hairline here, or
// the fields read as plain text. `!` because cn() joins classes, it doesn't merge them.
const onCream = '!bg-white !border !border-neutral-200';
const isHttps = (u) => /^https:\/\/\S+$/i.test((u || '').trim());

const fromRow = (c) => ({
  ...emptyDetails, ...c.public_details,
  title: c.title, description: c.description || '',
  price: c.price == null ? '' : String(c.price),
  compare_price: c.compare_price == null ? '' : String(c.compare_price),
  thumbnail_url: c.thumbnail_url || '',
  delivery_mode: c.delivery_mode === 'online' ? 'online' : 'watch',
  access_url: c.access_url || '',
  lessons: (c.course_lessons || []).length
    ? [...c.course_lessons].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)).map((l, i) => ({ minutes: c.public_details?.lesson_minutes?.[i] ?? '', title: l.title, video_url: l.video_url || '', is_preview: !!l.is_preview }))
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
  const { state, search } = useLocation();
  const duplicateId = !isEdit && state?.duplicateId;
  const sourceId = id || duplicateId;
  const sample = import.meta.env.DEV && !isEdit && new URLSearchParams(search).get('sample') === sampleCourse.slug;
  const backTo = state?.from || '/dashboard/courses';
  const { canCreate } = useCourseGate();

  const [form, setForm] = useState(() => sample ? fromRow(sampleCourse) : emptyForm);
  const [base, setBase] = useState(form); // the form as it opened
  const [status, setStatus] = useState(sourceId ? 'loading' : 'ready');
  const requiredMark = <span className="text-red-500" aria-hidden="true">*</span>;
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [buyers, setBuyers] = useState(null);
  const [buyersError, setBuyersError] = useState(false);

  const load = () => {
    setStatus('loading');
    getMyCourses()
      .then(({ data }) => {
        const hit = (data || []).find((c) => String(c.id) === String(sourceId));
        if (!hit) return setStatus('missing');
        const initial = fromRow(hit);
        if (duplicateId) initial.title += ' (copy)';
        setForm(initial);
        setBase(initial);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  };
  useEffect(() => { if (sourceId) load(); }, [sourceId]); // eslint-disable-line react-hooks/exhaustive-deps

  const online = form.delivery_mode === 'online';
  const numbers = () => ({
    price: Number(form.price),
    compare: form.compare_price === '' || form.compare_price == null ? null : Number(form.compare_price),
    minutes: form.lessons.map(l => Number(l.minutes)),
  });
  const fields = useFieldErrors(() => {
    const { price, compare, minutes } = numbers();
    return {
      'crs-title': !form.title.trim() && 'Enter a course title.',
      'crs-language': !form.language.trim() && 'Enter a course language.',
      'crs-price': form.price === '' || form.price == null ? 'Enter a price or use 0 for a free course.' : priceTooLow(price, 'courses'),
      'crs-compare': compare != null && !(compare > price) && 'Original price must be more than your price',
      'crs-desc': !form.description.trim() && 'Enter a short summary.',
      'crs-folder': online && !isHttps(form.access_url) && 'Add the https link to your Google Drive folder',
      'crs-lessons': !form.lessons.length && 'Add at least one lesson or part.',
      ...Object.fromEntries(form.lessons.flatMap((l, i) => [
        [`crs-lesson-${i}`, !l.title.trim() && 'Enter a title.'],
        [`crs-video-${i}`, !online && !l.video_url.trim() && 'Add a video link.'],
        [`crs-duration-${i}`, !(Number.isInteger(minutes[i]) && minutes[i] >= 1 && minutes[i] <= 1440) && 'Enter 1 to 1,440 minutes.'],
      ])),
      'course-overview': !overviewText(form.overview).trim() && 'Enter a course overview.',
      'crs-outcomes': !form.outcomes.length && 'Add at least one learning outcome.',
      'crs-included_items': !form.included_items.length && 'Add at least one included item.',
      'crs-faqs': !form.faqs.length ? 'Add at least one FAQ.'
        : form.faqs.some(f => !f.question.trim() || !f.answer.trim()) && 'Complete or remove the unfinished FAQ.',
    };
  });
  const showBuyers = isEdit && status === 'ready' && online;
  const loadBuyers = () => {
    setBuyersError(false); setBuyers(null);
    getCourseBuyers(id).then(({ data }) => setBuyers(data || [])).catch(() => setBuyersError(true));
  };
  useEffect(() => { if (showBuyers) loadBuyers(); }, [showBuyers, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = useFormDraft({
    name: `course:${isEdit ? 'edit' : duplicateId ? 'copy' : 'new'}:${sourceId || ''}`,
    base, value: form, restore: setForm, ready: status === 'ready' && !sample,
  });
  const cancel = () => { draft.clear(); navigate(backTo); };

  // Free plan / kill-switch: the list page shows the upgrade teaser instead.
  if (!canCreate) return <Navigate to="/dashboard/courses" replace />;

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));
  const setLesson = (i, field, v) => setForm((s) => ({ ...s, lessons: s.lessons.map((l, idx) => (idx === i ? { ...l, [field]: v } : l)) }));
  const addLesson = () => setForm((s) => ({ ...s, lessons: [...s.lessons, emptyLesson()] }));
  const removeLesson = (i) => setForm((s) => ({ ...s, lessons: s.lessons.filter((_, idx) => idx !== i) }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sample) return toast('Local sample only. Publishing is disabled.');
    if (fields.stop(e.currentTarget)) return;
    const { price, compare, minutes } = numbers();
    const lessons = form.lessons.map(l => ({
      title: l.title.trim(), video_url: l.video_url.trim(), is_preview: !online && !!l.is_preview,
    }));
    const details = {
      overview: overviewHtml(form.overview), lesson_minutes: minutes,
      language: form.language.trim(), important_note: form.important_note.trim(), faqs: form.faqs,
      ...Object.fromEntries(detailLists.map(([key]) => [key, form[key]])),
    };
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(), description: form.description,
        public_details: details,
        price, compare_price: compare,
        thumbnail_url: form.thumbnail_url, lessons,
        delivery_mode: form.delivery_mode,
        access_url: online ? form.access_url.trim() : '',
      };
      if (isEdit) { await updateCourse(id, payload); toast.success('Course updated!'); }
      else { await createCourse(payload); toast.success('Course created!'); }
      draft.clear();
      navigate(backTo);
    } catch (err) {
      toastError(err, 'Failed to save'); // a plan limit carries the "See Pro" link (audit F16)
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    try { await deleteCourse(id); draft.clear(); toast.success('Course deleted'); navigate('/dashboard/courses'); }
    catch (err) { toastError(err, 'Could not delete'); setConfirmDelete(false); } // 409 = sold, hide instead
  };

  const page = (body) => (
    <EditorPage back={backTo} backLabel={backTo === '/dashboard/catalog' ? 'Catalog' : 'Courses'}
      title={isEdit ? (form.title.trim() || 'Edit course') : 'New course'}
      sub={sample ? 'Local sample only. Publishing is disabled.' : isEdit ? 'Changes show on your page as soon as you save.' : 'Save your course, then enable it on the Courses page.'}
      formId="course-form" saving={saving} saveLabel={isEdit ? 'Save changes' : 'Create course'}
      draft={draft} onCancel={cancel} onDelete={isEdit && status === 'ready' ? () => setConfirmDelete(true) : undefined}>
      {body}
    </EditorPage>
  );

  if (status === 'loading') return page(<KeptSkeleton rows={4} />);
  if (status === 'error') return page(<KeptError what="course" onRetry={load} />);
  if (status === 'missing') return page(<KeptError what="course (it may have been deleted)" onRetry={() => navigate('/dashboard/courses')} />);

  return page(<>
    <FieldErrors value={fields}>
    <form id="course-form" onSubmit={handleSubmit} noValidate onInput={fields.onInput} className="flex min-w-0 flex-col gap-4 lg:gap-6">
      <EditorSection title="Basic information">
        <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 space-y-3">
            <FormField label="Title" required htmlFor="crs-title" className="mb-0">
              <Input id="crs-title" aria-label="Title" required placeholder="e.g. Build Your First Website" value={form.title} onChange={e => set('title', e.target.value)} />
            </FormField>
            <FormField label="Course language" required htmlFor="crs-language" className="mb-0">
              <Input required id="crs-language" maxLength={80} placeholder="e.g. English" value={form.language} onChange={e => set('language', e.target.value)} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Price (₹)" required htmlFor="crs-price" className="mb-0">
                <Input required id="crs-price" type="number" inputMode="decimal" min={0} step="0.01" placeholder="0 for free" value={form.price} onChange={e => set('price', e.target.value)} />
              </FormField>
              <FormField label="Original price (₹)" htmlFor="crs-compare" className="mb-0">
                <Input id="crs-compare" type="number" inputMode="decimal" min={0} step="0.01" placeholder="Optional" value={form.compare_price} onChange={e => set('compare_price', e.target.value)} />
              </FormField>
            </div>
            <SellerKycNotice paid={Number(form.price) > 0} />
            <FormField label="Short summary" required htmlFor="crs-desc" hint="Shown on the course page and at checkout.">
              <Textarea required id="crs-desc" rows={2} placeholder="What will learners be able to do after this course?" value={form.description} onChange={e => set('description', e.target.value)} />
            </FormField>
          </div>
          <div className="min-w-0 space-y-3">
            <ThumbnailCropper value={form.thumbnail_url} onChange={url => set('thumbnail_url', url)} folder="products" maxPreviewHeight="none"
              label={<p className="mb-1 text-sm font-semibold text-ink">Thumbnail <span className="text-xs font-normal text-neutral-400">(optional)</span></p>} />
          </div>
        </div>
      </EditorSection>

      <EditorSection title="Course content">
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0">
            <p className="mb-1 text-sm font-semibold text-ink">How learners get access</p>
            <SegmentedControl options={MODES} value={form.delivery_mode} onChange={v => set('delivery_mode', v)}
              className="[&>button]:min-w-0 [&>button]:flex-1 [&>button]:whitespace-normal [&>button]:px-2" />
          </div>
          {online ? (
            <FormField label="Folder link" required htmlFor="crs-folder" className="mb-0"
              hint="Share the folder with each learner’s Google email after enrollment.">
              <Input id="crs-folder" aria-label="Folder link" required type="url" placeholder="https://drive.google.com/drive/folders/..." value={form.access_url} onChange={e => set('access_url', e.target.value)} />
            </FormField>
          ) : (
            <p className="self-center text-xs leading-snug text-muted">
              Add a video link for each lesson. Anyone can watch lessons marked <strong>Free preview</strong> before enrolling.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-maroon-100 pt-3">
          <h3 className="text-base font-bold text-ink">{online ? 'Parts' : 'Lessons'} <span className="text-red-500">*</span></h3>
          <span className="text-xs text-muted">
            {form.lessons.length} {online ? 'part' : 'lesson'}{form.lessons.length !== 1 && 's'}
            {form.lessons.every(l => Number(l.minutes) > 0) && (
              <> · <span>Total duration: {courseDuration(form.lessons.reduce((sum, l) => sum + Number(l.minutes), 0))}</span></>
            )}
          </span>
        </div>
        <ol className="space-y-2">
          {form.lessons.map((l, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-xl bg-cream p-3 lg:flex-row lg:items-end lg:gap-4">
              <div className="flex flex-wrap items-center gap-3 lg:order-last lg:h-11 lg:shrink-0">
                <span className="mr-auto text-sm font-semibold text-ink lg:hidden">{online ? 'Part' : 'Lesson'} {i + 1}</span>
                {!online && (
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
                    <input type="checkbox" className="!m-0 !h-4 !min-h-0 !w-4 shrink-0 accent-maroon"
                      checked={!!l.is_preview} onChange={e => setLesson(i, 'is_preview', e.target.checked)} />
                    Free preview
                  </label>
                )}
                {form.lessons.length > 1 && (
                  <IconAction icon={Trash2} danger label={`Remove ${online ? 'part' : 'lesson'} ${i + 1}`} onClick={() => removeLesson(i)} />
                )}
              </div>
              <div className={online ? 'grid min-w-0 flex-1 gap-2 grid-cols-[minmax(0,1fr)_8rem]' : 'grid min-w-0 flex-1 gap-2 grid-cols-[minmax(0,1fr)_8rem] md:grid-cols-[1fr_1.3fr_9rem] sm:gap-3'}>
                <FormField label={<>{online ? "Part" : "Lesson"}<span className="hidden lg:inline"> {i + 1}</span> title</>} required htmlFor={`crs-lesson-${i}`} className="mb-0 min-w-0">
                  <Input id={`crs-lesson-${i}`} required className={onCream} maxLength={300} aria-label={`${online ? 'Part' : 'Lesson'} ${i + 1} title`} placeholder={online ? 'Part title' : 'Lesson title'} value={l.title} onChange={e => setLesson(i, 'title', e.target.value)} />
                </FormField>
                {!online && (
                  <FormField label="Video link" required htmlFor={`crs-video-${i}`} className="mb-0 min-w-0 max-md:col-span-2 max-md:row-start-2">
                    <Input id={`crs-video-${i}`} required className={onCream} maxLength={2000} aria-label={`Lesson ${i + 1} video link`} type="url" placeholder="YouTube, Vimeo or Drive" value={l.video_url} onChange={e => setLesson(i, 'video_url', e.target.value)} />
                  </FormField>
                )}
                <FormField label="Duration (min)" required htmlFor={`crs-duration-${i}`} className="mb-0 min-w-0">
                  <Input id={`crs-duration-${i}`} required className={onCream} aria-label={`Duration in minutes for ${online ? 'part' : 'lesson'} ${i + 1}`} type="number" min={1} max={1440} step={1}
                    placeholder="Minutes" value={l.minutes} onChange={e => setLesson(i, 'minutes', e.target.value)} />
                </FormField>
              </div>
            </li>
          ))}
        </ol>
        <FieldError id="crs-lessons" />
        <button type="button" id="crs-lessons" onClick={addLesson} className={quietBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add {online ? 'part' : 'lesson'}</button>
      </EditorSection>

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <EditorSection title={<>Overview {requiredMark}</>} sub="Shown in the Overview tab on your course page.">
            <RichEditor required id="course-overview" subject="course" value={form.overview} onChange={v => set('overview', v)} />
            <FieldError id="course-overview" />
          </EditorSection>
          <EditorSection title={<>FAQs {requiredMark}</>} sub="Add at least one question and answer. Up to 15 FAQs.">
            <div id="crs-faqs">
              <FAQBuilder value={form.faqs} onChange={v => set('faqs', v)} maxItems={15} questionLimit={240} answerLimit={2000} />
              <FieldError id="crs-faqs" />
            </div>
          </EditorSection>
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <EditorSection title="Course details" sub="Press Enter or comma after each item.">
            {detailLists.map(([key, label, example]) => {
              const required = key === "outcomes" || key === "included_items";
              return (
                <FormField key={key} required={required} label={label} htmlFor={`crs-${key}`} className="mb-0">
                  <TagInput required={required} id={`crs-${key}`} value={form[key]} onChange={v => set(key, v)} placeholder={example} />
                </FormField>
              );
            })}
          </EditorSection>
          <EditorSection title="Important notes" sub="Optional information learners should know before enrolling.">
            <Textarea aria-label="Important notes" rows={4} maxLength={2000} value={form.important_note} onChange={e => set('important_note', e.target.value)} />
          </EditorSection>
        </div>
      </div>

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
    </FieldErrors>
    <ConfirmSheet open={confirmDelete} title="Delete course?"
      message={`"${form.title}" and its lessons will be permanently deleted. This cannot be undone.`}
      confirmLabel="Delete" danger onConfirm={doDelete} onClose={() => setConfirmDelete(false)} />
  </>);
}
