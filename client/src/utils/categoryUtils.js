// Client-side mirror of the server's category rule (UX only — PUT /host/categories
// is authoritative). `limit` is the plan's live limits.categories value, returned by
// GET /host/categories: 0 = locked, N = up to N, -1 = unlimited. A missing value
// is treated as locked.
export function getCategoryRules(limit) {
  if (limit === -1) return { locked: false, max: Infinity };
  const n = Number(limit);
  if (!Number.isFinite(n) || n <= 0) return { locked: true, max: 0 };
  return { locked: false, max: n };
}

// [{ group, items: [...] }] grouped by group_label, preserving first-seen order.
export function groupCategories(list) {
  const order = [];
  const byGroup = new Map();
  (list || []).forEach((c) => {
    const g = c.group_label || 'Other';
    if (!byGroup.has(g)) { byGroup.set(g, []); order.push(g); }
    byGroup.get(g).push(c);
  });
  return order.map((g) => ({ group: g, items: byGroup.get(g) }));
}

// Resolve a category slug to a human label using the active list, falling back
// to a prettified slug ('career-coach' → 'Career Coach').
export function categoryLabel(slug, list) {
  if (!slug) return '';
  const hit = (list || []).find((c) => c.slug === slug);
  if (hit) return hit.label;
  return slug.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
}
