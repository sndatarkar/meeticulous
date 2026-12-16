# Explore hub, stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `/explore`, `/find` and `/search` with one start page at `/explore` and a Services results page at `/explore/services`, with filters, suggestions and a docking search bar.

**Architecture:** The server keeps its one in-memory search engine and gains filters, facets and a small suggestions route. On the client, Find's 900-line page is split into a shared search component (box, filters, suggestions, docking, phone sheet) used by two thin pages. The address holds all search state.

**Tech Stack:** Express 4, Jest + supertest; React 18, react-router-dom 6, Tailwind with brand tokens, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-explore-hub-design.md` (stage 1 in section 8). Look and behaviour: the mockup linked there.

## Global Constraints

- Work in a new worktree: `feat/explore-hub-stage-1` from `origin/release/2026-12`. PR base `release/2026-12`. Stop at the PR.
- No database schema change and no new dependency.
- Only Services is open. Hosts, Courses, Products, tabs, counts and short links such as `/courses` are stage 2.
- A call to `GET /api/explore` without new parameters returns today's fields and order, except for the two-per-host rule.
- Query names: `q`, `category`, `service`, `city`, `mode`, `price`, `page`. `mode` is `online` or `offline`. `price` is `free`, `under-1000` or `1000-plus`.
- Page size 12, at most 96 results.
- UI work loads the `meeticulous-design` and `emil-design-eng` skills. Use brand tokens only, 44px touch targets, 16px inputs, and no motion under `prefers-reduced-motion`.
- Never run the full client build locally: its prerender step calls the live API and gets our IP blocked. Use `npm run build:no-prerender`. Run Vitest with `--maxWorkers=2`.
- Commit at the end of every task.

## Review Focus

1. **A signed-in guest opens Explore.** Find's top bar shows no account menu to signed-in users today. They should still see notifications and their account. (Task 6)
2. **A typed city that has no hosts,** such as "yoga in Delhi". City shows "Delhi" although it is not in the list, and the page says it is showing online services instead. (Tasks 2, 7)
3. **The Back button after a search.** Back from results returns to the start page, not to a redirect that sends them forward again. (Tasks 7, 8)
4. **A slow suggestion reply arriving after newer typing or after Enter.** Old suggestions never replace newer ones and never reopen over the results. (Task 5)
5. **Odd input in shared links,** such as `?page=999`, `?price=abc` or `?mode=hybrid`. The page ignores a bad filter and shows results, not an error. (Task 4)

## File Structure

| File | Responsibility |
|---|---|
| `server/lib/exploreSearch.js` (modify) | Filters, `rest` words, two-per-host rule, suggestions |
| `server/lib/exploreTypes.js` (create) | `OPEN_TYPES` |
| `server/controllers/exploreController.js`, `server/routes/exploreRoutes.js`, `server/middleware/security.js` (modify) | Request checks, facets, suggestions route and its limit |
| `client/src/config/exploreTypes.js` (create) | `OPEN_TYPES`, filter definitions |
| `client/src/utils/exploreUrl.js` (create) | Address ↔ filters |
| `client/src/components/explore/ExploreSearch.jsx` (create) | Box, filters, suggestions; places itself in the page, top bar or sheet |
| `client/src/components/explore/useSuggestions.js` (create) | Debounced suggestion loading |
| `client/src/components/explore/useDocked.js` (create) | Whether the bar has scrolled out of view |
| `client/src/pages/Explore.jsx` (replace) | Start page |
| `client/src/pages/ExploreResults.jsx` (create) | Results page |
| Deleted in Task 9 | `pages/Find.jsx`, `pages/Search.jsx`, `data/exploreSamples.js`, `pages/__tests__/Find.test.jsx` |

`exploreSamples.js` is a local-only preview built around the Date box, which the spec removes.

---

### Task 1: Filters in the search engine

**Files:**
- Modify: `server/lib/exploreSearch.js`
- Test: `server/tests/unit/exploreSearch.test.js`

**Interfaces:**
- Produces: `search(catalog, { category, service, q, city, mode, price })` → `{ cards, parsed: { text, location, mode, rest }, applied: { city, mode }, match }`
- Produces: `diversify(cards, { first = 8, perHost = 2 } = {})` → `cards[]`

- [ ] **Step 1: Write the failing tests** (`entry()` gains `price`, `currency` and `user`, copied to `card.price`, `card.currency`, `card.hostUsername`)

```js
test('rest keeps the topic words once city and mode are taken out', () => {
  expect(parseQuery('yoga in Nagpur').rest).toBe('yoga');
  expect(parseQuery('1:1 Session').rest).toBe('1:1 Session'); // nothing removed → as typed
  expect(parseQuery('Nagpur').rest).toBe('');
});
test('city and mode filters work without typed words', () => {
  expect(ids(search(CATALOG, { city: 'nagpur' })).sort()).toEqual(['advocate', 'mock']);
  expect(ids(search(CATALOG, { mode: 'offline', q: 'mock' }))).toEqual(['mock']);
  expect(search(CATALOG, { city: 'Bengaluru' }).applied.city).toBe('Bangalore');
});
test('a typed city wins over the city filter', () => {
  expect(search(CATALOG, { q: 'resume in Pune', city: 'nagpur' }).applied.city).toBe('Pune');
});
test('price bands: under-1000 includes free; other currencies match only "any" and "free"', () => {
  const c = [entry('f', { price: 0 }), entry('low', { price: 999 }), entry('high', { price: 1000 }),
    entry('usd', { price: 20, currency: 'USD' }), entry('usdFree', { price: 0, currency: 'USD' })];
  expect(ids(search(c, { price: 'free' })).sort()).toEqual(['f', 'usdFree']);
  expect(ids(search(c, { price: 'under-1000' })).sort()).toEqual(['f', 'low']);
  expect(ids(search(c, { price: '1000-plus' }))).toEqual(['high']);
  expect(ids(search(c, {}))).toHaveLength(5);
});
test('browsing: at most two per host in the first eight, nothing lost', () => {
  const c = [...'aaaaabbbccddee'].map((user, i) => entry(`${user}${i}`, { user, eff: 100 - i }));
  const r = search(c, {}).cards;
  expect(r.slice(0, 8).filter((x) => x.hostUsername === 'a')).toHaveLength(2);
  expect(new Set(r.map((x) => x.id)).size).toBe(14);
  expect(ids(search(c, { mode: 'online' })).slice(0, 3)).toEqual(['a0', 'a1', 'a2']); // off when filtering
});
test('one host only: order is unchanged', () => {
  const cards = [1, 2, 3, 4].map((id) => ({ id, hostUsername: 'a' }));
  expect(diversify(cards)).toEqual(cards);
});
```

Update the existing exact-match `parseQuery` expectation to include `rest: 'mock interview'`.

- [ ] **Step 2: Run** `cd server && npx jest tests/unit/exploreSearch.test.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
  - `rest`: when no city or mode was found, the trimmed query as typed. Otherwise the remaining words with stopwords trimmed from both ends only.
  - Category, service and price are strict. City and mode go through the existing fallback steps, whichever way they were set.
  - `applied` holds the city (title case) and mode actually asked for.
  - Apply `diversify` before the 96 cap, and only when every option is empty.
  - In `diversify`, pick up to 8 cards allowing 2 per host, then append all the others in their original order.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): city, mode and price filters in the search engine`

### Task 2: API filters, facets and quiet requests

**Files:**
- Create: `server/lib/exploreTypes.js`
- Modify: `server/controllers/exploreController.js`
- Test: `server/tests/integration/exploreList.int.test.js`

**Interfaces:**
- Consumes: `search` from Task 1.
- Produces: `OPEN_TYPES = ['services']`
- Produces: `GET /api/explore` accepts `type` (`services` or `auto`), `city`, `mode`, `price`, `log`. The response adds `type`, `facets: { professions: [{ slug, label }], cities: [string] }`, `filters.parsed.rest` and `filters.applied`.

- [ ] **Step 1: Write the failing tests**

```js
test.each(['type=courses', 'type=x', 'mode=hybrid', 'price=cheap'])('%s → 400, no DB query', async (qs) => {
  const res = await request(app).get(`/api/explore?${qs}`);
  expect(res.status).toBe(400);
  expect(supabaseAdmin.from).not.toHaveBeenCalled();
});
test('no type and type=auto both answer with services', async () => { /* one row() each */
  expect(res.body.type).toBe('services');
});
test('facets list only professions and cities that have listings, sorted, whatever the filter', async () => {
  // rows: photographer in "Pune", advocate in "Bengaluru, KA"; request ?category=photographer
  expect(res.body.facets.cities).toEqual(['Bangalore', 'Pune']);
  expect(res.body.facets.professions.map((p) => p.slug)).toEqual(['advocate', 'photographer']);
});
test('a city with no hosts falls back to online services and says so', async () => {
  // one online row() in Pune; request ?q=wedding&city=delhi
  expect(res.body.meta.match).toBe('relaxed_location');
  expect(res.body.filters.applied.city).toBe('Delhi');
});
test('log=0 writes no search event', async () => {
  expect(supabaseAdmin.from).not.toHaveBeenCalledWith('search_events');
});
test('rate-limited requests honour the same filters', async () => {
  // fill the cache, then call serveStaleOrEmpty with price=free on a ₹999 row
  expect(body.services).toEqual([]); expect(body.meta.stale).toBe(true);
});
```

- [ ] **Step 2: Run** `cd server && npx jest tests/integration/exploreList.int.test.js`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - `parseControls` returns `{ error }` for a bad value. `city` is free text, capped at 60 characters.
  - Build the response in one shared function used by `listServices` and `serveStaleOrEmpty`.
  - Add `profLabel` and `hostIndexable` to each catalogue entry, and `is_indexable` to the profile select. Neither appears on a card.
  - City facets use the same canonical names as `applied.city`.
  - Change the cache key to `explore:v5:services`, because stored entries have a new shape.
  - Store `type: 'services'` and the applied filters in the logged `filters`.
- [ ] **Step 4: Run** `cd server && npx jest explore`. Expected: PASS, including all existing Explore tests.
- [ ] **Step 5: Commit** `feat(explore): filters, facets and log=0 on the listing API`

### Task 3: Suggestions

**Files:**
- Modify: `server/lib/exploreSearch.js`, `server/controllers/exploreController.js`, `server/routes/exploreRoutes.js`, `server/middleware/security.js`
- Test: `server/tests/unit/exploreSearch.test.js`, create `server/tests/integration/exploreSuggest.int.test.js`

**Interfaces:**
- Produces: `suggest(catalog, q)` → `[{ type: 'host'|'service', title, subtitle, url }]`
- Produces: `GET /api/explore/suggest?q=` → `{ suggestions }`, guarded by `suggestLimiter` (60 a minute per IP)

- [ ] **Step 1: Write the failing tests**

```js
// unit
test('one host and two services at most, host first', () => {
  expect(suggest(cat, 'yoga').map((s) => s.type)).toEqual(['host', 'service', 'service']);
  expect(suggest(cat, 'yoga')[0]).toEqual({ type: 'host', title: 'Asha Rao', subtitle: 'Yoga teacher, Nagpur', url: '/asha' });
});
test('a host hidden from search engines is not suggested as a host', () => {
  expect(suggest(hiddenHostCat, 'yoga').some((s) => s.type === 'host')).toBe(false);
});
test('fallback results are not suggestions', () => {
  expect(suggest(cat, 'zzz')).toEqual([]);
  expect(suggest(cat, 'zzz in Nagpur')).toEqual([]);
});
// integration
test('under 2 characters → empty list, no DB query', …);
test('never writes to search_events', …);
test('a catalogue failure returns 200 with an empty list', …);
test('the route is guarded by suggestLimiter', …); // same approach as exploreClickLimiter.test.js
```

- [ ] **Step 2: Run** `cd server && npx jest explore`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** The host is the first indexable host among the search results. Use results only when `match` is `exact` or `partial`. A service subtitle is `Service by <host name>`. `suggestLimiter` copies `searchLimiter` with `max: 60`, its own store name, and a handler that returns `{ suggestions: [] }` with status 200.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): search suggestions endpoint`

