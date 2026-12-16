---
last_verified: 2026-12-16
verified_against: server/services/hostWebhooks.js, server/lib/webhookHttp.js, client/src/pages/settings/WebhooksPanel.jsx
product_area: integrations
---

# Send your bookings to other tools (webhooks)

Webhooks send each new booking to a tool you already use, such as a spreadsheet, a CRM or an automation service like Make, Pabbly Connect or Zapier. It happens within seconds, without you copying anything.

## What you need

- The **Pro** plan. See [plans and upgrading](/help/docs/plans-and-upgrading).
- A web address from your tool that accepts bookings. Your tool calls it a webhook URL. It must start with `https://`.

## Set it up

1. In your tool, create a new webhook trigger and copy the address it gives you. Each tool words this a little differently, so follow its own guide.
2. In Meeticulous, open **Settings**, then **Integrations**, and find **Webhooks**.
3. Paste the address into **Webhook URL**.
4. Tick when to send: **Booked**, **Rescheduled**, **Cancelled**.
5. Click **Save**. You will see a signing secret once. Copy it and keep it safe. You only need it if someone builds a custom tool for you.
6. Click **Send test**. Your tool receives a sample booking from "Test Guest". Check that it arrived.

You can add up to 3 webhooks. Use **Edit** to change one and **Delete** to remove it. To replace the secret if you think it leaked, open **Edit** and click **New signing secret**. The old one stops working at once.

### Make, Pabbly Connect and Zapier

- **Make:** add the **Webhooks** app and choose **Custom webhook**. Click **Add**, name it, click **Save**, then copy the address. Run the scenario so it waits for the test booking.
- **Pabbly Connect:** choose a webhook trigger, copy the address, then send a test from Meeticulous.
- **Zapier:** use **Webhooks by Zapier** with the **Catch Hook** event. Zapier's help page (checked 16 December 2026) says this needs a paid Zapier plan, not the Free one.

Their screens change from time to time. If a step looks different, use the tool's own help.

## What gets sent

Three kinds of events: a booking is made (or paid), a booking is moved to a new time, and a booking is cancelled.

Each one carries:

- the guest's name, email and phone number
- the service, the date, the time and the time zone
- the booking reference and its status
- the amount the guest paid
- the meeting link, for online sessions
- who cancelled, for a cancellation

We do not send a breakdown of our fees, taxes or payouts, payment IDs, or the guest's notes. The amount is the total the guest paid.

An unpaid booking that is still waiting for payment sends nothing. It is sent once the payment arrives.

## If sending fails

We try again if your tool is down or does not answer. We try six times over about 24 hours.

If nothing has worked for 3 days, we pause that webhook and send you an email and a notice in the app. Fix your tool, then click **Resume** in Settings.

Anything that happens while a webhook is paused is not sent later. The same goes for anything still waiting to be sent again when it is paused. Add those to your tool by hand if you need them.

## Recent deliveries

**Recent** shows your last 20 events, each with a status: **Sending**, **Retrying**, **Delivered** or **Failed**. Use **Show all** to see them all. We delete delivery records after 30 days.

## Your duty to guests

Each event holds a guest's name, email and phone. You are sending that to a tool you chose, so you are responsible for how it is used. Only connect tools you trust, keep access to them limited, and use the details only to serve the booking. Our [privacy policy](/privacy) tells guests this.

## For developers

The address must use `https` on the standard port, with no username or password in it, and must be a public address (not localhost or a private network).

Meeticulous sends an HTTPS `POST` with a JSON body. Reply with any `2xx` status within 10 seconds. Redirects are not followed and count as a failure.

### Example

```json
{
  "id": "evt_5f1c2a3e-7d9b-4c1e-8a62-3b0f9d4e1a77",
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

- `type` is `booking.confirmed`, `booking.rescheduled`, `booking.cancelled`, or `booking.test` for **Send test**.
- `previous_start` is `null` except on `booking.rescheduled`. `cancelled_by` is `null`, `guest`, `host` or `admin`.
- `amount_paid` is the full amount the guest paid, platform fee included.

### Repeats and order

A retry sends the same body and the same `id`. Store the `id` and ignore one you have seen. Order is not guaranteed, so use `created_at` to sort.

### Headers

- `Meeticulous-Event`: the event type.
- `Meeticulous-Delivery`: the same value as `id`.
- `Meeticulous-Signature`: `t=<unix seconds>,v1=<hex>`. The hex value is an HMAC-SHA256 of `<t>.<raw body>`, made with your signing secret. Use the whole secret as the key, including the `whsec_` part.

### Check the signature (Node)

Use the raw body, exactly as received, not re-serialised JSON.

```js
const crypto = require('crypto');

function verify(rawBody, header, secret) {
  if (!header) return false;
  const parts = Object.fromEntries(header.split(',').map((p) => p.split('=')));
  if (!parts.t || !parts.v1) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${rawBody}`).digest('hex');
  const a = Buffer.from(parts.v1);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
```

Also reject a request whose `t` is more than 5 minutes old, so a captured request cannot be replayed. A retry carries a fresh `t`.
