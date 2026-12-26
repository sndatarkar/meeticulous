# Tracking plan

The contract between the product and whoever analyses it. A data engineer or data
scientist joining later should be able to read this page, open PostHog + Postgres,
and trust what they see. Change an event → change this page in the same PR.

## Sources of truth

| Question | Source | Why |
|---|---|---|
| Money, bookings, subscriptions, users, hosts | **Postgres** (Supabase) | Authoritative rows. Never rebuild these from events. |
| What people *did* in the product | **PostHog** events | Behaviour has no row anywhere else. |
| Why they got stuck | **PostHog session replay** (logged-in app) + **Clarity** (public site) | Qualitative. |
| Which ad / channel brought them | **GA4** + **Meta** (pixel + Conversions API) | Attribution + ad optimisation only. |

Join key everywhere: **`profiles.id`** = PostHog `distinct_id` = GA4 `user_id` =
Meta `external_id` (hashed) = Clarity custom id. Anonymous visitors are merged into
the person on login (`identify` in `client/src/context/AuthContext.jsx`).

## Where events come from

| Layer | File | Fires |
|---|---|---|
| Server | `server/utils/trackServer.js` | Money + acquisition (`booking_paid`, `subscription_purchased`, `user_registered`, `host_first_booking`, …). Fans to PostHog, GA4 MP, Meta CAPI. **Owns** these in PostHog. |
| API interceptor | `client/src/services/analytics/apiActions.js` | Every logged-in **write**: a named event for funnel actions, `app_action` for the rest, `app_action_failed` on 4xx/5xx. Redesign-proof: keyed to API routes, not buttons. |
| Page components | `analytics.track(EVENTS.X)` | Intent that never reaches the API (views, CTA clicks, shares). |
| Router | `AnalyticsBridge.jsx` | `$pageview` + `page_viewed` on every route. GA4 gets one event per page, `page_view`; it is not sent `page_viewed`. |

Event names live in **one file**: `client/src/services/analytics/events.js`
(snake_case, `object_action`). Unknown names warn in dev.

## Person properties (set on identify, refreshed when they change)

`email, name, role, is_host, mode (hosting|traveling), plan, billing_cadence,
subscription_status, has_payment_mandate, gifted_plan, username, profession,
kyc_verified, whatsapp_verified, linkedin_verified, calendar_connected,
calendar_skipped, signed_up_at`, plus first touch: `first_utm_source/medium/campaign/content, first_click_id (fbclid|gclid), first_referrer_host, first_landing_path` — see `services/analytics/person.js`.

Meta click id: landing with `?fbclid=` sets a first-party `_fbc` cookie (`utils/attribution.js`) only once Marketing is allowed; it is removed when Marketing is refused.

Guests with no account get an opaque id (`g_…`, a keyed hash made in `server/utils/posthog.js`). An email is never used as an id.

Deliberately **not** person properties: booking counts, revenue, service counts.
Compute those in the warehouse from Postgres — exact, not a client snapshot.

## Free tools in articles and on /templates

| Event | Trigger | Props |
|---|---|---|
| `template_copied` | A ready-made message was copied (`MessageCard`) | `path`, `title` |
| `rate_calculator_used` | First change in the pricing-guide calculator, once per visit to the page | `preset`; never the figures typed |

## Logged-in product events (API interceptor)

All carry `{ route, method }`; `route` is a template (`/services/:id/toggle`).

| Event | Trigger | Extra props |
|---|---|---|
| `catalog_item_created/updated/deleted` | service / product / course write | `kind` |
| `catalog_item_toggled`, `catalog_item_duplicated`, `catalog_reordered` | | |
| `ai_listing_generated` | AI listing writer used | |
| `availability_saved` | schedule saved | |
| `profile_updated`, `username_changed` | | |
| `kyc_submitted` | | |
| `booking_managed` | host/guest cancels, completes, reschedules, no-shows | `action` |
| `coupon_created`, `testimonial_added` | | |
| `membership_tier_created`, `membership_published` | | |
| `payout_requested`, `client_note_added` | | |
| `support_thread_opened`, `feature_interest_shown` | | |
| `host_mode_enabled` | guest became a host | |
| `subscription_cancel_requested` | intent (server emits the actual cancel) | |
| `app_action` | any other logged-in write | |
| `app_action_failed` | write returned 4xx/5xx (not 401) | `status`, `intended` |

