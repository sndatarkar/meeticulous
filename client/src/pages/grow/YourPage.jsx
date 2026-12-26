// Grow → Your page — the booking-page editor (Instagram / Linktree pattern).
// Guest-facing fields only (founder split, 2026-11-26): photo, cover, name, title,
// location, bio, link, categories, social links (with Connect LinkedIn first),
// accent colour. Private & rule fields stay in Settings → Account.
//
// Desktop: two calm cards on the left + a pure sticky live phone preview on the right;
// Open page & Share live in the header (Share houses Link & QR + Website embed).
// Phone: same clean vertical flow, Preview & Share pinned in the thumb zone, and
// every picker rises as a native bottom sheet (GrowShell.Sheet).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera, Check, ChevronRight, Code2, Copy, Download, ExternalLink, Eye,
  Globe, LayoutGrid, Link2, Lock, Plus, Search, Share2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import {
  changeUsername, checkUsername, getAvailability, getCategories, getMyKyc,
  getMyServices, hostGetCategories, hostUpdateCategories, updateProfile,
} from '../../services/api';
import ImageCropper from '../../components/common/ImageCropper';
import QrShareKit from '../../components/qr-system/QrShareKit';
import FeatureGate from '../../components/common/FeatureGate';
import SetupGuide, { buildSetupSteps } from '../../components/dashboard/SetupGuide';
import { Skeleton, useFieldErrors } from '../../components/dashboard/ui';
import { WhatsAppIcon, cn } from '../../components/dashboard/ui/v2';
import { fieldError } from '../../utils/apiError';
import { toastError } from '../../utils/toastError';
import { getCategoryRules, groupCategories } from '../../utils/categoryUtils';
import {
  CREATOR_COLORS, DEFAULT_COVER_IMAGE, DEFAULT_THEME_COLOR, canUseCustomHex,
  getColorsForPlan, getContrastColor, isFreePlan, isValidHex,
} from '../../utils/themeUtils';
import {
  COVER_ASPECT, SOCIAL_PLATFORMS, handleFromUrl, sanitizeSocialLinks, urlFromHandle,
} from '../ProfileSetup';
import { DRAFT_MSG, READY_MSG } from '../../utils/profilePreview';
import GrowShell, {
  CardHead, Field, PinnedBar, Sheet, btnPrimary, btnSoft, card, input, press,
  readShared, ring, rowBase, tappable, useCopyPageLink, useIsDesktop,
} from './GrowShell';
import { GROW_PAGE, pageFields, pagePayload, pageUrl, waShare } from './growModel';

const PHONE_W = 390;

const LinkedInGlyph = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
  </svg>
);

const btnOutline = cn(
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md border border-neutral-200 bg-white px-4 text-[14px] font-semibold text-ink hover:bg-cream disabled:cursor-not-allowed disabled:opacity-45',
  press, ring,
);

