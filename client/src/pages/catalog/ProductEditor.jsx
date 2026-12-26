import { RichEditor, TagInput, FAQBuilder } from '../../components/dashboard/ListingFields';
import { overviewHtml, overviewText } from '../../utils/productOverview';
// Add / edit a digital product on its own route, like services:
//   /dashboard/product/add-new     /dashboard/product/edit/:id
// Replaces the side-drawer editor on the Products page (and the add-new hook that
// raced itself shut). Same fields, same API calls, same server validation.
import { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import { priceTooLow } from '../../utils/minPrice';
import {
  getMyProducts, createProduct, updateProduct, deleteProduct, uploadProductFile,
  getProductFileOptions, uploadProductFileDirect,
} from '../../services/api';
import ThumbnailCropper from '../../components/common/ThumbnailCropper';
import { FormField, Input, Select, Textarea, ConfirmSheet, FieldError, FieldErrors, useFieldErrors } from '../../components/dashboard/ui';
import { EditorPage, EditorSection, KeptError, KeptSkeleton } from './KeptKit';
import SellerKycNotice from '../../components/dashboard/SellerKycNotice';
import useProductGate from './useProductGate';
import useFormDraft from '../../hooks/useFormDraft';

export const PRODUCT_TYPES = [
  { value: 'pdf', label: 'PDF' },
  { value: 'template', label: 'Template' },
  { value: 'ebook', label: 'eBook' },
  { value: 'prompt_pack', label: 'Prompt Pack' },
  { value: 'resource', label: 'Resource' },
  { value: 'other', label: 'Other' },
];

const PRODUCT_FILE_EXTS = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'zip', 'epub', 'mp3', 'png', 'jpg'];
const MAX_PRODUCT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