Never tracked: `/admin*`, auth + OTP, payment verification, request/response bodies.

## Core funnels (build these first)

1. **Host activation**: `user_registered` → `catalog_item_created` → `availability_saved`
   → `profile_link_shared` → `host_first_booking`.
2. **Pro conversion**: `upgrade_prompt_viewed` → `upgrade_cta_clicked` → `upgrade_started` → `subscription_purchased`
   (break down by `trigger` and device; `placement` on the click says card or pinned bar).
3. **Guest booking**: `service_viewed` → `booking_started` → `booking_slot_picked`
   → `checkout_started` → `booking_paid`.
4. **Friction**: `app_action_failed` by `route` × `status`, weekly.

## Team traffic

Visits by our own team are marked, so they do not mix with real visitors. The mark is on the
browser (`mt_team` = `1` in localStorage), not the IP address, because mobile addresses change.
It is a plain on/off note with no id, so it needs no consent.
Code: `services/analytics/team.js`.

A browser gets marked when:

- a staff member is signed in and opens any admin page (`/super-dashboard` or `/admin/...`). Opening the `/backstage` login page, or being refused, does not mark it.
- someone opens `https://meeticulous.com/?mt_team=1`. Use this for testers. Do it once in each browser and on each phone.

`https://meeticulous.com/?mt_team=0` removes the mark. Signing out does not. A staff browser is marked again the next time it opens an admin page. Do not share a link that has `mt_team=1` in it: it marks whoever opens it.

What the mark does:

| Tool | Marked browser |
|---|---|
| GA4 | Events are still sent, with `traffic_type: internal`. GA4 does the filtering. |
| Our own counter (numbers hosts see) | Gets no events. |
| PostHog, Meta Pixel, Clarity, GTM | No change. |

GA4 events sent by our server (sales, sign-ups) do not carry the mark.

GA4 steps (founder, one time):

1. Open Admin > Data collection and modification > Data filters.
2. Open "Internal Traffic". If it is missing, create an Internal traffic filter: Exclude, `traffic_type` value `internal`. Keep it in **Testing**.
3. For one week, check the "Test data filter name" dimension in reports. It should show our own visits and nobody else's. New settings can take 24 to 36 hours to show.
4. If it looks right, set the filter to **Active**. An active filter drops the data for good: it cannot be brought back, and old data is not changed.

## Session replay

PostHog, logged-in app only (`/dashboard`, `/user`, `/vendor-register`), Analytics
consent required, 50% of sessions (`REPLAY_SAMPLE` in `services/analytics/index.js`),
all inputs masked. Add `data-ph-mask` to any element that *displays* PII (PAN, bank,
phone) to blank it in recordings.

## Consent

PostHog, GA4 and Clarity = Analytics. Our own first-party counter = always on.
Meta pixel = Marketing. Banner: `ConsentBanner.jsx`.

Server events follow the same choice. The banner also writes `mt_consent=a<0|1>m<0|1>`, which `trackServer.js` reads from the request: GA4 needs Analytics, Meta needs Marketing, and unknown means no. Bookings, products and courses confirmed by webhook or reconciler, renewals and `host_first_booking` have no visitor request, so they reach PostHog only.

PostHog server events identify a person only when that person allowed Analytics. Otherwise the event is counted with a new random id, `anonymous: true` and a short list of plain facts (`ANONYMOUS_PROPS` in `server/utils/posthog.js`). Build totals from all events, and person funnels from events where `anonymous` is not set.

