# Host booking webhooks: design

Approved by the founder in conversation, 2026-12-16. Items marked **(call)** were settled
while writing this up and were not discussed; check those first.

## Why

Hosts want bookings to flow into tools they already use (Sheets, a CRM, Slack). One webhook
feature opens Make, Pabbly, Zapier and custom tools without any platform approval, and gives
hosts a reason to choose Pro.

## Goals

- A Pro host pastes a URL and receives booking events there within seconds.
- Failures are retried, visible to the host, and never affect a booking.

## Non-goals (first version)

Course, product and membership sales; refunds; completed and no-show events; a public API;
native Zapier, Zoom or Outlook integrations; sending the guest's booking notes.

## Anti-goals

- A webhook must never block, delay or fail a booking, payment, reschedule or cancellation.
- Never send Meeticulous commission, GST, TDS/TCS, payout figures or Razorpay IDs.
- Never let a host's URL reach a private network address.

## Events

| Event | When | Not sent when |
|---|---|---|
| `booking.confirmed` | A free booking is created, or a paid booking's payment is captured | The booking is an unpaid hold |
| `booking.rescheduled` | The time changes, by either side | The guest only acknowledges the new time |
| `booking.cancelled` | Guest, host or admin cancels | The booking was never paid or confirmed (hosts never see those) |

"Booked" and "paid" are one event: a paid booking only confirms when the money arrives.

## Payload

```json
{
  "id": "evt_<delivery uuid>",
  "type": "booking.rescheduled",
  "created_at": "2026-12-16T09:30:00.000Z",
  "data": {
    "booking_id": "…",
    "booking_ref": "1A2B3C4D",
    "status": "confirmed",
    "service": { "id": "…", "title": "Career call", "duration_minutes": 30, "mode": "online" },
    "start": "2026-12-20T05:30:00.000Z",
    "end": "2026-12-20T06:00:00.000Z",
    "timezone": "Asia/Kolkata",
    "previous_start": "2026-12-19T05:30:00.000Z",
    "guest": { "name": "Asha K", "email": "asha@example.com", "phone": "+919876543210" },
    "amount_paid": 510,
    "currency": "INR",
    "meeting_link": "https://meet.google.com/…",
    "cancelled_by": null
  }
}
```

- `previous_start` is null except on `booking.rescheduled`. `cancelled_by` is null, `guest`,
  `host` or `admin`.
- `amount_paid` is the total the guest paid, platform fee included.
- The payload is frozen when the event happens. A retry sends the same body and the same `id`,
  so a receiver can ignore repeats. Order is not guaranteed; receivers use `created_at`.

### Guest phone (founder decision, 2026-12-16)

The phone number is included from the moment of booking. Webhooks are a Pro feature, so this is
"phone included for Pro". It is a deliberate exception to `server/lib/contactVisibility.js`,
which hides the number until 15 minutes before the session. The dashboard rule does not change,
so a Pro host can see a number in their connected tool before they see it in Meeticulous.
Accepted trade-off: Pro hosts can contact guests outside Meeticulous earlier.

The privacy policy already tells guests that the host receives their name, email and phone. It
does not say a host may pass them to the host's own connected tools, so it gains that sentence
before the feature is switched on. The founder reviews the wording.

## Delivery

- The event is stored, then sent at once in the background. HTTPS POST, JSON, 10 second timeout.
- Any 2xx is success. Everything else is a failure, including a redirect: redirects are not
  followed **(call)**.
- Retries after 5 min, 15 min, 1 h, 4 h, then about 18 h 40 min: six attempts over 24 hours.
- A background job runs every 5 minutes, matching the existing queue workers, so retries can
  land up to 5 minutes late.
- If a URL has had no success for 3 days since it started failing, it is paused the next time an
  event fails its sixth and last attempt, never on an earlier one. Its waiting events are marked
  failed, and the host gets one email and one in-app notice. The host resumes it from Settings.
  Events that happen while paused are not stored **(call)**.
- A successful "Send test" to the saved URL also counts as a success: it resets the 3 days. It does
  not resume a paused webhook. A failed test changes nothing.
- Delivery records hold guest details, so they are deleted after 30 days **(call)**.

Known limit: if the server restarts in the moment between saving a booking change and storing
its event, that event is lost. Paid confirmations are covered by the existing confirmation
reconciler; free bookings, reschedules and cancellations are not.

## Safety

- `https://` only, default port, no username or password in the URL.
- The address is checked when the connection is made, not only when the URL is saved, so a
  hostname that later points at a private address is still blocked.
- Headers: `Meeticulous-Event`, `Meeticulous-Delivery`, and
  `Meeticulous-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<raw body>">`.
- The signing secret (`whsec_…`) is shown once when the webhook is created, stored encrypted, and
  can be replaced **(call)**.
- Error text shown to the host is ours; the receiver's response body is never stored or shown.

## Plan and switch

- `subscription_plans.limits.webhooks`: 3 for Pro and the legacy paid tiers, absent or 0 for
  Starter. Never hardcoded.
- A host who drops to Starter stops sending new events. Their saved URLs stay, can be deleted, and
  work again on upgrade **(call)**.
- Feature flag `host_webhooks` ships OFF and fails closed.

## What the host sees

Settings → Integrations, below Google Calendar:

```
Webhooks                                   PRO
Send bookings to Make, Pabbly, Zapier or your CRM

URL   [ https://hook.make.com/abc123        ]
Send  [x] Booked  [x] Rescheduled  [x] Cancelled

[ Save ]  [ Send test ]

Recent
Booked       Asha K    Delivered      2 min ago
Cancelled    Ravi S    Retrying       1 hr ago
```

Also: a plain line saying guest name, email and phone are sent to the URL; a paused state with
Resume; an upgrade prompt on Starter. "Send test" posts a sample booking marked `booking.test`
and shows the result.

## Approaches considered

1. **Store each event from the app, then send in the background (chosen).** Fits the existing
   confirmation and cancel functions, and needs no new service. Cost: the small restart gap above.
2. **Database trigger writes events.** Closes the restart gap, but puts plan, flag and privacy
   rules in SQL, and status changes alone do not say who cancelled or whether the host may see it.
3. **A hosted webhook service.** Least code to run, but adds a bill and sends guest details to
   another company.

The founder left this choice open; option 1 was picked as the smallest that meets the goals.

## Left to the builder

Component layout inside the card, exact error wording, log lines.