### Task 4: Address helpers

**Files:**
- Create: `client/src/config/exploreTypes.js`, `client/src/utils/exploreUrl.js`
- Modify: `client/src/services/api.js`
- Test: `client/src/utils/__tests__/exploreUrl.test.js`, `server/tests/unit/exploreTypesSync.test.js`

**Interfaces:**
- Produces: `OPEN_TYPES = ['services']`; `TYPE_FILTERS = { services: ['category', 'city', 'mode', 'price'] }`; `MODE_OPTIONS` and `PRICE_OPTIONS` as `[{ value, label }]` with labels `Online`, `In person`, `Free`, `Under ₹1,000`, `₹1,000 and up`
- Produces: `readFilters(searchParams)` → `{ q, category, service, city, mode, price, page }`
- Produces: `exploreHref(type, filters, extra?: URLSearchParams)` → string
- Produces: `getExploreSuggestions(q, config)` in `api.js`

- [ ] **Step 1: Write the failing tests**

```js
it('ignores bad values instead of failing', () => {
  expect(readFilters(new URLSearchParams('page=999&price=abc&mode=hybrid&service=x')))
    .toEqual({ q: '', category: '', service: '', city: '', mode: '', price: '', page: 8 });
}); // service without category is dropped: the API refuses it
it('builds short addresses', () => {
  expect(exploreHref('services', { q: 'yoga', city: 'Nagpur', page: 1 })).toBe('/explore/services?q=yoga&city=Nagpur');
  expect(exploreHref('services', {})).toBe('/explore/services');
});
it('keeps campaign tags and drops nothing else it does not own', () => {
  expect(exploreHref('services', { q: 'yoga' }, new URLSearchParams('utm_source=ig&q=old')))
    .toBe('/explore/services?q=yoga&utm_source=ig');
});
```