Page crashes go to our own server log as `CLIENT_CRASH` for everyone, and to PostHog as well with consent.

Tools start on first interaction or 4 seconds after load. Consented events made before that are kept in memory and sent once. When a visitor accepts Analytics, GA4 and PostHog get one view of the current page; nothing earlier is sent.

 Pro and memberships carry the choice (see Sales). Google sign-in carries the choice in its signed state, and with Analytics allowed also GA4's browser and visit ids. Other server events read those ids from the request's `_ga` cookies, so GA4 gives them the source of the visit they came from; a sale confirmed by webhook alone stays unlinked.

A new host sends `user_registered` and `lead_captured` together. GA4 gets only the first, as `sign_up`, so one host is one key event. Meta gets both (CompleteRegistration and Lead), and so does PostHog.

## Sales

`server/services/saleEvents.js` reports a sale where its money row is inserted, so verify, webhook and reconciler produce one event between them. The value is what was charged, GST included.

| Event | When | GA4 / Meta |
|---|---|---|
| `subscription_purchased` | First charge of a Pro subscription, including a plan or cadence switch | purchase / Subscribe |
| `course_purchased` | Paid course bought | purchase / Purchase |
| `membership_purchased` | First charge of a new membership | purchase / Subscribe |
| `membership_upgraded` | Difference paid to move up a tier | purchase / Purchase |
| `subscription_renewed`, `membership_renewed` | Later charges | PostHog only |

Pro and memberships are confirmed by webhook, so the cookie choice is saved in the Razorpay subscription notes (`cc`) at checkout and used for the first charge only. A course confirmed by webhook alone, or any charge booked more than 72 hours late, reaches PostHog only.

## Bookings and host firsts

| Event | When | Goes to |
|---|---|---|
| `booking_completed_free` | A booking with nothing to pay is made. It is confirmed at once. | GA4, in place of `begin_checkout`, with value 0. Meta still gets InitiateCheckout and PostHog still gets `booking_created`. |
| `booking_cancelled` | A host or guest cancels, logged in or by the guest's link. Admin edits and expired unpaid holds are not counted. | GA4 and PostHog. |
| `host_first_booking_any` | The host's first booking, free or paid. Demo rows and unpaid holds are not counted. | PostHog only, because the request belongs to the guest. |
| `first_service_published` | The host's first service goes live. | GA4 only. PostHog still gets `service_published` for every service. |

A zero-price service that still owes a booking fee is not free: it stays `begin_checkout`.

`host_first_booking` has not changed: it is still the first **paid** booking. Two bookings at the same moment can both be counted, or both be missed. A host who deletes their only service and adds a new one sends `first_service_published` again.

GA4 gets a cancellation only when the person who cancels allowed Analytics, and under their own id. It does not get `cancelled_by`; that is in PostHog.

## Addresses

No tool receives a raw address, query string or service title. `services/analytics/cleanLocation.js` turns each one into a route pattern (`/:username/booking/:slug`) and keeps campaign tags only. Meta Pixel, Clarity and GTM read the address bar themselves, so they run only where the address is already clean: not on host profiles, booking, course, product or token pages. Bookings and product purchases still reach Meta from the server, with consent.

## Rules for adding tracking

1. A write the user makes? It is already tracked as `app_action`. Promote it to a
   named event in `apiActions.js` only if a funnel needs it.
2. Never put service names, free text, email, phone, PAN, bank or DOB in event props or person props.
3. New event → add to `events.js` and this page in the same PR.
4. GA4 reads event props named `source`, `medium`, `campaign`, `term` or `content` as the visitor's traffic source. `adapters/ga4.js` sends them to GA4 as `event_source`, `event_medium` and so on; every other tool gets the plain name. It also sends the outside referrer only with the first page GA4 hears of in a page load; later pages name the page before on our site. A return from Google sign-in, LinkedIn sign-in or Search Console is sent as our own site.
