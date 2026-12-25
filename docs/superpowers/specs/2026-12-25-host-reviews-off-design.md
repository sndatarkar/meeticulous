# Hosts can turn guest reviews off

Approved by the founder on 2026-12-25, testimonials included.

## Why
Advocates, CAs, doctors and dentists work under rules on advertising. Ratings and praise on
their booking page can be a problem for them. They need a switch.

## What it does
A "Guest reviews" switch next to "Discovery & privacy". On by default: nothing changes for anyone.

When a host turns it off:
- Guests are not asked: plain thank-you email, "Session completed" in-app, no 48-hour nudge, no WhatsApp on completion (its approved text is not in the repo and may ask for a review).
- The API refuses new guest-to-host reviews for bookings, products and courses (403, `HOST_REVIEWS_OFF`).
- No review, rating, testimonial, `aggregateRating` or Five Star Host badge on any public page, list, card or bot page.
- Nothing is deleted. Turning it on shows everything again.

Unchanged: the host reads past reviews in the dashboard and can rate guests; guests can edit what they wrote; Explore order and karma.

## Approaches
1. **One column on `profiles`, one server service that everything asks (chosen).** Same shape as the closed page (`services/hostPage.js`).
2. Mark each review hidden. Rejected: mixes with admin moderation, and turning it back on could show a moderated review.
3. Hide in the app only. Rejected: the API, bot pages and emails would still carry reviews.

## How
- `v3.282`: `profiles.reviews_enabled BOOLEAN NOT NULL DEFAULT true`. Before it is applied nobody is off, and turning off answers 503 `REVIEWS_SETTING_UNAVAILABLE` while the rest of the save is kept.
- `server/services/hostReviews.js` keeps the short list of hosts who are off (60 s, last good answer on failure).
- Public payloads say `reviews_off: true`; the owner's session says `reviews_enabled`.