Server sync test: read the client file as text, as `reservedSegmentsSync.test.js` does, and expect its `OPEN_TYPES` to equal the server's.

- [ ] **Step 2: Run** `cd client && npx vitest run src/utils/__tests__/exploreUrl.test.js --maxWorkers=2` and `cd server && npx jest exploreTypesSync`. Expected: FAIL.
- [ ] **Step 3: Implement** the three files.
- [ ] **Step 4: Run** both commands. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): address helpers for the Explore pages`

### Task 5: Search box, filters and suggestions

**Files:**
- Create: `client/src/components/explore/ExploreSearch.jsx`, `client/src/components/explore/useSuggestions.js`
- Test: `client/src/components/explore/__tests__/ExploreSearch.test.jsx`

**Interfaces:**
- Consumes: Task 4.
- Produces: `<ExploreSearch type={null | 'services'} filters facets onSearch(q) onFilter(patch) />`. `type={null}` is the start page: one box and no filters.
- Produces: `useSuggestions(draft, enabled)` → `{ items, clear }`

- [ ] **Step 1: Write the failing tests** (mock `getExploreSuggestions`, fake timers)

```js
it('start page shows one box; results page adds the four filters', …); // labels: Profession, City, Where, Price
it('asks for suggestions 250ms after typing stops, from 2 characters', …);
it('Enter runs the search with the typed words', …);              // onSearch('yoga')
it('arrow keys then Enter open the chosen suggestion, not the search', …); // location is '/asha'
it('Escape closes suggestions and keeps the text', …);
it('an older reply never replaces a newer one', …);               // resolve 'yo' after 'yoga'
it('a reply after Enter does not reopen the list', …);
it('a failed suggestion request still lets the guest search', …);
it('choosing a filter reports it at once', …);                    // onFilter({ city: 'Pune' })
it('shows a city that is not in the list', …);                    // filters.city 'Delhi' is selected
it('one character shows "Enter at least 2 characters to search."', …);
it('an empty box on the start page does nothing', …);             // onSearch not called
```

On the results page, an empty box clears the words: `onSearch('')`.

- [ ] **Step 2: Run** `cd client && npx vitest run src/components/explore --maxWorkers=2`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Take the pill styling from Find's `searchForm`.
  - Filters are native `<select>` elements. Suggestions follow the ARIA combobox pattern (`role="combobox"`, `aria-activedescendant`).
  - Start label: "What are you looking for?". Placeholder: `Try “mock interview online” or “career coach in Pune”`. Results label: "Search". Empty filter options: "Any profession", "Any city", "Anywhere", "Any price".
  - First suggestion row: `Search “<words>”`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): search box with suggestions and filters`

