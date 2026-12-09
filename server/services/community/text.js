'use strict';
// Community text rules: pure validation for posts/threads/comments. No I/O.
// Blocks off-platform contact (phones/emails/chat links) so guests book through
// the host's Meeticulous page, not around it.

const { redactPii } = require('../botService'); // reuse the bot's India-aware PII patterns
const { isBlocked } = require('../../utils/adultContentFilter');

const LIMITS = { TITLE: 150, THREAD_BODY: 10000, POST_BODY: 1000, COMMENT: 2000 };

// Competitor booking, consultation & creator monetization platforms:
// Shadow-banned instead of hard-rejected — the author can post & see their own post,
// but it is saved as status='hidden', is_indexable=false, rel="nofollow", never shown
// on the public feed, and never indexed by search engines.
const COMPETITOR_LINK_HOSTS = [
  'calendly.com', 'cal.com', 'topmate.io', 'cosmofeed.com', 'rigi.club', 'tagmango.com',
  'graphy.com', 'superprofile.bio', 'stan.store', 'beacons.ai', 'gumroad.com',
  'ko-fi.com', 'buymeacoffee.com', 'patreon.com', 'tidycal.com', 'acuityscheduling.com',
  'simplybook.me', 'setmore.com', 'doodle.com', 'savvycal.com', 'youcanbook.me',
  'intro.co', 'clarity.fm', 'mentorcruise.com', 'adplist.org',
];

const BLOCKED_LINK_HOSTS = [
  // Off-platform chat
  'wa.me', 'api.whatsapp.com', 'chat.whatsapp.com', 't.me', 'telegram.me', 'telegram.org',
  // URL shorteners (used to cloak blocked or adult links)
  'bit.ly', 'tinyurl.com', 'linktr.ee', 'rb.gy', 'cutt.ly', 'is.gd',
  'shorturl.at', 'rebrand.ly', 'ow.ly', 't.co', 'goo.gl', 'short.io',
  // Adult / NSFW domains
  'pornhub.com', 'xvideos.com', 'xnxx.com', 'xhamster.com', 'redtube.com', 'youporn.com',
  'brazzers.com', 'onlyfans.com', 'fansly.com', 'chaturbate.com', 'stripchat.com',
  'bongacams.com', 'cam4.com', 'livejasmin.com', 'spankbang.com', 'eporner.com',
  'rule34.xxx', 'nhentai.net', 'youjizz.com', 'beeg.com', 'tnaflix.com', 'drtuber.com',
];
const BLOCKED_LINK_TLDS = new Set(['xxx', 'porn', 'sex', 'adult', 'cam', 'sexy', 'webcam']);
const ALWAYS_ALLOWED_HOSTS = ['meeticulous.com', 'shubhamdatarkar.com'];

const MESSAGES = {
  TITLE_REQUIRED: 'Give your thread a title.',
  TITLE_TOO_LONG: `Titles can be at most ${LIMITS.TITLE} characters.`,
  BODY_REQUIRED: 'Write something first.',
  BODY_TOO_LONG: 'That is too long — please shorten it.',
  CONTACT_NOT_ALLOWED: "Phone numbers and emails aren't allowed — guests book through your page.",
  LINK_NOT_ALLOWED: 'Links unlock once your account is a week old and has a few posts.',
  BLOCKED_LINK: "That link isn't allowed here — share your Meeticulous page instead.",
  BLOCKED_TERM: "That content isn't allowed here.",
};
const fail = (code) => ({ ok: false, code, message: MESSAGES[code] });

// http(s):// URLs, or bare domains (wa.me/91..., www.x.com). The TLD must be letters
// so "5.30pm" and "Rs.1499" are not links. Emails are caught earlier as contact.
const URL_RE = /\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi;

// Bare domains only count with a common TLD, else "done.Thanks" / "Dr.Sharma" (missing
// space after a full stop) would read as links. Schemed and www. forms always count.
const BARE_TLDS = new Set(['com', 'in', 'io', 'me', 'co', 'org', 'net', 'app', 'ly', 'tv', 'xyz', 'ai', 'dev', 'info', 'biz', 'link', 'site', 'online', 'store', 'shop', 'page', 'to', 'gg', 'us', 'uk']);

function extractUrls(text) {
  return (String(text ?? '').match(URL_RE) || [])
    .map((u) => u.replace(/[.,;:!?)\]}'"]+$/, ''))
    .filter((u) => {
      if (/^(?:https?:\/\/|www\.)/i.test(u)) return true;
      const host = hostOf(u);
      return hostMatches(host, BLOCKED_LINK_HOSTS) || BARE_TLDS.has(host.split('.').pop());
    });
}

