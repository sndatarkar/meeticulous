import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, ExternalLink, EyeOff, Globe, ShieldAlert } from 'lucide-react';
import { getLinkPreview, votePoll } from '../../services/communityApi';
import { classifyExternal, hostOf, isTrustedHost } from './LinkifiedText';
import useRequireLogin from './useRequireLogin';
import useTermsGate from './useTermsGate';
import '../../styles/community-v2.css';
import { DEFAULT_THEME_COLOR } from '../../utils/themeUtils';
import { slotHref } from '../../utils/slotDeepLink';

const fmtPrice = (price) => {
  const n = Number(price || 0);
  return n > 0 ? `₹${n.toLocaleString('en-IN')}` : 'Free';
};

const fmtTimeLeft = (closesAt) => {
  if (!closesAt) return '';
  const diff = new Date(closesAt).getTime() - Date.now();
  if (diff <= 0) return 'Poll ended';
  const hrs = Math.ceil(diff / 3600000);
  if (hrs < 24) return `${hrs}h left`;
  const days = Math.ceil(hrs / 24);
  return `${days} ${days === 1 ? 'day' : 'days'} left`;
};

const fmtSlotDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { num: '', month: '', day: '' };
  return {
    num: String(d.getDate()),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
    day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
  };
};

const fmtSlotTime = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
};

