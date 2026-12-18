// Collect up to `max` rows from a paged list API. The server caps a page (the
// transactions list at 100 rows, F2), so an export walks pages instead of asking
// for one big page. fetchPage(page, limit) resolves to that page's rows.
export async function fetchAllPages(fetchPage, max, pageSize = 100) {
  const rows = [];
  for (let page = 1; rows.length < max; page++) {
    const batch = await fetchPage(page, pageSize);
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows.slice(0, max);
}