### Task 6: Docking bar, phone sheet and top bar

**Files:**
- Create: `client/src/components/explore/useDocked.js`
- Modify: `client/src/components/explore/ExploreSearch.jsx`, `client/src/components/common/Navbar.jsx`, `client/src/components/common/exploreNavbarLogo.css` (comment only)
- Test: `client/src/components/explore/__tests__/ExploreDock.test.jsx`, `client/src/components/common/__tests__/Navbar.explore.test.jsx`

**Interfaces:**
- Consumes: the top-bar slots `#explore-navbar-filter` and `#explore-navbar-filter-trigger`.
- Produces: `useDocked(anchorRef)` → `boolean`. The props of `ExploreSearch` do not change.

- [ ] **Step 1: Write the failing tests**

```js
// ExploreDock
it('shows the compact bar only after the search bar scrolls out of view', …);
it('summarises the search', …);            // "yoga", "Profession", "Nagpur"; start page: "What are you looking for?"
it('opens all filters from the compact bar and focuses the box', …);
it('Escape, an outside click and scrolling to the top close it; Escape returns focus', …);
it('on phones the compact bar opens a full-screen sheet with the same filters', …);
it('the sheet locks page scroll and releases it on close', …);
// Navbar
it.each(['/explore', '/explore/', '/explore/services'])('%s uses the Explore top bar', …);
it('does not treat /explorers as Explore', …);
it('a signed-in guest keeps notifications and the account menu on Explore', …);
it('a signed-out guest sees Login', …);
```

