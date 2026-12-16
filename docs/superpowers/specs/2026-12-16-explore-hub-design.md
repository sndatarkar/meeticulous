# Explore hub: one discovery page, five tabs

**Status:** DRAFT, awaiting founder approval
**Date:** 2026-12-16
**Base read:** `release/2026-12` at `8673bb31`

## 1. Intent

A guest who wants to find someone to book should have one place to go. Today there are three
(`/explore`, `/find`, `/search`), and nowhere to browse courses, products, memberships or hosts
across the platform.

**Goals**
- One discovery page at `/explore`, using the Find design.
- Tabs for Hosts, Products, Courses and Memberships, each with a short link to market.
- The same search words behave the same way on every tab.

**Non-goals**
- Changing the service quality formula (`compute_service_score`).
- Any database schema change.
- AI search, paid placement, date or availability search.

**This has failed if** a guest opens a tab that looks abandoned, opens an item they cannot buy, or
lands on a dead old link.

## 2. What exists today

| Page | Behaviour |
|---|---|
| `/explore` | Calls `GET /api/explore`. Old design. In the sitemap, prerender list, emails and most site links. |
| `/find` | Calls the **same** `GET /api/explore`. New design plus recommendation rows. Not in the sitemap. |
| `/search` | No search of its own. Sends the text to `/explore?q=`. Its "AI Mode" does nothing. Reached from the navbar icon. |

So there is one ranking engine already: `server/lib/exploreSearch.js` (words, synonyms, city,
online/offline) multiplied by `service_scores.effective_score`.

**Problems found**
1. Find's Profession box turns an unknown word into a filter, so "lawyer" returns nothing.
   Explore's search finds it through synonyms.
2. "Trending services" is the next services by quality score. It uses no clicks or bookings.
3. Find's Date box is disabled on the live page.
4. The homepage tells search engines to use `/search?q=…`, but `/search` ignores `q`.
5. Find's automatic recommendation requests are logged in `search_events` like guest searches.