// ── 1. Poll Card (interactive in feed & detail; static in composer preview) ──
export function PollCard({ postId, poll: initialPoll, preview = false }) {
  const requireLogin = useRequireLogin();
  // A first-time member has not accepted the guidelines yet: the vote must open the terms
  // dialog and retry, not fail with a generic toast (prod 2026-12-10: votes silently lost).
  const [guard, termsDialog] = useTermsGate();
  const [poll, setPoll] = useState(initialPoll);
  const [busy, setBusy] = useState(false);

  const cur = preview ? initialPoll : poll;
  if (!cur?.options?.length) return null;

  const closed = cur.closes_at && new Date(cur.closes_at).getTime() <= Date.now();
  const voted = !!cur.viewer_option_id;
  const showResults = voted || closed;
  const total = cur.total_votes || cur.options.reduce((s, o) => s + (o.vote_count || 0), 0);

  const cast = async (optId) => {
    if (preview || busy || voted || closed) return;
    if (!requireLogin()) return;
    setBusy(true);
    const prev = cur;
    setPoll({
      ...cur,
      total_votes: total + 1,
      viewer_option_id: optId,
      options: cur.options.map((o) => (o.id === optId ? { ...o, vote_count: (o.vote_count || 0) + 1 } : o)),
    });
    try {
      const res = await guard(() => votePoll(postId, optId));
      if (res?.poll) setPoll(res.poll);
    } catch (e) {
      setPoll(prev);
      if (!e?.cancelled) toast.error("Couldn't record your vote right now.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-cream p-3.5" role="group" aria-label="Poll">
      {cur.options.map((o, idx) => {
        const picked = cur.viewer_option_id === o.id;
        const pct = showResults && total > 0 ? Math.round(((o.vote_count || 0) / total) * 100) : 0;
        return (
          <button
            key={o.id || idx}
            type="button"
            disabled={preview || voted || closed || busy}
            onClick={() => cast(o.id)}
            className={`relative flex min-h-[42px] w-full items-center justify-between gap-3 overflow-hidden rounded-xl border bg-white px-3.5 py-2 text-left text-[13.5px] transition-colors ${
              picked ? 'border-maroon' : 'border-line-strong hover:border-maroon hover:bg-blush/30'
            } disabled:cursor-default`}
          >
            {showResults && (
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 transition-[width] duration-300 ease-out ${picked ? 'bg-blush' : 'bg-neutral-100'}`}
                style={{ width: `${pct}%` }}
              />
            )}
            <span className="relative z-[1] flex min-w-0 items-center gap-2.5">
              <span className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                picked ? 'border-maroon bg-maroon text-white' : 'border-line-strong bg-white'
              }`}>
                {picked && <Check size={11} strokeWidth={3} className="block" aria-hidden="true" />}
              </span>
              <span className={`truncate ${picked ? 'font-semibold text-maroon' : 'font-medium text-ink'}`}>
                {o.label}
              </span>
            </span>
            {showResults && (
              <span className={`relative z-[1] shrink-0 text-[13px] font-bold tabular-nums ${picked ? 'text-maroon' : 'text-ink'}`}>
                {pct}%
              </span>
            )}
          </button>
        );
      })}
      <div className="flex items-center justify-between px-0.5 pt-0.5 text-[12px] text-muted">
        <span>
          {total} {total === 1 ? 'vote' : 'votes'}
          {cur.closes_at ? ` · ${fmtTimeLeft(cur.closes_at)}` : ''}
        </span>
      </div>
      {termsDialog}
    </div>
  );
}

const HEX_COLOR = /^#([0-9a-fA-F]{6})$/;
const ctaColors = (themeColor) => {
  const bg = HEX_COLOR.test(String(themeColor || '').trim()) ? String(themeColor).trim() : DEFAULT_THEME_COLOR;
  const r = parseInt(bg.slice(1, 3), 16);
  const g = parseInt(bg.slice(3, 5), 16);
  const b = parseInt(bg.slice(5, 7), 16);
  // Relative luminance check so light host profile colors keep high-contrast ink text.
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return { backgroundColor: bg, color: lum > 0.68 ? 'var(--mt-ink)' : 'var(--mt-white)' };
};

// ── 2. Service Card Embed (horizontal 16:9 on desktop, stacked 16:9 on mobile) ──
export function ServiceEmbedCard({ service }) {
  if (!service) return null;
  const durationLabel = service.duration ? `${service.duration} min` : null;
  const btnStyle = ctaColors(service.theme_color);

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-cream sm:flex-row sm:items-center sm:gap-4 sm:p-3">
      {/* 16:9 image matching Meeticulous service upload aspect ratio */}
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-blush sm:w-[220px] sm:rounded-xl">
        {service.image_url ? (
          <img src={service.image_url} alt={service.title} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-blush">
            <img src="/brand/ds/04-illustrations/mt-camcal-maroon.svg" alt="" className="h-14 w-14 opacity-80" />
          </div>
        )}
        {durationLabel && (
          <span className="absolute bottom-2 left-2 rounded-md bg-ink/85 px-2 py-0.5 text-[11px] font-semibold text-white">
            {durationLabel}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-3.5 sm:p-0">
        <div>
          <h3 className="m-0 font-display text-[18px] font-extrabold leading-[1.2] tracking-tight text-ink sm:text-[19px]">
            {service.title}
          </h3>
          {service.description && (
            <p className="mb-0 mt-1 line-clamp-2 text-[13.5px] leading-[1.4] text-muted">{service.description}</p>
          )}
        </div>

        {/* Prices run to 5 digits (₹99,999): nothing in this row may break mid-word; if the
            card is too narrow, the button wraps below the price as a whole. */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line pt-2.5">
          <div className="flex min-w-0 items-baseline gap-1">
            <span className="whitespace-nowrap font-display text-[17px] font-extrabold text-ink tabular-nums">{fmtPrice(service.price)}</span>
            {Number(service.price) > 0 && <span className="whitespace-nowrap text-[12px] text-muted">/ session</span>}
          </div>
          {service.booking_url ? (
            <Link
              to={service.booking_url}
              style={btnStyle}
              className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-4 text-[13px] font-semibold no-underline transition-opacity hover:opacity-90"
            >
              Book now
            </Link>
          ) : (
            <span
              style={btnStyle}
              className="inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-xl px-4 text-[13px] font-semibold"
            >
              Book now
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 3. Slot Drop Card (Loop & Slot grammar: soft rose = open, pink dot = booked) ──
export function SlotDropCard({ slotDrop }) {
  if (!slotDrop?.slots?.length) return null;
  const svc = slotDrop.service;
  const firstDate = fmtSlotDate(slotDrop.slots[0]?.start);
  const openCount = slotDrop.slots.filter((s) => !s.booked).length;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white">
      {/* Blush calendar header strip */}
      <div className="flex items-center justify-between gap-3 bg-blush px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {svc?.image_url ? (
            <img src={svc.image_url} alt="" className="h-10 w-10 shrink-0 rounded-xl bg-white object-cover" />
          ) : (
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white">
              <img src="/brand/ds/04-illustrations/mt-camcal-maroon.svg" alt="" className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0">
            <div className="truncate font-display text-[15px] font-extrabold leading-tight text-ink">
              {svc?.title || 'Open session slots'}
            </div>
            <div className="mt-0.5 truncate text-[12px] text-muted">
              {[svc?.duration ? `${svc.duration} min` : null, svc ? fmtPrice(svc.price) : null].filter(Boolean).join(' · ')}
            </div>
          </div>
        </div>
        {firstDate.num && (
          <div className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-3 py-1.5">
            <span className="font-display text-[22px] font-extrabold leading-none tracking-tight text-ink tabular-nums">
              {firstDate.num}
            </span>
            <div className="flex flex-col text-left leading-none">
              <span className="text-[11px] font-bold uppercase tracking-wide text-maroon">{firstDate.month}</span>
              <span className="mt-0.5 text-[11px] font-semibold text-muted">{firstDate.day}</span>
            </div>
          </div>
        )}
      </div>

      {/* Tactile open / booked slot tiles */}
      <div className="flex flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between text-[12px] text-muted">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: 'var(--mt-rose)' }} />
            {openCount} open {openCount === 1 ? 'slot' : 'slots'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {slotDrop.slots.map((slot, i) => {
            const time = fmtSlotTime(slot.start);
            if (slot.booked) {
              return (
                <div key={slot.start || i} className="flex flex-col items-start gap-1 rounded-md border border-line bg-cream px-3 py-2.5">
                  <span className="font-display text-[15px] font-extrabold leading-none text-muted/70 line-through">{time}</span>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-pink-400" />Booked
                  </span>
                </div>
              );
            }
            const href = slotHref(svc?.booking_url, slot.start);
            return (
              <Link
                key={slot.start || i}
                to={href}
                className="flex flex-col items-start gap-1 mt-c-open-tint rounded-md border-2 border-pink-300 px-3 py-2.5 no-underline transition-colors hover:border-rose hover:bg-blush"
              >
                <span className="font-display text-[15px] font-extrabold leading-none text-ink">{time}</span>
                <span className="mt-c-open-ink text-[12px] font-semibold">Book slot →</span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── 4. Mascot Short-Text Creative Card (≤ 140 chars, text-only posts) ──
export const CREATIVE_MAX_CHARS = 140;

export const CREATIVE_THEMES = {
  blush: {
    key: 'blush',
    label: 'Blush',
    mascotName: 'Pal',
    bg: 'var(--mt-blush)',
    border: 'var(--maroon-200)',
    text: 'var(--mt-maroon)',
    pattern: '/brand/ds/03-patterns/mt-pattern-loop-on-blush.svg',
    patternOpacity: 0.45,
    mascot: '/about/mascot-pal.png',
    swatchText: 'var(--mt-maroon)',
  },
  maroon: {
    key: 'maroon',
    label: 'Maroon',
    mascotName: 'Tara',
    bg: 'var(--mt-maroon)',
    border: 'var(--mt-maroon)',
    text: 'var(--mt-white)',
    pattern: '/brand/ds/03-patterns/mt-pattern-loop-on-maroon.svg',
    patternOpacity: 0.35,
    mascot: '/about/mascot-tara.png',
    swatchText: 'var(--mt-white)',
  },
  cream: {
    key: 'cream',
    label: 'Cream',
    mascotName: 'Ankur',
    bg: 'var(--mt-cream)',
    border: 'var(--neutral-200)',
    text: 'var(--mt-ink)',
    pattern: '/brand/ds/03-patterns/mt-pattern-dots-on-cream.svg',
    patternOpacity: 0.55,
    mascot: '/about/mascot-ankur.png',
    swatchText: 'var(--mt-ink)',
  },
  ink: {
    key: 'ink',
    label: 'Wine',
    mascotName: 'Rupy',
    bg: 'var(--mt-ink)',
    border: 'var(--mt-ink)',
    text: 'var(--pink-50)',
    pattern: '/brand/ds/03-patterns/mt-pattern-loop-on-maroondark.svg',
    patternOpacity: 0.4,
    mascot: '/about/mascot-rupy.png',
    swatchText: 'var(--pink-50)',
  },
};

export function CreativeTextCard({ theme, text }) {
  const cfg = CREATIVE_THEMES[theme];
  if (!cfg) return null;

  return (
    <div
      data-testid="creative-text-card"
      data-theme={cfg.key}
      className="relative flex min-h-[240px] w-full items-center justify-center overflow-hidden rounded-2xl border px-7 pb-14 pt-10 text-center sm:min-h-[268px] sm:px-9"
      style={{ backgroundColor: cfg.bg, borderColor: cfg.border, color: cfg.text }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url('${cfg.pattern}')`,
          backgroundRepeat: 'repeat',
          backgroundSize: '260px auto',
          opacity: cfg.patternOpacity,
        }}
      />
      <p className="relative z-[1] m-0 max-w-[30ch] break-words font-display text-[22px] font-extrabold leading-[1.24] tracking-tight sm:text-[25px]">
        {text}
      </p>
      <img
        src={cfg.mascot}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 right-3 z-[2] h-auto w-[78px] select-none object-contain sm:w-[86px]"
      />
    </div>
  );
}

// ── 5. Sensitive Category Content Warning Cover ("Show post anyway") ──
const SENSITIVE_POST_RULES = [
  {
    category: 'Financial & investing',
    note: 'This post discusses trading, crypto, or investment claims. Community posts are not financial advice.',
    match: /\b(crypto|bitcoin|ethereum|forex|options trading|guaranteed returns|stock tips|day trading|leverage trading)\b/i,
  },
  {
    category: 'Health & medical',
    note: 'This post touches on medical or mental-health topics. Always consult a qualified professional.',
    match: /\b(prescription|dosage|antidepressant|self-harm|eating disorder|medical diagnosis)\b/i,
  },
  {
    category: 'Mature topic',
    note: 'This post has been flagged for mature themes.',
    match: /\b(nsfw|18\+|explicit content)\b/i,
  },
];

export function detectContentWarning(item) {
  if (!item) return null;
  if (item.content_warning) {
    if (typeof item.content_warning === 'string') {
      return { category: item.content_warning, note: 'This post is filtered under a sensitive category.' };
    }
    return item.content_warning;
  }
  const hay = `${item.title || ''} ${item.body || ''}`;
  const hit = SENSITIVE_POST_RULES.find((r) => r.match.test(hay));
  return hit ? { category: hit.category, note: hit.note } : null;
}

export function SensitivePostCover({ warning, onReveal }) {
  if (!warning) return null;
  return (
    <div
      data-testid="sensitive-post-cover"
      className="flex flex-col items-center justify-center rounded-2xl border border-line bg-cream px-5 py-6 text-center"
    >
      <span className="mb-2.5 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-blush text-maroon">
        <EyeOff size={18} aria-hidden="true" />
      </span>
      <div className="font-display text-[15px] font-extrabold text-ink">
        Filtered · {warning.category}
      </div>
      <p className="mb-0 mt-1 max-w-[42ch] text-[13px] leading-relaxed text-muted">
        {warning.note}
      </p>
      <button
        type="button"
        onClick={onReveal}
        style={{ minHeight: 0 }}
        className="mt-3.5 inline-flex h-9 items-center justify-center rounded-xl border border-line-strong bg-white px-4 text-[13px] font-semibold text-ink transition-colors hover:border-maroon hover:text-maroon"
      >
        Show post anyway
      </button>
    </div>
  );
}

// ── 6. FB / X-style Link Preview Card (direct for trusted network, filtered cover for external) ──
const CLIENT_PREVIEW_CACHE = new Map();

export function LinkPreviewCard({ url, initialPreview = null }) {
  const [preview, setPreview] = useState(() => initialPreview || (url ? CLIENT_PREVIEW_CACHE.get(url) || null : null));
  const [revealed, setRevealed] = useState(false);

  const href = initialPreview?.url || url;
  const host = href ? hostOf(href) : '';
  const trusted = host ? isTrustedHost(host) : false;

  useEffect(() => {
    if (initialPreview || !url || CLIENT_PREVIEW_CACHE.has(url)) return undefined;
    let live = true;
    getLinkPreview?.(url)
      ?.then((res) => {
        const data = res?.preview || null;
        if (data) CLIENT_PREVIEW_CACHE.set(url, data);
        if (live && data) setPreview(data);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [url, initialPreview]);

  if (!href) return null;

  // Outside trusted network: show flat cream filter cover until the reader opts in.
  if (!trusted && !revealed) {
    const info = classifyExternal(href);
    return (
      <div
        data-testid="link-preview-filter"
        className="flex flex-col items-center justify-center rounded-2xl border border-line bg-cream px-5 py-5 text-center"
      >
        <span
          className={`mb-2 inline-flex h-9 w-9 items-center justify-center rounded-xl ${info.sensitive ? 'mt-c-sensitive' : 'bg-blush text-maroon'}`}
        >
          <ShieldAlert size={18} aria-hidden="true" />
        </span>
        <div className="font-display text-[14.5px] font-extrabold text-ink">
          {info.label} · {info.host}
        </div>
        <p className="mb-0 mt-1 max-w-[42ch] text-[12.5px] leading-relaxed text-muted">
          {info.note}
        </p>
        <button
          type="button"
          onClick={() => setRevealed(true)}
          style={{ minHeight: 0 }}
          className="mt-3 inline-flex h-8 items-center justify-center rounded-xl border border-line-strong bg-white px-3.5 text-[12.5px] font-semibold text-ink transition-colors hover:border-maroon hover:text-maroon"
        >
          Show link preview
        </button>
      </div>
    );
  }

  const card = preview || { url: href, domain: host, title: host, description: null, image: null };

  return (
    <div className="flex flex-col gap-1.5">
      {!trusted && revealed && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-cream px-3 py-1.5 text-[12px] text-muted">
          <span>External link preview · <strong className="font-semibold text-ink">{card.domain || host}</strong></span>
          <button
            type="button"
            style={{ minHeight: 0 }}
            onClick={() => setRevealed(false)}
            className="font-semibold text-maroon hover:underline"
          >
            Hide
          </button>
        </div>
      )}
      <a
        href={card.url || href}
        target="_blank"
        rel="ugc nofollow noopener noreferrer"
        data-testid="link-preview-card"
        className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-cream no-underline transition-colors hover:border-maroon/40 sm:flex-row sm:items-stretch"
      >
        {card.image ? (
          <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-blush sm:w-[210px]">
            <img
              src={card.image}
              alt={card.title || card.domain}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="hidden w-[92px] shrink-0 items-center justify-center bg-blush/60 text-maroon sm:flex">
            <Globe size={24} aria-hidden="true" />
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1 p-3.5">
          <div className="flex items-center gap-1.5 text-[12px] font-medium text-muted">
            <span className="truncate">{card.domain || host}</span>
            <ExternalLink size={12} className="shrink-0 opacity-70" aria-hidden="true" />
          </div>
          <div className="line-clamp-2 font-display text-[16px] font-extrabold leading-snug tracking-tight text-ink group-hover:text-maroon">
            {card.title || card.domain || host}
          </div>
          {card.description && (
            <p className="m-0 line-clamp-2 text-[13px] leading-relaxed text-muted">{card.description}</p>
          )}
        </div>
      </a>
    </div>
  );
}
