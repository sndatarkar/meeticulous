# Login and signup pages: redesign

Approved by the founder on 2026-12-26 from a clickable mockup (desktop and phone).

## Why
The pages worked but looked unfinished: a slogan panel, a phone field that hardly read as a field, two
differently shaped sign-in buttons, and a form that jumped when switching between "I'm booking" and "I'm a host".

## What
- **Desktop:** maroon slot pattern on the left with a white card listing four features, a mascot standing on
  its edge. The form sits in one centred column on cream.
- **Phone and tablet:** a small maroon scene (wordmark, headline, mascot) with the form on a rounded sheet
  below it, then the four features as icon + two words. The code step leaves the features out.
- **Who sees what:** hosts get Ankur and the host features, people booking get Pal and theirs.
- **Pages:** `/login`, `/login-as-vendor`, `/become-a-host` (top section), and the two password reset pages.

## Not changing
Sign-in logic, the OTP rules, OAuth, redirects, and everything below the fold on `/become-a-host`.

## Decisions
- Public line (founder, 2026-12-26): "Get started for free. No commission on Pro appointments." It names
  appointments because Pro still pays commission on products, courses and memberships.
- "Reschedule anytime" is gone: guests can only move a booking themselves when the host is on Pro.
- The Google button on `/become-a-host` shows at once instead of waiting for feature flags. Google signup
  works with `onboarding_v2` on or off, so the early button is never a dead end.

## Approaches considered
1. **Feature list card** (picked). Close to the reference the founder liked, and quick to read.
2. Sample booking card. Shows the product at a glance, but the founder preferred the list.
3. Restyle the old slogan panel. Least work, but it still says nothing about the product.

## Where
`client/src/components/auth/AuthLayout.jsx` + `client/src/styles/auth.css`. Replaces `AuthBrandPanel`.
