import { describe, it, expect, vi } from 'vitest';
import { fetchAllPages } from '../fetchAllPages';

// The transactions API caps a page at 100 rows (F2), so a 500-row CSV export
// must walk pages instead of asking for limit=500 and silently getting 100.
const source = (total) => vi.fn(async (page, limit) => {
  const start = (page - 1) * limit;
  return Array.from({ length: Math.max(0, Math.min(limit, total - start)) }, (_, i) => start + i);
});

describe('fetchAllPages', () => {
  it('walks pages of 100 until the source runs out', async () => {
    const fetchPage = source(250);
    const rows = await fetchAllPages(fetchPage, 500);
    expect(rows).toHaveLength(250);
    expect(fetchPage.mock.calls).toEqual([[1, 100], [2, 100], [3, 100]]);
  });

  it('stops at the max', async () => {
    const fetchPage = source(10000);
    const rows = await fetchAllPages(fetchPage, 500);
    expect(rows).toHaveLength(500);
    expect(fetchPage).toHaveBeenCalledTimes(5);
  });
});