**Live supply, 2026-12-16** (verified, unbanned hosts; payment-test items excluded; paid items
counted only where the host's KYC is approved with a PAN)

| Type | Items | Hosts |
|---|---|---|
| Services | 22 | 8 |
| Hosts | 8 | 8 |
| Products | 16 | 4 |
| Courses | 7 | 4 |
| Memberships | 2 | 2 |

Last 30 days: 717 listing loads logged (inflated by problem 5), 48 with typed words, 18 card clicks.
No service has a review yet.

## 3. Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Find design at `/explore`, tabs as `/explore/<type>`, one API with a `type` option | Keeps the address Google and our emails already use. Old addresses redirect. |
| B | Same page, but at `/find` | Clearer word, but every link, email, sitemap and prerender entry changes and Google relearns the page. |
| C | One mixed list of everything | Service scores come from bookings and calendars. Courses and products have neither, so a mixed order would be arbitrary. |

A follows the founder's route design (pages under `/explore`, short links redirecting to them).

## 4. Addresses

| Page | Address | Short links |
|---|---|---|
| Services | `/explore` | none (`/services` is the professions directory) |
| Hosts | `/explore/hosts` | `/hosts`, `/host` |
| Products | `/explore/products` | `/products`, `/product` |
| Courses | `/explore/courses` | `/courses`, `/course` |
| Memberships | `/explore/memberships` | `/memberships`, `/membership` |
| Retired | `/find`, `/search` → `/explore` | |

- Redirects live in `client/vercel.json`, match the exact path only, and keep the query string
  (`utm_*`, `q`, `category`, `service`, `page`). Host pages such as `/<username>/courses` are untouched.
- Each redirect starts as **302**. Change it to **301** once its page has been live for 2 to 4 weeks
  without an address change. Browsers remember a 301, so a mistake is hard to undo.
- `/find` and `/search` also get an in-app redirect that keeps the query, because links clicked
  inside the app never reach Vercel.

**Reserved names.** Five of the eight words are already reserved on the server. `course`,
`membership` and `memberships` are not, and nobody has taken them. Add those three to
`server/config/reservedNamespaces.js` in stage 1. Do **not** add a word to the client list
(`client/src/config/reservedSegments.js`) before its redirect ships: the edge would stop returning a
real 404 for it and serve an empty page with status 200.

## 5. The page

```
 [ Service, person or city               ] [ Profession      ] (Search)
   Mock interview in Nagpur

 Services   Hosts   Products   Courses          <- only open tabs are shown

 22 services
 Also for "yoga": 2 courses · 1 host            <- only with a typed search

 [card] [card] [card] [card]
 [card] [card] [card] [card]
 Popular picks  · Based on your last search · Free services · ...
```

- **Main box:** label "What are you looking for?", placeholder "Mock interview in Nagpur". The engine
  already reads the city and online/offline from the words.
- **Profession box:** an exact profession name or slug stays a filter. Anything else is added to the
  main search words, so "lawyer" reaches the synonyms.
- **Date box:** removed on desktop and in the mobile sheet.
- **Tabs:** real links with `aria-current="page"`. Switching keeps `q` and `category`, and drops
  `service` and `page`.
- **"Also for" line:** counts of exact matches in other open tabs. Hidden when there are none.
- **"Trending services"** becomes **"Popular picks"**. Bring "Trending" back only when it uses real
  click or booking data.
- Recommendation rows appear on the Services tab only.
- The navbar search icon goes to `/explore`. The navbar's docked search, now keyed to `/find`, is
  keyed to `/explore` and its tabs.
- Loading, error, empty and fallback messages keep today's behaviour. An empty search offers
  "Clear filters".

**Cards**

| Tab | Shows | Opens |
|---|---|---|
| Services | as today | `/<username>/<slug>` |
| Hosts | photo, name, profession, city, number of services, lowest price | `/<username>` |
| Products | cover, title, type, host, price or Free | `/<username>/products/<slug>` |
| Courses | cover, title, host, lesson count, price or Free, crossed-out compare price | `/<username>/courses/<slug>` |
| Memberships | cover, name, host, "from" price of the lowest open tier | `/<username>/membership` |

Reuse `FindServiceCard` and its layout. The UI follows `design-system/BRAND_RULES.md`.

## 6. Search and ranking

`GET /api/explore` gains `type=services|hosts|products|courses|memberships`. Missing means
`services`, so existing callers are unchanged. An unknown type returns 400. No new endpoint.

**Same for every type:** query parsing, synonyms, word matching, field weights and the "partial match"
fallback.

| Type | Order |
|---|---|
| Services | match × quality score, as today |
| Hosts | run the services search, keep each host's first result. A host ranks by their best matching service. |
| Products, Courses | match × small popularity factor, then newest |
| Memberships | match, then newest |

- **Popularity factor:** `1 + min(purchase_count, 10) / 20`, so 1.0 to 1.5. A title match is worth 1.6
  and a description match 1.0, so sales alone never lift a weak match above a title match.
- **City and online/offline** filter Services and Hosts only. On the other tabs those words are
  understood and ignored, because the item is delivered online.
- **Two per host:** when there is no search, profession or service filter, the first 8 places hold at
  most 2 items per host. Skipped items follow in their normal order. If too few hosts exist to fill
  8 places, the remaining places use the normal order. It runs before paging, so nothing repeats or
  disappears between pages. A typed search is always pure best match. Not applied to Hosts or
  Memberships, which already show one card per host.
- **Hosts limit:** a host with no active service does not appear. Today all 8 have one.

**Who and what is listed**
- Host: role `host`, verified, not banned, has a username. Same rule as services today.
- The Hosts tab also requires `profiles.is_indexable`, the rule the sitemap already uses.
- Item: active. Membership: programme and tier both live, and `community_memberships` on.
- **Paid goods:** shown only when the host passes `sellerReadiness` (approved KYC with PAN, valid GSTIN
  where needed), because checkout refuses otherwise. Free items need no KYC. Add a batched version in
  `payoutEligibility.js` that shares the same rule. If the check fails, hide paid items.
- A membership with no joinable tier is hidden.
- KYC and GSTIN details never appear in the response.

**Speed:** one cached catalogue per type (120 seconds), searched in memory as today. Other catalogues
are read for the "Also for" line only when words were typed. If one fails, leave it out of the line;
the main results must still load.

**Logging**
- Recommendation requests send `log=0` and are not written to `search_events`.
- `type` is stored in the existing `filters` JSON.
- `explore_clicks.service_id` points at `services`, so only service cards log clicks for now. Click
  data for other types would need a migration and is out of scope.

## 7. Search engines

- `/explore` and each open tab are indexable, with their own title, description, canonical and
  breadcrumb. Any address with `q`, `category`, `service` or `page`, and any empty tab, is `noindex`.
- When a tab opens, add it to the sitemap (`sitemapService.js`), `client/scripts/prerender.mjs`, both
  `pageDates.json` files and `client/public/llms.txt`.
- Short links never appear in the sitemap.
- The homepage `SearchAction` points to `/explore?q={search_term_string}`.
- Run the `page-seo-gate` skill on each new page before release.

## 8. Stages

Each stage is its own PR into the open release branch.

**Stage 1: merge.** Find design at `/explore`; `/find` and `/search` redirect; the fixes in section 2;
two-per-host rule; three reserved names. Delete `Search.jsx` and the old Explore page. Keep
`components/guest/ServiceCard.jsx`, which the presentation deck still uses.

**Stage 2: Hosts, Products, Courses.** API types, tabs, cards, redirects and search-engine entries.

**Stage 3: Memberships.** Opens when it passes the mark below.

**Opening mark:** at least **6 real items from 3 hosts**, counted by the rules in section 6. Hosts,
Products and Courses pass today. Memberships does not (2 hosts).

A tab, its address, its short links and its sitemap entry ship in the same PR. No "coming soon" tabs
and no feature flags: undoing a tab means reverting its PR.

**Before stage 2 ships, the founder needs to:**
1. Unpublish the ₹1 payment-test course, product and membership tier.
2. Check listings that look like placeholders: one course title, and one product published twice.
   Courses has only 7 items, so losing two would drop it below the mark.
3. Decide which of the 8 hosts should be public. Four have no products or courses, and some look like
   team or second accounts. Setting `is_indexable` to false hides one from the Hosts tab.

## 9. Tests

**Server**
- No `type` gives the same response as today; an unknown type gives 400.
- Two-per-host: correct first 8, nothing lost or repeated across pages, off when searching.
- Hosts: one entry per host, in order of best service.
- Paid item hidden when the seller is not ready or the check fails; free item still shown.
- City words do not empty the Courses tab.
- `log=0` writes nothing.
- A failed secondary catalogue does not break the main results.

**Client**
- An unknown profession becomes search words; a known one stays a filter.
- Switching tabs keeps `q` and `category`.
- `/find?q=x&utm_source=y` and `/search?q=x` arrive at `/explore` with the query intact.
- One sync test: every open tab has a route, redirects, a sitemap entry and a prerender entry.
- Existing Find tests move to Explore.

**By hand:** phone and desktop, keyboard only, and each short link with a `utm_source` tag.

## 10. How we'll know it worked

Compare 30 days after stage 1 with the 30 days before: typed searches (48) and card clicks (18).
Do not compare total loads, because the old figure includes automatic requests.

## 11. Decisions to confirm

| Decision | Source |
|---|---|
| Pages under `/explore`, short links, eight protected words | Founder's route design |
| Redirects start temporary, then become permanent | Proposed. Differs from the route design, which made them permanent at once. |
| Hosts, Products and Courses open together in stage 2 | Proposed |
| Opening mark of 6 items from 3 hosts | Proposed |
| Paid goods hidden until the host can sell | Proposed |
| Two per host in the first 8 when browsing | Proposed |
