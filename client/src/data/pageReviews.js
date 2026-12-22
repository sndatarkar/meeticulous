// Who reviews the marketing pages, and when each one was last checked (audit M-1).
//
// Every /features, /compare, /for, /glossary and /help page carries the founder
// as reviewer in its JSON-LD (the visible "Reviewed by … · Updated <date>" line
// was removed from every page by the founder on 2026-12-22; PageByline.jsx) (author / reviewedBy / dateModified + a Person node). A named,
// accountable reviewer and a real date are what answer engines look for, and
// comparison/pricing claims go stale — so the date is a promise, not decoration.
//
// RULE: move a page's date ONLY when someone actually re-reads that page and
// confirms it is still true. Never bump dates in bulk to look fresh.
// A page's date = the later of its REVIEWED entry and the last git commit that
// changed its source (data/pageDates.json, from `node scripts/pageDates.mjs --write`).
// REVIEWED_DEFAULT is only the fallback for a path neither knows. Help docs use their
// own `last_verified` front-matter instead (see content/helpDocs.js).
import PAGE_DATES from './pageDates.json' with { type: 'json' };

export const FOUNDER = {
  name: 'Shubham Datarkar',
  jobTitle: 'Founder',
  path: '/sndatarkar', // on-site host profile = canonical identity (same Person @id as that page)
  sameAs: [
    'https://linkedin.com/in/sndatarkar',
    'https://x.com/sndatarkar',
    'https://www.instagram.com/sndatarkar',
    'https://shubhamdatarkar.com',
  ],
};

// Full audit of all marketing pages, 2026-12-09 (docs/seo-aeo-audit.md).
export const REVIEWED_DEFAULT = '2026-12-09';

// Per-page re-reviews, keyed by path without trailing slash: { '/compare/calendly-alternative': '2027-01-15' }
export const REVIEWED = {};

// Exact route first, else the App.jsx pattern it matches ('/for/:profession').
const patterns = Object.keys(PAGE_DATES).filter((k) => k.includes(':'))
  .map((k) => [new RegExp(`^${k.replace(/:[^/]+/g, '[^/]+')}$`), PAGE_DATES[k]]);
export const pageDate = (path) => PAGE_DATES[path] || patterns.find(([re]) => re.test(path))?.[1];

export const reviewedOn = (url = '') => {
  const path = String(url).replace(/^https?:\/\/[^/]+/i, '').replace(/\/+$/, '') || '/';
  const dates = [REVIEWED[path], pageDate(path)].filter(Boolean).sort();
  return dates.pop() || REVIEWED_DEFAULT;
};

// '2026-12-09' → '9 Dec 2026' (fixed, locale-free so prerender and hydration match).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const formatReviewDate = (iso) => {
  const [y, m, d] = String(iso).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};
