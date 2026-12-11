# Karma, Badges v2 and Public Leaderboards — Design

**Status:** AGREED by founder 2026-12-11 (point values in Appendix A are canonical; §4 and §6 explain them)
**Date:** 2026-12-11
**Supersedes:** the "Karma, points economy, awards, leaderboards" non-goal in
`docs/superpowers/specs/2026-11-03-community-design.md:58` (overturned by the founder 2026-12-11).

## 1. Decisions already made (founder, 2026-12-11)

| # | Decision |
|---|---|
| D1 | Karma exists for **both hosts and guests**. |
| D2 | **Host karma is public** (profile, leaderboards). **Guest karma is admin-only**, never shown to the guest or to hosts. |
| D3 | Karma is **status only**: it unlocks nothing and cannot be spent, sold or converted. No awards economy. |
| D4 | **Leaderboards are public**, and the same design is reused later for "Top &lt;profession&gt; in &lt;location&gt;" SEO pages. |
| D5 | The NNAWCA "Parliament" prototype (`D:/My Projects/NNAWCA-WEBSITE/ssss/`) has no karma logic, only mockups. We take its **badge ladders + rarity tiers** and its **leaderboard layout** (podium 2-1-3, "Your rank", rank table, league tabs). We do **not** take its karma-spend awards or "rotten eggs". |

## 2. Principles

1. **Earned from outcomes, not clicks.** Karma follows things a guest actually experienced (a completed booking, a review, a kept slot). Activity that is cheap to fake earns little and is capped.
2. **Never pay-to-win.** No karma for plan (Pro/Starter), revenue in rupees, ad spend or anything bought. Bookings count, rupees don't. This keeps the leaderboard honest and keeps host revenue private.
3. **One ledger, every point explained.** Every change is a row with a reason a human can read ("−20 · you cancelled Priya's 4 PM session"). No hidden formula.
4. **Idempotent and reversible.** The same source event can never award twice; when the source is undone (refund, review hidden, badge revoked) a reversal row cancels it.
5. **Fair to complainers.** A guest who raises a genuine complaint loses nothing. Only conduct an admin has *judged* (abusive, frivolous, fraud) costs guest karma.
6. **Tunable without migrations.** Points and caps live in one config file; the DB stores what was awarded, not the rule.

## 3. Two numbers per person

| Number | Window | Used for |
|---|---|---|
| **Lifetime karma** | all time, never decays | Level, profile stat, badge-like status |
| **Season karma** | rolling 90 days (plus "this month" and "all-time" views) | Leaderboard rank |

Lifetime makes long-time hosts feel rewarded; season makes the leaderboard winnable by a strong new host and stops a host who went quiet from sitting at #1 forever.

## 4. Host karma — earning and losing

All values are starting points to tune after launch with real data. "Cap" is per host per day unless stated.

### 4.1 Serving guests (the core)

| Action | Points | Rules |
|---|---|---|
| Paid booking completed | **+10** | On `completed`. Cap 20/day. |
| Free booking completed | **+4** | Cap 10/day. |
| Repeat guest (2nd+ completed booking with this host) | **+5** bonus | Max one bonus per guest per 7 days. |
| First-ever booking from a new guest | **+2** bonus | |
| Active month (≥1 completed booking in a calendar month) | **+10** | Awarded once per month; rewards consistency. |
| Booking streak: 4 consecutive ISO weeks with ≥1 completed booking | **+20** | Repeats every 4 weeks of unbroken streak. Reuses the `HOST_BOOKING_STREAK` logic in `humanMoments.js`. |

### 4.2 Reviews

Only **visible** reviews on a real completed booking count (`reviews.status='visible'`). Hidden/flagged → reversal.

| Review | Points |
|---|---|
| 5★ | **+15** |
| 4★ | **+8** |
| 3★ | 0 |
| 2★ | **−5** |
| 1★ | **−10** |
| 5★ with written text ≥ 50 characters | **+5** bonus |
| Review chosen as featured testimonial | **+20** |
| Host replies to a review within 7 days | **+2** (cap 5/day) |

### 4.3 Reliability (losing karma)

