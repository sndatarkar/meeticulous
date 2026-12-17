// server/services/seo/rules/links.js
// Detection only. Internal link health — broken targets + orphaned pages.
// links.broken_external is deferred to P4 (external HEAD checks add crawl surface) — YAGNI.
const normalize = (u) => (u || '').replace(/\/$/, '');
const linkKey = (u) => normalize((u || '').replace(/[#?].*$/, ''));

function check(p, ctx) {
  const out = [];
  const at = p.url;
  const push = (ruleKey, evidence) => out.push({ ruleKey, affectedUrl: at, evidence });
  if (!p.pageType || !ctx.SHOULD_INDEX_TYPES.has(p.pageType)) return out; // only audit indexable page types
  if (p.httpStatus !== 200) return out;

  const redirected = [];
  for (const href of new Set((p.links?.internal || []).map(linkKey))) {
    // ponytail: linear find is fine at audit scale (hundreds of pages); index ctx.pages by URL if this profiles hot.
    const target = ctx.pages.find((pg) => normalize(pg.url) === normalize(href));
    // httpStatus==null on a crawled target means "fetch failed" (seoFetch.js).
    if (target) {
      if (target.httpStatus == null || target.httpStatus >= 400) push('links.broken_internal', { href });
      continue;
    }
    // Not in the sitemap: the crawler asked for its status separately (seoCrawler.checkLinks).
    // No answer there is "unknown", not broken.
    const seen = ctx.linkStatus?.get(href);
    if (seen?.status >= 400) push('links.broken_internal', { href, status: seen.status });
    else if (seen?.status >= 300) redirected.push({ href, to: seen.location });
  }
  // One issue per page: a footer or guide list can hold many.
  if (redirected.length) push('links.redirected_internal', { links: redirected });

  // orphan-ness is undeterminable for bodiless pages (meta-shell only, no crawled inbound links); skip to avoid false positives.
  if (p.inSitemap && !ctx.internalLinkTargets.has(normalize(p.url)) && p.bodyCrawled !== false) push('links.orphan_page', {});
  return out;
}
module.exports = { check, linkKey };
