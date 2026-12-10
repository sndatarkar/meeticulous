// Beasties inlines critical CSS as <style> blocks in <head>; the Seo component's
// canonical + JSON-LD are appended at runtime, so they land AFTER that CSS. On
// /enterprise the scoped CSS is ~100 KB, pushing the canonical and schema far
// down the document. Move them to just before the first <style> so crawlers that
// only read the first bytes still see them. No-op when there is no <style> or
// the tags are already ahead of it.
export function hoistSeoTags(html) {
  const headEnd = html.indexOf('</head>');
  const styleAt = html.indexOf('<style');
  if (headEnd < 0 || styleAt < 0 || styleAt > headEnd) return html;
  const head = html.slice(styleAt, headEnd);
  const moved = [];
  const rest = head
    .replace(/<link\b[^>]*\brel="canonical"[^>]*>/g, (m) => (moved.push(m), ''))
    .replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, (m) => (moved.push(m), ''));
  if (!moved.length) return html;
  return html.slice(0, styleAt) + moved.join('') + rest + html.slice(headEnd);
}
