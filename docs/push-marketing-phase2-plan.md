# Marketing Push (Phase 2): Plan

Status (2026-12-20): **slices 1–4 built** (#599, #603, #612 live; #813 conversions; v3.244 + v3.245 applied),
`marketing_push` ON since 2026-12-10. No campaign sent yet; rollout (§12) not started.
Slice 4 = first Pro payment within 7 days of a tap (founder 2026-12-20). Decisions locked 2026-12-09.
Builds on Phase 1, which is live: Web Push, `push_subscriptions` (v3.236), the
`web_push` flag, image + 2 buttons (#545), and the alerts prompt (this PR).

## 1. Goal

Admin → Campaigns gets a third channel, **Push**, next to Email and WhatsApp. It works like
Rapido or Zomato offers: a title, short text, an optional big image, up to 2 buttons, and a
tap that lands on one of our own pages. Each send is counted as sent, clicked or converted.
It is a free, home-grown "MoEngage-lite".

## 2. Decisions (locked)

| # | Decision | Value |
|---|---|---|
| D1 | Frequency cap | **1 marketing push per person per day, 3 per rolling 7 days** |
| D2 | Quiet hours | **09:00–21:00 IST.** Anything due outside this window waits until 09:00 |
| D3 | Audience at launch | **Hosts only.** Guests come later (they need their own prompt first) |
| D4 | Who can launch | **Super admin only.** New permission `campaigns.push` is held only by `super` (wildcard) |
| D5 | Consent | A separate opt-in for "Offers & tips", default **OFF**. Booking alerts never depend on it |
| D6 | Kill switch | Flag `marketing_push`, ships OFF, fail-closed, checked at send time |

## 3. What exists to reuse (verified in code)

- `email_campaigns` (has `channel`, `status`, `scheduled_at`, `stats`) and `campaign_recipients`
  (`channel`, `destination`, `status`, `sent_at`): v2.6.
- `campaignService.create/launch/stats`: snapshots recipients through
  `segmentService.resolve(definition, channel)`, which already enforces consent per channel
  through `contactable(c, channel)`.
- `campaignWorker.processDue()`: runs from `server.js` under `scheduleCron` + `runLocked`, and
  already branches per channel (email/whatsapp). **It is not gated by `crm_automation`**, so
  admin campaigns keep working through the CRM freeze until 2027-01-01.
- `contacts.user_id` links a contact to `profiles.id`, which is how push finds devices.
- `webPush.sendToUser({ title, body, link, tag, image, actions })`: validates the image host
  and the buttons, prunes dead devices, and never throws.
- `auditService.audit`, `requireAdmin(permission)`, and the Supabase `images` bucket for uploads.

## 4. Data (migration v3.244, additive — APPLIED 2026-12-10)

```sql
-- per person, the ONE source of truth (launch reads it by user_id; no contacts copy)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS push_marketing_opt_in boolean NOT NULL DEFAULT false;

-- push campaign content (email_campaigns is the shared campaigns table)
ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS push_title   text,
  ADD COLUMN IF NOT EXISTS push_body    text,
  ADD COLUMN IF NOT EXISTS push_image   text,
  ADD COLUMN IF NOT EXISTS push_link    text,
  ADD COLUMN IF NOT EXISTS push_actions jsonb NOT NULL DEFAULT '[]';

-- click tracking + frequency cap
ALTER TABLE campaign_recipients
  ADD COLUMN IF NOT EXISTS user_id    uuid,
  ADD COLUMN IF NOT EXISTS clicked_at timestamptz;
CREATE INDEX IF NOT EXISTS idx_camp_rcpt_push_cap
  ON campaign_recipients (user_id, sent_at) WHERE channel = 'push' AND status = 'sent';

INSERT INTO feature_flags (key, label, description, category, scope, enabled)
VALUES ('marketing_push', 'Marketing push', 'Admin push campaigns (offers). Kill switch.', 'Operations', 'both', false)
ON CONFLICT (key) DO NOTHING;
```

- No new tables, and RLS posture is unchanged: service-role only, with no anon/authenticated grants (v3.206).
- `profiles.push_marketing_opt_in` is the only consent store (the user owns it). Built simpler
  than first planned: no `contacts` copy and no sync to go stale. Launch filters on it by
  `user_id`. `push_subscriptions.marketing_opt_in` (v3.236) is left unused.
- Code keeps the usual schema fallback until the migration is applied everywhere.

## 5. Consent (how hosts opt in)

1. **The alerts prompt** (this PR) gets a second checkbox once Phase 2 ships: "Also send me
   offers & tips (max 1 a day)". It is **unticked** by default.
2. **Settings → Notifications**: an "Offers & tips (push)" switch → `PATCH /api/push/preferences`
   `{ marketing: true|false }`, which writes `profiles.push_marketing_opt_in`.
3. **From the push itself**: every marketing push carries a "Turn off offers" button as its
   2nd action (Android/desktop). The click sends a beacon to `POST /api/push/opt-out` (signed
   token, see §8) and turns the opt-in OFF in one tap, with no login.
4. Booking alerts (`PUSH_TYPES`) **never** read this flag. Turning off offers never turns off
   booking alerts.

## 6. Who receives a campaign

`segmentService.contactable(c, 'push')` is true only when ALL of these hold:
1. `c.user_id` is set, and `c.contact_type === 'vendor'` (D3, hosts only).
2. the linked profile has `push_marketing_opt_in = true` (read by `user_id` at launch), and the contact is not suppressed.
3. The user has ≥ 1 `push_subscriptions` row. This is checked in one batched query at launch,
   not per contact.

`campaignService.launch(id)` for `channel = 'push'`:
- requires `push_title` + `push_body` (else `no_content`)
- snapshots one `campaign_recipients` row per **user** (`destination = user_id`, `user_id` set),
  not per device; the worker fans out to devices through `sendToUser`
- `status = 'scheduled'` if `scheduled_at` is in the future, else `'sending'`

## 7. Sending (campaignWorker, push branch)

For each due push campaign, a batch of ≤ 100 queued recipients per tick:

1. **Kill switch:** `isFeatureEnabled('marketing_push')` false → leave queued, stop. Nothing is lost.
2. **Quiet hours:** IST hour outside 09–21 → leave queued, and `status` stays `sending`. The
   09:00 tick picks it up. (This is the deferral; there is no extra scheduler.)
3. **Opt-in re-check** at send time (the user may have opted out since launch) → `skipped: opted_out`.
4. **Frequency cap:** count this user's `channel='push' AND status='sent'` rows today (IST) and
   in the last 7 days. If 1 today or 3 in the week → `skipped: frequency_cap`.
5. `sendToUser(user_id, { title, body, image, actions, link, tag: 'mkt:<campaign_id>' })`, with
   `link` = `push_link` + `?utm_source=push&utm_medium=push&utm_campaign=<id>&r=<recipient_id>`.
6. `sent > 0` → `sent` + `sent_at`; `no_devices` → `skipped: no_devices`; else `failed`.
7. Roll `stats` { total, sent, failed, skipped, clicked } onto the campaign; when nothing is queued → `sent`.

A push payload is < 4 KB, so 10,000 sends is about 40 MB, well inside Render's 5 GB Hobby
bandwidth. The worker still sends in batches of 100 per tick.

## 8. Tracking ("MoEngage-lite")

| Metric | How |
|---|---|
| Targeted | Recipient snapshot count (exists) |
| Sent / failed / skipped (by reason) | `campaign_recipients.status` + `error` |
| **Clicked** | `sw.js` `notificationclick`: when `data.r` (recipient id) is present, `fetch('/api/push/click', { method: 'POST', keepalive: true, body: { r, t } })` → sets `clicked_at` once. Works with the app closed. |
| **Converted** | UTM on the landing URL → existing attribution (`captureAttribution`) → a booking / upgrade / purchase within 7 days of `clicked_at`, joined on user_id |
| CTR | clicked ÷ sent, on the campaign stats page |

- `t` is an HMAC of `r` (server secret), so the click and opt-out endpoints can't be forged or
  enumerated. Both endpoints are public, rate-limited, and idempotent.
- "Delivered" and "seen" are **not** measurable on Web Push (the protocol does not report
  them; MoEngage web can't either). We show sent, clicked and converted.

## 9. Admin UI (Admin → Campaigns)

- **Channel picker:** Email · WhatsApp · **Push** (Push visible only with `campaigns.push`).
- **Composer:** title (≤ 50), body (≤ 120), image upload (→ `images/push/<uuid>.png`, 2:1, ≤ 1 MB,
  so it passes `safeImage`), deep link (our paths only: an inline error on anything else),
  up to 2 buttons (label + path; button 2 defaults to "Turn off offers"), audience (segment or
  quick filters: plan Starter/Pro, platform, last active), send now / schedule.
- **Live preview:** Android (with image + buttons), iPhone (text only, with a "no image on iPhone"
  note) and desktop, side by side.
- **Reach line:** "412 hosts in segment → 37 opted in with a device → ~37 will get it today
  (cap/quiet hours permitting)".
- **Test send (mandatory):** pushes to the admin's own devices, ignoring cap and quiet hours. Launch
  stays disabled until a test send has gone out for the current content.
- **Stats:** targeted / sent / skipped (by reason) / failed / clicked / CTR / conversions, with
  the existing campaign stats view extended for push.
- Every launch and test send is written to `auditService`.

## 10. API

| Route | Guard | Purpose |
|---|---|---|
| `POST /api/admin/campaigns` (channel `push`) | `campaigns.push` | create/update push campaign (existing route, new fields) |
| `POST /api/admin/campaigns/:id/test-push` | `campaigns.push` | send to the admin's own devices |
| `POST /api/admin/campaigns/:id/launch` | `campaigns.push` when channel = push | existing route |
| `POST /api/admin/campaigns/push-image` | `campaigns.push` | upload → returns the Supabase URL |
| `PATCH /api/push/preferences` | `protect` | `{ marketing }` opt-in/out |
| `POST /api/push/click` | public, HMAC, rate-limited | record click |
| `POST /api/push/opt-out` | public, HMAC, rate-limited | one-tap "Turn off offers" |

## 11. Build slices (one PR each, all to the release train)

1. **Data + consent (BUILT, PR below):** v3.244, the `marketing_push` flag, the `campaigns.push` permission,
   `PATCH /api/push/preferences`, the Settings switch, the prompt checkbox, and contacts sync.
   *Done when* a host can opt in/out, and the DB and contacts reflect it.
2. **Send path (BUILT — `services/push/pushCampaign.js`, v3.245):** one signed `POST /api/push/event` (click / dismiss / optout) instead of two endpoints; every recipient row records devices, platforms, which button, dismiss and opt-out times; marketing pushes go at `urgency: normal`; "Turn off offers" is always the last button, so a campaign has one button of its own; optional `push_icon` thumbnail. `contactable('push')`, `launch` for push, the worker push branch (kill switch,
   quiet hours, cap, re-check), UTM + `r`/`t` on links, and the click + opt-out endpoints, plus
   the `sw.js` beacon. *Done when* the unit tests prove: no opt-in → never sent; 22:00 → sent
   09:00; 2nd campaign same day → `skipped: frequency_cap`; flag OFF → nothing leaves.
3. **Admin UI (BUILT — `AdminPushComposer.jsx`):** test send stamps a content fingerprint in `email_campaigns.design_json.push_tested` and `campaignService.launch` refuses `test_required` until it matches (any edit re-locks); `POST /api/admin/campaigns/:id/test-push` (campaigns.push) instead of a separate image route (uploads reuse `/admin/upload/image?folder=push`); audience = saved segments only (quick filters + scheduling later); stats = detail view chips (swiped, turned off, held by cap/consent, platforms, CTR per sent).
   Originally: the composer, image upload, previews, mandatory test send, reach line and stats.
   *Done when* the founder can compose → test → schedule → launch → read CTR in the browser.
4. **Conversions (BUILT — `services/push/pushConversions.js`, #813):** first paid Pro payment within 7 days
   after a tap; renewals and non-tappers don't count. Bookings/purchases dropped (founder 2026-12-20).

Tests: server unit tests per slice (cap/quiet-hour/consent are pure functions with fake clocks), plus
the existing `serviceWorker.test.js` harness extended for the click beacon.

## 12. Rollout

1. v3.244 applied 2026-12-10 (verify columns + flag row), then merge slices 1–3 with `marketing_push` OFF.
2. Founder opts in on own phone → test send → flip `marketing_push` ON → campaign to an
   **internal segment** (team only).
3. Check sent/clicked numbers and the opt-out button on a real Android phone.
4. First real campaign: 10% of opted-in hosts. Then everyone opted in.

Rollback: flip `marketing_push` OFF. Queued recipients wait and nothing is lost. Booking alerts
are unaffected.

## 13. Not doing (now)

- **Guests** (D3): later, after a guest-side alerts prompt.
- **Per-user best send time**, A/B variants, journeys/flows, and rich in-app inbox cards are the
  MoEngage parts we skip until push volume justifies them.
- **Rich media on iPhone:** Web Push on iOS can't show it, and no amount of code changes that.
- **Native app / FCM SDK:** Web Push covers Android + iPhone Home Screen apps + desktop.

## 14. Risks

| Risk | Mitigation |
|---|---|
| Offers annoy hosts into blocking notifications, which also kills booking alerts | Separate opt-in, 1/day + 3/week cap, quiet hours, one-tap "Turn off offers", internal segment first |
| Spoofed click/opt-out calls | HMAC token per recipient, rate limit, idempotent writes |
| Wrong audience (guests) | `contactable('push')` hard-requires `contact_type = 'vendor'` + opt-in; unit-tested |
| Sending during CRM freeze | Admin campaigns are founder-initiated and not part of `crm_automation`; the `marketing_push` flag is the separate kill switch |
