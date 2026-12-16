# Explore hub, stage 2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Status:** DRAFT, waiting for the founder.

**Goal:** Open Courses and Products in Explore, with tabs, match counts, and a search that goes straight to the page that fits. Hosts is written as a last, separate task.

**Architecture:** Each type gets its own cached list, in the same entry shape the services search already uses, so one search engine serves all of them. The API searches every open type on each request, which gives the tab counts and lets it choose the page. On the client, the one results page takes a `type`.

**Tech Stack:** Express 4, Jest + supertest; React 18, react-router-dom 6, Tailwind with brand tokens, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-16-explore-hub-design.md` (sections 4 to 8). Look and behaviour: the mockup linked there.

## Before building

| What | Who | Why |
|---|---|---|
| Merge the search console (`feat/search-console`) into the release branch | Other session | It is changing `exploreSearch.js` now, and adds "hide this host from search", which the new lists must respect |
| Unpublish "Live payment test course", "Live payment test product" and the ₹1 membership tier | Founder | Guests would see them on the new pages |
| Check the "tarak mehta" course and the second "harishchandragad Trek" product (`harishchandragad-trek-2`) | Founder | They look like placeholders |
| Choose whether Hosts opens now (Task 8) | Founder | See below |

**Live supply, 2026-12-16,** by the rules in spec section 6.4. The opening mark is 6 items from 3 hosts.

| Page | Today, test items left out | After the checks above | Passes |
|---|---|---|---|
| Products | 16 from 4 hosts | 15 from 4 | Yes |
| Courses | 7 from 4 hosts | 6 from 3 | Yes, with nothing to spare |
| Hosts | 8 | 4, if `aastha-nikhare-29`, `snd`, `team` and `tithi` are left out | **Not without those four** |

**Recommendation:** hold Hosts until 6 real hosts are listed. Until then a person's name still works: suggestions open their profile, and Services finds their sessions.

## Global Constraints

- Work in a new worktree: `feat/explore-hub-stage-2` from `origin/release/2026-12`. PR base `release/2026-12`. Stop at the PR.
- No database schema change and no new dependency.
- `GET /api/explore` without `type` keeps today's `services`, order, `meta` and `filters`. New fields may be added.
- Query names: those of stage 1 plus `kind`. `kind` is `pdf`, `template`, `ebook`, `prompt_pack`, `resource` or `other`.
- Tab order: Services, Hosts (when open), Courses, Products.
- Paid courses and products appear only when the host can sell. If that check fails, hide paid items and keep free ones. KYC, PAN and GSTIN details never reach a response or a log.
- Every commit passes its tests. A type joins `OPEN_TYPES` only in Task 7, with its route, short links, sitemap and prerender entries.
- UI work loads the `meeticulous-design` and `emil-design-eng` skills. Brand tokens only, 44px touch targets, 16px inputs, no motion under `prefers-reduced-motion`.
- Never run the full client build locally. Use `npm run build:no-prerender`, and Vitest with `--maxWorkers=2`.

## Where this plan settles what the spec left open

1. **Tab counts show real matches only.** When a page falls back to "here's everything else", its count is 0, and the "8 services found" line is hidden because the note already explains the list.
2. **A tie goes to Services only if Services is one of the tied pages.** Otherwise the first tied page in tab order wins.
3. **A type word needs an exact match on its page.** "Yoga class" opens Courses only if a yoga course exists.
4. **City stays in the address on Courses and Products,** with no effect there. That is how it is remembered; nothing is stored in the browser.
5. **`prefer=<type>`** is a new API parameter for "stay on this page if it has matches".

## Review Focus

1. **Switching tabs on a slow connection.** A service card never appears under the Courses tab, and a late answer for the old tab is ignored. (Task 5)
2. **One list fails to load.** Services still works, and the failed tab shows no number rather than 0. (Task 3)
3. **A host loses KYC approval.** Their paid items leave within about two minutes, and their free items stay. (Task 2)
4. **A search made only of type words,** such as "courses" or "pdf guide". It lists that page instead of finding nothing. (Task 1)
5. **Back after the page was chosen for the guest.** One press returns to where they searched from, with no bounce forward. (Task 6)

## File Structure

| File | Responsibility |
|---|---|
| `server/lib/exploreTypes.js` (modify) | `OPEN_TYPES`, `TYPE_FILTERS`, `PRODUCT_KINDS` |
| `server/lib/exploreSearch.js` (modify) | Type words, items that belong to no place, match strength |
| `server/lib/exploreChoose.js` (create) | Choosing the page |
| `server/services/payoutEligibility.js` (modify) | `readySellers`, sharing one rule with `sellerReadiness` |
| `server/services/exploreGoods.js` (create) | Loads courses and products as search entries |
| `server/controllers/exploreController.js` (modify) | Types, counts, `auto`, suggestions |
| `client/src/config/exploreTypes.js`, `client/src/utils/exploreUrl.js` (modify) | Per-type text and filters; address rules for tabs |
| `client/src/utils/exploreAnswer.js` (create) | Hands one answer from one page to the next |
| `client/src/components/explore/ExploreTabs.jsx` (create) | Tabs with counts |
| `client/src/components/explore/CardGrid.jsx` (rename from `ServiceGrid.jsx`) | Grid for any type |
| `client/src/components/guest/FindServiceCard.jsx` (modify) | Also shows courses and products |
| `client/src/pages/ExploreResults.jsx`, `client/src/pages/Explore.jsx` (modify) | Results for any type; start page rows and page choice |

---

### Task 1: Type words and goods in the search engine

**Files:**
- Modify: `server/lib/exploreTypes.js`, `server/lib/exploreSearch.js`
- Test: `server/tests/unit/exploreSearch.test.js`

**Interfaces:**
- Produces: `PRODUCT_KINDS = { pdf: 'PDF', template: 'Template', ebook: 'eBook', prompt_pack: 'Prompt Pack', resource: 'Resource', other: 'Other' }`
- Produces: `TYPE_FILTERS = { services: ['category', 'service', 'city', 'mode', 'price'], hosts: ['category', 'city', 'mode'], courses: ['category', 'price'], products: ['category', 'kind', 'price'] }`
- Produces: `typeWordOf(q)` → `'courses' | 'products' | 'hosts' | 'memberships' | ''` (the first type word in the query)
- Produces: `search(...)` accepts `kind` and also returns `strength` (0 to 3). An entry with `mode: null` belongs to no place: city and mode never exclude it.
- Optional on an entry: `kind` (product type), `created` (milliseconds).

- [ ] **Step 1: Write the failing tests**

```js
const good = (id, o = {}) => ({ ...entry(id, o), mode: null, loc: '', city: '', kind: o.kind, created: o.created || 0 });
const COURSES = [good('react', { title: 'React from scratch' }), good('seo', { title: 'SEO for clinics' })];
const PRODUCTS = [good('resume', { title: 'Resume kit', labels: 'Template', kind: 'template' }),
  good('gbp', { title: 'Google Business Guide', labels: 'PDF', kind: 'pdf' })];

