'use strict';
// Spec §7.5. Recompute on every write that can change it.

const ALWAYS_INDEXABLE = ['slot_drop', 'service', 'announcement'];

// Tithi's automatic release notes (tithi.js prSlug `<title>-pr-<n>`, deploySlug
// `shipped-pr-<n>`) are one-paragraph changelog lines. Search Console flagged
// them as duplicates of each other and, where the note is about error pages, as
// soft 404s. They stay noindex unless members actually discuss one.
const RELEASE_NOTE_SLUG = /(^shipped-pr-\d+|-pr-\d+)$/;

function computeIndexable({ status, kind, format, slug, body, accepted_comment_id, authorBanned, otherVisibleReplies = 0, visibleReplies = 0 }) {
  if (status !== 'visible' || authorBanned) return false;
  if (RELEASE_NOTE_SLUG.test(String(slug ?? ''))) return visibleReplies >= 2;
  const len = String(body ?? '').length;
  if (kind === 'thread') return len >= 200 || otherVisibleReplies >= 1;
  if (ALWAYS_INDEXABLE.includes(format)) return true;
  if (format === 'question' && accepted_comment_id) return true;
  return len >= 140 || visibleReplies >= 2;
}

module.exports = { computeIndexable };
