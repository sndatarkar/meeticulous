'use strict';
// Spec §7.5. Recompute on every write that can change it.

const ALWAYS_INDEXABLE = ['slot_drop', 'service', 'announcement'];

// Tithi's automatic release notes (tithi.js prSlug `<title>-pr-<n>`, deploySlug
// `shipped-pr-<n>`) are one-paragraph changelog lines. Search Console flagged
// them as duplicates of each other and, where the note is about error pages, as
// soft 404s. They stay noindex unless members actually discuss one.
const RELEASE_NOTE_SLUG = /(^shipped-pr-\d+|-pr-\d+)$/;

function computeIndexable({ status, audience = 'public', kind, format, slug, body, accepted_comment_id, authorBanned, otherVisibleReplies = 0, visibleReplies = 0 }) {
  if (status !== 'visible' || authorBanned) return false;
  if (audience !== 'public') return false; // members-only: nothing on the page for a search result
  if (RELEASE_NOTE_SLUG.test(String(slug ?? ''))) return visibleReplies >= 2;
  const len = String(body ?? '').length;
  if (kind === 'thread') return len >= 200 || otherVisibleReplies >= 1;
  if (ALWAYS_INDEXABLE.includes(format)) return true;
  if (format === 'question' && accepted_comment_id) return true;
  return len >= 140 || visibleReplies >= 2;
}

// A space page is only worth indexing once it lists real content: fewer than 3
// indexable threads (e.g. /community/s/general at 21 words) = noindex + out of the
// sitemap, never deleted. MIRRORED in client/src/utils/communitySeo.js.
const SPACE_MIN_INDEXABLE = 3;
const spaceIndexable = (indexableCount) => Number(indexableCount) >= SPACE_MIN_INDEXABLE;

module.exports = { computeIndexable, SPACE_MIN_INDEXABLE, spaceIndexable };