test('type words never block a match', () => {
  expect(search(COURSES, { q: 'react course' })).toMatchObject({ match: 'exact', cards: [{ id: 'react' }] });
  expect(ids(search(CATALOG, { q: 'resume course' }))).toEqual(['resume']);
});
test('a search made only of type words lists the page', () => {
  expect(ids(search(COURSES, { q: 'courses' }))).toHaveLength(2);
});
test('on products, a word that is a product type does filter; "guide" is not a type', () => {
  expect(ids(search(PRODUCTS, { q: 'template' }))).toEqual(['resume']);
  expect(ids(search(PRODUCTS, { q: 'guide' }))).toEqual(['gbp', 'resume']); // a hit still ranks first
});
test('a type word alone is not a partial match', () => {
  expect(search(PRODUCTS, { q: 'yoga guide' }).match).toBe('none');
});
test('city and mode are recognised but exclude no goods', () => {
  expect(search(COURSES, { q: 'react online in Nagpur' })).toMatchObject({ match: 'exact', applied: { city: 'Nagpur', mode: 'online' } });
});
test('strength is the best average match, with missing words counted as 0', () => {
  expect(search(COURSES, { q: 'react' }).strength).toBe(3);
  expect(search(COURSES, { q: 'react native' }).strength).toBe(1.5);
  expect(search(COURSES, { q: 'zzz' }).strength).toBe(0);
  expect(search(COURSES, { q: 'courses' }).strength).toBe(0);
});
test('equal goods: newest first', () => {
  expect(ids(search([good('old', { created: 1 }), good('new', { created: 2 })], {}))).toEqual(['new', 'old']);
});
test.each([['react course', 'courses'], ['yoga classes', 'courses'], ['resume template', 'products'],
  ['e-book on seo', 'products'], ['find a host', 'hosts'], ['membership', 'memberships'], ['classic yoga', '']])(
  'typeWordOf(%s) is "%s"', (q, type) => expect(typeWordOf(q)).toBe(type));
