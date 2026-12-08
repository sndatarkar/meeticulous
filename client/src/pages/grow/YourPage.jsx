// Grow → Your page — the booking-page editor (Kept; borrows Linktree Appearance and
// Topmate Profile). Guest-facing fields only (founder split, 2026-11-26): photo,
// cover, name, title, location, bio, link, categories, social links, colours.
// Private and rule fields (date of birth, search keywords, maps link, reschedule
// fee, visibility, integrations) stay in Settings → Account.
//
// Desktop: the form on the left, a live phone preview + share kit on the right.
// Phone: the form, with Preview and Share in the thumb zone; both open sheets.
// Saves through the same updateProfile call Account uses, sending only the fields
// this page edits (the server ignores keys it is not sent).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Camera, Check, ChevronRight, Copy, Download, ExternalLink, Eye, Lock, QrCode, Share2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { getAvailability, getMyKyc, getMyServices, updateProfile } from '../../services/api';
import ImageCropper from '../../components/common/ImageCropper';
import FeatureGate from '../../components/common/FeatureGate';
import UsernameField from '../../components/dashboard/UsernameField';
import CategoriesSection from '../../components/dashboard/CategoriesSection';
import SetupGuide, { buildSetupSteps } from '../../components/dashboard/SetupGuide';
import { Skeleton } from '../../components/dashboard/ui';
import { WhatsAppIcon, cn } from '../../components/dashboard/ui/v2';
import { fieldError } from '../../utils/apiError';
import {
  CREATOR_COLORS, DEFAULT_COVER_IMAGE, DEFAULT_THEME_COLOR, canUseCustomHex, getColorsForPlan,
  getContrastColor, isFreePlan, isValidHex,
} from '../../utils/themeUtils';
import {
  COVER_ASPECT, SOCIAL_PLATFORMS, handleFromUrl, sanitizeSocialLinks, urlFromHandle,
} from '../ProfileSetup';
import { DRAFT_MSG, READY_MSG } from '../../utils/profilePreview';
import GrowShell, {
  CardHead, Field, PinnedBar, Sheet, btnPrimary, btnSoft, card, input, press, readShared, ring, rowBase, tappable,
  useCopyPageLink, useIsDesktop,
} from './GrowShell';
import { pageFields, pagePayload, pageUrl, waShare } from './growModel';

/* ── Live preview — the REAL public page, fed the unsaved draft. ──────────
 * The page itself (/<username>?preview=1) runs in a same-origin iframe, so it is
 * exactly what guests get, services and all; the form is posted in on every edit
 * (utils/profilePreview.js). Phone layout: the iframe is never narrower than a
 * phone (PHONE_W); where the frame is, it is drawn at PHONE_W and scaled down. */
const PHONE_W = 390;

export const PagePreview = ({ form, username, frameClassName = 'h-[560px]' }) => {
  const frame = useRef(null);
  const box = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const draft = useMemo(() => pagePayload({ ...form, social_links: sanitizeSocialLinks(form.social_links) }), [form]);
  const post = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: DRAFT_MSG, host: draft }, window.location.origin);
  }, [draft]);

  useEffect(() => { post(); }, [post]);
  // The page asks once it is listening (its first load, or a reload inside the frame).
  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin === window.location.origin && e.source === frame.current?.contentWindow && e.data?.type === READY_MSG) post();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [post]);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [username]);

  const scale = size.w && size.w < PHONE_W ? size.w / PHONE_W : 1;
  return (
    <div className="mx-auto w-full max-w-[440px] select-none rounded-[44px] bg-ink p-2.5">
      {/* The mask, not just overflow-hidden: the page's blurred (backdrop-filter)
          header escapes a plain rounded clip and leaves square corners. */}
      <div ref={box} className={cn('relative overflow-hidden rounded-[36px] bg-cream [mask-image:linear-gradient(#000,#000)]', frameClassName)}>
        {username ? (
          <iframe ref={frame} src={`/${username}?preview=1`} title="Live preview of your booking page" onLoad={post}
            className="absolute left-0 top-0 origin-top-left border-0 bg-cream"
            style={{ width: scale < 1 ? PHONE_W : '100%', height: scale < 1 ? size.h / scale : '100%', transform: scale < 1 ? `scale(${scale})` : undefined }} />
        ) : (
          <div className="grid h-full place-items-center p-6 text-center">
            <p className="mb-0 max-w-[24ch] text-[13.5px] text-muted">Pick your link in <span className="font-semibold text-ink">Link and category</span> to see your page here.</p>
          </div>
        )}
      </div>
    </div>
  );
};