| Event | Points | Rules |
|---|---|---|
| Host cancels a confirmed booking (> 24 h before) | **−20** | `bookings.cancelled_by = host` (v3.235). |
| Host cancels within 24 h of the slot | **−30** | Replaces the −20, not added to it. |
| Host-initiated reschedule | **−5** | Guest-initiated reschedule: 0. |
| Dispute resolved **against** the host | **−50** | `booking_disputes` resolved with host at fault. Resolved for host: 0. |
| Refund caused by the host | **−15** | Host no-show, host cancellation refund. Not stacked with the cancellation row for the same booking (take the larger). |
| "Needs Improvement" badge active | **−50** once on award | Reversed (+50) when the badge clears, so recovering is rewarded. |
| Review hidden by moderation as fake / solicited | **−30** | Admin judged; replaces the review's own points. |

### 4.4 Trust and profile (one-time each)

| Action | Points |
|---|---|
| Profile complete (photo, bio, profession, location) | +20 |
| First service published | +10 |
| KYC verified | +50 |
| Google verified / LinkedIn verified | +15 each |
| Business email verified | +15 |
| Calendar connected (and still valid) | +10 (reversed if the token dies, see google-calendar-token-loss) |

### 4.5 Badges

Every badge earned gives a one-time bonus by **rarity** (new column, §7). Revocation reverses it.

| Rarity | Bonus |
|---|---|
| Common | +10 |
| Uncommon | +25 |
| Rare | +50 |
| Very rare | +100 |
| Legendary | +250 |

Negative badges give no bonus (they use §4.3).

### 4.6 Community (when `community` is on)

| Action | Points | Cap |
|---|---|---|
| Post published | +3 | 3/day |
| Comment | +1 | 10/day |
| Like received on own post/comment | +1 | 20/day |
| Answer marked helpful / accepted | +10 | — |
| Post featured by staff | +25 | — |
| Content removed by moderation | −20 | — |

Likes from accounts younger than 7 days or with no booking/host history don't count (sock-puppet guard).

### 4.7 Growth

| Action | Points |
|---|---|
| Referred host qualifies (`referrals.status='qualified'`) | +30 |
| Referred guest completes a first booking | +5 |

### 4.8 Never earns karma