```

- [ ] **Step 2: Run** `cd server && npx jest tests/unit/exploreSearch.test.js`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
  - Words, singular or plural: `course`, `class` → courses; `template`, `pdf`, `ebook`, `guide` → products; `host` → hosts; `membership` → memberships. Read "e-book" as "ebook". Whole words only.
  - A type word is optional: it can raise an entry's place but is never required. It is required only when some entry in that list has it as its `kind`.
  - A partial match needs at least one hit on a word that is not optional.
  - `kind` is strict, like `price`.
  - `strength` is 0 for every fallback. `created` is the last tie-breaker, and entries without it (services) keep today's order.
- [ ] **Step 4: Run** the same command. Expected: PASS, with every earlier test unchanged.
- [ ] **Step 5: Commit** `feat(explore): search courses and products with the same engine`

### Task 2: Course and product lists

**Files:**
- Modify: `server/services/payoutEligibility.js`
- Create: `server/services/exploreGoods.js`
- Test: `server/tests/unit/sellerReadiness.test.js`, create `server/tests/unit/exploreGoods.test.js`

**Interfaces:**
- Produces: `readySellers(hostIds)` → `Promise<Set<hostId>>`, two queries for any number of hosts, empty when a read fails
- Produces: `loadCourses()` and `loadProducts()` → `Promise<entry[]>`. They throw if the items cannot be read.
- Card fields on both: `id, slug, title, description, price, currency, coverImage, hostName, hostUsername, hostAvatar, category, url`. Courses add `lessonCount` and `comparePrice`. Products add `kind` and `kindLabel`.

- [ ] **Step 1: Write the failing tests**

```js
// sellerReadiness.test.js: same fixtures through both functions
test.each(CASES)('readySellers agrees with sellerReadiness: %s', …);
test('a failed read makes nobody ready', …);                 // empty Set
// exploreGoods.test.js
test('a paid item of a host who cannot sell is hidden; their free item stays', …);
test('when the seller check fails, only free items are listed', …);
test('only active items of verified, unbanned hosts with a username are asked for', …); // the .eq() filters
test('a host hidden in the search console sells nothing here', …);
test('links: /asha/courses/react and /asha/products/resume-kit', …);
test('a compare price shows only when it is above the price', …);
test('popularity is 1 with no sales, 1.25 with 5, and 1.5 from 10 up', …);   // entry.eff
test('cards carry no KYC, GSTIN, file, video or access link', …);            // JSON.stringify(cards) has none of them
```

- [ ] **Step 2: Run** `cd server && npx jest sellerReadiness exploreGoods`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - Move the rule inside `sellerReadiness` into one function that both callers use. Its result must not change: checkout depends on it.
  - Join the host through `profiles!courses_host_id_fkey!inner` and `profiles!products_host_id_fkey!inner`, with the same host filters as `baseQuery()` in `exploreController.js`.
  - `eff = 1 + Math.min(purchase_count, 10) / 20`. `labels` holds the profession label and, for products, the kind label.
  - Courses have no currency column: use `INR`. Lessons: count only.
  - Use the search console's own function for hidden hosts. Do not write a second one.
- [ ] **Step 4: Run** the same command, then `npx jest payment course membership`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): list courses and products that can really be bought`

### Task 3: Choosing the page, counts and suggestions in the API

**Files:**
- Create: `server/lib/exploreChoose.js`
- Modify: `server/controllers/exploreController.js`, `server/lib/exploreSearch.js` (`suggest`, `facetsOf`)
- Test: create `server/tests/unit/exploreChoose.test.js`; modify `server/tests/integration/exploreList.int.test.js`, `exploreSuggest.int.test.js`

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces: `chooseType({ q, found, hostNames, prefer, open })` → type. `found[type]` is `{ match, strength, total }`.
- Produces: `GET /api/explore` accepts `type` (any open type, or `auto`), `prefer` and `kind`. The response adds `items` (for every type), `meta.counts` and `facets.kinds` (`[{ value, label }]`). `services` stays when the type is services.
- Produces: suggestions gain `type: 'course'` and `type: 'product'`.

