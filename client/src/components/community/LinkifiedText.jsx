// User text -> React text nodes. URLs become external <a>; @mentions become internal
// <Link> to /<username>; "\n" becomes <br/>.
// Never dangerouslySetInnerHTML: markup in a post renders as literal text.
// Trusted network links open directly; external / sensitive-category links open a
// clean "Leaving Meeticulous" confirmation dialog first so readers choose consciously.
import { Fragment, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ExternalLink, ShieldAlert, X } from 'lucide-react';

// DUPLICATED from server/services/community/text.js (URL_RE + BARE_TLDS + trailing-punctuation
// strip in extractUrls). The client can't import server code; keep the two in sync.
const URL_RE = /\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi;
const BARE_TLDS = new Set(['com', 'in', 'io', 'me', 'co', 'org', 'net', 'app', 'ly', 'tv', 'xyz', 'ai', 'dev', 'info', 'biz', 'link', 'site', 'online', 'store', 'shop', 'page', 'to', 'gg', 'us', 'uk']);
const TRAILING = /[.,;:!?)\]}'"]+$/;
// A placeholder path ("meeticulous.com/your-name", from the help copy) stays plain text:
// as a link it 404s. The server swaps in the member's own username where it knows it.
const PLACEHOLDER = /\/(?:your-name|yourname|your-username)\b/i;

// Trusted network: opens directly without an interstitial warning.
const TRUSTED_HOSTS = [
  'meeticulous.com',
  'shubhamdatarkar.com',
  'youtube.com', 'youtu.be', 'instagram.com', 'linkedin.com', 'x.com', 'twitter.com',
  'notion.so', 'notion.site', 'canva.com', 'figma.com', 'loom.com', 'vimeo.com',
  'docs.google.com', 'drive.google.com', 'sheets.google.com', 'slides.google.com',
  'medium.com', 'substack.com', 'github.com', 'behance.net', 'dribbble.com',
  'spotify.com', 'podcasts.apple.com', 'wikipedia.org',
];

const SENSITIVE_CATEGORIES = [
  {
    label: 'Financial or crypto link',
    note: 'This link points to an external financial, trading, or crypto site. Verify it carefully before entering personal or payment details.',
    match: /(binance|coinbase|wazirx|coindcx|zerodha|groww|upstox|crypto|forex|trading|stake|bet|casino|dream11)/i,
  },
  {
    label: 'File download link',
    note: 'This link goes to an external file-sharing or download site. Only download files from hosts you trust.',
    match: /(mega\.nz|mediafire|dropbox\.com|wetransfer\.com|sendspace|\.(?:zip|exe|apk|dmg|msi)(?:$|[?#]))/i,
  },
  {
    label: 'Health or medical link',
    note: 'This link leads to an external health or medical site. Information there is not verified by Meeticulous.',
    match: /(webmd|healthline|1mg|pharmeasy|netmeds|practo|mayoclinic)/i,
  },
];

const hostOf = (href) => {
  try {
    return new URL(href).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return href.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].replace(/^www\./i, '').toLowerCase();
  }
};

const isTrustedHost = (host) => TRUSTED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));

const classifyExternal = (href) => {
  const host = hostOf(href);
  const hit = SENSITIVE_CATEGORIES.find((c) => c.match.test(href));
  if (hit) return { host, label: hit.label, note: hit.note, sensitive: true };
  return {
    host,
    label: 'External website',
    note: 'This link is outside Meeticulous’s verified network. Make sure you trust this destination before continuing.',
    sensitive: false,
  };
};

export function extractFirstUrl(text) {
  const s = String(text ?? '');
  for (const m of s.matchAll(URL_RE)) {
    const url = m[0].replace(TRAILING, '');
    if (!url || !isLink(url) || PLACEHOLDER.test(url)) continue;
    return /^https?:\/\//i.test(url) ? url : `https://${url}`;
  }
  return null;
}

export { hostOf, isTrustedHost, classifyExternal };

// Mentions. MIRRORS the capture in server/services/community/text.js extractMentions
// (@ + a-z0-9 start, then a-z0-9-).
const MENTION_RE = /@([a-z0-9][a-z0-9-]*)(?![\w@-])/gi;
const MENTION_LEFT_BAD = /[\w.@-]/;