function hostOf(url) {
  return url.replace(/^https?:\/\//i, '').split(/[/?#]/)[0].replace(/:\d+$/, '').toLowerCase();
}
const hostMatches = (host, list) => list.some((h) => host === h || host.endsWith(`.${h}`));

function isCompetitorHost(host) {
  return hostMatches(host, COMPETITOR_LINK_HOSTS);
}

function hasCompetitorLink(text) {
  return extractUrls(text).map(hostOf).some(isCompetitorHost);
}

function isBlockedHost(host) {
  const tld = host.split('.').pop();
  return BLOCKED_LINK_TLDS.has(tld) || hostMatches(host, BLOCKED_LINK_HOSTS);
}

function checkSafety(text, { linksAllowed = false } = {}) {
  const s = String(text ?? '');
  const hosts = extractUrls(s).map(hostOf);
  // Blocked hosts & adult TLDs first: clearer reason than PII or generic link lock.
  if (hosts.some(isBlockedHost)) return fail('BLOCKED_LINK');
  if (redactPii(s) !== s) return fail('CONTACT_NOT_ALLOWED');
  // isBlocked is slug-tuned; per-word keeps the substring tier from matching across word boundaries.
  if (s.split(/[^\p{L}\p{N}]+/u).some((w) => w && isBlocked(w))) return fail('BLOCKED_TERM');
  // Competitor links bypass LINK_NOT_ALLOWED so they get silently shadow-banned instead of tipped off.
  if (!linksAllowed && hosts.some((h) => !hostMatches(h, ALWAYS_ALLOWED_HOSTS) && !isCompetitorHost(h))) return fail('LINK_NOT_ALLOWED');
  return null;
}

function validateDraft({ kind, title, body } = {}, { linksAllowed = false } = {}) {
  const b = String(body ?? '').trim();
  let t = null;
  if (kind === 'thread') {
    t = String(title ?? '').trim();
    if (!t) return fail('TITLE_REQUIRED');
    if (t.length > LIMITS.TITLE) return fail('TITLE_TOO_LONG');
  }
  if (!b) return fail('BODY_REQUIRED');
  if (b.length > (kind === 'thread' ? LIMITS.THREAD_BODY : LIMITS.POST_BODY)) return fail('BODY_TOO_LONG');
  const full = t ? `${t}\n${b}` : b;
  const bad = checkSafety(full, { linksAllowed });
  if (bad) return { ok: false, ...bad };
  return { ok: true, title: t, body: b, ...(hasCompetitorLink(full) ? { shadowBanned: true } : {}) };
}

function validateComment(body, { linksAllowed = false } = {}) {
  const b = String(body ?? '').trim();
  if (!b) return fail('BODY_REQUIRED');
  if (b.length > LIMITS.COMMENT) return fail('BODY_TOO_LONG');
  const bad = checkSafety(b, { linksAllowed });
  if (bad) return { ok: false, ...bad };
  return { ok: true, body: b, ...(hasCompetitorLink(b) ? { shadowBanned: true } : {}) };
}

// Markdown -> plain text for the community feed, which renders raw text (no markdown).
// askBot answers (model + pricing/faq layers) carry **bold**, `code`, [label](/link),
// bullets and the occasional rule — all of which show as literal `**`/`---`/backticks
// in a post. This is a focused converter, not a full parser: it unwraps the inline
// marks Tithi actually emits and turns internal links into tappable bare URLs
// (meeticulous.com is auto-linked + always-allowed). ponytail: covers the real cases;
// extend if a new mark shows up in the wild.
function toPlainText(md) {
  let s = String(md ?? '').replace(/\r\n/g, '\n');
  // Links/images: [label](url) -> "label: url". Internal (/pricing) -> absolute so it
  // is a real tappable link; external http(s) kept; anchors/mailto -> label only.
  s = s.replace(/!?\[([^\]]*)\]\(([^)]+)\)/g, (_m, label, url) => {
    const u = String(url).trim();
    const text = String(label).trim();
    if (/^\/[a-z0-9]/i.test(u)) return text ? `${text}: meeticulous.com${u}` : `meeticulous.com${u}`;
    if (/^https?:\/\//i.test(u)) return text ? `${text}: ${u}` : u;
    return text; // #anchor, mailto:, etc. — no usable plain link
  });
  s = s.replace(/^```.*$/gm, '');              // code-fence lines
  s = s.replace(/^\s*[-*_]{3,}\s*$/gm, '');    // horizontal rules ---, ***, ___
  s = s.replace(/^#{1,6}\s+/gm, '');           // ATX headings
  s = s.replace(/^\s*>\s?/gm, '');             // blockquote markers
  s = s.replace(/^\s*[-*+]\s+/gm, '• ');       // bullet markers -> •
  s = s.replace(/\*\*([^*]+)\*\*/g, '$1');     // **bold**
  s = s.replace(/__([^_]+)__/g, '$1');         // __bold__
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2'); // *italic* (not the ** already gone)
  s = s.replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1$2'); // _italic_
  s = s.replace(/`([^`]+)`/g, '$1');           // `inline code`
  s = s.replace(/\n{3,}/g, '\n\n');            // collapse blank runs
  return s.trim();
}

function makeSlug(source) {
  const words = String(source ?? '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '') // fold accents to ASCII
    .toLowerCase().match(/[a-z0-9]+/g) || [];
  let base = '';
  for (const w of words.slice(0, 8)) {
    const next = base ? `${base}-${w}` : w;
    if (next.length > 60) break;
    base = next;
  }
  if (!base && words[0]) base = words[0].slice(0, 60); // single over-long word
  const suffix = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  return `${base || 'post'}-${suffix}`;
}

// Usernames are [a-z0-9-] (slugNormalize maps _ . and spaces to -; guests are user-<digits>).
function extractMentions(text) {
  const out = new Set();
  for (const m of String(text ?? '').matchAll(/(?<![\w.@-])@([a-z0-9][a-z0-9-]*)(?![\w@-])/gi)) {
    const name = m[1].toLowerCase().replace(/-+$/, ''); // "@priya-," -> priya
    if (name.length >= 3 && name.length <= 30) out.add(name);
  }
  return [...out];
}

module.exports = {
  validateDraft, validateComment, checkSafety, makeSlug, extractMentions, extractUrls, toPlainText,
  isBlockedHost, isCompetitorHost, hasCompetitorLink, BLOCKED_LINK_HOSTS, COMPETITOR_LINK_HOSTS, LIMITS,
};