- [ ] **Step 1: Write the failing tests** (tests open all types by mocking `exploreTypes`)

```js
// unit: the table in spec 6.1, plus
test('a type word whose page has no exact match falls through', …);       // 'yoga class', no yoga course
test('a tie that includes services goes to services', …);
test('courses and products tie above services: courses wins', …);
test('nothing anywhere → services', …);
test('prefer wins when that page has matches', …);                        // 'resume', prefer courses, 1 match
test('a type word beats prefer', …);                                      // 'resume template', prefer courses → products
test('a closed type is never chosen', …);
test('every word starts a word of one host name → hosts, when open', …);  // 'asha r'; not 'asha yoga'
// integration
test('counts equal the total of each page for the same search', …);
test('a page that only has a fallback counts 0', …);
test('one list failing leaves its count out and still answers', …);       // 'courses' not in meta.counts, 200
test('the requested list failing is a 500', …);
test.each(['kind=x', 'type=memberships', 'prefer=x'])('%s → 400, no DB query', …);
test('filters a page does not have are ignored', …);                      // type=courses&mode=offline&city=Pune
test('no type: services, order, meta and filters as before', …);
test('rate-limited: answers from the saved lists, with counts', …);
test('a chosen search is logged once with its type and auto: true', …);
test('at most 5 suggestions: 1 host, 2 services, 1 course, 1 product', …);
```

- [ ] **Step 2: Run** `cd server && npx jest explore`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - Order in `chooseType`: type word, `prefer`, host name, strength, Services.
  - Each list keeps its own 120-second cache key. Load them together; only the answering type's failure is fatal. Raise the version in the services key if its entries changed.
  - Keep only the filters in `TYPE_FILTERS[type]` before searching each type.
  - Log `results` as `{ item_id, rank }` for types other than services, so nothing reads them as service IDs.
- [ ] **Step 4: Run** the same command. Expected: PASS, including every stage 1 test.
- [ ] **Step 5: Commit** `feat(explore): choose the best page and count matches per tab`

### Task 4: Cards and tabs

**Files:**
- Modify: `client/src/config/exploreTypes.js`, `client/src/utils/exploreUrl.js`, `client/src/components/guest/FindServiceCard.jsx`, `client/src/components/explore/ExploreSearch.jsx`
- Rename: `client/src/components/explore/ServiceGrid.jsx` → `CardGrid.jsx`
- Create: `client/src/components/explore/ExploreTabs.jsx`
- Test: `client/src/utils/__tests__/exploreUrl.test.js`, `client/src/components/explore/__tests__/ExploreSearch.test.jsx`, create `ExploreTabs.test.jsx` and `client/src/components/guest/__tests__/FindServiceCard.test.jsx`

**Interfaces:**
- Produces: `TYPES[type] = { label, one, many, action, title, description, filters }`, replacing the client's `TYPE_FILTERS`
- Produces: `KIND_OPTIONS` (`[{ value, label }]`, the six values in Global Constraints) for checking `kind` in the address; the filter itself lists only `facets.kinds`
- Produces: `tabHref(type, filters, extra)`; `hasSearch(filters, type)`; `readFilters` also returns `kind`
- Produces: `<CardGrid type items loading dim count rankOffset />`, `<ExploreTabs type filters counts extra />` (`type={null}` on the start page)

- [ ] **Step 1: Write the failing tests**

```js
it('a tab keeps words, profession and city, and drops filters the page lacks', () => {
  const f = { q: 'seo', category: 'advocate', service: 'x', city: 'Nagpur', mode: 'online', price: 'free', page: 3 };
  expect(tabHref('products', f)).toBe('/explore/products?q=seo&category=advocate&city=Nagpur&price=free');
});
it('a remembered city is not a search on Courses', …);         // hasSearch({ city: 'Pune' }, 'courses') is false
it('an unknown kind is ignored', …);
it('tabs are links, the open one has aria-current="page"', …);
it('a tab without a count shows only its name', …);            // not "0"
it('reads "Courses, 3 matches" to a screen reader', …);
it('Products has Profession, Type and Price; Courses has Profession and Price', …);
it('a course card shows lessons and the crossed-out price', …); // "8 lessons"
it('a product card shows its type', …);
it('only service cards log a click', …);
it('a service card is unchanged', …);                          // "Schedule it", per-session price label
```