- [ ] **Step 2: Run** `cd client && npx vitest run src/components/explore src/components/common/__tests__ --maxWorkers=2`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - Move Find's docking, highlight and open/close animation into `ExploreSearch`. Keep its token-based durations.
  - Remove the Date section and the profession text field from the phone sheet. Use the same selects. Keep "Clear all" and "Search".
  - On phones the filters sit in two columns on the results page.
  - In `Navbar.jsx`, rename `onFind` to `onExplore`, matching `/explore` and `/explore/…`.
  - Show the right-hand account area on Explore when signed in. Keep the search icon hidden there, because the page has its own.
- [ ] **Step 4: Run** the same command. Expected: PASS, including the existing navbar tests.
- [ ] **Step 5: Commit** `feat(explore): docking search bar and phone sheet`

### Task 7: Results page

**Files:**
- Create: `client/src/pages/ExploreResults.jsx`
- Test: `client/src/pages/__tests__/ExploreResults.test.jsx`

**Interfaces:**
- Consumes: Tasks 2, 4, 5 and 6.
- Produces: the default export for `/explore/services`.

- [ ] **Step 1: Write the failing tests**

```js
it('moves a typed city and mode into their filters without a second request', …);
// '/explore/services?q=yoga in Nagpur' → address '?q=yoga&city=Nagpur'; getExploreServices called once for the list
it('the rewritten address replaces the history entry', …);            // Back leaves the page
it('a new search keeps the filters and returns to page 1', …);
it('choosing a filter updates the address and the results', …);
it('"Clear search and filters" empties both', …);
it('says when it is showing online services because the city has none', …);
it('separates a failed request from no matches, and retries', …);      // carried over from Find.test
it('shows "More services to explore" below a search, without repeats, with log: 0', …);
it('does not show that section when nothing is searched or filtered', …);
it('links to page 2 with the same search', …);                        // href '/explore/services?q=coaching&page=2'
it('marks searched, filtered and empty views noindex; the plain page is indexable', …);
```

- [ ] **Step 2: Run** `cd client && npx vitest run src/pages/__tests__/ExploreResults.test.jsx --maxWorkers=2`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Move the result grid, loading, error, empty and pagination parts over from Find.
  - After a response whose `filters.parsed` has a city or mode, replace the address using `parsed.rest` and `applied`, and skip the request that change would cause. That also keeps one search from being logged twice.
  - Headings: `Services for “yoga”` or `All services`. Count line: `2 services found in Nagpur`.
  - Location fallback note: `No services in Delhi yet. Showing online services you can book from anywhere.` Keep the other two fallback notes.
  - "More services to explore" uses one request with `limit: 12, log: 0`, drops items already on the page, and shows up to 8.
  - Save the last search to the session key Find already uses.
  - SEO title: `Book 1:1 Services Online or In Person — Meeticulous`. Description: `Browse 1:1 sessions with mentors, consultants and coaches. Filter by profession, city and price, then book in minutes.` Canonical: `/explore/services`. Breadcrumb: Home, Explore, Services.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): services results page`

### Task 8: Start page

**Files:**
- Replace: `client/src/pages/Explore.jsx`
- Modify: `client/src/components/guest/ExploreRecommendations.jsx`
- Test: replace `client/src/pages/__tests__/Explore.test.jsx`

**Interfaces:**
- Consumes: Tasks 4, 5 and 6.
- Produces: the default export for `/explore`.

- [ ] **Step 1: Write the failing tests**

```js
it('searching goes to the results page, and Back returns to the start page', …);
it.each([
  ['/explore?q=yoga&utm_source=ig', '/explore/services?q=yoga&utm_source=ig'],
  ['/explore?category=advocate&service=legal', '/explore/services?category=advocate&service=legal'],
])('old link %s opens %s and replaces the history entry', …);
it('/explore?utm_source=ig stays on the start page', …);
it('shows eight popular picks, then last search and last booking rows', …); // adapted from Find.test
it('has no "Trending services" row', …);
it('sends log: 0 with every request', …);
it('shows a retry when the picks fail to load, and search still works', …);
it('marks the page noindex only when there are no services', …);
```

Move the two carousel tests from `Find.test.jsx` here.

- [ ] **Step 2: Run** `cd client && npx vitest run src/pages/__tests__/Explore.test.jsx --maxWorkers=2`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - Keep Find's hero: wordmark, line and spacing. The line becomes `Book 1:1 services with mentors, consultants, coaches & more`, the wording Explore uses today.
  - An address with any search or filter name from Global Constraints (including `page`) redirects to `/explore/services` with the whole query.
  - No page buttons under the box yet: only one page is open.
  - First section heading: "Popular picks", with a "See all services" link.
  - In `ExploreRecommendations`, remove the "Trending services" row so its items go to "More to explore" (at most 8). Remove `previewRows` and the `preview` option. Add `log: 0` to its requests.
  - Keep the "You could be on this page" block for hosts from the old Explore page, at the bottom.
  - SEO title: `Explore Meeticulous: Find Someone to Book`. Description: `Search Meeticulous for mentors, consultants and coaches. Start with what you need, then pick a person and a time.` Canonical: `/explore`. Keep the organization data.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): start page with one search box`