const formatBytes = (n) => {
  if (!n && n !== 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

// Native file input keeps its testid + accept attrs; styled to match the kit.
const fileInputCls =
  'block w-full min-w-0 max-w-full rounded-[16px] bg-cream text-sm text-ink ' +
  'file:mr-3 file:border-0 file:bg-blush file:px-3 file:py-2.5 file:text-sm file:font-semibold file:text-maroon ' +
  'focus:outline-none focus-visible:ring-[3px] focus-visible:ring-rose disabled:opacity-60';

const emptyForm = {
  title: '', type: 'pdf', price: '', file_url: '', product_url: '', thumbnail_url: '',
  file_name: '', file_size_bytes: null,
  short_description: '', long_description: '', included_items: [], important_note: '', faqs: [],
};

const fromRow = (p) => ({
  title: p.title, type: p.type,
  short_description: p.short_description || (p.description?.length <= 320 ? p.description : ''), long_description: p.long_description || (p.description !== p.short_description ? p.description : '') || '',
  included_items: p.included_items || [], important_note: p.important_note || '',
  faqs: (p.faqs || []).map(f => ({ question: f.question ?? f.q ?? '', answer: f.answer ?? f.a ?? '' })),
  price: p.price == null ? '' : String(p.price),
  file_url: p.file_url || '', product_url: p.product_url || '', thumbnail_url: p.thumbnail_url || '',
  file_name: p.file_name || '', file_size_bytes: p.file_size_bytes ?? null,
});

// The server's field names → our fields' ids.
const SERVER_FIELDS = {
  title: 'prod-title', type: 'prod-type', price: 'prod-price', short_description: 'prod-summary', long_description: 'prod-overview',
  faqs: 'prod-faqs', included_items: 'prod-included', important_note: 'prod-note', file_url: 'prod-file-url', product_url: 'prod-url',
};

export default function ProductEditor() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { state } = useLocation();
  const sourceId = id || state?.duplicateId;
  const enabling = isEdit && !!state?.enableFields?.length;
  const backTo = state?.from || '/dashboard/products';
  const { canCreate, plansLoaded } = useProductGate();

  const [form, setForm] = useState(emptyForm);
  const [base, setBase] = useState(emptyForm); // the form as it opened
  const [status, setStatus] = useState(sourceId ? 'loading' : 'ready'); // loading | ready | missing | error
  const [original, setOriginal] = useState(null);
  const [saving, setSaving] = useState(false);
  const [fileUploading, setFileUploading] = useState(false);
  const [fileError, setFileError] = useState('');
  const [directMaxBytes, setDirectMaxBytes] = useState(null); // set only when direct upload is on
  const [progress, setProgress] = useState(null); // percent, direct upload only
  const maxBytes = directMaxBytes || MAX_PRODUCT_FILE_BYTES;
  const maxLabel = `${Math.round(maxBytes / (1024 * 1024))} MB`;
  const [confirmDelete, setConfirmDelete] = useState(false);
  const uploadRef = useRef(null); // AbortController of the running upload

  // Leaving the page or opening another product stops the upload.
  useEffect(() => () => {
    if (!uploadRef.current) return;
    uploadRef.current.abort();
    uploadRef.current = null;
    setFileUploading(false);
  }, [sourceId, isEdit]);

  useEffect(() => {
    if (!fileUploading) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [fileUploading]);

  const load = () => {
    setStatus('loading');
    getMyProducts()
      .then(({ data }) => {
        const hit = (data || []).find((p) => String(p.id) === String(sourceId));
        if (!hit) return setStatus('missing');
        const fields = fromRow(hit);
        if (isEdit) setOriginal(fields);
        const opened = isEdit ? fields : { ...fields, title: ('Copy of ' + fields.title).slice(0, 200) };
        setForm(opened);
        setBase(opened);
        setStatus('ready');
      })
      .catch(() => setStatus('error'));
  };
  useEffect(() => { if (sourceId) load(); }, [sourceId, isEdit]); // eslint-disable-line react-hooks/exhaustive-deps

  const draft = useFormDraft({
    name: `product:${isEdit ? 'edit' : sourceId ? 'copy' : 'new'}:${sourceId || ''}`,
    base, value: form, restore: setForm, ready: status === 'ready',
  });
  const includedItems = () => form.included_items.map(item => item.trim()).filter(Boolean);
  const fields = useFieldErrors(() => {
    const items = includedItems();
    return {
      'prod-title': form.title.trim().length < 3 && 'Enter a title with at least 3 characters.',
      'prod-type': !form.type && 'Choose a product type.',
      'prod-price': form.price === '' || form.price == null ? 'Enter a price or use 0 for a free product.' : priceTooLow(form.price, 'products'),
      'prod-summary': !form.short_description.trim() && 'Enter a short summary.',
      'prod-overview': !overviewText(form.long_description).trim() ? 'Enter a product overview.'
        : form.long_description.length > 20000 && 'Keep the formatted overview within 20,000 characters.',
      'prod-faqs': !form.faqs.length ? 'Add at least one FAQ.'
        : form.faqs.some(f => !f.question.trim() || !f.answer.trim()) && 'Complete each question and answer or remove the unfinished FAQ.',
      'prod-included': !items.length ? 'Add at least one included item.'
        : (items.length > 24 || items.some(item => item.length > 160)) && 'Use up to 24 included items, each 160 characters or fewer.',
      'prod-file-url': !/^https?:\/\//i.test(form.file_url.trim()) && 'Upload a file or enter a valid HTTP or HTTPS file URL.',
    };
  });
  const cancel = () => { draft.clear(); navigate(backTo); };

  // Until this answers, or if it fails, the 2 MB limit and the usual upload stay.
  useEffect(() => {
    Promise.resolve()
      .then(() => getProductFileOptions())
      .then(({ data }) => {
        if (!data?.direct) return;
        setDirectMaxBytes(data.max_bytes);
        setFileError((error) => (error.startsWith('File must be under') ? '' : error));
      })
      .catch(() => {});
  }, []);

  // A plan without products sees the upsell on the list, not an empty form.
  if (!isEdit && plansLoaded && !canCreate) return <Navigate to="/dashboard/products" replace />;

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleFilePick = async (file) => {
    if (!file) return;
    setFileError('');
    const ext = file.name.toLowerCase().split('.').pop();
    if (!PRODUCT_FILE_EXTS.includes(ext)) {
      setFileError('File type not supported. Allowed: PDF, DOC(X), PPT(X), XLS(X), ZIP, EPUB, MP3, PNG, JPG.');
      return;
    }
    if (file.size > maxBytes) { setFileError(`File must be under ${maxLabel}.`); return; }
    setFileUploading(true);
    setProgress(null);
    const controller = new AbortController();
    const { signal } = controller;
    uploadRef.current = controller;
    try {
      const { data } = directMaxBytes
        ? await uploadProductFileDirect(file, setProgress, signal)
        : await uploadProductFile(file);
      if (signal.aborted) return;
      setForm((f) => ({ ...f, file_url: data.url, file_name: data.name, file_size_bytes: data.size }));
      toast.success('File uploaded');
    } catch (err) {
      if (signal.aborted) return;
      setFileError(err.putFailed
        ? 'Upload failed. Check your connection and try again.'
        : err.response?.data?.message || 'Upload failed');
    } finally {
      if (!signal.aborted) setFileUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (fileUploading) return toast.error('Wait for the upload to finish.');
    if (fields.stop(e.currentTarget)) return;
    const included_items = includedItems();
    setSaving(true);
    try {
      const payload = { ...form, title: form.title.trim(), short_description: form.short_description.trim(), file_url: form.file_url.trim(), included_items, price: Number(form.price) };
      // Legacy listings still read description. Leave it untouched on unrelated edits.
      if (!original || original.short_description !== form.short_description || original.long_description !== form.long_description) {
        payload.description = (form.short_description.trim() || overviewText(form.long_description).trim()).slice(0, 2000);
      }
      if (enabling) payload.is_active = true;
      if (isEdit) { await updateProduct(id, payload); toast.success(enabling ? 'Product enabled!' : 'Product updated!'); }
      else { await createProduct(payload); toast.success('Product created!'); }
      draft.clear();
      navigate(backTo);
    } catch (err) {
      const data = err.response?.data;
      // Surface the specific field error(s) from the 422 validator instead of the
      // generic "Validation failed" — e.g. "Invalid product URL" tells the host to
      // add https://, rather than leaving them stuck with no clue which field failed.
      const fieldMsg = Array.isArray(data?.errors) && data.errors.length
        ? data.errors.map((x) => x.message).join(' · ')
        : null;
      // A plan limit gets the toast with the "See Pro" link (audit F16).
      if (data?.upgrade_required) toastError(err, 'Failed to save');
      else if (fields.server(err, SERVER_FIELDS)) return; // said under the field
      else toast.error(fieldMsg || data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    try { await deleteProduct(id); draft.clear(); toast.success('Product deleted'); navigate('/dashboard/products'); }
    catch (err) { toastError(err, 'Could not delete'); setConfirmDelete(false); } // 409 = sold, hide instead
  };

  const page = (body) => (
    <EditorPage back={backTo} backLabel={backTo === '/dashboard/catalog' ? 'Catalog' : 'Products'}
      title={isEdit ? (form.title.trim() || 'Edit product') : 'New product'}
      sub={enabling ? 'Review the required details before publishing.' : isEdit ? 'Changes show on your page as soon as you save.' : 'Guests can buy it as soon as you save.'}
      formId="product-form" saving={saving || fileUploading} saveLabel={enabling ? 'Save and enable' : isEdit ? 'Save changes' : 'Create product'}
      draft={draft} onCancel={cancel} onDelete={isEdit && status === 'ready' ? () => setConfirmDelete(true) : undefined}>
      {enabling && status === 'ready' && (
        <p role="status" className="mb-4 rounded-xl bg-blush px-4 py-3 text-sm text-maroon">
          To enable this product, complete or review these fields: {state.enableFields.join(', ')}.
        </p>
      )}
      {body}
    </EditorPage>
  );

  if (status === 'loading') return page(<KeptSkeleton rows={4} />);
  if (status === 'error') return page(<KeptError what="product" onRetry={load} />);
  if (status === 'missing') return page(<KeptError what="product (it may have been deleted)" onRetry={() => navigate('/dashboard/products')} />);

  return page(<>
    <FieldErrors value={fields}>
    <form id="product-form" onSubmit={handleSubmit} noValidate onInput={fields.onInput} className="flex min-w-0 flex-col gap-4 lg:gap-6">
      <EditorSection title="Basic information">
        <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:gap-6">
          <div className="min-w-0 space-y-3">
            <FormField label="Title" required htmlFor="prod-title" className="mb-0">
              <Input id="prod-title" type="text" required minLength={3} maxLength={200} placeholder="e.g. UI Component Kit" value={form.title} onChange={(e) => set('title', e.target.value)} />
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Type" required htmlFor="prod-type" className="mb-0">
                <Select id="prod-type" value={form.type} onChange={(e) => set('type', e.target.value)}>
                  {PRODUCT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </Select>
              </FormField>
              <FormField label="Price (₹)" required htmlFor="prod-price" className="mb-0">
                <Input id="prod-price" required type="number" inputMode="decimal" min={0} max={100000} step="0.01" placeholder="0 for free" value={form.price} onChange={(e) => set('price', e.target.value)} />
              </FormField>
            </div>
            <SellerKycNotice paid={Number(form.price) > 0} />
            <FormField label="Short summary" required htmlFor="prod-summary" hint="Shown in the catalog, product header and checkout. Up to 320 characters.">
              <Textarea id="prod-summary" required rows={2} maxLength={320} value={form.short_description} onChange={e => set('short_description', e.target.value)} />
            </FormField>
          </div>
          <div className="min-w-0 space-y-3">
            <ThumbnailCropper
              value={form.thumbnail_url}
              onChange={url => set('thumbnail_url', url)}
              folder="products"
              label={<p className="mb-1 text-sm font-semibold text-ink">Thumbnail <span className="text-xs font-normal text-neutral-400">(optional — we'll use a Meeticulous card if you skip)</span></p>}
            />
          </div>
        </div>
      </EditorSection>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:gap-6 [&>section]:min-w-0">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <EditorSection title={<>Overview <span className="text-red-500">*</span></>} sub="Shown in the Overview tab on your product page.">
            <RichEditor required id="prod-overview" subject="product" value={overviewHtml(form.long_description)} onChange={v => set('long_description', v)} />
            <FieldError id="prod-overview" />
            <p className={form.long_description.length > 20000 ? 'text-right text-xs text-red-500' : 'text-right text-xs text-muted'}>
              {form.long_description.length.toLocaleString()} / 20,000
            </p>
          </EditorSection>
          <EditorSection title={<>FAQs <span className="text-red-500">*</span></>} sub="Add at least one question and answer. Up to 15 FAQs.">
            <div id="prod-faqs">
              <FAQBuilder value={form.faqs} onChange={v => set('faqs', v)} maxItems={15} questionLimit={240} answerLimit={2000} />
              <FieldError id="prod-faqs" />
            </div>
          </EditorSection>
        </div>
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <EditorSection title={<>What's Included <span className="text-red-500">*</span></>} sub="Add 1–24 items. Press Enter or comma after each item.">
            <TagInput required id="prod-included" value={form.included_items} onChange={v => set('included_items', v)} placeholder="Type and press Enter…" />
            <FieldError id="prod-included" />
          </EditorSection>
          <EditorSection title="Important Notes" sub="Optional · Shown under How you get it.">
            <Textarea id="prod-note" aria-label="Important notes" rows={4} maxLength={1200} value={form.important_note} onChange={e => set('important_note', e.target.value)} placeholder="e.g. You need a Figma account to use the templates." />
            <FieldError id="prod-note" />
          </EditorSection>
          <EditorSection title={<>File delivery <span className="text-red-500">*</span></>} sub="Upload a file or paste a shareable file URL. Only one is required.">
            <FormField
              label={<>Upload file <span className="font-normal text-faint">(PDF, DOC, PPT, XLS, ZIP, EPUB, MP3, PNG, JPG — max {maxLabel})</span></>}
              className="mb-0"
            >
              <input type="file" data-testid="product-file-input"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.epub,.mp3,.png,.jpg"
                className={fileInputCls} disabled={fileUploading}
                onChange={(e) => {
                  handleFilePick(e.target.files?.[0]);
                  e.target.value = ''; // so the same file can be picked again after a failure
                }} />
              <p className={fileUploading ? 'mt-1 animate-pulse text-[13px] text-maroon' : undefined}>
                {/* Always mounted, so it is announced when filled. Only the word is a live
                    region, so the percentage is not read out at every step. */}
                <span role="status">{fileUploading ? 'Uploading…' : ''}</span>
                {fileUploading && progress != null && ` ${progress}%`}
              </p>
              {fileError && <p className="mt-1 text-[13px] text-error-fg">{fileError}</p>}
              {!fileUploading && form.file_name && (
                <p className="mt-1 text-[13px] text-muted">
                  {form.file_name}{form.file_size_bytes ? ` · ${formatBytes(form.file_size_bytes)}` : ''}
                </p>
              )}
            </FormField>
            <FormField
              label="File URL"
              htmlFor="prod-file-url" className="mb-0"
            >
              <Input id="prod-file-url" required type="url" placeholder="https://drive.google.com/..." value={form.file_url} onChange={(e) => set('file_url', e.target.value)} />
            </FormField>
            <p className="mb-0 rounded-[16px] bg-cream p-3 text-[13px] leading-relaxed text-muted">
              External links can be shared and may never expire. Upload a file to limit access to 3 downloads within 24 hours.
            </p>
            <FormField label="Product URL (optional)" htmlFor="prod-url" hint="Link to a product page or external store. Use File URL above for the download.">
              <Input id="prod-url" type="url" pattern="https?://.+" title="Enter an HTTP or HTTPS link" placeholder="https://example.com/product" value={form.product_url} onChange={e => set('product_url', e.target.value)} />
            </FormField>
          </EditorSection>
        </div>
      </div>
    </form>
    </FieldErrors>
    <ConfirmSheet open={confirmDelete} title="Delete product?"
      message={`"${form.title}" will be permanently deleted. This cannot be undone.`}
      confirmLabel="Delete" danger onConfirm={doDelete} onClose={() => setConfirmDelete(false)} />
  </>);
}
