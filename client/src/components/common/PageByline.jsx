/**
 * The visible "Reviewed by <founder> · Updated <date>" line (audit M-1).
 *
 * Founder decision 2026-12-22: this line is shown on NO page. The component
 * renders nothing; the JSON-LD half (reviewByline() in utils/seo.js, with
 * author / reviewedBy / dateModified) was deliberately kept.
 *
 * ponytail: the ~60 <PageByline /> call sites stay in place so bringing the
 * line back is a one-file change (restore this file from git history).
 * Props are accepted and ignored for the same reason.
 */
export default function PageByline() {
  return null;
}
