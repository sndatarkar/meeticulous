# Explore hub: one search box, the right page, its own filters

**Status:** APPROVED by the founder, 2026-12-16. Stage 1 plan: `docs/superpowers/plans/2026-12-16-explore-hub-stage-1.md`
**Date:** 2026-12-16
**Base read:** `release/2026-12` at `8673bb31`
**Mockup:** https://claude.ai/artifact/D2SDRRqaV9fbJZ2m7NuGTJ (private to the founder, sample listings)

## 1. Intent

A guest should have one place to find someone to book, or something to learn from or download.
Today there are three pages (`/explore`, `/find`, `/search`), and nowhere to browse courses, products,
memberships or hosts across the platform.

The founder's idea: **start like Google, continue like Airbnb.** One simple box first. After searching,
the guest lands on the page that fits, with filters on top. On scroll the bar docks into the top bar,
as Find does now.

**Goals**
- One entry page at `/explore` with Find's design and a single search box.
- A search goes straight to the best-fitting page.
- Guests can switch between pages without retyping, and each page has only filters that make sense there.
- Short links to market each page.

**Non-goals**
- Changing the service quality formula (`compute_service_score`).
- Any database schema change.
- AI search, paid placement, date or availability search, rating filters (no service has a review yet).

**This has failed if** a guest lands on the wrong page with no obvious way across, opens a page that
looks abandoned, opens an item they cannot buy, or hits a dead old link.

## 2. What exists today

| Page | Behaviour |
|---|---|
| `/explore` | Calls `GET /api/explore`. Old design, one search box. In the sitemap, prerender list, emails and most site links. |
| `/find` | Calls the **same** `GET /api/explore`. New design, three fields, docking bar, recommendation rows. Not in the sitemap. |
| `/search` | No search of its own. Sends the text to `/explore?q=`. Its "AI Mode" does nothing. Reached from the navbar icon. |

