'use strict';
/**
 * PostgREST caps a plain select at 1,000 rows and truncates silently. Page
 * through every row instead. `build` must return a fresh, ORDERED query each
 * call (order by a unique column, e.g. id, or pages can overlap / skip).
 * Returns { data, error } like a supabase query, so schema-fallback checks on
 * `.error` keep working.
 */
const PAGE = 1000;
async function fetchAll(build) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return { data: rows, error: null };
  }
}

module.exports = { fetchAll };
