# Search console: control, measure and weight search from super admin

**Status:** APPROVED by the founder, 2026-12-16. Step 1 is merged. Step 2 is built on `feat/search-ranker`, switched off. Steps 3 and 4 are not started.
**Date:** 2026-12-16
**Builds on:** [Explore hub spec](2026-12-16-explore-hub-design.md) (PR #727) and the research report
[Search ranking for Meeticulous](https://claude.ai/artifact/S4473pPncqEGbX4CjGkkyg)

## 1. What was asked for

A section in super admin, with its own set of addresses, to ban, unban and pin listings, see their
scores, and track impressions and clicks. Every listing gets a weighted score, and the score decides its
rank, the way Google weighs links, titles, descriptions, social links, clicks, images and reputation.

**Done when** an admin can answer these without a developer:
1. Why is this listing above that one?
2. What do guests search for and not find?
3. How do I take this listing out of search now, or put that one first?
4. Is search getting better or worse this month?

## 2. What exists today

| Thing | State |
|---|---|
| `/admin/explore` page and its 18 API routes | **Dead.** Its tables (`explore_featured_slots`, `explore_boosts`, `explore_collections`, `explore_verified_badges`, `explore_sponsored_keywords`) were never created on the live database. The menu item is already hidden. |
| `service_scores` | Live, services only. Parts are stored in `score_components`. |
| `search_events` | Live. Stores the query and the listings returned with their rank. |
| `explore_clicks` | Live, services only. None of its 27 rows is linked to a search. |
| `analytics_events` | Live. Records which outside site a visitor came from (`referrer_host`). |
| `admin_audit_logs` | Live. Records who changed what. Reused here. |

The console replaces `/admin/explore`. Its page, routes and controller code are deleted in step 1.

## 3. Pages

All under `/admin/search`, next to the rest of super admin.

| Address | What it does |
|---|---|
| `/admin/search` | Overview: searches, searches with no result, click rate, top queries, biggest movers. 7, 30 or 90 days. |
| `/admin/search/listings` | Every listing with score, impressions, clicks, click rate, average position and state (normal, pinned, hidden). Sort and filter. Hide or pin from the row. |
| `/admin/search/listings/:type/:id` | One listing: each signal with its points, what is missing, the queries it shows for, and its history of changes. |
| `/admin/search/queries` | What guests typed: count, results, clicks, and a "no result" filter. |
| `/admin/search/try` | Type any search and see the live order with every score explained. Can compare the current weights with a draft. |
| `/admin/search/pins` | All pins, with start and end dates. |
| `/admin/search/hidden` | Everything hidden from search, who hid it, why, and an "Unhide" button. |
| `/admin/search/weights` | The weights, their past versions, and a draft editor. |

**Permissions:** new `search.view` (read) and `search.manage` (hide, pin). Changing weights is for super
admin only. Every change is written to `admin_audit_logs`.

## 4. Hide and pin

**Hide ("ban from search")**
- Works on a listing, or on a host and everything they sell. It needs a reason.
- The listing leaves search, suggestions and Popular picks. Its own page still works, so a payment-test
  item stays usable by direct link.
- It is not an account ban. Banning a host stays in `/admin/users`, and a banned host is never in search.
- Takes effect within 2 minutes, when the search cache refreshes. The admin page clears our server's
  cache at once; copies held at the network edge last up to 2 minutes more.

**Pin**
- Puts a listing at position 1, 2 or 3, either for one search ("resume") or for browsing with no search.
- At most 3 per search. Every pin has an end date, 30 days by default, so old pins do not pile up.
- A pin never overrides a filter the guest chose, and never shows a hidden, inactive or unverified listing.
- If a host ever pays for a position, it must carry a "Sponsored" label. This plan has no paid pins.

## 5. How each listing is scored

The order stays `relevance (75) + trust (25) × relevance`, from the report. Relevance decides whether a
listing belongs in the results. Trust orders the ones that do. Below is every signal asked for, and where
it goes.

| Asked for | What we use | Where it counts | Data today |
|---|---|---|---|
| Title | Words in the listing title | Relevance, weight 1.00 | All listings |
| Description | Short and long description | Relevance, weight 0.45 and 0.25 | All have a short one |
| Meta title and description | Extra words to match | Relevance, weight 0.45 | **0 of 37 filled in** |
| Google's backlinks | Outside websites that sent us real visitors | Trust, 1 point | Some, in `analytics_events` |
| Social links | A linked profile, and a verified LinkedIn or business email | Trust, inside host profile | 4 of 8 hosts |
| Thumbnail | A cover image is set | Trust, inside listing quality | 7 of 37 services |
| Value of the provider | Reviews, sales, few cancellations, complete profile | Trust | Sales yes, no visible guest reviews yet |
| Clicks | Clicks compared with what that position normally gets | Trust, 2 points, **off at first** | 27 clicks, unlinked |

**Trust, 25 points.** This replaces the report's trust table. All numbers are starting guesses.

| Signal | Points | How it is worked out |
|---|---|---|
| Guest reviews | 6 | Average pulled toward 4.2 until there are enough reviews |
| Completed sales | 4 | Grows slowly, full at 20 sales |
| Listing quality | 4 | 1 each: cover image, description of 150+ characters, clear title, category |
| Reliability | 3 | Falls as the cancellation rate rises |
| Host profile | 3 | 1 each: photo and bio, a verified LinkedIn or business email, a social link |
| Clicks | 2 | Neutral for everyone until switched on |
| Outside visits | 1 | Number of different outside sites in 90 days, full at 5 |
| Bookable soon | 1 | Open days in the week. Courses and downloads get the full point. |
| New listing | 1 | Full for the first 30 days, half after that |

**Why these limits**
- **Clicks start off.** With 27 clicks, they would reward whatever already ranks first. Turn them on after
  about 1,000 linked clicks. Clicks by the host, by admins and by bots never count.
- **Backlinks are small.** We cannot see who links to us, only who sends visitors. A host can also create
  such visits, so this stays at 1 point.
- **A social link is worth less than a verified one.** Anyone can paste a link.
- **Price, plan and payment never add points.** A Pro host does not rank higher for being Pro.
- **No signal guesses.** Missing evidence gives a neutral value where the host could not have it yet
  (reviews, clicks). It gives zero where the host can fix it (cover image, social link).

### As built (step 2, 2026-12-16)

- **Files:** `server/lib/exploreRank.js` (relevance), `server/lib/exploreTrust.js` (trust), `explore_trust_inputs()` (v3.262, facts only).
- **Switch:** feature flag `explore_ranker_v2`, off by default and off if it cannot be read.
- **Relevance, 75 points:** words 63, phrase in the title 12. The report's 8 points for "right type" went to words, because
  every type now has its own page. Field weights: title 1, host name 0.9, category 0.8, description 0.3 (short and long
  are searched as one text).
- **Sales count different buyers.** A buyer whose orders were all free counts for a quarter.
- **Only cancellations made by the host cost points.** A cancellation with nobody recorded does not.
- **Meta title and description are not searched yet.** No active service had one.
- **Filters typed as words** ("free", "under 500") are read by `exploreResolve.js`, before ranking.

### Changing weights
1. Edit a draft in `/admin/search/weights`. The points must still add up to 100.
2. The page runs the draft on the saved test searches and on last month's real ones, and shows what moves.
3. If the test score drops by more than 0.02, publishing is blocked, with an override that needs a reason.
4. Publishing creates a new version. "Go back" restores any earlier one.

## 6. Tracking

- The browser makes a search ID for each results view. The server cannot, because search responses are
  shared from a cache for 120 seconds.
- **Impression:** a card at least half visible for one second. The page sends one message per view with the
  cards seen, not one per card.
- **Click:** sent with the search ID, type, listing and position.
- **Purchase:** the search ID is kept for the visit and saved with the booking or order. This shows which
  searches lead to sales.
- Admins, bots and a host's views of their own listings are left out.
- No names, emails or IP addresses are stored with search data. Rows are deleted after 12 months, and
  daily totals are kept.

### As built (step 3, 2026-12-17)

- One table, `search_views` (v3.264), holds each view with its seen and opened cards. It replaces the `search_id` columns and
  the `search_daily` table below: at today's traffic the totals are worked out on request. Add daily totals past about 5,000 views a day.
- Only the results pages are tracked. The rows on the Explore start page are not, and purchases are not linked yet.
- Email addresses and long numbers typed into the search box are replaced before storing.
- A signed-in host's own listings, admins and bots are left out. A host browsing signed out still counts.
- The old `search_events` and `explore_clicks` logging still runs, and the console does not use it.

## 7. Database

One migration per step, recorded in `docs/database-schema.md`. All tables are service-role only.

| Table | Holds |
|---|---|
| `search_hidden` (new) | item type, item ID, reason, who, when |
| `search_pins` (new) | query (empty for browsing), item type and ID, position, start, end, who |
| `search_weights` (new) | version, weights as JSON, note, who, active yes or no |
| `search_daily` (new) | day, item type and ID, impressions, clicks, sum of positions |
| `search_events` (add columns) | `search_id` |
| `explore_clicks` (add columns) | `search_id`, `item_type`, `item_id` |

The list of hidden items and pins is loaded with the search catalogue, so a search costs no extra
database read.

## 8. Order of work

Each step is its own PR into the open release branch, and useful without the next one.

| Step | Delivers | Needs |
|---|---|---|
| 0. Server for Explore stage 1, and the review-score fix | `feat/explore-search-api` | Built, in review |
| 1. Listings, hide, pins, try a search | Sections 3 and 4, with today's scores. Deletes the dead Explore admin. | Step 0 |
| 2. New ranker | The 75/25 score behind a flag, with every signal shown in the console. | Step 1, so old and new can be compared |
| 3. Tracking | Impressions, linked clicks, queries page and overview. | The new Explore pages from PR #727 |
| 4. Weights editor | Drafts, test run, versions, undo. | Step 2 |

Step 1 comes first because it is the quickest way to take a listing out of search, and it makes every
later change visible.

## 9. Where this and the Explore hub spec differ

| Topic | Explore hub spec | This plan |
|---|---|---|
| One list or pages | A page per type | Same. The report's single mixed list is dropped. Its scoring also serves "which page fits best". |
| Quality formula | Unchanged in stage 1 | Unchanged until step 2, then replaced behind a flag |
| Database changes | None in stage 1 | Come only with this console, in separate PRs |
| Two per host | First 8, browsing only | Same |

## 10. Tests

- A hidden listing is missing from search, suggestions, Popular picks and the rate-limited response.
- A pin shows only for its search, only between its dates, and never against a filter.
- The points shown for a listing add up to the score used to rank it.
- A host cannot raise their own score by clicking or viewing their listing.
- A weights draft changes nothing for guests until it is published, and undo restores the exact order.
- Every hide, pin and weight change is in the audit log. Admins without the permission get 403.

## 11. Decisions for the founder

1. **Hide or ban?** This plan hides from search only, and leaves account bans where they are.
2. **Pins:** free editorial picks only, or also paid positions later? Paid ones need a "Sponsored" label.
3. **Outside visits at 1 point and clicks at 2 points, off at first.** Both are deliberately small.
4. **Who gets `search.manage`?** Proposed: super admin and operations staff.