- [ ] **Step 2: Run** `cd client && npx vitest run src/components/explore src/components/guest src/utils --maxWorkers=2`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - Card actions: "Schedule it" (services), "View course", "View product".
  - Suggestion icons: `GraduationCap` for a course, `Download` for a product.
  - Tabs scroll sideways on phones, at least 44px tall, with the open tab scrolled into view.
  - Load-error text names the type: "We couldn’t load the courses".
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): tabs, and cards for courses and products`

### Task 5: One results page for every type

**Files:**
- Modify: `client/src/pages/ExploreResults.jsx`
- Test: `client/src/pages/__tests__/ExploreResults.test.jsx`

**Interfaces:**
- Consumes: Tasks 3 and 4.
- Produces: `<ExploreResults type />`

- [ ] **Step 1: Write the failing tests** (the existing ones run unchanged with `type="services"`)

```js
it('switching tabs never shows the previous page’s cards', …);
it('a late answer for the previous tab is ignored', …);
it('City returns after visiting Courses', …);
it('a city from the address is not named in the Courses count line', …);  // '6 courses found'
it('no matches: offers the tabs that have some', …);                      // button 'Products (2)'
it('a fallback hides the "found" line and keeps the note', …);
it('each page has its own title, canonical and breadcrumb', …);
it('"More courses to explore" asks for courses', …);
```

- [ ] **Step 2: Run** `cd client && npx vitest run src/pages/__tests__/ExploreResults.test.jsx --maxWorkers=2`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** The router keeps this component mounted between tabs, so show a result only when its `type` matches the page. Titles and descriptions:

| Page | Title | Description |
|---|---|---|
| Courses | `Online Courses by Working Professionals — Meeticulous` | `Learn from people who do the work. Browse courses by profession and price, and start with a free one.` |
| Products | `Templates, eBooks and Guides to Download — Meeticulous` | `Download templates, eBooks, PDFs and prompt packs made by hosts on Meeticulous. Filter by type and price.` |

- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): results page for courses and products`

### Task 6: Going straight to the right page

**Files:**
- Create: `client/src/utils/exploreAnswer.js`
- Modify: `client/src/pages/Explore.jsx`, `client/src/pages/ExploreResults.jsx`
- Test: `client/src/pages/__tests__/Explore.test.jsx`, `ExploreResults.test.jsx`

**Interfaces:**
- Produces: `holdAnswer(href, data)` and `takeAnswer(href)` → data or `null`. One answer, in memory, gone once taken.

- [ ] **Step 1: Write the failing tests**

```js
it('a search on the start page opens the chosen page with one request', …);   // type: 'auto', then no second call
it('Back from there returns to the start page', …);
it('/explore?q=react+course&utm_source=ig opens Courses with the tag kept', …);
it('/explore?category=advocate&service=legal still opens Services, without choosing', …);
it('if choosing fails, Services opens with the same words', …);
it('a new search on Courses stays when it has matches', …);                    // sends prefer: 'courses'
it('"resume template" typed on Courses opens Products; Back returns to Courses', …);
it('a shared link such as /explore/courses?q=resume is never moved', …);       // type: 'courses', no auto
it('start page shows a button per open page, and a row of 4 for each', …);
it('a row that fails to load is left out; the rest stay', …);
```

- [ ] **Step 2: Run** `cd client && npx vitest run src/pages/__tests__ --maxWorkers=2`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.**
  - `/explore?q=…` asks with `type: 'auto'`, holds the answer, and replaces the address with the chosen page. While it waits, show the search bar and card placeholders.
  - On a results page, a new search navigates with `state: { choose: true }`. Only then does the page ask with `auto` and `prefer`.
  - Hero line: `Book 1:1 services, take a course or download a template`. Placeholder: `Try “mock interview” or “resume template”`. Row headings: "Courses to start with" and "Ready to download", each with a "See all" link. Row requests send `log: 0`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): search opens the page that fits`

### Task 7: Open Courses and Products

**Files:**
- Modify: `server/lib/exploreTypes.js`, `client/src/config/exploreTypes.js`, `client/src/App.jsx`, `client/vercel.json`, `client/src/config/reservedSegments.js`, `client/src/components/explore/ToExplore.jsx`, `client/scripts/prerender.mjs`, `client/public/llms.txt`, `server/services/sitemapService.js`, both `pageDates.json` (generated)
- Test: `client/src/__tests__/exploreRoutes.test.jsx`, `server/tests/unit/sitemapService.test.js`

- [ ] **Step 1: Write the failing tests**

```js
it.each([['/courses', 'courses'], ['/course', 'courses'], ['/products', 'products'], ['/product', 'products']])(
  '%s redirects to /explore/%s: 302, exact path only, and in the app too', …);