/* ── Share kit — copy, WhatsApp, QR, open. ───────────────────────────────── */
const QrBlock = ({ url, username }) => {
  const wrap = useRef(null);
  const download = () => {
    const canvas = wrap.current?.querySelector('canvas');
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${username || 'booking-page'}-qr.png`;
    a.click();
  };
  return (
    <div className="flex flex-col items-center gap-3 py-2">
      <div ref={wrap} className="rounded-[20px] bg-white p-4 ring-1 ring-neutral-200">
        <QRCodeCanvas value={url} size={200} marginSize={0} fgColor="#2B0A14" />
      </div>
      <p className="mb-0 max-w-[30ch] text-center text-[13px] text-muted">Print it on a flyer or your counter. Scanning opens your booking page.</p>
      <button type="button" onClick={download} className={btnSoft}><Download className="h-4 w-4" strokeWidth={2.2} /> Download PNG</button>
    </div>
  );
};

const ShareRows = ({ url, onCopy, onQr }) => {
  const nativeShare = typeof navigator !== 'undefined' && !!navigator.share;
  const rows = [
    { key: 'copy', icon: Copy, label: 'Copy link', sub: 'Paste it in your bio or a message', onClick: onCopy },
    { key: 'wa', icon: WhatsAppIcon, label: 'Share on WhatsApp', sub: 'Pick a chat or your status', href: waShare(url) },
    { key: 'qr', icon: QrCode, label: 'QR code', sub: 'For print and in-person', onClick: onQr },
    { key: 'open', icon: ExternalLink, label: 'Open your page', sub: 'See it as a guest does', href: url },
    nativeShare && { key: 'more', icon: Share2, label: 'More options', sub: 'Any app on this phone', onClick: () => navigator.share({ url }).catch(() => {}) },
  ].filter(Boolean);
  return (
    <ul className="-mx-4 divide-y divide-neutral-200">
      {rows.map((r) => {
        const inner = (
          <>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-pink-100 text-maroon"><r.icon className="h-5 w-5" strokeWidth={2} /></span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-ink">{r.label}</span>
              <span className="block truncate text-[12.5px] text-muted">{r.sub}</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
          </>
        );
        return (
          <li key={r.key}>
            {r.href
              ? <a href={r.href} target="_blank" rel="noreferrer" className={cn(rowBase, 'px-4 sm:px-4')}>{inner}</a>
              : <button type="button" onClick={r.onClick} className={cn(rowBase, 'px-4 sm:px-4')}>{inner}</button>}
          </li>
        );
      })}
    </ul>
  );
};

const ShareKitCard = ({ url, username, onCopy, onQr }) => (
  <section aria-labelledby="share-kit" className={cn(card, 'p-5')}>
    <h2 id="share-kit" className="mb-0 font-display text-[18px] font-bold tracking-[-0.02em] text-ink">Share your page</h2>
    {url ? (
      <>
        <p className="mb-0 mt-1 truncate text-[14px] font-medium text-maroon" title={url}>{url.replace(/^https?:\/\//, '')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onCopy} className={btnPrimary}><Copy className="h-4 w-4" strokeWidth={2.2} /> Copy link</button>
          <a href={waShare(url)} target="_blank" rel="noreferrer" className={cn(btnSoft, tappable)}><WhatsAppIcon className="h-4 w-4" /> WhatsApp</a>
          <button type="button" onClick={onQr} className={btnSoft}><QrCode className="h-4 w-4" strokeWidth={2.2} /> QR code</button>
          <a href={url} target="_blank" rel="noreferrer" className={cn(btnSoft, tappable)}><ExternalLink className="h-4 w-4" strokeWidth={2.2} /> Open page</a>
        </div>
      </>
    ) : (
      <p className="mb-0 mt-1 text-[14px] text-muted">Pick your link in <span className="font-semibold text-ink">Link and category</span> to get a page you can share.</p>
    )}
  </section>
);

/* ── Website widget — the code from public/embed.js + the WordPress plugin zip. */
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

const EmbedCard = ({ username, color, isPro }) => {
  const [mode, setMode] = useState('inline');
  if (!username) return null;
  const code = embedSnippet(username, mode, color);
  const copyCode = () => navigator.clipboard.writeText(code).then(
    () => toast.success('Code copied — paste it into your website'),
    () => toast.error('Could not copy. Select the code and copy it by hand.'),
  );
  return (
    <section aria-labelledby="yp-embed" className={cn(card, 'p-5')}>
      <h2 id="yp-embed" className="mb-0 font-display text-[18px] font-bold tracking-[-0.02em] text-ink">Add booking to your website</h2>
      <p className="mb-0 mt-1 text-[14px] text-muted">
        Guests book and pay without leaving your site.
        {isPro ? ' No Meeticulous badge on Pro.' : <> Shows “Powered by Meeticulous” — <Link to="/dashboard/upgrade" className="font-semibold text-maroon">Pro removes it</Link>.</>}
      </p>
      <div role="group" aria-label="How it shows on your site" className="mt-3 flex flex-wrap gap-1.5">
        {EMBED_MODES.map((m) => (
          <button key={m.key} type="button" aria-pressed={mode === m.key} onClick={() => setMode(m.key)}
            className={cn('rounded-full px-3 py-1.5 text-[13px] font-semibold', ring,
              mode === m.key ? 'bg-maroon text-white' : 'bg-cream text-ink hover:bg-blush')}>
            {m.label}
          </button>
        ))}
      </div>
      <p className="mb-0 mt-2 text-[13px] text-muted">{EMBED_MODES.find((m) => m.key === mode).hint}</p>
      <pre className="mt-2 overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-cream p-3 text-[12px] leading-relaxed text-ink">{code}</pre>
      <details className="mt-2 text-[13px] text-muted">
        <summary className="cursor-pointer font-semibold text-ink">More options</summary>
        <ul className="mb-0 mt-2 list-disc space-y-1 pl-5">
          <li>Thank-you page after a booking: add <code className="text-ink">data-redirect="https://your-site.com/thanks"</code></li>
          <li>Fill in a signed-in member's details: <code className="text-ink">data-name</code>, <code className="text-ink">data-email</code>, <code className="text-ink">data-phone</code></li>
          <li>Google Ads / Meta tracking: every booking sends a <code className="text-ink">meeticulous_booking</code> event to Google Tag Manager, with the amount paid.</li>
        </ul>
      </details>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={copyCode} className={btnPrimary}><Copy className="h-4 w-4" strokeWidth={2.2} /> Copy code</button>
        <a href="/downloads/meeticulous-booking.zip" download className={cn(btnSoft, tappable)}><Download className="h-4 w-4" strokeWidth={2.2} /> WordPress plugin</a>
      </div>
    </section>
  );
};

/* ── Social links — a row per platform; tap to edit in a sheet. ─────────── */
const SocialCard = ({ form, setSocial, isPro }) => {
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  const p = SOCIAL_PLATFORMS.find((x) => x.key === editing);
  const open = (pl) => { setEditing(pl.key); setDraft(handleFromUrl(pl, form.social_links?.[pl.key])); };
  const done = () => { if (p) setSocial(p, draft); setEditing(null); };
  const filled = SOCIAL_PLATFORMS.filter((x) => String(form.social_links?.[x.key] || '').trim()).length;
  return (
    <section aria-labelledby="yp-social" className={cn(card, 'overflow-hidden')}>
      <CardHead title={<span id="yp-social">Social links</span>} sub={filled ? `${filled} on your page. Empty ones stay hidden.` : 'Only links you fill in show on your page.'} />
      <FeatureGate flag="social_links" fallback={<p className="mb-0 px-5 pb-5 pt-3 text-[14px] text-muted sm:px-6">Social links are switched off right now.</p>}>
        <ul className="mt-3 divide-y divide-neutral-200 border-t border-neutral-200">
          {SOCIAL_PLATFORMS.filter((pl) => !(pl.pro && !isPro)).map((pl) => {
            const val = String(form.social_links?.[pl.key] || '').trim();
            return (
              <li key={pl.key}>
                <button type="button" onClick={() => open(pl)} className={rowBase}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-ink">{pl.label}</span>
                    <span className={cn('block truncate text-[12.5px]', val ? 'text-muted' : 'text-faint')}>{val ? val.replace(/^https?:\/\/(www\.)?/, '') : 'Not added'}</span>
                  </span>
                  <span className="shrink-0 text-[13.5px] font-semibold text-maroon">{val ? 'Edit' : 'Add'}</span>
                </button>
              </li>
            );
          })}
          {/* Pro platforms on a free plan: one row that names them, not eleven locked rows. */}
          {!isPro && (
            <li>
              <Link to="/dashboard/upgrade?src=social" className={rowBase}>
                <Lock className="h-4 w-4 shrink-0 text-maroon" strokeWidth={2.2} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold text-ink">{SOCIAL_PLATFORMS.filter((x) => x.pro).length} more on Pro</span>
                  <span className="block truncate text-[12.5px] text-muted">{SOCIAL_PLATFORMS.filter((x) => x.pro).map((x) => x.label.replace(/ \(.*\)$/, '')).join(', ')}</span>
                </span>
                <span className="shrink-0 rounded-[8px] bg-pink-100 px-2 py-0.5 text-[12px] font-semibold text-maroon">Pro</span>
              </Link>
            </li>
          )}
        </ul>
      </FeatureGate>
      <Sheet open={!!p} onClose={() => setEditing(null)} title={p?.label || ''} width="sm:w-[420px]"
        footer={(
          <div className="flex gap-2">
            {String(form.social_links?.[p?.key] || '').trim() && (
              <button type="button" onClick={() => { setSocial(p, ''); setEditing(null); }} className={cn(btnSoft, 'flex-1')}>Remove</button>
            )}
            <button type="button" onClick={done} className={cn(btnPrimary, 'flex-1')}>Done</button>
          </div>
        )}>
        {p && (
          <form onSubmit={(e) => { e.preventDefault(); done(); }} className="pt-1">
            <Field label={p.plain ? (p.type === 'email' ? 'Email address' : 'Web address') : 'Your handle'} htmlFor="yp-social-input"
              hint={p.key === 'whatsapp' ? 'A public "message me" link. Your booking-alert number stays private.' : 'Guests tap it from your page.'}>
              {p.plain ? (
                <input id="yp-social-input" type={p.type} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={p.ph}
                  autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus className={cn(input, 'h-12')} />
              ) : (
                // ONE field: the wrapper owns the border and the focus ring; the prefix is
                // quiet inline text and the inner input draws nothing. focus:shadow-none
                // beats index.css's global `input:focus` ring, which drew a second box.
                <label htmlFor="yp-social-input" className="flex h-12 cursor-text items-center rounded-[16px] border border-neutral-200 bg-white px-3.5 transition focus-within:border-maroon focus-within:ring-[3px] focus-within:ring-rose/40">
                  <span className="shrink-0 select-none text-[16px] text-muted lg:text-[15px]">{p.prefix}</span>
                  <input id="yp-social-input" type="text" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={p.ph}
                    autoCapitalize="off" autoCorrect="off" spellCheck={false} autoFocus
                    className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent p-0 text-[16px] text-ink outline-none placeholder:text-faint focus:shadow-none lg:text-[15px]" />
                </label>
              )}
            </Field>
          </form>
        )}
      </Sheet>
    </section>
  );
};

/* ── Colours — the brand swatches the plan allows; more on Pro. ─────────── */
const Swatch = ({ hex, name, on, onPick, disabled }) => (
  <button type="button" onClick={() => onPick?.(hex)} disabled={disabled} aria-pressed={on} aria-label={name}
    className={cn('relative grid h-11 w-11 place-items-center rounded-full transition', ring, press, on && 'ring-[3px] ring-ink ring-offset-2', disabled && 'cursor-not-allowed')}
    style={{ background: hex }}>
    {on && <Check className="h-4 w-4" style={{ color: getContrastColor(hex) }} strokeWidth={3} />}
  </button>
);

const ColourCard = ({ form, setColour, plan }) => {
  const available = getColorsForPlan(plan);
  const custom = canUseCustomHex(plan);
  const locked = CREATOR_COLORS.filter((c) => !available.some((a) => a.hex === c.hex)).slice(0, 6);
  const [hex, setHex] = useState(form.theme_color || '');
  useEffect(() => { setHex(form.theme_color || ''); }, [form.theme_color]);
  return (
    <FeatureGate flag="theme_colors">
      <section aria-labelledby="yp-colour" className={cn(card, 'pb-5 sm:pb-6')}>
        <CardHead title={<span id="yp-colour">Colour</span>} sub="Your buttons and accents on your page." />
        <div className="flex flex-wrap gap-3 px-5 pt-4 sm:px-6">
          {available.map((c) => <Swatch key={c.hex} hex={c.hex} name={c.name} on={form.theme_color === c.hex} onPick={setColour} />)}
        </div>
        {!custom && locked.length > 0 && (
          // Pro-locked: ghost swatches, never fake choices you can tap.
          <Link to="/dashboard/upgrade?src=theme" className={cn('mx-5 mt-4 flex items-center gap-3 rounded-[16px] bg-cream p-3 transition-colors hover:bg-pink-50 sm:mx-6', tappable, ring)}>
            <span aria-hidden="true" className="flex -space-x-2">
              {locked.map((c) => <span key={c.hex} className="h-7 w-7 rounded-full ring-2 ring-cream" style={{ background: c.hex, opacity: 0.45 }} />)}
            </span>
            <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-ink">More colours and your own on Pro</span>
            <Lock className="h-4 w-4 shrink-0 text-maroon" strokeWidth={2.2} />
          </Link>
        )}
        {custom && (
          <FeatureGate flag="custom_hex_color">
            <div className="mx-5 mt-5 border-t border-neutral-200 pt-4 sm:mx-6">
              <Field label="Your own colour" htmlFor="yp-hex" hint="A hex code, like #960D32.">
                <div className="flex items-center gap-2">
                  <label className="relative h-12 w-12 shrink-0 cursor-pointer rounded-[16px] ring-1 ring-neutral-200" style={{ background: isValidHex(hex) ? hex : '#EBDCD9' }}>
                    <input type="color" value={isValidHex(hex) ? hex : '#960D32'} onChange={(e) => { setHex(e.target.value); setColour(e.target.value); }}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Pick a colour" />
                  </label>
                  <input id="yp-hex" value={hex} maxLength={7} placeholder="#960D32" autoCapitalize="off" spellCheck={false}
                    onChange={(e) => { setHex(e.target.value); if (isValidHex(e.target.value)) setColour(e.target.value); }}
                    className={cn(input, 'h-12 flex-1 font-mono')} />
                </div>
              </Field>
            </div>
          </FeatureGate>
        )}
      </section>
    </FeatureGate>
  );
};

/* ── Page ────────────────────────────────────────────────────────────────── */
export default function YourPage() {
  const { user, updateUser } = useAuth();
  const navigate = useNavigate();
  const isDesktop = useIsDesktop();
  const plan = user?.plan || 'starter';
  const isPro = !isFreePlan(plan);
  const [form, setForm] = useState(() => pageFields(user));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cropper, setCropper] = useState(null);
  const [setup, setSetup] = useState(null); // null = loading
  const [sheet, setSheet] = useState(null); // 'preview' | 'share' | 'qr'
  const [linkShared, setLinkShared] = useState(readShared);
  const editorRef = useRef(null);

  // Re-seed from the account when it changes underneath us, unless mid-edit.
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

  // Unsaved edits: warn on refresh / tab close (same guard Account has).
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const set = (key, v) => { setForm((f) => ({ ...f, [key]: v })); setDirty(true); };
  const setSocial = (p, raw) => { setForm((f) => ({ ...f, social_links: { ...f.social_links, [p.key]: urlFromHandle(p, raw) } })); setDirty(true); };

  const save = async () => {
    if (!form.name.trim()) { toast.error('Add your name first.'); return; }
    setSaving(true);
    try {
      const { data } = await updateProfile(pagePayload({ ...form, social_links: sanitizeSocialLinks(form.social_links) }));
      updateUser({ ...user, ...data, token: user.token, refresh_token: user.refresh_token });
      setDirty(false);
      toast.success('Your page is saved');
    } catch (err) {
      toast.error(fieldError(err, 'Could not save your page'));
    } finally {
      setSaving(false);
    }
  };
  const discard = () => { setForm(pageFields(user)); setDirty(false); };

  const url = pageUrl(user?.username);
  const copy = useCopyPageLink(user?.username, useCallback(() => setLinkShared(true), []));
  // The share kit sits on this screen, so the checklist drops its own "share" step:
  // one ask, one place.
  const steps = useMemo(() => (setup ? buildSetupSteps({ ...setup, user, linkShared }).filter((s) => s.key !== 'share') : []),
    [setup, user, linkShared]);
  const go = (to) => {
    if (to === '/dashboard/profile') { editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    navigate(to);
  };
  const tc = isValidHex(form.theme_color) ? form.theme_color : DEFAULT_THEME_COLOR;
  const bioLeft = 500 - (form.bio?.length || 0);

  const saveBar = (
    <div className="flex items-center gap-2">
      <p className="mb-0 hidden min-w-0 flex-1 truncate text-[14px] font-medium text-ink lg:block">You have unsaved changes</p>
      <button type="button" onClick={discard} disabled={saving} className={cn(btnSoft, 'flex-1 lg:flex-none')}>Discard</button>
      <button type="button" onClick={save} disabled={saving} className={cn(btnPrimary, 'flex-[2] lg:flex-none')}>{saving ? 'Saving…' : 'Save changes'}</button>
    </div>
  );

  return (
    <GrowShell sub="What guests see when they open your link.">
      {cropper === 'profile' && (
        <ImageCropper aspect={1} folder="profiles" currentUrl={form.profile_image} name={form.name} themeColor={tc}
          onUploaded={(u) => { set('profile_image', u); setCropper(null); }} onClose={() => setCropper(null)} label="Profile photo" />
      )}
      {cropper === 'cover' && (
        <ImageCropper aspect={COVER_ASPECT} folder="covers" currentUrl={form.cover_image} name={form.name} themeColor={tc} avatarUrl={form.profile_image}
          onUploaded={(u) => { set('cover_image', u); setCropper(null); }} onClose={() => setCropper(null)} label="Cover photo" />
      )}

      {setup === null
        ? <Skeleton className="h-[120px] rounded-[24px]" />
        : <SetupGuide steps={steps} onGo={go} onCopy={copy} />}

      <div ref={editorRef} className="grid scroll-mt-20 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        <div className="flex min-w-0 flex-col gap-5 lg:gap-6">
          {/* Profile — photo, cover and the words guests read first. */}
          <section aria-labelledby="yp-profile" className={cn(card, 'overflow-hidden')}>
            <FeatureGate flag="cover_photo" fallback={<div className="aspect-[3/1] bg-blush" />}>
              <button type="button" onClick={() => setCropper('cover')} className={cn('group relative block aspect-[3/1] w-full overflow-hidden bg-blush', ring)}
                aria-label={form.cover_image ? 'Change cover photo' : 'Add a cover photo'}>
                <img src={form.cover_image || DEFAULT_COVER_IMAGE} alt="" className="h-full w-full object-cover" />
                <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-[10px] bg-ink/65 px-3 py-1.5 text-[12.5px] font-semibold text-white">
                  <Camera className="h-4 w-4" strokeWidth={2.2} /> {form.cover_image ? 'Change cover' : 'Add cover'}
                </span>
              </button>
            </FeatureGate>
            <div className="px-5 pb-5 sm:px-6 sm:pb-6">
              <div className="flex items-end gap-3">
                <button type="button" onClick={() => setCropper('profile')} aria-label="Change profile photo"
                  className={cn('group relative -mt-10 h-20 w-20 shrink-0 overflow-hidden rounded-[22px] border-4 border-white bg-blush', ring)}>
                  {form.profile_image
                    ? <img src={form.profile_image} alt="" className="h-full w-full object-cover" />
                    : <span className="grid h-full w-full place-items-center font-display text-[28px] font-extrabold text-maroon">{(form.name || '?').charAt(0).toUpperCase()}</span>}
                  <span className="absolute inset-x-0 bottom-0 grid h-7 place-items-center bg-ink/55 text-white"><Camera className="h-4 w-4" strokeWidth={2.2} /></span>
                </button>
                <p className="mb-1 min-w-0 text-[12.5px] text-muted">{form.profile_image ? 'Tap your photo to change it.' : 'Add a photo so guests know who they are booking.'}</p>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <Field label="Name" htmlFor="yp-name">
                  <input id="yp-name" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={80} placeholder="Your name" autoComplete="name" className={cn(input, 'h-12')} />
                </Field>
                <Field label="Title" htmlFor="yp-title">
                  <input id="yp-title" value={form.profession} onChange={(e) => set('profession', e.target.value)} maxLength={80} placeholder="Growth coach" className={cn(input, 'h-12')} />
                </Field>
                <Field label="City" htmlFor="yp-city">
                  <input id="yp-city" value={form.location} onChange={(e) => set('location', e.target.value)} maxLength={80} placeholder="Pune" autoComplete="address-level2" className={cn(input, 'h-12')} />
                </Field>
              </div>
              <div className="mt-4">
                <Field label="Bio" htmlFor="yp-bio" count={<span className={cn('text-[12px] tabular-nums', bioLeft < 40 ? 'text-warning-fg' : 'text-faint')}>{bioLeft} left</span>}
                  hint="Who you help and how. Two or three short sentences read best.">
                  <textarea id="yp-bio" value={form.bio} onChange={(e) => set('bio', e.target.value)} maxLength={500} rows={4}
                    placeholder="I help small teams find the one fix that matters." className={cn(input, 'resize-y py-3 leading-relaxed')} />
                </Field>
              </div>
            </div>
          </section>

          {/* Link and category — each saves on its own, as it always has. */}
          <section aria-labelledby="yp-link" className={cn(card, 'pb-5 sm:pb-6')}>
            <CardHead title={<span id="yp-link">Link and category</span>} sub="Your link and categories save on their own." />
            <div className="mt-4 flex flex-col gap-5 px-5 sm:px-6">
              <UsernameField user={user} onChanged={(u) => updateUser({ ...user, username: u })} />
              <div className="flex flex-col gap-1.5">
                <p className="mb-0 text-[13px] font-semibold text-ink lg:text-[14px]">Category</p>
                <CategoriesSection plan={plan}
                  onSaved={(data) => updateUser({ ...user, primary_category: data.primary_category, categories: data.categories })} />
              </div>
            </div>
          </section>

          <SocialCard form={form} setSocial={setSocial} isPro={isPro} />
          <ColourCard form={form} setColour={(v) => set('theme_color', v)} plan={plan} />

          {/* Desktop save bar: sticks to the bottom of the window while there are edits. */}
          {dirty && (
            <div className={cn(card, 'sticky bottom-4 z-20 hidden p-3 pl-5 shadow-[var(--shadow-md)] lg:block')}>{saveBar}</div>
          )}

          <Link to="/dashboard/profile" className={cn(card, rowBase, 'rounded-[24px]')}>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[14.5px] font-semibold text-ink">Account details</span>
              <span className="block truncate text-[12.5px] text-muted">Birthday, search keywords, booking rules</span>
            </span>
            <ChevronRight className="h-5 w-5 shrink-0 text-faint" strokeWidth={2} />
          </Link>
        </div>

        {/* Desktop: live preview + share kit, kept in view while you edit. */}
        <aside className="hidden flex-col gap-5 lg:sticky lg:top-20 lg:flex">
          <div className="flex items-center justify-between">
            <p className="mb-0 flex items-center gap-1.5 text-[13px] font-semibold text-muted"><Eye className="h-4 w-4" strokeWidth={2.2} /> Live preview</p>
            {dirty && <span className="rounded-[8px] bg-warning-bg px-2 py-0.5 text-[12px] font-semibold text-warning-fg">Not saved yet</span>}
          </div>
          {/* Desktop only: on a phone this aside is hidden, and a hidden iframe would
              still load a whole second copy of the app. */}
          {isDesktop && <PagePreview form={form} username={user?.username} />}
          <ShareKitCard url={url} username={user?.username} onCopy={copy} onQr={() => setSheet('qr')} />
          {/* Saved colour (user), not the unsaved form, so the snippet matches the live page. */}
          <EmbedCard username={user?.username} color={isValidHex(user?.theme_color) ? user.theme_color : DEFAULT_THEME_COLOR} isPro={!isFreePlan(user?.plan)} />
        </aside>
      </div>

      {/* Phone: the screen's main actions in the thumb zone, outside PullToRefresh. */}
      {!isDesktop && (
        <PinnedBar>
          {dirty ? saveBar : (
            <div className="flex gap-2">
              <button type="button" onClick={() => setSheet('preview')} className={cn(btnSoft, 'flex-1')}><Eye className="h-4 w-4" strokeWidth={2.2} /> Preview</button>
              <button type="button" onClick={() => (url ? setSheet('share') : toast.error('Pick your link first.'))} className={cn(btnPrimary, 'flex-1')}><Share2 className="h-4 w-4" strokeWidth={2.2} /> Share page</button>
            </div>
          )}
        </PinnedBar>
      )}

      {/* Room for the pinned bar above the tab bar, so the last card can scroll clear. */}
      <div aria-hidden="true" className="h-14 lg:hidden" />

      <Sheet open={sheet === 'preview'} onClose={() => setSheet(null)} title="Preview" bodyClassName="bg-cream pt-2">
        <PagePreview form={form} username={user?.username} frameClassName="h-[min(640px,68dvh)]" />
        {dirty && <p className="mb-0 mt-3 text-center text-[12.5px] text-muted">Showing your unsaved changes.</p>}
      </Sheet>
      <Sheet open={sheet === 'share'} onClose={() => setSheet(null)} title="Share your page">
        {url && <ShareRows url={url} onCopy={() => { copy(); setSheet(null); }} onQr={() => setSheet('qr')} />}
      </Sheet>
      <Sheet open={sheet === 'qr'} onClose={() => setSheet(null)} title="QR code" width="sm:w-[420px]">
        {url && <QrBlock url={url} username={user?.username} />}
      </Sheet>
    </GrowShell>
  );
}