### Task 9: Routes, redirects and clean-up

**Files:**
- Modify: `client/src/App.jsx`, `client/vercel.json`, `client/src/components/common/Navbar.jsx`, `client/src/pages/Home.jsx`, `client/src/data/moments.js` (comment), `client/scripts/prerender.mjs`, `client/public/llms.txt`, `server/services/sitemapService.js`, `server/config/reservedNamespaces.js`
- Delete: the four files listed under File Structure
- Test: create `client/src/__tests__/exploreRoutes.test.jsx`; modify `server/tests/unit/sitemapService.test.js`, `server/tests/unit/reservedSlugBypass.test.js`

- [ ] **Step 1: Write the failing tests**

```js
// client: read App.jsx, vercel.json and prerender.mjs as text, as routeManifestSync does
it('every open type has a route and a prerender entry', …);
it('/find and /search redirect to /explore with 302, exact path only', …);
it('in-app /find?q=x&utm_source=y lands on the results with both kept', …);
it('the homepage search action points to /explore?q=', …);
// server
test('sitemap lists /explore and /explore/services, and no /find or /search', …);
test.each(['course', 'membership', 'memberships'])('%s cannot be claimed as a username', …);
```

- [ ] **Step 2: Run** `cd client && npx vitest run src/__tests__ --maxWorkers=2` and `cd server && npx jest sitemapService reserved`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - Routes: `/explore`, `/explore/services`, and in-app redirects from `/find` and `/search` to `/explore` that keep the query.
  - Keep `find` and `search` in both reserved lists. Add the three new names to the **server list only** (spec section 4 explains why).
  - The top bar's search icon goes to `/explore`.
  - Keep `components/guest/ServiceCard.jsx`: the presentation deck uses it.
- [ ] **Step 4: Run** both commands again, then `git grep -nE "pages/(Find|Search)\b|exploreSamples" -- client/src`. Expected: PASS, and no matches.
- [ ] **Step 5: Commit** `feat(explore): route Explore, retire Find and Search`, then run `node scripts/pageDates.mjs --write` from `client/` and commit the two date files.

### Task 10: Check everything and open the PR

**Files:**
- Modify: `docs/feature-map.md`, `docs/current-work.md`

- [ ] **Step 1:** Run `cd server && npm test`, `cd client && npm test -- --maxWorkers=2` and `npm run build:no-prerender`. Expected: all pass. Report any failure that also happens on the release branch separately.
- [ ] **Step 2:** In the browser, at 1280px and 375px wide, check:
  - "yoga in Nagpur" from the start page, then Back
  - each filter, "Clear search and filters", and a search with no matches
  - scrolling down, opening the compact bar, and Escape
  - the whole flow with the keyboard only, and with reduced motion on
  - signed in and signed out
  - `/find?q=x&utm_source=test`, `/search?q=x`, and one link from `/services/<profession>`
- [ ] **Step 3:** Run the `design-review` and `page-seo-gate` skills on both pages. Fix what they find.
- [ ] **Step 4:** Update the two docs, commit, push, and open the PR against `release/2026-12` with phone and desktop screenshots. Note in it that the `/find` and `/search` redirects can become permanent after 2 to 4 weeks. Do not merge.