There is one ranking engine already: `server/lib/exploreSearch.js` (words, synonyms, city,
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

## 3. Approaches

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Start page, then straight to the best-fitting page | Fewest steps. Can guess wrong, so every tab shows its match count. |
| B | Start page, then an "All" page grouped by type | Never guesses, but adds a step before filters. Proposed, then dropped by the founder. |
| C | One mixed list of everything | Service scores come from bookings and calendars. Courses and products have neither, so a mixed order would be arbitrary. |

**Address:** `/explore`, not `/find`. Google, our emails and most site links already use it.

## 4. Addresses

| Page | Address | Short links |
|---|---|---|
| Start | `/explore` | |
| Services | `/explore/services` | none (`/services` is the professions directory) |
| Hosts | `/explore/hosts` | `/hosts`, `/host` |
| Products | `/explore/products` | `/products`, `/product` |
| Courses | `/explore/courses` | `/courses`, `/course` |
| Memberships | `/explore/memberships` | `/memberships`, `/membership` |
| Retired | `/find`, `/search` → `/explore` | |

This changes the founder's earlier route design in one place: Services moves from `/explore` to
`/explore/services`, because `/explore` is now the start page.

**Filters live in the address**, so any view can be shared or reloaded:
`q`, `category` (profession), `city`, `mode` (`online` or `offline`), `kind` (product type),
`price` (`free`, `under-1000`, `1000-plus`), `page`. `category` and `service` keep their current names.

**Old `/explore` links keep working**
- `/explore?category=…&service=…` (used by the professions directory) → `/explore/services` with the same query.
- `/explore?q=…` (used by `/solutions` and the old search page) → the best-fitting page (section 6).
- These happen in the app, replacing the history entry so Back does not bounce.

**Short links and retired pages**
- Redirects live in `client/vercel.json`, match the exact path only, and keep the query string
  (`utm_*`, `q`, filters). Host pages such as `/<username>/courses` are untouched.
- Each starts as **302**. Change it to **301** once its page has been live for 2 to 4 weeks without an
  address change. Browsers remember a 301, so a mistake is hard to undo.
- `/find` and `/search` also get an in-app redirect that keeps the query, because links clicked inside
  the app never reach Vercel. `/find` with filters goes to `/explore/services`.

**Reserved names.** Five of the eight short-link words are already reserved on the server. `course`,
`membership` and `memberships` are not, and nobody has taken them. Add those three to
`server/config/reservedNamespaces.js` in stage 1. Do **not** add a word to the client list
(`client/src/config/reservedSegments.js`) before its redirect ships: the edge would stop returning a
real 404 for it and serve an empty page with status 200.

## 5. The pages

### 5.1 Start page, `/explore`

```
                 Meeticulous
   Book 1:1 services with coaches, therapists...
 [ Try "yoga in Nagpur" or "resume template"    (Search) ]
      Services   Hosts   Courses   Products

 Popular picks          [card] [card] [card] [card]  See all
 Hosts to meet          ...
 Courses to start with  ...
 Ready to download      ...
```

- Find's hero (wordmark, line, spacing) with **one** search box instead of three fields.
- Buttons under the box open each page directly. Only open pages are shown.
- Rows below: 8 popular services, then 4 each for the other open pages. "Based on your last search" and
  "Based on your last booked service" stay, as on Find today.
- "Trending services" becomes **"Popular picks"**. Bring "Trending" back only when it uses real click or
  booking data.
- An empty search does nothing. A single letter shows the current "at least 2 characters" message.

### 5.2 Suggestions while typing

- Appear after 2 characters and a 250 ms pause: first "Search '…'", then up to 1 host, 2 services,
  1 course and 1 product.
- Picking an item opens **that exact page**. Enter or the first row runs the search.
- Arrow keys move, Enter picks, Escape closes. If suggestions fail or are slow, search still works.

### 5.3 Results page, `/explore/<type>`

```
 [ Search: yoga | Profession | City: Nagpur | Where | Price  (Search) ]
 Services 2    Hosts 1    Courses 1    Products 1
 Services for "yoga"                      Clear search and filters
 2 services found in Nagpur
 [card] [card]
 More services to explore
 [card] [card] [card] [card]
```

| Page | Filters |
|---|---|
| Services | Profession, City, Where (online or in person), Price |
| Hosts | Profession, City, Where |
| Courses | Profession, Price |
| Products | Profession, Type, Price |
| Memberships (later) | Profession, Price |

- A filter applies as soon as it is chosen. All are native selects, so phones show their own picker.
- **Profession** lists only professions that have listings. "Lawyer" typed in the box still works through synonyms.
- **City** lists the cities of listed hosts. **Type** lists the product types in use.
- **Price** bands apply to rupee prices. Items in another currency show under "Any price" only. Free is free in any currency.
- A city or "online / in person" typed in the box moves into its filter: "yoga in Nagpur" becomes
  search "yoga", City "Nagpur". On a page without that filter it is remembered and ignored.
- **Tabs** are real links with `aria-current="page"` and the number of matches.
- **Switching tabs** keeps the search words, profession and city. Where, Price and Type are kept only
  if the new page has that filter. City is remembered for the visit even while on Courses or Products.
- **No results:** say so, and offer buttons to the tabs that do have matches.
- **"More … to explore"** shows up to 8 other items below a search or filter, so a short list never
  looks empty. It is clearly a separate section.
- Sorting controls are left out: with 22 services there is little to sort.

### 5.4 Docking bar

- When the search bar scrolls out of view, a compact version appears in the top bar with a short
  summary ("yoga | Profession | Nagpur"). On the start page it reads "What are you looking for?".
- Clicking it opens the full bar with all filters under the top bar and dims the page. Escape, clicking
  outside or scrolling back to the top closes it, and focus returns to the compact bar.
- Reuse Find's existing docking code and animation. The navbar behaviour now keyed to `/find` is keyed
  to `/explore` and everything under it.
- On phones the filters stack in two columns, and the compact bar opens Find's existing full-screen
  sheet with the new filters.
- Motion is off when the device asks for reduced motion.

### 5.5 Cards

| Page | Shows | Opens |
|---|---|---|
| Services | as today | `/<username>/<slug>` |
| Hosts | photo, name, profession, city, number of services, lowest price | `/<username>` |
| Products | cover, title, type, host, price or Free | `/<username>/products/<slug>` |
| Courses | cover, title, host, lesson count, price or Free, crossed-out compare price | `/<username>/courses/<slug>` |
| Memberships | cover, name, host, "from" price of the lowest open tier | `/<username>/membership` |

Reuse `FindServiceCard` and its layout. The UI follows `design-system/BRAND_RULES.md`.

## 6. Search

### 6.1 Choosing the page

For a search from the start page, or any `/explore?q=…` link, the first rule that fits wins. Only open
pages with at least one match are considered.

1. **A type word:** "course" or "class" → Courses. "template", "PDF", "ebook" or "guide" → Products.
   "host" → Hosts. "membership" → Memberships.
2. **A host's name:** every search word starts a word in one host's name → Hosts.
3. **The strongest match:** best average word match, where a title counts 3, profession or host name 2,
   description 1. Quality scores play no part here.
4. **A tie, or no match anywhere** → Services.

| Search | Opens |
|---|---|
| yoga in Nagpur | Services, City set to Nagpur |
| resume template | Products |
| react course | Courses |
| a host's first name | Hosts |
| lawyer | Services |

A search from a results page **stays on that page** if it has matches, unless the guest typed a type word.

Type words are ignored when matching on other pages, so "react course" still finds React services. On
Products they also match the product's type.

### 6.2 API

`GET /api/explore` gains:
- `type=services|hosts|products|courses|memberships|auto`. Missing means `services`, so existing callers
  are unchanged. `auto` applies section 6.1. Unknown values return 400.
- `city`, `mode`, `kind`, `price` filters. Invalid values return 400.
- In the response: `type` (the page chosen), `meta.counts` (matches per type, for the tabs) and
  `filters.parsed.rest` (the words left after removing city and mode).

`GET /api/explore/suggest?q=` is new, and returns at most 5 items. It has its own limit of 60 requests a
minute per IP, because typing would use up the 30 a minute allowed for searches. Over the limit it
returns an empty list. It is never written to `search_events`.

The client holds the list of open pages. The server leaves closed types out of `auto`, counts and
suggestions through one shared constant on its side; a test keeps the two lists equal.

### 6.3 Ranking

Query parsing, synonyms, word matching and field weights are the same for every type. Today's fallback
messages ("No exact match, showing the closest") stay.

| Type | Order |
|---|---|
| Services | match × quality score, as today |
| Hosts | run the services search, keep each host's first result. A host ranks by their best matching service. |
| Products, Courses | match × small popularity factor, then newest |
| Memberships | match, then newest |

- **Popularity factor:** `1 + min(purchase_count, 10) / 20`, so 1.0 to 1.5. A title match is worth 1.6
  and a description match 1.0, so sales alone never lift a weak match above a title match.
- **Two per host:** with no search or filter, the first 8 places on Services, Products and Courses (and
  in Popular picks) hold at most 2 items per host. Skipped items follow in their normal order. If too few
  hosts exist to fill 8 places, the rest use the normal order. It runs before paging, so nothing repeats
  or disappears between pages. A typed search is always pure best match.
- **Hosts limit:** a host with no active service does not appear. Today all 8 have one.

### 6.4 Who and what is listed

- Host: role `host`, verified, not banned, has a username. Same rule as services today.
- Hosts page and host suggestions also require `profiles.is_indexable`, the rule the sitemap already uses.
- Item: active. Membership: programme and tier both live, and `community_memberships` on.
- **Paid goods:** shown only when the host passes `sellerReadiness` (approved KYC with PAN, valid GSTIN
  where needed), because checkout refuses otherwise. Free items need no KYC. Add a batched version in
  `payoutEligibility.js` that shares the same rule. If the check fails, hide paid items.
- A membership with no joinable tier is hidden.
- KYC and GSTIN details never appear in the response.

### 6.5 Speed and logging

- One cached catalogue per type (120 seconds), searched in memory as today. If another type's catalogue
  fails, leave its count out. The main results must still load.
- Recommendation and start-page requests send `log=0` and are not written to `search_events`.
- The chosen `type` is stored in the existing `filters` JSON.
- `explore_clicks.service_id` points at `services`, so only service cards log clicks for now. Click data
  for other types would need a migration and is out of scope.

## 7. Search engines

- `/explore` and each open page are indexable, with their own title, description, canonical and
  breadcrumb. Any address with a search, filter or `page`, and any empty page, is `noindex`.
- `/explore` is about discovering everything; `/explore/services` is about booking 1:1 sessions. Their
  titles and text must differ so they do not compete.
- When a page opens, add it to the sitemap (`sitemapService.js`), `client/scripts/prerender.mjs`, both
  `pageDates.json` files and `client/public/llms.txt`.
- Short links never appear in the sitemap.
- The homepage `SearchAction` points to `/explore?q={search_term_string}`.
- Run the `page-seo-gate` skill on each new page before release.

## 8. Stages

Each stage is its own PR into the open release branch.

**Stage 1: start page and Services.** `/explore` start page, `/explore/services` with filters and docking,
suggestions (hosts and services), old links and redirects for `/find` and `/search`, the fixes in section 2,
the two-per-host rule and the three reserved names. No tabs yet, because only one page is open. Delete
`Search.jsx` and the old Explore page. Keep `components/guest/ServiceCard.jsx`, which the presentation
deck still uses. The navbar search icon goes to `/explore`.

**Stage 2: Hosts, Products, Courses.** Tabs with counts, choosing the page, the three pages with filters
and cards, short links and search-engine entries.

**Stage 3: Memberships.** Opens when it passes the mark below.

In stage 1, host suggestions open the host's profile directly.

**Opening mark:** at least **6 real items from 3 hosts**, counted by the rules in section 6.4. Hosts,
Products and Courses pass today. Memberships does not (2 hosts).

A page, its tab, short links and sitemap entry ship in the same PR. No "coming soon" tabs and no feature
flags: undoing a page means reverting its PR.

**Stage 2 update, 2026-12-16:** the founder opened Hosts with all 8 hosts, knowing that four look like team or second
accounts and that hiding them would leave 4, below the mark. Any host can be hidden in the search console.

**Before stage 2 ships, the founder needs to:**
1. Unpublish the ₹1 payment-test course, product and membership tier.
2. Check listings that look like placeholders: one course title, and one product published twice.
   Courses has only 7 items, so losing two would drop it below the mark.
3. Decide which of the 8 hosts should be public. Four have no products or courses, and some look like
   team or second accounts. Setting `is_indexable` to false hides one from the Hosts page.

## 9. Tests

**Server**
- No `type` gives the same response as today; unknown `type` or filter values give 400.
- `auto`: every row of the table in 6.1, a tie, no match, and a named type with no matches.
- Each filter alone and combined; counts equal the totals of each page.
- City and mode words are moved out of the search words, and do not empty Courses or Products.
- Two-per-host: correct first 8, nothing lost or repeated across pages, off when searching or filtering.
- Hosts: one entry per host, in order of best service.
- Paid item hidden when the seller is not ready or the check fails; free item still shown.
- Suggestions: at most 5, nothing hidden leaks in, over the limit returns an empty list, nothing is logged.
- `log=0` writes nothing. A failed secondary catalogue does not break the main results.

**Client**
- A search from the start page lands on the returned page, with city and mode in their filters.
- Switching tabs keeps and drops the right filters; City returns after visiting Courses.
- A search on a results page stays there when it has matches.
- `/find?q=x&utm_source=y`, `/search?q=x` and `/explore?category=a&service=b` arrive with the query intact,
  and Back works.
- Docking: appears, opens, closes with Escape, returns focus.
- Server and client lists of open pages match, and every open page has a route, sitemap entry and prerender
  entry. Every page with short links has its redirects.
- Existing Find tests move to Explore.

**By hand:** phone and desktop, keyboard only, and each short link with a `utm_source` tag.

## 10. How we'll know it worked

Compare 30 days after stage 1 with the 30 days before: typed searches (48) and card clicks (18).
Do not compare total loads, because the old figure includes automatic requests. After stage 2, also watch
how often guests switch tabs straight after a search. Often means the page choice is wrong.

## 11. Decisions

| Decision | Source |
|---|---|
| Find's design, one box on the start page, straight to the fitting page, filters on top, docking bar | Founder, 2026-12-16 |
| Pages under `/explore`, short links, eight protected words | Founder's route design |
| `/explore/services` and the start page at `/explore` | Shown in the approved mockup |
| Page-choosing rules, filters per page, what is kept when switching | Shown in the approved mockup |
| A named type with no matches falls through to the next rule | Proposed. The mockup opens the empty page instead. |
| Redirects start temporary, then become permanent | Proposed. Differs from the route design. |
| Stage order, and the opening mark of 6 items from 3 hosts | Proposed |
| Paid goods hidden until the host can sell | Proposed |
| Two per host in the first 8 when browsing | Proposed |
| On scroll the search bar itself moves into the top bar with its filters, and all filters share one animated menu; phones get chips in a sheet (replaces native selects and 5.4) | Founder, 2026-12-16 |
| On card hover the arrow opens into the action. Under the name: the host's profession only | Founder, 2026-12-16 |
| Button words are fixed per card type, free or paid: Schedule It, Get It, Subscribe It (stage 3), Learn It, Visit It. The rule is in `design-system/BRAND_RULES.md` | Founder, 2026-12-17 |
| Host card: cover, photo, standard verified tick by the name, and four counts (services, courses, products, memberships), zeros included. No price, bookings, next slot or linked-account badges | Founder, 2026-12-17 |
| The page switcher is one continuous ee thread; the current page's loop keeps its colour | Founder, 2026-12-17 |
| The start page's first screen is as bare as Google's homepage: a headline, the box, two buttons, space. Nothing is added there; lists start below the fold | Founder, 2026-12-17 |
| One thick line draws what the headline says, left and right of the box (under the buttons on phones), and follows typed words. It and the headline's ee share one accent per scene; the other words are ink and the page stays white | Founder, 2026-12-17 |
| Headline: "Find someone / something Meeticulous" + a changing line. Someone = a person, something = a course or download. No italics | Founder, 2026-12-17 |
| Search It (right) searches. Surprise Me (left) is the same search in plain order, without team picks or future ads (`plain=1`); with an empty box it opens `/moments`. The page does not mention the difference | Founder, 2026-12-17 |
| In the top bar, an open search list or filter menu dims the page behind it; the top bar stays bright and a click outside only closes it | Founder, 2026-12-17 |
| Links to the four lists sit in the top bar on the start page (in the menu on phones) and step aside when the search bar arrives | Founder, 2026-12-17 |
| Start page bar: words only, also in the top bar, where just its size changes. The bar stays over the footer | Founder, 2026-12-17 |
| On every Explore page the corner ee goes to `/explore`, not the website's homepage | Founder, 2026-12-17 |
| Profession, City and Price are searchable selects showing five options | Founder, 2026-12-17 |
| Typed price, profession and product type become filters, like city already does | Founder, 2026-12-16 |
| A price search never opens Hosts, which has no price filter | Follows from the above |
| Hosts opens in stage 2 with all 8 hosts | Founder, 2026-12-16 |
| Tab counts show real matches only; a fallback counts 0 | Stage 2 plan |
| A tie goes to Services only when it is one of the tied pages, else to the first tied tab | Stage 2 plan |
| A type word needs an exact match on its page | Stage 2 plan |
| City stays in the address on Courses and Products, with no effect there | Stage 2 plan |
