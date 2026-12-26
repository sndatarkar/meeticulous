import { overviewText } from '../../utils/productOverview';
import { RichEditor, TagInput, FAQBuilder } from '../../components/dashboard/ListingFields';
import CommunityIcon from '../../components/community/CommunityIcons';
/**
 * ServiceForm — shared component for Add and Edit service pages.
 * Handles: basic info, thumbnail crop/zoom, rich text, inclusions/exclusions, FAQ builder, notes.
 */
import { useState, useCallback, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { ChevronLeft, MapPin, AlertTriangle } from 'lucide-react';
import { svcCreate, svcUpdate, uploadImage, hostGetCategories, listServiceCategories, hostSuggestServiceCategory, aiGenerateListing, updateProfile, getPriceBenchmark } from '../../services/api';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import { TrendingUp } from 'lucide-react';
import FeatureGate from '../../components/common/FeatureGate';
import ThumbnailCropper from '../../components/common/ThumbnailCropper';
import { PageHeader, Card, Button, Input, Select, Textarea, FieldStyle, FieldError, FieldErrors, useFieldErrors, cn } from '../../components/dashboard/ui';
import { BOLT_ENABLED } from '../../config/aiListing';
import { useAuth } from '../../context/AuthContext';
import { normalizePlan } from '../../utils/themeUtils';
import CancellationPolicyField from '../../components/services/CancellationPolicyField';
import { fieldError } from '../../utils/apiError';
import { useFeature } from '../../context/FeatureContext';
import useFeatureFlags from '../../hooks/useFeatureFlags';
import { formatInr } from '../../utils/membershipPricing';
import useFormDraft from '../../hooks/useFormDraft';
import { DraftNotice } from '../catalog/KeptKit';

// Card shells. Kept (dashboard_v2): a borderless white 24px card on cream; the
// legacy look keeps the bordered Card. Module-level so a re-render never swaps
// the component type under the fields (which would drop focus mid-typing).
const LegacyBox = ({ className, ...p }) => <Card padded={false} className={className} {...p} />;
const KeptBox = ({ className, ...p }) => <section className={cn('rounded-[24px] bg-white', className)} {...p} />;
const KEPT_PRESS = 'transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] motion-reduce:active:scale-100 touch-manipulation select-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';

// ₹ floor for paid services on the self-serve plans; Supreme is exempt, ₹0 free is
// always allowed. Mirrors the server's planMiddleware.MIN_SERVICE_PRICE.
const MIN_SERVICE_PRICE = 100;

// Advisory price benchmark chip — "similar hosts charge ₹X–₹Y". On-demand (not on
// mount): the host taps to fetch. Data-grounded, never an LLM guess. Hides itself
// when the platform sample is too thin (server returns median:null). onPick fills
// the price input; nothing auto-applies. See docs/specs/ai-price-suggestion.md.
export const PriceBenchmark = ({ category, onPick }) => {
  const [state, setState] = useState('idle'); // idle | loading | done | empty | error
  const [data, setData]   = useState(null);

  const load = async () => {
    setState('loading');
    try {
      const { data: b } = await getPriceBenchmark(category);
      if (b && b.median != null) { setData(b); setState('done'); }
      else setState('empty');
    } catch {
      setState('error');
    }
  };

  if (state === 'idle' || state === 'loading') {
    return (
      <button type="button" onClick={load} disabled={state === 'loading'}
        className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary-cta hover:underline disabled:opacity-50">
        <TrendingUp className="h-3.5 w-3.5" strokeWidth={2.5} />
        {state === 'loading' ? 'Checking…' : 'See what similar hosts charge'}
      </button>
    );
  }
  if (state === 'empty' || state === 'error') {
    return (
      <p className="mt-2 text-xs text-neutral-400">
        {state === 'empty' ? 'Not enough similar listings yet to suggest a price.' : 'Could not load pricing data.'}
      </p>
    );
  }
  return (
    <div className="mt-2">
      <p className="mb-1.5 text-xs text-neutral-500">
        Similar hosts charge <span className="font-semibold text-ink">{formatInr(data.low)}–{formatInr(data.high)}</span>{' '}
        ({data.sample_size} listing{data.sample_size === 1 ? '' : 's'}). Tap to use:
      </p>
      <div className="flex flex-wrap gap-1.5">
        {[['Low', data.low], ['Median', data.median], ['High', data.high]].map(([label, val]) => (
          <button key={label} type="button" onClick={() => onPick(val)}
            className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-semibold text-neutral-700 transition hover:border-primary hover:text-primary-cta">
            {label} {formatInr(val)}
          </button>
        ))}
      </div>
    </div>
  );
};

// ─── Constants ───────────────────────────────────────────────────────────────

const DURATIONS = [
  { value: 15,   label: '15 Minutes' },
  { value: 30,   label: '30 Minutes' },
  { value: 45,   label: '45 Minutes' },
  { value: 60,   label: '60 Minutes' },
  { value: 90,   label: '90 Minutes' },
  { value: 120,  label: '120 Minutes' },
  { value: 0,    label: 'Custom' },
];
const GRACE_PERIODS = [
  { value: 0,  label: '0 Minutes' },
  { value: 5,  label: '5 Minutes' },
  { value: 10, label: '10 Minutes' },
  { value: 15, label: '15 Minutes' },
  { value: 30, label: '30 Minutes' },
];

const empty = () => ({
  title: '',
  short_description: '',
  service_type: 'online',
  price: '',
  price_on_request: false,
  duration: 30,
  custom_duration: '',
  grace_period: 0,
  cancellation_preset: 'standard',
  thumbnail_url: '',
  long_description: '',
  included_items: [],
  excluded_items: [],
  faqs: [],
  important_note: '',
  category: '',
});

const fieldLabel = "mb-1 block text-sm font-medium text-neutral-700";

const SuggestSubcategoryModal = ({ primary, onClose }) => {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const fields = useFieldErrors(() => ({ 'svc-suggest': name.trim().length < 2 && 'Enter a subcategory name' }));
  const submit = async () => {
    const v = name.trim();
    if (fields.stop()) return;
    setSaving(true);
    try {
      await hostSuggestServiceCategory({ primary_category: primary, name: v });
      toast.success('Sent for approval');
      onClose();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not submit');
    } finally { setSaving(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
        <h3 className="text-base font-display font-extrabold text-maroon mb-1">Suggest a subcategory</h3>
        <p className="text-[12px] text-neutral-500 mb-3">An admin will review it before it goes live.</p>
        <input {...fields.mark('svc-suggest')} aria-label="Subcategory name" autoFocus value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="e.g. Wedding Photography"
          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-maroon focus:outline-none" />
        <FieldError id="svc-suggest" message={fields.error('svc-suggest')} />
        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-100">Cancel</button>
          <button onClick={submit} disabled={saving}
            className="rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-white hover:bg-ink disabled:opacity-50">
            {saving ? 'Sending…' : 'Send for approval'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── ServiceForm ─────────────────────────────────────────────────────────────

// The server's field names → our fields' ids.
const SERVER_FIELDS = {
  title: 'svc-title', short_description: 'svc-summary', price: 'svc-price', service_type: 'svc-type', category: 'svc-category',
  thumbnail_url: 'svc-thumbnail', long_description: 'svc-overview', included_items: 'svc-included', excluded_items: 'svc-excluded',
  faqs: 'svc-faqs', important_note: 'svc-note', map_link: 'svc-map',
};

export default function ServiceForm({ initialData, serviceId }) {
  const navigate = useNavigate();
  const location = useLocation();
  const isEdit = !!serviceId;
  // Kept editor (dashboard_v2): same fields, same save; new shell. A pushed
  // screen with Save pinned on a phone, form + live card preview on desktop.
  const { flags } = useFeatureFlags();
  const showThumbnail = useFeature('service_thumbnail');
  const showOverview = useFeature('service_rich_overview');
  const showInclusions = useFeature('service_inclusions');
  const showFaqs = useFeature('service_faqs');
  const kept = !!flags?.dashboard_v2;
  const Box = kept ? KeptBox : LegacyBox;
  const h2 = kept ? 'font-display text-[18px] font-bold tracking-[-0.02em] text-ink sm:text-[20px]' : 'text-base font-display font-extrabold text-maroon';
  // Where Back / Save return: the screen the host came from (Catalog passes it),
  // else the services list as before.
  const backTo = (kept && location.state?.from) || '/dashboard/services';
  const { user, updateUser } = useAuth() || {};
  // Offline (in-person) services need a venue. map_link is a profile-level field
  // (shared across all the host's offline services), so it's edited inline here
  // and saved to the profile on submit — not stored on the service row.
  const [mapLink, setMapLink]       = useState(user?.map_link || '');
  const hadMapLink                  = Boolean((user?.map_link || '').trim());
  // Interim fee-only mode: paid listings are disabled (no Razorpay Route yet), so
  // hide the price field and force ₹0. Fail-safe true. Server enforces this too.
  const feeOnly = user?.fee_only_mode ?? true;

  const [form, setForm] = useState(() => {
    if (initialData) {
      return {
        title:             initialData.title || '',
        short_description: initialData.short_description || initialData.description || '',
        service_type:      initialData.meeting_mode || initialData.service_type || 'online',
        price:             initialData.price ?? '',
        price_on_request:  initialData.price_on_request === true,
        duration:          DURATIONS.find(d => d.value === initialData.duration) ? initialData.duration : 0,
        custom_duration:   DURATIONS.find(d => d.value === initialData.duration) ? '' : String(initialData.duration || ''),
        grace_period:      initialData.grace_period_minutes ?? initialData.grace_period ?? 0,
        cancellation_preset: initialData.cancellation_policy?.preset || 'standard',
        thumbnail_url:     initialData.thumbnail_url || '',
        long_description:  initialData.long_description || '',
        included_items:    Array.isArray(initialData.included_items) ? initialData.included_items : [],
        excluded_items:    Array.isArray(initialData.excluded_items) ? initialData.excluded_items : [],
        faqs:              Array.isArray(initialData.faqs) ? initialData.faqs : [],
        important_note:    initialData.important_note || '',
        category:          initialData.category || '',
      };
    }
    return empty();
  });
  const [opened] = useState(form); // the form before anything was typed
  const draft = useFormDraft({
    name: isEdit ? `service:edit:${serviceId}` : 'service:new',
    base: { ...opened, map_link: user?.map_link || '' },
    value: { ...form, map_link: mapLink },
    // The category picks itself once the list loads (below): not something they typed.
    ignore: ['category'],
    restore: ({ map_link, ...f }) => { setForm((now) => ({ ...f, category: f.category || now.category })); setMapLink(map_link); },
  });
  const cancel = () => { draft.clear(); navigate(backTo); };

  const [saving, setSaving] = useState(false);
  const [svcCats, setSvcCats] = useState([]);   // [{ id, name, slug }] for the host's profession
  const [primaryCat, setPrimaryCat]     = useState(null);
  const [allowSuggest, setAllowSuggest] = useState(false);
  const [suggestOpen, setSuggestOpen]   = useState(false);

  useEffect(() => {
    let alive = true;
    // Service categories are scoped to the host's primary profession. Fetch the
    // host's primary_category, then its active service-category list. Failures
    // resolve to an empty picker (category stays optional) rather than blocking.
    hostGetCategories()
      .then((h) => {
        const primary = h.data?.primary_category || null;
        return Promise.all([
          primary,
          listServiceCategories(primary).catch(() => ({ data: { categories: [] } })),
        ]);
      })
      .then(([primary, sc]) => {
        if (!alive) return;
        const list = sc.data?.categories || [];
        setSvcCats(list);
        setPrimaryCat(primary);
        setAllowSuggest(Boolean(sc.data?.allow_suggestions));
        // Default to the existing value (edit) or the first available category.
        setForm((f) => (f.category ? f : { ...f, category: initialData?.category || list[0]?.slug || '' }));
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // ── "Write with Bolt" — AI listing generation (Task 7) ──────────────────
  // Populates fields from a server-side AI draft. Host input stays intact:
  // this only fires on demand and merges into existing form state.
  const [aiLoading, setAiLoading] = useState(false);
  const [aiFields, setAiFields]   = useState(() => new Set());
  const [aiSession, setAiSession] = useState(null);
  const [aiError, setAiError]     = useState('');
  const [aiUpgrade, setAiUpgrade] = useState(false); // the AI writes quota is a plan limit
  const [aiTweak, setAiTweak]     = useState('');

  const runBolt = async (regenerate = false) => {
    if (!BOLT_ENABLED || !form.title.trim() || aiLoading) return;
    setAiLoading(true); setAiError(''); setAiUpgrade(false);
    try {
      const body = { title: form.title, category: form.category || undefined, price: form.price || undefined, duration: form.duration || undefined };
      if (regenerate && aiSession) { body.session_id = aiSession; if (aiTweak.trim()) body.tweak = aiTweak.trim(); }
      const { data } = await aiGenerateListing(body);
      setForm(f => ({ ...f, ...data.fields }));
      setAiFields(new Set(Object.keys(data.fields)));
      setAiSession(data.session_id);
    } catch (e) {
      setAiError(e?.response?.data?.message || 'AI writing failed. You can fill the form manually.');
      setAiUpgrade(e?.response?.data?.upgrade_required === true);
    } finally { setAiLoading(false); }
  };

  const titleLen = (form.title || '').length;
  const shortLen = (form.short_description || '').length;

  const effectiveDuration = form.duration === 0 ? parseInt(form.custom_duration) || '' : form.duration;

  const fields = useFieldErrors(() => {
    // "Price on request" services quote offline, so the price field is optional
    // and the minimum-price floor doesn't apply (they book as a no-payment enquiry).
    const priced = !feeOnly && !form.price_on_request;
    const price = parseFloat(form.price) || 0;
    // Minimum paid-service price on non-Supreme plans (₹0 free is fine; Supreme exempt).
    const tooLow = normalizePlan(user?.plan) !== 'supreme' && price > 0 && price < MIN_SERVICE_PRICE;
    return {
      'svc-title': !form.title.trim() && 'Title is required',
      'svc-summary': !form.short_description.trim() && 'Short description is required',
      'svc-price': priced && (!form.price && form.price !== 0 ? 'Price is required'
        : tooLow && `Paid services must be at least ₹${MIN_SERVICE_PRICE}. Set a higher price, or make it free (₹0).`),
      'svc-type': !form.service_type && 'Select a service type.',
      'svc-category': svcCats.length > 0 && !svcCats.some(c => c.slug === form.category) && 'Select a category.',
      [form.duration === 0 ? 'svc-minutes' : 'svc-duration']: (!effectiveDuration || effectiveDuration < 5 || effectiveDuration > 480) && 'Enter a duration of 5–480 minutes.',
      'svc-thumbnail': showThumbnail && !form.thumbnail_url.trim() && 'Upload and save a thumbnail.',
      'svc-overview': showOverview && !/[^\s\u200B-\u200D\uFEFF]/u.test(overviewText(form.long_description)) && 'Enter a service overview.',
      'svc-included': showInclusions && !form.included_items.some(item => item?.trim()) && "Add at least one item to What's Included.",
      'svc-excluded': showInclusions && !form.excluded_items.some(item => item?.trim()) && 'Add at least one item to Not Included.',
      'svc-faqs': showFaqs && (!form.faqs.length || form.faqs.some(f => !f.question?.trim() || !f.answer?.trim()))
        && 'Add at least one FAQ and complete every question and answer.',
      'svc-map': form.service_type === 'offline' && !mapLink.trim() && 'Add a venue map link — it’s required for in-person (offline) services.',
    };
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (fields.stop(e.currentTarget)) return;
    const isOffline = form.service_type === 'offline';

    setSaving(true);
    try {
      // Offline service needs a venue on the profile. Persist the map link first
      // (server also hard-blocks the service write if it's still missing), then
      // keep the auth session in sync so re-opening the form shows it prefilled.
      if (isOffline && mapLink.trim() !== (user?.map_link || '')) {
        await updateProfile({ map_link: mapLink.trim() });
        updateUser?.({ map_link: mapLink.trim() });
      }
      const payload = {
        title:             form.title.trim(),
        short_description: form.short_description.trim(),
        description:       form.short_description.trim(), // legacy compat
        service_type:      form.service_type,
        meeting_mode:      form.service_type,
        price:             feeOnly ? 0 : (parseFloat(form.price) || 0),
        price_on_request:  !!form.price_on_request,
        duration:          effectiveDuration,
        grace_period:      form.grace_period,
        grace_period_minutes: form.grace_period,
        cancellation_preset: form.cancellation_preset,
        thumbnail_url:     form.thumbnail_url,
        long_description:  form.long_description,
        included_items:    form.included_items,
        excluded_items:    form.excluded_items,
        faqs:              form.faqs,
        important_note:    form.important_note,
        category:          form.category || null,
      };

      if (isEdit) {
        await svcUpdate(serviceId, payload);
        toast.success('Service updated!');
      } else {
        await svcCreate(payload);
        toast.success('Service created!');
      }
      draft.clear();
      navigate(backTo);
    } catch (err) {
      // Surface the first field-level validation error instead of the generic
      // "Validation failed", so a save that trips a field cap tells the host
      // which field + why. (shared helper — see utils/apiError.js)
      // A plan limit gets the toast with the "See Pro" link (audit F16).
      if (err?.response?.data?.upgrade_required) toastError(err, 'Failed to save');
      else if (fields.server(err, SERVER_FIELDS)) return; // said under the field
      else toast.error(fieldError(err, 'Failed to save'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <FieldStyle.Provider value={kept ? 'filled' : 'line'}>
    {/* Kept: filled inputs (FieldStyle) and the form's own field labels at the
        Kept label size, without editing each label. */}
    <FieldErrors value={fields}>
    <form id="service-form" onSubmit={handleSubmit} noValidate onInput={fields.onInput}
      className={cn(kept && 'pb-28 lg:pb-0 [&_label.text-sm]:text-[13.5px] [&_label.text-sm]:font-semibold [&_label.text-sm]:text-ink')}>
      {/* Page header */}
      {kept ? (
        <header className="mb-5 flex flex-col gap-2 sm:mb-6">
          <button type="button" onClick={() => navigate(backTo)}
            className={cn('-ml-2 inline-flex h-11 w-fit items-center gap-1 rounded-[12px] px-2 text-[14px] font-semibold text-muted hover:bg-blush hover:text-maroon', KEPT_PRESS)}>
            <ChevronLeft className="h-5 w-5" strokeWidth={2.4} /> {backTo === '/dashboard/catalog' ? 'Catalog' : 'Services'}
          </button>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <h1 className="mb-0 truncate font-display text-[28px] font-extrabold leading-[1.05] tracking-[-0.035em] text-maroon sm:text-[34px]">
                {isEdit ? (form.title.trim() || 'Edit service') : 'New service'}
              </h1>
              <p className="mt-1.5 text-[14px] text-muted sm:text-[15px]">
                {isEdit ? 'Changes show on your page as soon as you save.' : 'Guests can book it as soon as you publish.'}
              </p>
            </div>
            {/* Desktop: Save + Cancel in the header (the form runs full width). */}
            <div className="hidden shrink-0 items-center gap-2 lg:flex">
              <Button type="button" variant="secondary" onClick={cancel}>Cancel</Button>
              <Button type="submit" disabled={saving} className="min-w-[140px]">
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Publish service'}
              </Button>
            </div>
          </div>
        </header>
      ) : (
        <>
          <button type="button" onClick={() => navigate('/dashboard/services')}
            className="mb-3 inline-flex items-center gap-1 text-sm text-neutral-500 transition-colors hover:text-neutral-800">
            <ChevronLeft className="h-4 w-4" /> Back to services
          </button>
          <PageHeader
            title={isEdit ? 'Edit Service' : 'Add New Service'}
            subtitle={isEdit ? 'Update your service details' : 'Create a new service to offer to clients'}
          />
        </>
      )}

      {draft.restored && <div className="mb-6"><DraftNotice draft={draft} /></div>}

      {/* ── ABOVE THE FOLD: Basic info ── */}
      <Box className="mb-6 p-6">
        <h2 className={cn('mb-5', h2)}>Basic Information</h2>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left column */}
          <div className="space-y-5">
            {/* Title */}
            <div>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <label htmlFor="svc-title" className="block text-sm font-medium text-neutral-700">Service Title <span className="text-red-500">*</span></label>
                <div className="flex items-center gap-2">
                  <span className={cn('text-xs', titleLen > 55 ? 'text-red-500' : 'text-neutral-400')}>{titleLen}/60</span>
                  <button type="button" onClick={() => runBolt(false)}
                    disabled={!BOLT_ENABLED || !form.title.trim() || aiLoading}
                    title={!BOLT_ENABLED ? 'AI writing — available soon' : undefined}
                    className={cn(
                      'inline-flex items-center gap-1 text-xs font-semibold text-maroon disabled:opacity-40',
                      !BOLT_ENABLED && 'grayscale opacity-60 cursor-not-allowed',
                    )}>
                    {!aiLoading && <CommunityIcon name="idea" active size={16} />}
                    {!BOLT_ENABLED ? 'Write with Tithi · soon' : (aiLoading ? 'Tithi is writing…' : 'Write with Tithi')}
                  </button>
                </div>
              </div>
              <Input id="svc-title" type="text" value={form.title} maxLength={60} required onChange={e => set('title', e.target.value)} placeholder="e.g. SEO Consultancy by Shubham Datarkar" />
              <FieldError id="svc-title" />
              {aiError && <p className="mt-1 text-xs text-red-500">{aiError}{aiUpgrade && <> <Link to="/dashboard/upgrade?src=limit" className="font-semibold text-maroon underline">See Pro</Link></>}</p>}
              {aiFields.size > 0 && !aiError && !aiLoading && (
                <p className="mt-1 text-xs text-maroon">
                  Tithi filled {aiFields.size} field{aiFields.size === 1 ? '' : 's'} — review and edit before saving.
                </p>
              )}
              {aiSession && !aiLoading && (
                <div className="mt-2 flex items-center gap-2">
                  <input value={aiTweak} onChange={e => setAiTweak(e.target.value)} placeholder="make it more… (optional)"
                    className="flex-1 rounded border border-neutral-300 px-2 py-1 text-xs" />
                  <button type="button" onClick={() => runBolt(true)} disabled={aiLoading}
                    className="text-xs font-semibold text-maroon disabled:opacity-40">
                    Regenerate
                  </button>
                </div>
              )}
            </div>

            {/* Short description */}
            <div>
              <div className="mb-1 flex justify-between">
                <label htmlFor="svc-summary" className="block text-sm font-medium text-neutral-700">Short Description <span className="text-red-500">*</span></label>
                <span className={cn('text-xs', shortLen > 150 ? 'text-red-500' : 'text-neutral-400')}>{shortLen}/160</span>
              </div>
              <Textarea id="svc-summary" rows={3} value={form.short_description} maxLength={160} required onChange={e => set('short_description', e.target.value)} placeholder="Used for service cards, search results and meta description" />
              <FieldError id="svc-summary" />
            </div>

            {/* Service Type + Category — compact side-by-side dropdowns.
                Service Type: offline option gated; off = online only.
                Category: scoped to the host's primary profession. */}
            <div className="flex flex-col gap-5 sm:flex-row sm:gap-4">
              <FeatureGate flag="service_offline_type">
                <div className="flex-1">
                  <label className={fieldLabel}>Service Type <span className="text-red-500">*</span></label>
                  <Select id="svc-type" value={form.service_type} onChange={e => set('service_type', e.target.value)}>
                    <option value="online">Online</option>
                    <option value="offline">Offline</option>
                  </Select>
                  <FieldError id="svc-type" />
                  {form.service_type === 'online' && (
                    <p className="mt-1 text-[12px] text-neutral-400">Meets over a video/phone link you share.</p>
                  )}
                </div>
              </FeatureGate>

              {svcCats.length > 0 && (
                <div className="flex-1">
                  <label className={fieldLabel}>Category <span className="text-red-500">*</span></label>
                  <Select id="svc-category" aria-label="Category" value={form.category} onChange={e => set('category', e.target.value)}>
                    {svcCats.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
                  </Select>
                  <FieldError id="svc-category" />
                  {allowSuggest && (
                    <button type="button" onClick={() => setSuggestOpen(true)}
                      className="mt-1.5 text-[12px] font-medium text-maroon hover:underline">
                      + Suggest new subcategory
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Offline venue — map link. Shown only when the service is in-person.
                Required: an offline listing can't be saved without a venue. Saved
                to the host's profile (shared by all their offline services). */}
            {form.service_type === 'offline' && (
              <div className="rounded-xl bg-maroon/[0.04] p-4">
                <div className="mb-1.5 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-maroon" />
                  <label htmlFor="svc-map" className="text-sm font-semibold text-neutral-800">Venue map link <span className="text-red-500">*</span></label>
                </div>
                <p className="mb-2.5 text-[12px] leading-relaxed text-neutral-500">
                  In-person bookings show guests where to go — this link appears in their
                  confirmation email, calendar invite and reminders. Paste a Google Maps
                  link to your venue. Saved to your profile and reused by all your offline services.
                </p>
                <Input
                  id="svc-map"
                  type="url"
                  inputMode="url"
                  className="!border !border-neutral-200 !bg-white"
                  value={mapLink}
                  onChange={e => setMapLink(e.target.value)}
                  placeholder="https://maps.app.goo.gl/…"
                />
                <FieldError id="svc-map" />
                {!mapLink.trim() && !fields.error('svc-map') && (
                  <div className="mt-2 flex items-start gap-1.5 text-[12px] font-medium text-maroon">
                    <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0" />
                    <span>
                      {hadMapLink
                        ? 'Your profile map link was cleared — add one to keep this service in-person.'
                        : 'You haven’t added a venue map link yet. It’s required to publish an in-person service.'}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Price */}
            <div>
              <label htmlFor="svc-price" className={fieldLabel}>Price{!feeOnly && !form.price_on_request && <span className="text-red-500"> *</span>}</label>
              {feeOnly ? (
                <div className="rounded-xl border-2 border-neutral-100 bg-neutral-50 px-3 py-2.5 text-sm text-neutral-500">
                  Paid pricing is currently unavailable. Your service is listed as{' '}
                  <span className="font-semibold text-ink">Free</span> — guests pay only Meeticulous&rsquo;s
                  Platform Fee at checkout.
                </div>
              ) : (
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-medium text-neutral-500">₹</span>
                  <Input id="svc-price" type="number" min={0} step={1} required={!form.price_on_request} disabled={form.price_on_request} value={form.price} onChange={e => set('price', e.target.value)} placeholder="1999" className="pl-7" />
                </div>
              )}
              <FieldError id="svc-price" />
              {/* Price on request — hide the fee publicly; guests book a no-payment
                  enquiry and the host quotes offline. For professionals who can't
                  advertise fees (e.g. Chartered Accountants under ICAI rules). */}
              <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 py-1">
                <input
                  type="checkbox"
                  aria-describedby="price-request-help"
                  className="!m-0 !h-4 !min-h-0 !w-4 shrink-0 rounded border-neutral-300"
                  checked={form.price_on_request}
                  onChange={e => set('price_on_request', e.target.checked)}
                />
                <span className="text-xs font-medium text-neutral-700">Price on request</span>
              </label>
              <p id="price-request-help" className="pl-6 text-xs text-neutral-500">
                {form.price_on_request
                  ? 'Guests book without paying. You discuss the price with them directly.'
                  : 'Select this to hide your price and let guests request a quote.'}
              </p>
              {!feeOnly && !form.price_on_request && (
                <PriceBenchmark category={form.category || undefined} onPick={(v) => set('price', String(v))} />
              )}
            </div>
          </div>

          {/* Right column */}
          <div className="space-y-5">
            {/* Duration */}
            <div>
              <label className={fieldLabel}>Duration <span className="text-red-500">*</span></label>
              <Select id="svc-duration" value={form.duration} onChange={e => set('duration', parseInt(e.target.value))}>
                {DURATIONS.map(d => <option key={d.value} value={d.value}>{d.label}</option>)}
              </Select>
              <FieldError id="svc-duration" />
              {form.duration === 0 && (
                <Input id="svc-minutes" aria-label="Duration in minutes" type="number" required min={5} max={480} value={form.custom_duration} onChange={e => set('custom_duration', e.target.value)} placeholder="Enter minutes e.g. 75" className="mt-2" />
              )}
              <FieldError id="svc-minutes" />
            </div>

            {/* Grace Period */}
            <FeatureGate flag="service_grace_period">
              <div>
                <label className={fieldLabel}>Grace Period (buffer before/after) <span className="text-red-500">*</span></label>
                <Select value={form.grace_period} onChange={e => set('grace_period', parseInt(e.target.value))}>
                  {GRACE_PERIODS.map(g => <option key={g.value} value={g.value}>{g.label}</option>)}
                </Select>
              </div>
            </FeatureGate>

            {/* Cancellation policy (P4) — paid services only; free bookings cancel any time.
                Hidden while pro_cancellation_policy is off: every booking then uses the
                default tiers, so a preset picked here would not be what guests get. */}
            {!feeOnly && (form.price_on_request || (parseFloat(form.price) || 0) > 0) && (
              <FeatureGate flag="pro_cancellation_policy">
                <CancellationPolicyField
                  value={form.cancellation_preset}
                  onChange={(v) => set('cancellation_preset', v)}
                  isFree={normalizePlan(user?.plan) === 'free'}
                />
              </FeatureGate>
            )}

            {/* Thumbnail */}
            <FeatureGate flag="service_thumbnail">
              <div id="svc-thumbnail">
              <ThumbnailCropper
                value={form.thumbnail_url}
                onChange={url => set('thumbnail_url', url)}
                folder="services"
                label={<label className={fieldLabel}>Thumbnail <span className="text-red-500">*</span></label>}
              />
                <FieldError id="svc-thumbnail" />
              </div>
            </FeatureGate>
          </div>
        </div>
      </Box>

      {/* ── BELOW THE FOLD: balanced two-column layout. Columns stretch to equal
          height; FAQ sits directly below Overview on the left. ── */}
      <div className="mb-6 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {/* Left: Overview, then FAQ directly below it */}
        <div className="flex flex-col gap-6">
          <FeatureGate flag="service_rich_overview">
            <Box className="p-6">
              <h2 className={cn('mb-1', h2)}>Overview <span className="text-red-500">*</span></h2>
              <p className="mb-4 text-xs text-neutral-400">Shown on the Overview tab of your public service page</p>
              <RichEditor id="svc-overview" value={form.long_description} onChange={v => set('long_description', v)}/>
              <FieldError id="svc-overview" />
              {/* Parity with the server cap (serviceWriteRules long_description = 20000);
                  the editor is HTML so this counts markup too. Server still enforces. */}
              <div className={`mt-2 text-right text-xs ${(form.long_description?.length || 0) > 20000 ? 'text-red-500' : 'text-neutral-400'}`}>
                {(form.long_description?.length || 0).toLocaleString()} / 20,000
              </div>
            </Box>
          </FeatureGate>

          {/* FAQ — directly below Overview */}
          <FeatureGate flag="service_faqs">
            <Box className="p-6">
              <h2 className={cn('mb-1', h2)}>FAQs <span className="text-red-500">*</span></h2>
              <p className="mb-4 text-xs text-neutral-400">Add at least one question and answer.</p>
              <div id="svc-faqs">
                <FAQBuilder value={form.faqs} onChange={v => set('faqs', v)}/>
                <FieldError id="svc-faqs" />
              </div>
            </Box>
          </FeatureGate>
        </div>

        {/* Right: Inclusions, Exclusions, Notes */}
        <div className="flex flex-col gap-6">
          <FeatureGate flag="service_inclusions">
            <Box className="p-6">
              <h2 className={cn('mb-1', h2)}>What's Included <span className="text-red-500">*</span></h2>
              <p className="mb-3 text-xs text-neutral-400">Press Enter or comma after each item</p>
              <TagInput id="svc-included" value={form.included_items} onChange={v => set('included_items', v)} placeholder="Type and press Enter…" color="green"/>
              <FieldError id="svc-included" />
            </Box>
          </FeatureGate>

          <FeatureGate flag="service_inclusions">
            <Box className="p-6">
              <h2 className={cn('mb-1', h2)}>Not Included <span className="text-red-500">*</span></h2>
              <p className="mb-3 text-xs text-neutral-400">Press Enter or comma after each item</p>
              <TagInput id="svc-excluded" value={form.excluded_items} onChange={v => set('excluded_items', v)} placeholder="Type and press Enter…" color="red"/>
              <FieldError id="svc-excluded" />
            </Box>
          </FeatureGate>

          {/* Important Note */}
          <Box className="flex-1 p-6">
            <h2 className={cn('mb-1', h2)}>Important Notes</h2>
            <p className="mb-3 text-xs text-neutral-400">Optional · Shown to clients before booking</p>
            <Textarea id="svc-note" aria-label="Important notes" rows={4} value={form.important_note} onChange={e => set('important_note', e.target.value)} placeholder="e.g. Please bring Search Console access. Calls are recorded." />
            <FieldError id="svc-note" />
          </Box>
        </div>
      </div>

      {/* Submit bar */}
      {!kept && (
        <div className="sticky bottom-0 z-20 -mx-4 flex items-center justify-between gap-4 border-t border-neutral-200 bg-white/95 px-4 py-4 backdrop-blur sm:-mx-6 sm:px-6">
          <Button type="button" variant="secondary" onClick={cancel}>Cancel</Button>
          <Button type="submit" disabled={saving} className="min-w-[140px]">
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Publish Service'}
          </Button>
        </div>
      )}

      {/* Kept phone + tablet: Save pinned in the thumb zone, on the tab bar (or on
          the keyboard while it is up). Portalled, since transformed shell wrappers would otherwise
          pin it to themselves; the form attribute keeps the button submitting
          this form from outside it. */}
      {kept && createPortal(
        <div className="fixed inset-x-0 bottom-[var(--dock-bottom)] z-30 flex gap-2 bg-cream/90 px-4 pb-3 pt-2 backdrop-blur-md lg:hidden">
          <button type="submit" form="service-form" disabled={saving}
            className={cn('flex h-12 flex-1 items-center justify-center rounded-[12px] bg-maroon text-[15px] font-semibold text-white active:bg-maroon-dark disabled:opacity-60', KEPT_PRESS)}>
            {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Publish service'}
          </button>
        </div>,
        document.body,
      )}

      {suggestOpen && <SuggestSubcategoryModal primary={primaryCat} onClose={() => setSuggestOpen(false)} />}
    </form>
    </FieldErrors>
    </FieldStyle.Provider>
  );
}