const isLink = (u) => /^(?:https?:\/\/|www\.)/i.test(u)
  || BARE_TLDS.has(u.split(/[/?#]/)[0].replace(/:\d+$/, '').split('.').pop().toLowerCase());

function ExternalLinkWarning({ href, onClose }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const info = classifyExternal(href);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="External link warning"
      onClick={onClose}
      className="fixed inset-0 z-[95] flex items-center justify-center p-4"
      style={{ background: 'rgba(43, 10, 20, 0.55)' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[400px] rounded-3xl border border-line bg-white p-6 text-left"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close warning"
          style={{ minHeight: 0 }}
          className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-xl text-muted transition-colors hover:bg-cream hover:text-maroon"
        >
          <X size={16} aria-hidden="true" />
        </button>

        <div
          className="mb-3.5 inline-flex h-11 w-11 items-center justify-center rounded-2xl"
          style={{ background: info.sensitive ? '#FFF5DA' : '#FFE4EA', color: info.sensitive ? '#9A6700' : '#960D32' }}
        >
          {info.sensitive ? <ShieldAlert size={22} aria-hidden="true" /> : <AlertTriangle size={22} aria-hidden="true" />}
        </div>

        <h3 className="m-0 font-display text-[19px] font-extrabold leading-tight tracking-tight text-ink">
          You’re leaving Meeticulous
        </h3>
        <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-0.5 text-[12px] font-semibold text-maroon">
          {info.label}
        </div>
        <p className="mb-0 mt-2.5 text-[13.5px] leading-relaxed text-muted">{info.note}</p>

        <div className="mt-3.5 truncate rounded-xl border border-line bg-cream px-3 py-2 font-mono text-[12px] text-ink" title={href}>
          {href}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={onClose}
            style={{ minHeight: 0 }}
            className="flex h-10 flex-1 items-center justify-center rounded-xl bg-maroon px-4 text-[13px] font-semibold text-white transition-colors hover:bg-maroon-dark"
          >
            Stay on Meeticulous
          </button>
          <a
            href={href}
            target="_blank"
            rel="ugc nofollow noopener noreferrer"
            onClick={onClose}
            style={{ minHeight: 0 }}
            className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-4 text-[13px] font-semibold text-ink no-underline transition-colors hover:bg-cream hover:text-maroon"
          >
            Continue anyway
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}

// Split a plain string (already URL-free) into text + <Link> mention nodes.
function mentionize(text, keyBase) {
  const out = [];
  let last = 0;
  for (const m of text.matchAll(MENTION_RE)) {
    if (m.index > 0 && MENTION_LEFT_BAD.test(text[m.index - 1])) continue;
    const handle = m[1].replace(/-+$/, '');
    if (!handle) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(
      <Link key={`${keyBase}-m${m.index}`} to={`/${handle.toLowerCase()}`} className="font-medium text-maroon no-underline hover:underline">
        {`@${handle}`}
      </Link>,
    );
    last = m.index + 1 + handle.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function linkify(line, keyBase, onWarn) {
  const out = [];
  let last = 0;
  for (const m of line.matchAll(URL_RE)) {
    const url = m[0].replace(TRAILING, '');
    if (!url || !isLink(url) || PLACEHOLDER.test(url)) continue;
    if (m.index > last) out.push(...mentionize(line.slice(last, m.index), `${keyBase}-${m.index}t`));
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    const trusted = isTrustedHost(hostOf(href));
    out.push(
      <a
        key={`${keyBase}-${m.index}`}
        href={href}
        rel="ugc nofollow noopener"
        target="_blank"
        onClick={trusted ? undefined : (e) => { e.preventDefault(); onWarn(href); }}
      >
        {url}
      </a>,
    );
    last = m.index + url.length;
  }
  if (last < line.length) out.push(...mentionize(line.slice(last), `${keyBase}-end`));
  return out;
}

export default function LinkifiedText({ text }) {
  const [warnHref, setWarnHref] = useState(null);
  return (
    <>
      {String(text ?? '').split('\n').map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {linkify(line, i, setWarnHref)}
        </Fragment>
      ))}
      {warnHref && <ExternalLinkWarning href={warnHref} onClose={() => setWarnHref(null)} />}
    </>
  );
}