/* ── Live preview — the REAL public page, fed the unsaved draft. ────────── */
export const PagePreview = ({ form, username, frameClassName = 'h-[560px]' }) => {
  const frame = useRef(null);
  const box = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const draft = useMemo(
    () => pagePayload({ ...form, social_links: sanitizeSocialLinks(form.social_links) }),
    [form],
  );
  const post = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: DRAFT_MSG, host: draft }, window.location.origin);
  }, [draft]);

  useEffect(() => { post(); }, [post]);
  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === READY_MSG) post();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [post]);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const rect = el.getBoundingClientRect();
    if (rect.width && rect.height) setSize({ w: rect.width, h: rect.height });
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [username]);

  const scale = size.w && size.w < PHONE_W ? size.w / PHONE_W : 1;
  return (
    <div className="mx-auto w-full max-w-[440px] select-none rounded-[44px] bg-ink p-2.5">
      {/* The mask, not just overflow-hidden: the page's blurred header escapes a plain rounded clip. */}
      <div ref={box} className={cn('relative overflow-hidden rounded-3xl bg-cream [mask-image:linear-gradient(#000,#000)]', frameClassName)}>
        {username ? (
          <iframe ref={frame} src={`/${username}?preview=1`} title="Live preview of your booking page" onLoad={post}
            className="absolute left-0 top-0 origin-top-left border-0 bg-cream"
            style={{
              width: scale < 1 ? PHONE_W : '100%',
              height: scale < 1 ? size.h / scale : '100%',
              transform: scale < 1 ? `scale(${scale})` : undefined,
            }} />
        ) : (
          <div className="grid h-full place-items-center p-6 text-center">
            <p className="mb-0 max-w-[24ch] text-[13.5px] text-muted">
              Pick your handle in <span className="font-semibold text-ink">Booking link</span> to see your page here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Website embed — lives inside the Share sheet (desktop + mobile parity). */
const EMBED_MODES = [
  { key: 'inline', label: 'Inline', hint: 'Paste this where you want the booking calendar on your page.' },
  { key: 'popup', label: 'Popup button', hint: 'Paste this where you want a "Book now" button. It opens booking in a popup.' },
  { key: 'floating', label: 'Floating button', hint: 'Paste this anywhere. A "Book now" button stays in the corner of every page it is on.' },
];

const embedSnippet = (username, mode, color) => {
  const extra = mode === 'inline' ? '' : ` data-mode="${mode}" data-text="Book now" data-color="${color}"`;
  return `<div class="meeticulous-embed" data-username="${username}"${extra}></div>
<script src="${window.location.origin}/embed.js" async></script>`;
};

const EmbedPane = ({ username, color, isPro }) => {
  const [mode, setMode] = useState('inline');
  if (!username) {
    return (
      <p className="mb-0 text-[14px] text-muted">
        Pick your handle in <span className="font-semibold text-ink">Booking link</span> first to get your website embed code.
      </p>
    );
  }
  const code = embedSnippet(username, mode, color);
  const copyCode = () => navigator.clipboard.writeText(code).then(
    () => toast.success('Code copied — paste it into your website'),
    () => toast.error('Could not copy. Select the code and copy it by hand.'),
  );
  return (
    <div className="flex flex-col gap-3">
      <p className="mb-0 text-[13.5px] text-muted">
        Guests book and pay without leaving your site.
        {isPro ? ' No Meeticulous badge on Pro.' : <> Shows “Powered by Meeticulous” — <Link to="/dashboard/upgrade" className="font-semibold text-maroon">Pro removes it</Link>.</>}
      </p>
      <div role="group" aria-label="How it shows on your site" className="flex flex-wrap gap-1.5">
        {EMBED_MODES.map((m) => (
          <button key={m.key} type="button" aria-pressed={mode === m.key} onClick={() => setMode(m.key)}
            className={cn('rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition', ring,
              mode === m.key ? 'bg-maroon text-white' : 'bg-cream text-ink hover:bg-blush')}>
            {m.label}
          </button>
        ))}
      </div>
      <p className="mb-0 text-[13px] text-muted">{EMBED_MODES.find((m) => m.key === mode).hint}</p>
      <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-all rounded-md border border-neutral-200 bg-cream p-3.5 text-[12px] leading-relaxed text-ink">{code}</pre>
      <details className="text-[13px] text-muted">
        <summary className="cursor-pointer font-semibold text-ink">More options</summary>
        <ul className="mb-0 mt-2 list-disc space-y-1 pl-5">
          <li>Thank-you page after a booking: add <code className="text-ink">data-redirect="https://your-site.com/thanks"</code></li>
          <li>Fill in a signed-in member's details: <code className="text-ink">data-name</code>, <code className="text-ink">data-email</code>, <code className="text-ink">data-phone</code></li>
          <li>Google Ads / Meta tracking: every booking sends a <code className="text-ink">meeticulous_booking</code> event to Google Tag Manager, with the amount paid.</li>
        </ul>
      </details>
      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={copyCode} className={cn(btnPrimary, 'flex-1')}><Copy className="h-4 w-4" strokeWidth={2.2} /> Copy code</button>
        <a href="/downloads/meeticulous-booking.zip" download className={cn(btnSoft, tappable, 'flex-1')}><Download className="h-4 w-4" strokeWidth={2.2} /> WordPress plugin</a>
      </div>
    </div>
  );
};

/* ── Share Sheet — Link & QR + Website embed in one unified sheet. ──────── */
const ShareSheetBody = ({ tab, setTab, url, username, name, profession, color, isPro, onCopy }) => {
  const nativeShare = typeof navigator !== 'undefined' && !!navigator.share;
  return (
    <div className="flex flex-col gap-4 pt-1">
      <div role="tablist" aria-label="Share options" className="grid grid-cols-2 gap-1 rounded-md border border-neutral-200 bg-cream p-1">
        <button type="button" role="tab" aria-selected={tab === 'share'} onClick={() => setTab('share')}
          className={cn('h-9 rounded-sm text-[13px] font-semibold transition', ring,
            tab === 'share' ? 'bg-white text-ink' : 'text-muted hover:text-ink')}>
          Link &amp; QR
        </button>
        <button type="button" role="tab" aria-selected={tab === 'embed'} onClick={() => setTab('embed')}
          className={cn('h-9 rounded-sm text-[13px] font-semibold transition', ring,
            tab === 'embed' ? 'bg-white text-ink' : 'text-muted hover:text-ink')}>
          Website embed
        </button>
      </div>

      {tab === 'share' ? (
        url ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2 rounded-md border border-neutral-200 bg-cream px-3.5 py-2.5">
              <span className="truncate text-[13.5px] font-semibold text-maroon" title={url}>{url.replace(/^https?:\/\//, '')}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onCopy} className={cn(btnPrimary, 'flex-1')}><Copy className="h-4 w-4" strokeWidth={2.2} /> Copy link</button>
              <a href={waShare(url)} target="_blank" rel="noreferrer" className={cn(btnSoft, tappable)}><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
              <a href={url} target="_blank" rel="noreferrer" className={cn(btnOutline, tappable)} aria-label="Open your page"><ExternalLink className="h-4 w-4" strokeWidth={2.2} /></a>
              {nativeShare && (
                <button type="button" onClick={() => navigator.share({ url }).catch(() => {})} className={btnOutline} aria-label="More share options">
                  <Share2 className="h-4 w-4" strokeWidth={2.2} />
                </button>
              )}
            </div>
            <div className="border-t border-neutral-200 pt-4">
              <QrShareKit url={url} username={username} name={name} profession={profession} />
            </div>
          </div>
        ) : (
          <p className="mb-0 text-[14px] text-muted">Pick your handle in <span className="font-semibold text-ink">Booking link</span> first to share your page.</p>
        )
      ) : (
        <EmbedPane username={username} color={color} isPro={isPro} />
      )}
    </div>
  );
};

/* ── Booking Link Sheet — v2 username editor (16px mobile input, live check). */
const HandleSheet = ({ open, onClose, user, onChanged }) => {
  const current = user?.username || '';
  const verified = !!user?.whatsapp_verified;
  const [value, setValue] = useState(current);
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const debounceRef = useRef(null);

  useEffect(() => {
    if (open) { setValue(current); setStatus(null); }
    return () => clearTimeout(debounceRef.current);
  }, [open, current]);

  const onType = (e) => {
    const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
    setValue(v);
    setStatus(null);
    clearTimeout(debounceRef.current);
    if (!v || v === current) return;
    debounceRef.current = setTimeout(async () => {
      try {
        const { data } = await checkUsername(v);
        setStatus(data);
      } catch { /* ignore transient check errors */ }
    }, 400);
  };

  const save = async () => {
    if (!verified || !value || value === current) return;
    setSaving(true);
    try {
      const { data } = await changeUsername(value);
      toast.success('Booking link updated. Old links redirect here.');
      onChanged?.(data.username);
      onClose();
    } catch (err) {
      toastError(err, 'Could not change username.');
    } finally {
      setSaving(false);
    }
  };

  const canSave = verified && !saving && !!value && value !== current && (!status || status.available);

  return (
    <Sheet open={open} onClose={onClose} title="Booking link" width="sm:w-[420px]"
      footer={verified ? (
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={cn(btnOutline, 'flex-1')}>Cancel</button>
          <button type="button" onClick={save} disabled={!canSave} className={cn(btnPrimary, 'flex-1')}>
            {saving ? 'Saving…' : 'Save link'}
          </button>
        </div>
      ) : undefined}>
      <form onSubmit={(e) => { e.preventDefault(); if (canSave) save(); }} className="flex flex-col gap-3 pt-1">
        <Field label="Your handle" htmlFor="yp-handle-input"
          hint={verified
            ? 'Permanent handle — changeable at most twice a year, 6 months apart. Old links redirect here.'
            : 'Verify your WhatsApp number to claim a custom handle. Old links keep working.'}>
          <label htmlFor="yp-handle-input"
            className={cn(
              'flex h-12 items-center rounded-md border border-neutral-200 px-3.5 transition',
              verified ? 'cursor-text bg-white focus-within:border-maroon focus-within:ring-[3px] focus-within:ring-rose/40' : 'bg-cream opacity-80',
            )}>
            <span className="shrink-0 select-none text-[16px] text-muted lg:text-[15px]">meeticulous.com/</span>
            <input id="yp-handle-input" type="text" value={value} onChange={onType} disabled={!verified}
              placeholder="your-handle" autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus={verified}
              className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-[16px] font-medium text-ink outline-none placeholder:text-faint focus:shadow-none lg:text-[15px]" />
          </label>
        </Field>
        {status && value !== current && (
          <p className={cn('mb-0 text-[13px] font-medium', status.available ? 'text-success-fg' : 'text-error-fg')}>
            {status.available ? 'Available' : (status.reason || 'Unavailable')}
          </p>
        )}
      </form>
    </Sheet>
  );
};

/* ── Category Sheet — searchable v2 picker (replaces tall inline grid). ─── */
const CategorySheet = ({ open, onClose, catalog, limit, initialPrimary, initialSelected, onSaved }) => {
  const rules = getCategoryRules(limit);
  const [query, setQuery] = useState('');
  const [primary, setPrimary] = useState(initialPrimary);
  const [selected, setSelected] = useState(initialSelected);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setQuery('');
      setPrimary(initialPrimary);
      setSelected(initialSelected);
    }
  }, [open, initialPrimary, initialSelected]);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? catalog.filter((c) => c.label?.toLowerCase().includes(q) || c.slug?.toLowerCase().includes(q)) : catalog;
    return groupCategories(filtered);
  }, [catalog, query]);

  const toggle = (slug) => {
    if (rules.locked) return;
    setSelected((prev) => {
      if (prev.includes(slug)) {
        if (slug === primary) return prev;
        return prev.filter((s) => s !== slug);
      }
      if (rules.max === 1) { setPrimary(slug); return [slug]; }
      if (rules.max > 0 && prev.length >= rules.max) {
        toast.error(`Your plan allows up to ${rules.max} categories`);
        return prev;
      }
      if (!primary) setPrimary(slug);
      return [...prev, slug];
    });
  };

  const makePrimary = (slug) => {
    if (rules.locked) return;
    setPrimary(slug);
    setSelected((prev) => (prev.includes(slug) ? prev : [...prev, slug]));
  };

  const save = async () => {
    if (!primary || rules.locked) return;
    setSaving(true);
    try {
      const { data } = await hostUpdateCategories({ primary_category: primary, categories: selected });
      if (data?.services_cleared > 0) {
        toast.success(
          `Category updated. ${data.services_cleared} of your services ${data.services_cleared === 1 ? 'needs' : 'need'} a new category.`,
          { duration: 6000 },
        );
      } else {
        toast.success('Categories saved');
      }
      onSaved?.(data);
      onClose();
    } catch (err) {
      toastError(err, 'Could not save categories');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title="Category" width="sm:w-[440px]"
      footer={!rules.locked ? (
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={cn(btnOutline, 'flex-1')}>Cancel</button>
          <button type="button" onClick={save} disabled={saving || !primary} className={cn(btnPrimary, 'flex-1')}>
            {saving ? 'Saving…' : 'Save category'}
          </button>
        </div>
      ) : undefined}>
      {rules.locked ? (
        <div className="flex flex-col gap-3 pt-1">
          <p className="mb-0 text-[14px] text-muted">Your category is fixed on your current plan. Upgrade to change or add categories.</p>
          <Link to="/dashboard/upgrade?src=category" className={cn(btnPrimary, tappable, 'w-full')}>Upgrade plan</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-3 pt-1">
          <p className="mb-0 text-[13px] text-muted">
            {rules.max === 1
              ? 'Tap a category to make it your primary.'
              : rules.max > 1
                ? `Choose up to ${rules.max}. Tap "Make primary" to set the main one.`
                : 'Choose your categories. Tap "Make primary" to set the main one.'}
          </p>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" strokeWidth={2} />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search categories…"
              aria-label="Search categories" className={cn(input, 'h-11 pl-10')} />
          </div>
          {groups.length === 0 ? (
            <p className="py-6 text-center text-[13.5px] text-muted">No matching categories.</p>
          ) : (
            <div className="flex flex-col gap-4 pb-2">
              {groups.map((g) => (
                <div key={g.group}>
                  <p className="mb-2 text-[11.5px] font-semibold uppercase tracking-wide text-faint">{g.group}</p>
                  <div className="flex flex-col gap-1.5">
                    {g.items.map((c) => {
                      const on = selected.includes(c.slug);
                      const isPrimary = primary === c.slug;
                      return (
                        <div key={c.slug}
                          className={cn(
                            'flex min-h-[46px] items-center justify-between gap-2 rounded-md border px-3.5 py-2 transition',
                            on ? 'border-maroon bg-pink-50' : 'border-neutral-200 bg-white hover:border-maroon/40',
                          )}>
                          <button type="button" onClick={() => toggle(c.slug)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-left text-[14px] font-medium text-ink">
                            <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                              on ? 'border-maroon bg-maroon text-white' : 'border-neutral-300 bg-white')}>
                              {on && <Check className="h-3 w-3" strokeWidth={3} />}
                            </span>
                            <span className="truncate font-semibold">{c.label}</span>
                          </button>
                          {rules.max !== 1 && on && !isPrimary && (
                            <button type="button" onClick={() => makePrimary(c.slug)}
                              className="shrink-0 text-[12px] font-semibold text-maroon underline">
                              Make primary
                            </button>
                          )}
                          {isPrimary && (
                            <span className="shrink-0 rounded-full bg-maroon px-2 py-0.5 text-[11px] font-semibold text-white">Primary</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Sheet>
  );
};

/* ── Social Links Sheet — Connect LinkedIn FIRST, or add links manually. ── */
const LINKEDIN_PLATFORM = SOCIAL_PLATFORMS.find((p) => p.key === 'linkedin');
const OTHER_PLATFORMS = SOCIAL_PLATFORMS.filter((p) => p.key !== 'linkedin');

const SocialLinksSheet = ({ open, onClose, socialLinks, linkedinVerified, onConnectLinkedin, onApply }) => {
  const [drafts, setDrafts] = useState({});
  const [connecting, setConnecting] = useState(false);
  const [showManualLinkedin, setShowManualLinkedin] = useState(false);

  useEffect(() => {
    if (!open) return;
    const next = {};
    for (const p of SOCIAL_PLATFORMS) next[p.key] = handleFromUrl(p, socialLinks?.[p.key]);
    setDrafts(next);
    setShowManualLinkedin(!!next.linkedin);
    setConnecting(false);
  }, [open, socialLinks]);

  const handleConnectLinkedin = async () => {
    if (!onConnectLinkedin) return;
    setConnecting(true);
    try {
      await onConnectLinkedin(GROW_PAGE);
    } catch {
      toast.error("Couldn't start LinkedIn connection. Please try again.");
      setConnecting(false);
    }
  };

  const apply = () => {
    const nextLinks = { ...(socialLinks || {}) };
    for (const p of SOCIAL_PLATFORMS) {
      nextLinks[p.key] = urlFromHandle(p, drafts[p.key] || '');
    }
    onApply(nextLinks);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Social links" width="sm:w-[440px]"
      footer={(
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={cn(btnOutline, 'flex-1')}>Cancel</button>
          <button type="button" onClick={apply} className={cn(btnPrimary, 'flex-1')}>Done</button>
        </div>
      )}>
      <div className="flex flex-col gap-4 pt-1">
        {/* First choice: Connect LinkedIn (verified badge + identity) */}
        <div className={cn(
          'rounded-lg border p-4',
          linkedinVerified ? 'border-success-fg/30 bg-success-bg/60' : 'border-info-fg/20 bg-info-bg/60',
        )}>
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-info-fg text-white">
              <LinkedInGlyph className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="mb-0 text-[14.5px] font-bold text-ink">
                {linkedinVerified ? 'LinkedIn connected' : 'Connect LinkedIn'}
              </p>
              <p className="mb-0 mt-0.5 text-[12.5px] text-muted">
                {linkedinVerified
                  ? 'Verified on your booking page.'
                  : 'Recommended · Verifies your profile and adds the LinkedIn badge to your page.'}
              </p>
            </div>
          </div>

          {linkedinVerified ? (
            <div className="mt-3 flex items-center gap-1.5 text-[12.5px] font-semibold text-success-fg">
              <Check className="h-4 w-4" strokeWidth={2.6} /> LinkedIn Verified
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              <button type="button" onClick={handleConnectLinkedin} disabled={connecting}
                className={cn(
                  'inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-info-fg px-4 text-[14px] font-semibold text-white transition hover:bg-info-fg/90 disabled:opacity-50',
                  press, ring,
                )}>
                <LinkedInGlyph className="h-4 w-4" />
                {connecting ? 'Connecting…' : 'Connect LinkedIn'}
              </button>
              {!showManualLinkedin && LINKEDIN_PLATFORM && (
                <button type="button" onClick={() => setShowManualLinkedin(true)}
                  className="self-center text-[12.5px] font-semibold text-muted underline hover:text-ink">
                  Or add LinkedIn link manually
                </button>
              )}
            </div>
          )}

          {(showManualLinkedin || linkedinVerified) && LINKEDIN_PLATFORM && (
            <div className="mt-3 border-t border-neutral-200 pt-3">
              <Field label="LinkedIn profile URL" htmlFor="yp-soc-linkedin">
                <label htmlFor="yp-soc-linkedin"
                  className="flex h-11 cursor-text items-center rounded-md border border-neutral-200 bg-white px-3.5 transition focus-within:border-maroon focus-within:ring-[3px] focus-within:ring-rose/40">
                  <span className="shrink-0 select-none text-[16px] text-muted lg:text-[14.5px]">{LINKEDIN_PLATFORM.prefix}</span>
                  <input id="yp-soc-linkedin" type="text" value={drafts.linkedin || ''}
                    onChange={(e) => setDrafts((d) => ({ ...d, linkedin: e.target.value }))}
                    placeholder={LINKEDIN_PLATFORM.ph} autoCapitalize="off" autoCorrect="off" spellCheck={false}
                    className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-[16px] text-ink outline-none placeholder:text-faint focus:shadow-none lg:text-[14.5px]" />
                </label>
              </Field>
            </div>
          )}
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 text-[11.5px] font-semibold uppercase tracking-wider text-faint">
          <span className="h-px flex-1 bg-neutral-200" />
          <span>Other links</span>
          <span className="h-px flex-1 bg-neutral-200" />
        </div>

        {/* All other platforms */}
        <div className="flex flex-col gap-3.5 pb-2">
          {OTHER_PLATFORMS.map((pl) => (
            <Field key={pl.key} label={pl.label} htmlFor={`yp-soc-${pl.key}`}
              hint={pl.key === 'whatsapp' ? 'A public "message me" link. Your booking-alert number stays private.' : undefined}>
              {pl.plain ? (
                <input id={`yp-soc-${pl.key}`} type={pl.type} value={drafts[pl.key] || ''}
                  onChange={(e) => setDrafts((d) => ({ ...d, [pl.key]: e.target.value }))}
                  placeholder={pl.ph} autoCapitalize="off" autoCorrect="off" spellCheck={false}
                  className={cn(input, 'h-11')} />
              ) : (
                <label htmlFor={`yp-soc-${pl.key}`}
                  className="flex h-11 cursor-text items-center rounded-md border border-neutral-200 bg-white px-3.5 transition focus-within:border-maroon focus-within:ring-[3px] focus-within:ring-rose/40">
                  <span className="shrink-0 select-none text-[16px] text-muted lg:text-[14.5px]">{pl.prefix}</span>
                  <input id={`yp-soc-${pl.key}`} type="text" value={drafts[pl.key] || ''}
                    onChange={(e) => setDrafts((d) => ({ ...d, [pl.key]: e.target.value }))}
                    placeholder={pl.ph} autoCapitalize="off" autoCorrect="off" spellCheck={false}
                    className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-[16px] text-ink outline-none placeholder:text-faint focus:shadow-none lg:text-[14.5px]" />
                </label>
              )}
            </Field>
          ))}
        </div>
      </div>
    </Sheet>
  );
};

/* ── Custom Hex Colour Sheet (with real-time inline validation). ────────── */
const HexSheet = ({ open, onClose, value, onApply }) => {
  const [hex, setHex] = useState(value || DEFAULT_THEME_COLOR);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (open) { setHex(value || DEFAULT_THEME_COLOR); setInvalid(false); }
  }, [open, value]);

  const apply = () => {
    const clean = hex.trim();
    if (!isValidHex(clean)) { setInvalid(true); return; }
    onApply(clean);
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Custom brand colour" width="sm:w-[400px]"
      footer={(
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className={cn(btnOutline, 'flex-1')}>Cancel</button>
          <button type="button" onClick={apply} className={cn(btnPrimary, 'flex-1')}>Apply colour</button>
        </div>
      )}>
      <form onSubmit={(e) => { e.preventDefault(); apply(); }} className="pt-1">
        <Field label="Hex code" htmlFor="yp-hex" hint={!invalid ? `A 6-digit hex code, like ${DEFAULT_THEME_COLOR}.` : undefined}>
          <div className="flex items-center gap-2.5">
            <label className="relative h-12 w-12 shrink-0 cursor-pointer rounded-md bg-neutral-200 ring-1 ring-neutral-200"
              style={isValidHex(hex) ? { background: hex } : undefined}>
              <input type="color" value={isValidHex(hex) ? hex : DEFAULT_THEME_COLOR}
                onChange={(e) => { setHex(e.target.value); setInvalid(false); }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Pick a colour" />
            </label>
            <input id="yp-hex" value={hex} maxLength={7} placeholder={DEFAULT_THEME_COLOR} autoCapitalize="off" spellCheck={false}
              onChange={(e) => { setHex(e.target.value); if (isValidHex(e.target.value.trim())) setInvalid(false); }}
              aria-invalid={invalid || undefined}
              className={cn(input, 'h-12 flex-1 font-mono', invalid && 'border-error-fg focus:border-error-fg')} />
          </div>
        </Field>
        {invalid && <p role="alert" className="mb-0 mt-1.5 text-[12.5px] font-medium text-error-fg">Enter a valid 6-digit hex colour, like {DEFAULT_THEME_COLOR}.</p>}
      </form>
    </Sheet>
  );
};

/* ── Swatch Button ──────────────────────────────────────────────────────── */
const Swatch = ({ hex, name, on, onPick }) => (
  <button type="button" onClick={() => onPick(hex)} aria-pressed={on} aria-label={name}
    className={cn('relative grid h-9 w-9 place-items-center rounded-full transition', ring, press, on && 'ring-[3px] ring-ink ring-offset-2')}
    style={{ background: hex }}>
    {on && <Check className="h-4 w-4" style={{ color: getContrastColor(hex) }} strokeWidth={3} />}
  </button>
);

/* ── Page ────────────────────────────────────────────────────────────────── */
export default function YourPage() {
  const { user, updateUser, connectLinkedin } = useAuth();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const plan = user?.plan || 'starter';
  const isPro = !isFreePlan(plan);
  const [form, setForm] = useState(() => pageFields(user));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cropper, setCropper] = useState(null);
  const [setup, setSetup] = useState(null);
  const [sheet, setSheet] = useState(null); // 'preview' | 'share' | 'handle' | 'category' | 'socials' | 'hex'
  const [shareTab, setShareTab] = useState('share'); // 'share' | 'embed'
  const [linkShared, setLinkShared] = useState(readShared);
  const [catState, setCatState] = useState({ loading: true, catalog: [], limit: 0, primary: null, selected: [] });
  const editorRef = useRef(null);

  useEffect(() => { if (!dirty) setForm(pageFields(user)); }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    Promise.all([
      getMyServices().then((r) => (Array.isArray(r?.data) ? r.data : null)).catch(() => null),
      getAvailability().then((r) => !!r?.data).catch(() => true),
      getMyKyc().then((r) => r?.data ?? null).catch(() => null),
    ]).then(([svcs, availabilitySet, kyc]) => {
      setSetup({ hasService: svcs ? svcs.length > 0 : true, availabilitySet, kyc });
    });
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([getCategories(), hostGetCategories()])
      .then(([a, mine]) => {
        if (!alive) return;
        const m = mine?.data || {};
        const { max } = getCategoryRules(m.limit);
        const saved = m.categories?.length ? m.categories : (m.primary_category ? [m.primary_category] : []);
        const ordered = m.primary_category ? [m.primary_category, ...saved.filter((s) => s !== m.primary_category)] : saved;
        setCatState({
          loading: false,
          catalog: a?.data || [],
          limit: m.limit ?? 0,
          primary: m.primary_category || null,
          selected: max > 0 && ordered.length > max ? ordered.slice(0, max) : saved,
        });
      })
      .catch(() => { if (alive) setCatState((c) => ({ ...c, loading: false })); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (key, v) => { setForm((f) => ({ ...f, [key]: v })); setDirty(true); };

  const fields = useFieldErrors(() => ({ 'yp-name': !form.name.trim() && 'Add your name first.' }));
  const save = async () => {
    if (fields.stop()) return false;
    setSaving(true);
    try {
      const { data } = await updateProfile(pagePayload({ ...form, social_links: sanitizeSocialLinks(form.social_links) }));
      updateUser({ ...user, ...data, token: user.token, refresh_token: user.refresh_token });
      setDirty(false);
      toast.success('Your page is saved');
      return true;
    } catch (err) {
      toast.error(fieldError(err, 'Could not save your page'));
      return false;
    } finally {
      setSaving(false);
    }
  };
  const discard = () => { setForm(pageFields(user)); setDirty(false); };

  const handleConnectLinkedin = async (back) => {
    if (dirty) {
      const ok = await save();
      if (!ok) return;
    }
    await connectLinkedin?.(back);
  };

  const url = pageUrl(user?.username);
  const copy = useCopyPageLink(user?.username, useCallback(() => setLinkShared(true), []));
  const steps = useMemo(
    () => (setup ? buildSetupSteps({ ...setup, user, linkShared }).filter((s) => s.key !== 'share') : []),
    [setup, user, linkShared],
  );
  const go = (to) => {
    if (to === '/dashboard/profile') { editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    navigate(to);
  };

  const tc = isValidHex(form.theme_color) ? form.theme_color : DEFAULT_THEME_COLOR;
  const savedTc = isValidHex(user?.theme_color) ? user.theme_color : DEFAULT_THEME_COLOR;
  const bioLeft = 500 - (form.bio?.length || 0);
  const availableColours = getColorsForPlan(plan);
  const customHexAllowed = canUseCustomHex(plan);
  const lockedColours = CREATOR_COLORS.filter((c) => !availableColours.some((a) => a.hex === c.hex)).slice(0, 4);

  const openShare = (tab = 'share') => {
    if (!url) {
      toast.error('Pick your booking link first.');
      setSheet('handle');
      return;
    }
    setShareTab(tab);
    setSheet('share');
  };

  // Summary strings for Page Details rows
  const catLabelOf = (slug) => catState.catalog.find((c) => c.slug === slug)?.label || slug;
  const catRules = getCategoryRules(catState.limit);
  const categorySummary = catState.loading
    ? 'Loading…'
    : catState.primary
      ? catState.selected.map((s) => (s === catState.primary && catState.selected.length > 1 ? `${catLabelOf(s)} (Primary)` : catLabelOf(s))).join(' · ')
      : 'Not set yet';

  const activeSocialLabels = [
    ...(user?.linkedin_verified ? ['LinkedIn (Connected)'] : String(form.social_links?.linkedin || '').trim() ? ['LinkedIn'] : []),
    ...OTHER_PLATFORMS.filter((p) => String(form.social_links?.[p.key] || '').trim()).map((p) => p.label.replace(/ \(.*\)$/, '')),
  ];
  const socialSummary = activeSocialLabels.length
    ? activeSocialLabels.join(', ')
    : 'Connect LinkedIn or add social links';

  const headerAction = (
    <div className="flex items-center gap-2">
      {url && (
        <a href={url} target="_blank" rel="noreferrer" className={cn(btnOutline, tappable, 'hidden lg:inline-flex')}>
          <ExternalLink className="h-4 w-4" strokeWidth={2.1} /> Open page
        </a>
      )}
      <button type="button" onClick={() => openShare('share')} className={btnPrimary}>
        <Share2 className="h-4 w-4" strokeWidth={2.1} /> Share
      </button>
    </div>
  );

  const mobileSaveBar = (
    <div className="flex items-center gap-2">
      <button type="button" onClick={discard} disabled={saving} className={cn(btnSoft, 'flex-1')}>Discard</button>
      <button type="button" onClick={save} disabled={saving} className={cn(btnPrimary, 'flex-[1.6]')}>{saving ? 'Saving…' : 'Save changes'}</button>
    </div>
  );

  return (
    <GrowShell sub="Edit what guests see when they open your booking link." action={headerAction}>
      {cropper === 'profile' && (
        <ImageCropper aspect={1} folder="profiles" currentUrl={form.profile_image} name={form.name} themeColor={tc}
          onUploaded={(u) => { set('profile_image', u); setCropper(null); }} onClose={() => setCropper(null)} label="Profile photo" />
      )}
      {cropper === 'cover' && (
        <ImageCropper aspect={COVER_ASPECT} folder="covers" currentUrl={form.cover_image} name={form.name} themeColor={tc} avatarUrl={form.profile_image}
          onUploaded={(u) => { set('cover_image', u); setCropper(null); }} onClose={() => setCropper(null)} label="Cover photo" />
      )}

      {setup === null
        ? <Skeleton className="h-[120px] rounded-xl" />
        : <SetupGuide steps={steps} onGo={go} onCopy={copy} />}

      <div ref={editorRef} className="grid scroll-mt-28 gap-5 lg:scroll-mt-20 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
        {/* Left column: 2 calm cards + Account details link */}
        <div className="flex min-w-0 flex-col gap-5">
          {/* Card 1: Profile (Cover, Avatar, Name, Title, City, Bio) */}
          <section aria-labelledby="yp-profile" className={cn(card, 'overflow-hidden border border-neutral-200/80')}>
            <FeatureGate flag="cover_photo" fallback={<div className="aspect-[3/1] bg-blush" />}>
              <button type="button" onClick={() => setCropper('cover')}
                className={cn('group relative block aspect-[3/1] w-full overflow-hidden bg-blush', ring)}
                aria-label={form.cover_image ? 'Change cover photo' : 'Add a cover photo'}>
                <img src={form.cover_image || DEFAULT_COVER_IMAGE} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-sm bg-white/90 px-3 py-1.5 text-[12.5px] font-semibold text-ink backdrop-blur">
                  <Camera className="h-3.5 w-3.5" strokeWidth={2.2} /> {form.cover_image ? 'Change cover' : 'Add cover'}
                </span>
              </button>
            </FeatureGate>

            <div className="px-5 pb-5 sm:px-6 sm:pb-6">
              <div className="flex items-end gap-3.5">
                <button type="button" onClick={() => setCropper('profile')} aria-label="Change profile photo"
                  className={cn('group relative -mt-10 h-20 w-20 shrink-0 overflow-hidden rounded-lg border-4 border-white bg-blush', ring)}>
                  {form.profile_image
                    ? <img src={form.profile_image} alt="" className="h-full w-full object-cover" />
                    : <span className="grid h-full w-full place-items-center font-display text-[28px] font-extrabold text-maroon">{(form.name || '?').charAt(0).toUpperCase()}</span>}
                  <span className="absolute inset-x-0 bottom-0 grid h-7 place-items-center bg-ink/55 text-white"><Camera className="h-4 w-4" strokeWidth={2.2} /></span>
                </button>
                <div className="min-w-0 pb-0.5">
                  <h2 id="yp-profile" className="mb-0 font-display text-[18px] font-bold tracking-[-0.02em] text-ink">Profile</h2>
                  <p className="mb-0 text-[12.5px] text-muted">{form.profile_image ? 'Tap your photo to change it.' : 'Add a photo so guests know who they are booking.'}</p>
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Field label="Name" htmlFor="yp-name" error={fields.error('yp-name')}>
                    <input {...fields.mark('yp-name')} value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Your name" autoComplete="name" className={cn(input, 'h-12')} />
                  </Field>
                </div>
                <Field label="Title" htmlFor="yp-title">
                  <input id="yp-title" value={form.profession} onChange={(e) => set('profession', e.target.value)} maxLength={80} placeholder="Growth coach" className={cn(input, 'h-12')} />
                </Field>
                <Field label="City" htmlFor="yp-city">
                  <input id="yp-city" value={form.location} onChange={(e) => set('location', e.target.value)} maxLength={80} placeholder="Pune" autoComplete="address-level2" className={cn(input, 'h-12')} />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Bio" htmlFor="yp-bio"
                    count={<span className={cn('text-[12px] tabular-nums', bioLeft < 40 ? 'text-warning-fg' : 'text-faint')}>{bioLeft} left</span>}
                    hint="Who you help and how. Two or three short sentences read best.">
                    <textarea id="yp-bio" value={form.bio} onChange={(e) => set('bio', e.target.value)} maxLength={500} rows={4}
                      placeholder="I help small teams find the one fix that matters." className={cn(input, 'resize-y py-3 leading-relaxed')} />
                  </Field>
                </div>
              </div>
            </div>
          </section>

          {/* Card 2: Page details — Instagram/Linktree-style tappable rows + inline swatches */}
          <section aria-labelledby="yp-details" className={cn(card, 'overflow-hidden border border-neutral-200/80')}>
            <CardHead id="yp-details" title="Page details" sub="Tap any row to edit." />

            <ul className="mt-3 divide-y divide-neutral-200 border-t border-neutral-200">
              {/* Booking link */}
              <li>
                <button type="button" onClick={() => setSheet('handle')} className={rowBase}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-cream text-maroon">
                    <Link2 className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-ink">Booking link</span>
                    <span className={cn('block truncate text-[12.5px]', user?.username ? 'text-muted' : 'text-faint')}>
                      {user?.username ? `meeticulous.com/${user.username}` : 'Pick your booking handle'}
                    </span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
                </button>
              </li>

              {/* Category */}
              <li>
                <button type="button" onClick={() => setSheet('category')} className={rowBase}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-cream text-maroon">
                    <LayoutGrid className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-ink">Category</span>
                    <span className={cn('block truncate text-[12.5px]', catState.primary ? 'text-muted' : 'text-faint')}>{categorySummary}</span>
                  </span>
                  {catRules.locked
                    ? <span className="inline-flex shrink-0 items-center gap-1 rounded-sm bg-maroon-50 px-2 py-0.5 text-[11.5px] font-semibold text-maroon"><Lock className="h-3 w-3" strokeWidth={2.2} /> Pro</span>
                    : <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />}
                </button>
              </li>

              {/* Social links (with Connect LinkedIn as first choice) */}
              <FeatureGate flag="social_links">
                <li>
                  <button type="button" onClick={() => setSheet('socials')} className={rowBase}>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-cream text-maroon">
                      <Globe className="h-4 w-4" strokeWidth={2.2} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14.5px] font-semibold text-ink">Social links</span>
                      <span className={cn('block truncate text-[12.5px]', activeSocialLabels.length ? 'text-muted' : 'text-faint')}>{socialSummary}</span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
                  </button>
                </li>
              </FeatureGate>

              {/* Website embed (desktop + mobile parity) */}
              <li>
                <button type="button" onClick={() => openShare('embed')} className={rowBase}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-sm bg-cream text-maroon">
                    <Code2 className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-ink">Add to your website</span>
                    <span className="block truncate text-[12.5px] text-muted">Embed snippet &amp; WordPress plugin</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
                </button>
              </li>
            </ul>

            {/* Tactile 1-click Accent colour strip */}
            <FeatureGate flag="theme_colors">
              <div className="border-t border-neutral-200 px-5 py-4 sm:px-6 sm:py-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-[14.5px] font-semibold text-ink">Accent colour</span>
                  <span className="font-mono text-[12px] text-faint">{tc.toUpperCase()}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {availableColours.map((c) => (
                    <Swatch key={c.hex} hex={c.hex} name={c.name} on={tc.toLowerCase() === c.hex.toLowerCase()}
                      onPick={(hex) => set('theme_color', hex)} />
                  ))}
                  {customHexAllowed ? (
                    <FeatureGate flag="custom_hex_color">
                      <button type="button" onClick={() => setSheet('hex')}
                        className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-neutral-300 bg-cream px-3 text-[12.5px] font-semibold text-ink transition hover:border-maroon hover:text-maroon', ring)}>
                        <Plus className="h-3.5 w-3.5" strokeWidth={2.4} /> Custom hex
                      </button>
                    </FeatureGate>
                  ) : lockedColours.length > 0 && (
                    <Link to="/dashboard/upgrade?src=theme"
                      className={cn('inline-flex h-9 items-center gap-2 rounded-full bg-cream px-3 text-[12.5px] font-semibold text-ink transition hover:bg-blush hover:text-maroon', tappable, ring)}>
                      <span aria-hidden="true" className="flex -space-x-1.5">
                        {lockedColours.map((c) => <span key={c.hex} className="h-4 w-4 rounded-full ring-2 ring-cream" style={{ background: c.hex, opacity: 0.55 }} />)}
                      </span>
                      More on Pro
                    </Link>
                  )}
                </div>
              </div>
            </FeatureGate>
          </section>

          <Link to="/dashboard/profile" className={cn(card, rowBase, 'rounded-xl border border-neutral-200/80')}>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-semibold text-ink">Account details</span>
              <span className="block truncate text-[12.5px] text-muted">Birthday, search keywords, booking rules</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
          </Link>
        </div>

        {/* Desktop right column: ONLY the pure sticky Live Preview (never clips!) */}
        <aside className="hidden flex-col gap-3 lg:sticky lg:top-20 lg:flex">
          <div className="flex items-center justify-between px-1">
            <p className="mb-0 flex items-center gap-2 text-[13px] font-semibold text-muted">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success-fg" />
              Live preview
            </p>
            {dirty && <span className="rounded-full bg-warning-bg px-2.5 py-0.5 text-[11.5px] font-semibold text-warning-fg">Unsaved</span>}
          </div>
          {isDesktop && <PagePreview form={form} username={user?.username} />}
        </aside>
      </div>

      {/* Desktop floating Save bar — appears cleanly only when edits are unsaved */}
      {dirty && (
        <div role="status" className="fixed bottom-6 left-1/2 z-40 hidden -translate-x-1/2 items-center gap-3 rounded-md bg-ink py-2.5 pl-5 pr-3 text-white shadow-[var(--shadow-lg)] lg:flex">
          <span className="text-[13.5px] font-medium">Unsaved changes</span>
          <button type="button" onClick={discard} disabled={saving}
            className={cn('inline-flex h-9 items-center rounded-sm bg-white/15 px-3.5 text-[13px] font-semibold text-white transition hover:bg-white/25 disabled:opacity-45', ring)}>
            Discard
          </button>
          <button type="button" onClick={save} disabled={saving}
            className={cn('inline-flex h-9 items-center rounded-sm bg-white px-4 text-[13px] font-semibold text-ink transition hover:bg-blush disabled:opacity-45', ring)}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}

      {/* Mobile: Preview & Share (or Discard & Save) pinned in the thumb zone */}
      {!isDesktop && (
        <PinnedBar>
          {dirty ? mobileSaveBar : (
            <div className="flex gap-2">
              <button type="button" onClick={() => setSheet('preview')} className={cn(btnSoft, 'flex-1')}><Eye className="h-4 w-4" strokeWidth={2.2} /> Preview</button>
              <button type="button" onClick={() => openShare('share')} className={cn(btnPrimary, 'flex-1')}><Share2 className="h-4 w-4" strokeWidth={2.2} /> Share</button>
            </div>
          )}
        </PinnedBar>
      )}

      {/* Room for the mobile pinned bar so the last card scrolls clear */}
      <div aria-hidden="true" className="h-14 lg:hidden" />

      {/* Sheets — side Drawer on desktop, native Bottom Sheet on mobile */}
      <Sheet open={sheet === 'preview'} onClose={() => setSheet(null)} title="Live preview" bodyClassName="bg-cream pt-2">
        <PagePreview form={form} username={user?.username} frameClassName="h-[min(640px,68dvh)]" />
        {dirty && <p className="mb-0 mt-3 text-center text-[12.5px] text-muted">Showing your unsaved changes.</p>}
      </Sheet>

      <Sheet open={sheet === 'share'} onClose={() => setSheet(null)} title="Share your page" width="sm:w-[480px]">
        <ShareSheetBody
          tab={shareTab}
          setTab={setShareTab}
          url={url}
          username={user?.username}
          name={form.name}
          profession={form.profession}
          color={savedTc}
          isPro={isPro}
          onCopy={copy}
        />
      </Sheet>

      <HandleSheet
        open={sheet === 'handle'}
        onClose={() => setSheet(null)}
        user={user}
        onChanged={(u) => updateUser({ ...user, username: u })}
      />

      <CategorySheet
        open={sheet === 'category'}
        onClose={() => setSheet(null)}
        catalog={catState.catalog}
        limit={catState.limit}
        initialPrimary={catState.primary}
        initialSelected={catState.selected}
        onSaved={(data) => {
          setCatState((c) => ({ ...c, primary: data.primary_category, selected: data.categories || [data.primary_category] }));
          updateUser({ ...user, primary_category: data.primary_category, categories: data.categories });
        }}
      />

      <SocialLinksSheet
        open={sheet === 'socials'}
        onClose={() => setSheet(null)}
        socialLinks={form.social_links}
        linkedinVerified={!!user?.linkedin_verified}
        onConnectLinkedin={handleConnectLinkedin}
        onApply={(nextLinks) => set('social_links', nextLinks)}
      />

      <HexSheet
        open={sheet === 'hex'}
        onClose={() => setSheet(null)}
        value={tc}
        onApply={(hex) => set('theme_color', hex)}
      />
    </GrowShell>
  );
}
