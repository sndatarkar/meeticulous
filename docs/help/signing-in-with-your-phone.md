---
last_verified: 2026-12-09
verified_against: server/controllers/authController.js
product_area: auth
---

# Signing in with your phone

If you're booking a service, your phone number is your identity — there's no separate sign-up, and no password to remember.

## How do I log in?

To **log in** (or sign in) as a guest, go to the [login page](/login) and enter your phone number. We send you a 6-digit code on **WhatsApp** — enter it and you're logged in. No password needed.

**Hosts (creators) log in with Google** (or LinkedIn, if you see that option) to reach their dashboard. See [Becoming a host](/help/docs/becoming-a-host).

## Trouble logging in?

If you can't log in, it's almost always one of these:

- **The code didn't arrive** — the login code goes to WhatsApp only, so check WhatsApp on the number you entered. See [OTP problems](/help/docs/otp-problems).
- **Wrong number** — use the exact number you booked with; that number *is* your guest account.
- **Wrong door for what you want** — phone login opens your guest space; your host dashboard opens with Google.

If you still can't log in after checking those, reach us from the [Help](/help) page (chat, WhatsApp or email) and we'll help you get back in.

## How guest sign-in works

Go to the [login page](/login) and enter your phone number. We send a 6-digit code on WhatsApp — enter it, and you're in. That's the whole flow.

The first time you book, an account is created for you automatically from your phone number, so your bookings are waiting for you next time you sign in. Once signed in, your **guest area** at `/user` keeps your bookings, invoices, reviews, and loyalty in one place.

## Why phone, not email?

Most people book a session once and don't want to create an account for it. A phone number is simpler, it's how you already get confirmations, and it means one less password in your life.

There's no password login — a fresh 6-digit code every time is the only way in as a guest. That's deliberate: nothing to set, forget, or leak.

## "That number is a host account"

Hosts **can** use phone login at [/login](/login) — it opens their guest space (the bookings they've made as a guest). It's the same account as their host profile, just a different door. To manage your host page, sign in with Google instead.

Only admin numbers are refused at phone login — admins use their own sign-in.

## Codes not arriving?

See [OTP problems](/help/docs/otp-problems) for what to check.