Plan or plan upgrade, rupees of revenue, Explore paid verified listing, logins, page views, profile edits after the first completion, marking a guest no-show (host marking guest no-show is 0 for the host so it can't be farmed).

### 4.9 Anti-gaming rules

- **Self-dealing:** a booking where guest phone/email/profile matches the host, or the guest's account was created from the host's session/IP within 24 h, earns 0. Same rule for reviews.
- **Same-guest ceiling:** at most 2 karma-earning bookings per guest per host per 7 days.
- **Daily caps** as listed; excess events are still written with `points = 0` and `capped = true` so admins can see farming.
- **Admin adjust:** manual ± with a mandatory reason, written as `action='admin_adjust'`, `created_by = admin`. Visible in the host's history as "Adjusted by Meeticulous: &lt;reason&gt;".
- **Floor:** displayed lifetime karma never goes below 0; the ledger keeps the true sum.

## 5. Host levels (from lifetime karma)

| Level | Karma | Name |
|---|---|---|
| 1 | 0 | Newcomer |
| 2 | 100 | Rising |
| 3 | 500 | Established |
| 4 | 1,500 | Trusted |
| 5 | 4,000 | Expert |
| 6 | 10,000 | Master |
| 7 | 25,000 | Legend |

Level shows as a chip on the profile, the leaderboard row and the host dashboard, with "N to next level". Names can be rebranded; thresholds should be re-fit to the real distribution after backfill (target: ~5% of active hosts at Expert or above).

## 6. Guest karma (admin-only)

Guests start at **100** ("good standing"). It is a conduct score for the support team, not a reward the guest sees.

### 6.1 Earning

| Action | Points |
|---|---|
| Booking completed (attended) | +5 |
| Review written | +3 (+2 if text ≥ 50 chars) |
| Repeat booking with the same host | +2 |
| Referral that books | +10 |
| Paid on time, no payment failure retries | 0 (default, no points for normal) |

### 6.2 Losing

| Event | Points | Rule |
|---|---|---|
| Guest no-show (`bookings.status='no_show'`) | **−25** | If the guest disputes and wins, reversed. |
| Guest cancels within 24 h | **−5** | > 24 h: 0. |
| Third+ reschedule on the same booking | −3 each | |
| Dispute / chargeback resolved **against** the guest | **−50** | `booking_disputes`, incl. `raised_by='razorpay'`. |
| Review hidden by moderation as abusive | **−30** | |
| Support conduct tagged by admin: **abusive** | **−30** | New admin action on a support thread (§8.3). |
| Support conduct tagged: **frivolous / repeat nuisance** | **−15** | |
| Support conduct tagged: **fraud attempt** (fake refund claim, etc.) | **−75** | |
| Support thread reopened after resolution, 3rd time onward | −5 each | Uses `support_threads.reopen_count`. |
| Host reports guest (new action), confirmed by admin | −10 | Unconfirmed reports cost nothing. |

**A support thread, complaint or bad rating on its own costs nothing.** Only the admin tag does. This is what keeps "complaints" fair.

### 6.3 Bands

| Band | Karma | Admin sees |
|---|---|---|
| Good | ≥ 80 | green |
| Watch | 40–79 | amber, note on support thread + booking |
| Risk | &lt; 40 | red; suggested actions: require prepayment, manual review of refund requests. Support response quality stays the same for every band. |

Shown in: admin guest profile, support thread sidebar, admin booking detail, Tithi agent context (so it can route, never to tell the guest). Hosts never see it.

**Privacy:** guest karma is a profile of a person's conduct. Add one line to the privacy policy ("we keep an internal account-standing score based on bookings, attendance and support conduct"). Guests can ask support for their standing under a DPDP access request.

## 7. Badges v2 (finish what exists)

The rule engine (`server/services/badgeEngine.js`) stays. Changes:

1. **`badges.rarity`** (`common|uncommon|rare|very_rare|legendary`) and **`badges.category`** columns; drop the hard-coded slug→group map in `client/src/pages/grow/badges/badgeModel.js:16`.
2. **New metrics** the engine can test (computed in `enrichSnapshots` or the view): `karma_lifetime`, `level`, `active_months`, `booking_streak_weeks`, `repeat_guest_count`, `review_count_5star`, `community_helpful_answers`, `referrals_qualified`.
3. **Ladders** (NNAWCA-style, each a 5–6 step series, rising rarity):
   - Bookings served: 10 / 50 / 100 / 250 / 500 / 1,000
   - Five-star reviews: 5 / 25 / 50 / 100 / 250
   - Streak: 4 / 12 / 26 / 52 weeks
   - Repeat guests: 5 / 25 / 100
   - Community helper: 1 / 10 / 50 helpful answers
   - Karma level badges: Trusted / Expert / Master / Legend
4. Badge page and shelf show **rarity**, **karma bonus**, and "**N hosts have this**" (rarity is earned, not just labelled).
5. Remove `login_streak` and `avg_response_time_minutes` from `METRIC_FIELDS` (always 0 today, so rules on them can never pass).
6. Rename "BAS Team" naming to current brand.
7. Send `BADGE_UNLOCKED` email for engine awards too, not just manual (today only manual awards email).
8. Turn on `badges_v2` after QA.

## 8. Data model

### 8.1 Tables

```sql
-- One row per karma change. Never updated except to set reversed_by.
CREATE TABLE karma_events (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id   uuid NOT NULL REFERENCES profiles(id),
  subject      text NOT NULL CHECK (subject IN ('host','guest')),
  action       text NOT NULL,            -- e.g. 'booking_completed', 'review_5', 'host_cancel_late'
  points       int  NOT NULL,            -- 0 when capped
  capped       boolean NOT NULL DEFAULT false,
  ref_type     text,                     -- 'booking' | 'review' | 'badge' | 'support_thread' | ...
  ref_id       uuid,
  reason       text,                     -- human sentence shown in history
  created_by   uuid,                     -- admin id for manual adjust / conduct tag, else NULL
  reverses     uuid REFERENCES karma_events(id),
  occurred_at  timestamptz NOT NULL,     -- when the source event happened (drives the season window)
  created_at   timestamptz NOT NULL DEFAULT now()
);
-- Idempotency: one award per (person, action, source)
CREATE UNIQUE INDEX karma_events_once ON karma_events (profile_id, subject, action, ref_type, ref_id)
  WHERE reverses IS NULL;
CREATE INDEX karma_events_profile_time ON karma_events (profile_id, subject, occurred_at DESC);

-- Admin conduct tag on support threads (guest karma §6.2)
ALTER TABLE support_threads ADD COLUMN conduct text
  CHECK (conduct IS NULL OR conduct IN ('abusive','frivolous','fraud'));
```

RLS: `karma_events` readable by the owning **host** for `subject='host'` only; guest rows service-role only. `security_invoker = true` on views; explicit GRANTs (repo rule).

### 8.2 Read side

- **View `karma_balances`**: `profile_id, subject, lifetime, season_90d, month_to_date, level`.
- **Materialized view `host_leaderboard`**: one row per eligible host with `season_90d`, `month`, `lifetime`, `profession_slug`, `city_slug`, `avg_rating`, `rank_all`, `rank_in_profession`, `rank_in_city`, `rank_in_profession_city` (window functions). Refreshed by the hourly job (§8.3). Cheap: one refresh per hour, pages read one indexed row set.

### 8.3 Write side — one reconcile job, not hooks everywhere

A single `karma-reconcile` job, run inside the existing hourly `badge-eval` cron (`server/server.js:648`), right **after** badge evaluation:

1. Scan source tables changed since the job's last high-water mark (`bookings`, `reviews`, `booking_disputes`, `support_threads`, `vendor_badges`, `referrals`, community tables, verification columns).
2. Map each row to karma actions via `server/config/karmaRules.js` (points, caps, windows — the only place values live).
3. `INSERT ... ON CONFLICT DO NOTHING` (idempotent), write reversals for undone sources.
4. Refresh `host_leaderboard`, then fire notifications for level-ups and rank changes.

Why a job and not inline hooks: one code path, no risk of a booking/payment request failing because karma failed, trivially replayable, and the **backfill at launch is the same job run with the high-water mark at zero**. Karma lags up to an hour; that's fine for status.

Watch the Render bandwidth lesson (render-bandwidth-suspension): set-based SQL per source table, never one query per host.

Admin actions (manual adjust, conduct tag, confirm host report) write their event immediately through the same `karmaRules` mapping.

### 8.4 API

| Method | Path | Who |
|---|---|---|
| GET | `/api/vendor/karma` | host: balance, level, progress, last 50 events |
| GET | `/api/leaderboard?period=90d|month|all&profession=&city=&page=` | public |
| GET | `/api/leaderboard/me?…` | signed-in host: own rank in the same filter |
| GET | `/api/admin/karma/:profileId?subject=` | admin `karma.view` |
| POST | `/api/admin/karma/:profileId/adjust` | admin `karma.manage`, reason required |
| PATCH | `/api/admin/support/threads/:id/conduct` | admin `karma.manage` |

New RBAC permissions `karma.view`, `karma.manage`.

## 9. Public leaderboard

### 9.1 Eligibility (to appear)

- Public, published host profile with ≥1 active service
- ≥ 3 completed bookings in the selected window (all-time: ≥ 10)
- No active negative badge, not suspended, KYC started (not necessarily verified)
- Not a house account: `@tithi` and `@team` are hidden (founder, 2026-12-11); every other host, founders included, is listed
- Hosts can **opt out** in settings (privacy), default in

### 9.2 Ranking

Score = karma in the window. Ties → higher average rating (last 90 days) → more completed bookings → earlier to reach the score. Show the top 100 per board; deeper pages are `noindex`.

### 9.3 Routes

| Route | Purpose |
|---|---|
| `/leaderboard` | All-India, season (90 days) default; tabs: This month · 90 days · All time |
| `/leaderboard/:profession` | e.g. `/leaderboard/astrologers` |
| `/leaderboard/:profession/:city` | future "Top astrologers in Nagpur" page — same component, same query |

Professions and cities need **normalised slugs** (`profiles.profession` and `profiles.location` are free text today). Prerequisite: a `profession_slug` / `city_slug` pair derived from the existing service-category list and a city table, set at onboarding and backfilled. A board renders (and is indexable) only with ≥ 5 eligible hosts; otherwise `noindex` + "Be one of the first" CTA. All three are prerendered (two-path SEO rule; `bas-seo-schema` + `page-seo-gate` before publish), with `ItemList` JSON-LD of `Person`/`ProfessionalService` entries. Add to `reservedSegments` (client + server pair).

### 9.4 Layout (Loop & Slot, built with `meeticulous-design` + `emil-design-eng`)

1. **Header:** title ("Top hosts this season" / "Top astrologers in Nagpur"), one Instrument Serif phrase, period tabs, profession + city filters.
2. **Podium:** 2nd · 1st · 3rd cards (1st raised), avatar in the ee clip, name, profession, city, level chip, season karma, top 2 badges as Medallions. Links to profile.
3. **"Your rank" bar:** sticky on mobile for a signed-in host: "#42 in Astrologers · 18 karma to #41".
4. **Rank table (4–100):** rank · host (avatar, name, profession) · city · level · badges · karma · movement arrow vs last refresh. Mobile hides city and badges columns (NNAWCA did the same).
5. **Empty / thin state:** fewer than 5 hosts → invitation card for hosts, booking CTA for guests.
6. **How karma works** accordion at the bottom (doubles as the AEO FAQ block).

No lock overlay (D3, and it would hide the content we want indexed).

## 10. Host-facing surfaces

- **Dashboard → Grow → Karma** (new tab next to Badges): balance, level ring with "N to next", season rank in own profession/city, history list with every event's reason (green +, red −), "How to earn more" tips generated from the rules table.
- **Profile:** the existing "Karma" stat cell (`HostProfile.jsx:1167`) finally gets data; plus level chip.
- **Community rail:** karma + level next to the badge ribbon (also fix `CommunityProfileRail.jsx:50`, which passes `user.id` to a username endpoint so badges never load there).

## 11. Notifications

| Trigger | Channel |
|---|---|
| Level up | in-app + email |
| Entered top 10 of own profession (or profession+city) | in-app + email |
| Lost ≥ 20 karma in one event | in-app, with the reason and how to recover (fairness: no silent penalties) |
| Weekly recap | add karma delta + rank to the existing weekly recap email |

Guests get no karma notifications.

## 12. Cleanup (part of this work)

1. Remove `login_streak` and `avg_response_time_minutes` from rule fields (§7.5).
2. Replace hard-coded badge groups with `badges.category` (§7.1).
3. Rename BAS Team naming.
4. Phase out legacy `profiles.badges` JSONB (still served by ~5 endpoints): stop writing → stop reading → drop, keeping the code fallback until confirmed (repo migration rule).
5. Fix stale badge docs (`docs/DATABASE.md:257`, `docs/CONTRIBUTING.md:182`, missing v3.234/v3.235 entries in `docs/database-schema.md`).

## 13. Delivery slices (one PR each, to the release train, flags ship OFF)

| # | Slice | Flag |
|---|---|---|
| 1 | `karma_events` + `karmaRules.js` + reconcile job + backfill script + host karma API (server only, TDD) | `karma` |
| 2 | Host Karma dashboard tab + profile stat + level chip | `karma` |
| 3 | Guest karma admin: balances, conduct tag on support threads, adjust, bands in support/booking views | `karma` |
| 4 | Badges v2 finish (§7) + cleanup items 1–3 | `badges_v2` |
| 5 | Profession/city slugs (prerequisite for 6) | — |
| 6 | Public leaderboard pages + prerender + SEO gate | `leaderboard` |
| 7 | Notifications + weekly recap line | `karma` |
| 8 | `profiles.badges` phase-out (item 4) | — |

Launch order: backfill on prod with `karma` OFF → founder reviews the distribution and tunes `karmaRules.js` and level thresholds → flip `karma` → flip `leaderboard`.

## 14. Open for tuning after backfill

Point values, caps, level thresholds, leaderboard eligibility minimums, guest band cut-offs. All live in `karmaRules.js` and can change without a migration; existing events keep their awarded points (no retroactive recalculation unless we explicitly re-run the backfill).

## Appendix A — Agreed karma table (founder, 2026-12-11)

Canonical values. `server/config/karmaRules.js` uses these IDs as rule keys; change a value here and there together.

### Host (public)

| ID | Action | Karma | Limit |
|---|---|---|---|
| H1 | Paid booking completed | +10 | 20/day |
| H2 | Free booking completed | +4 | 10/day |
| H3 | Repeat guest (2nd+ booking with host) | +5 | once per guest per 7 days |
| H4 | New guest's first-ever booking | +2 | |
| H5 | Active month (≥1 completed booking) | +10 | once/month |
| H6 | Booking streak, 4 consecutive weeks | +20 | every 4 weeks |
| H7 | 5★ review | +15 | |
| H8 | 4★ review | +8 | |
| H9 | 3★ review | 0 | |
| H10 | 2★ review | −5 | |
| H11 | 1★ review | −10 | |
| H12 | 5★ with text ≥ 50 chars | +5 bonus | |
| H13 | Featured testimonial | +20 | |
| H14 | Host replies to review within 7 days | +2 | 5/day |
| H15 | Host cancels > 24 h before | −20 | |
| H16 | Host cancels ≤ 24 h before | −30 | replaces H15 |
| H17 | Host-initiated reschedule | −5 | guest-initiated = 0 |
| H18 | Dispute resolved against host | −50 | |
| H19 | Refund caused by host | −15 | |
| H20 | Needs Improvement badge awarded | −50 | +50 back when cleared |
| H21 | Review hidden as fake/solicited | −30 | |
| H22 | Profile complete | +20 | once |
| H23 | First service published | +10 | once |
| H24 | KYC verified | +50 | once |
| H25 | Google verified | +15 | once |
| H26 | LinkedIn verified | +15 | once |
| H27 | Business email verified | +15 | once |
| H28 | Calendar connected | +10 | reversed if it disconnects |
| H29 | Badge — Common | +10 | |
| H30 | Badge — Uncommon | +25 | |
| H31 | Badge — Rare | +50 | |
| H32 | Badge — Very rare | +100 | |
| H33 | Badge — Legendary | +250 | |
| H34 | Community post | +3 | 3/day |
| H35 | Community comment | +1 | 10/day |
| H36 | Like received | +1 | 20/day |
| H37 | Answer marked helpful | +10 | |
| H38 | Post featured by staff | +25 | |
| H39 | Content removed by moderation | −20 | |
| H40 | Referred host qualifies | +30 | |
| H41 | Referred guest completes first booking | +5 | |
| H42 | Admin adjustment | ± | reason required |

Levels: Newcomer 0 · Rising 100 · Established 500 · Trusted 1,500 · Expert 4,000 · Master 10,000 · Legend 25,000.

### Guest (admin-only, starts at 100)

| ID | Action | Karma | Note |
|---|---|---|---|
| G1 | Attended booking | +5 | |
| G2 | Review written | +3 | |
| G3 | Review text ≥ 50 chars | +2 bonus | |
| G4 | Repeat booking, same host | +2 | |
| G5 | Referral who books | +10 | |
| G6 | No-show | −25 | reversed if guest wins dispute |
| G7 | Cancels ≤ 24 h before | −5 | earlier = 0 |
| G8 | 3rd+ reschedule, same booking | −3 each | |
| G9 | Dispute/chargeback against guest | −50 | |
| G10 | Review hidden as abusive | −30 | |
| G11 | Support conduct: abusive | −30 | admin tag |
| G12 | Support conduct: frivolous / nuisance | −15 | admin tag |
| G13 | Support conduct: fraud attempt | −75 | admin tag |
| G14 | Reopens resolved support chat, 3rd+ | −5 each | |
| G15 | Host report confirmed by admin | −10 | unconfirmed = 0 |
| G16 | Admin adjustment | ± | reason required |

A complaint or support chat on its own is always 0. Bands: Good ≥ 80 · Watch 40–79 · Risk < 40.