it('/courses?utm_source=ig keeps its tag inside the app', …);
it('/asha/courses and /asha/products/x still open the host’s pages', …);
it('every short link is reserved on the client', …);
it('/memberships and /membership are not on the client list yet', …);
test('sitemap lists every open page and no short link', …);   // server
```

- [ ] **Step 2: Run** `cd client && npx vitest run src/__tests__ --maxWorkers=2` and `cd server && npx jest sitemapService exploreTypesSync reserved`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Set `OPEN_TYPES = ['services', 'courses', 'products']` in both files. `ToExplore` takes an optional `type`. Add the four words to the client list in the same commit as their redirects.
- [ ] **Step 4: Run** both commands. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): open Courses and Products`, then run `node scripts/pageDates.mjs --write` from `client/` and commit the two date files.

### Task 8: Hosts page (only if the founder opens it)

Skip this task if Hosts waits. Nothing before it depends on it.

**Files:**
- Modify: `server/lib/exploreSearch.js`, `server/controllers/exploreController.js`, every file in Task 7
- Create: `client/src/components/explore/HostCard.jsx`
- Test: `server/tests/unit/exploreSearch.test.js`, `exploreList.int.test.js`, `client/src/__tests__/exploreRoutes.test.jsx`, create `client/src/components/explore/__tests__/HostCard.test.jsx`

**Interfaces:**
- Produces: `searchHosts(catalog, options)` → the same shape as `search`, with one card per host: `id, hostName, hostUsername, hostAvatar, profession, city, serviceCount, fromPrice, url`

- [ ] **Step 1: Write the failing tests**

```js
test('one card per host, in the order of their best matching service', …);
test('a pinned service does not move its host', …);
test('serviceCount covers all their services, not only the matches', …);
test('fromPrice is the lowest rupee price; null when none is in rupees', …);
test('hosts hidden from search engines or in the console are left out', …);
it('shows "From ₹499", "Free sessions" at 0, and no price at null', …);       // HostCard
it.each(['/hosts', '/host'])('%s redirects to /explore/hosts', …);
```

- [ ] **Step 2: Run** `cd server && npx jest explore` and `cd client && npx vitest run src/components/explore src/__tests__ --maxWorkers=2`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Build from the services list, so there is no extra query. Title: `Find Mentors, Consultants and Coaches — Meeticulous`. Description: `Meet the people you can book on Meeticulous. Filter by profession, city, and online or in person.` Start-page row: "Hosts to meet", after Popular picks.
- [ ] **Step 4: Run** both commands. Expected: PASS.
- [ ] **Step 5: Commit** `feat(explore): open the Hosts page`

### Task 9: Check everything and open the PR

**Files:**
- Modify: `docs/feature-map.md`, `docs/current-work.md`, the spec (sections 8 and 11, with the five settled points above)

- [ ] **Step 1:** Run `cd server && npm test`, `cd client && npm test -- --maxWorkers=2` and `npm run build:no-prerender`. Expected: all pass.
- [ ] **Step 2:** Count live items again with a read-only query, using the rules in spec 6.4. Expected: each page being opened has at least 6 items from 3 hosts, and no payment-test item. If one does not, take it out of Task 7 and tell the founder.
- [ ] **Step 3:** In the browser, against live listings with writes blocked, at 1280px and 375px, check:
  - each row of the table in spec 6.1, then Back
  - "yoga in Nagpur", Courses tab, then Services again: City is still Nagpur
  - every tab with filters on, and a search with no matches
  - every paid card opens an item whose checkout accepts payment (stop before paying)
  - `/courses?utm_source=test` and the other short links inside the app. The edge redirects can only be checked after release.
  - keyboard only, and reduced motion
- [ ] **Step 4:** Run `design-review` on the new pages. Run `page-seo-gate` on each once it is at a reachable address, before the release ships if a preview exists. Otherwise say in the PR that it is still to do.
- [ ] **Step 5:** Commit, push, and open the PR against `release/2026-12` with phone and desktop screenshots. List what was not checked. Do not merge.
