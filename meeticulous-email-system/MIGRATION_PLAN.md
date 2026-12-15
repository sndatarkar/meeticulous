# Email migration plan

Status: **approved by the founder on 2026-12-15.** Foundation built; batches 1 to 4 to follow, each with previews first.
Written 2026-12-15 from the code on `release/2026-12`, the live template list, and 90 days of send counts.

## In short

- There are **99 live emails**, not 90: 97 in code and 2 support emails that exist only in the database.
- **33** have a ready design. **66** need one adapted from its closest match.
- The other **36 designs** are for emails the system does not send today. I recommend building 8 of them, waiting on 16, and dropping 12.
- Ship in **4 batches, one PR each**, most important first. Every batch has previews for you to approve.

## Two things to know first

1. **Merging to `main` changes live emails by itself.** When the server starts, it copies the templates in code over the live ones, except any you edited in admin. So each batch goes live with the release it ships in. Undoing one means reverting its PR and deploying again.
2. **The designs are not drop-in.** They use details today's emails are not given, such as session length or the guest's first name, and some leave out things today's emails have. The list under "Must not be lost" has to be fixed as part of the work.

## Must not be lost

Found by comparing the fields in each design with today's email:

| Email | What the design drops | Plan |
|---|---|---|
| Booking confirmed, guest | The **GST invoice link** | Put it back under the booking card |
| Booking confirmed, guest | Today's wording gives the refund tiers; the design says only "24 hours ahead for a full refund" | Keep today's tiers. Better still, show the tiers that apply to that booking |
| Booking reminder, guest | The action button's link | Put it back |
| Booking completed, guest | The **review link** | Put it back |
| Plan updated | The **invoice link** | Put it back |
| Upgrade nudge | The host's real commission total and booking count | Put them back; they are the point of the email |
| Hot threads | All three **real threads**; the design has sample threads typed in | Use the real ones |
| Answer accepted | The question and answer excerpts | Put them back |

## Wording to fix before it can be sent

- **Upgrade nudge (P2-13):** says Pro has "lower platform commission". Pro is 0% on appointments and 6% on products, courses and memberships. Use the approved wording.
- **Smoother booking (P1-13):** "remove 90% of hesitation" has no source. Remove the number.
- **Switcher emails (P2-09, P2-10):** promise automatic GST invoices. A guest is only invoiced for the platform fee, and the site's own checks ban this claim.
- **Team emails (P1-06, P1-07):** describe team calendars, which do not exist.
- **Company name:** footers say Rajmudra Media LLP, while invoices default to Timewheel Internet Private Limited. Both should name the same company; this needs your decision.

## Rules for every email

- No coloured line on top (your decision, 2026-12-15). The status label shows the status.
- Mascots and icons become PNG images, because Gmail and Outlook remove the format they are drawn in now.
- Poppins only, always light mode, readable contrast, plain buttons that work in Outlook.
- Transactional emails have no unsubscribe link and no mascot. Marketing emails always have the unsubscribe link.
- Every existing detail and link keeps working. A test compares each new email with the old one and fails if a field goes missing.

## The 36 designs with no email today

### Build (8)

| Design | Why | What it needs |
|---|---|---|
| P1-04 Weekly summary | This email already goes out with its own older layout | Swap the layout |
| P0-14 Payment failed | A guest whose payment fails gets no email about it | Send from the payment webhook, once per booking |
| P0-06 Booking page ready | Gives a new host their link at the best moment | Send once when they publish |
| P2-06 Course enrolment | A course buyer gets no email today | Send on enrolment |
| CM-09 New members-only post | The system already raises this event; only the email is missing | Add the template |
| CM-10 New member joined | Same | Add the template |
| CM-11 Membership renewed | Same. Also needs a "payment failed" version | Add both templates |
| CM-16 Added as co-author | People should know when their name is put on a post | Send when tagged |

### Wait (16)

- **P0-13 Payment confirmation:** the booking confirmation already says it is paid. Two emails for one payment is noise.
- **P0-15 Delivery failure:** needs rules for what counts as critical.
- **P1-02, P1-03, P1-11, P1-12, P1-13** (host tips) **and P2-21:** hosts already get several nudges. Add these after checking how many emails one host receives.
- **P2-05, P2-07, P2-08** (course discovery, progress, completion): progress needs lesson tracking first.
- **P2-14 Plan limit:** useful once more hosts are near a limit.
- **CM-13, CM-15, CM-17, CM-18** (reach, saves, unread messages, picks): wait for more community activity.

### Drop (12)

- **P1-06, P1-07** (team): the feature does not exist.
- **P2-01 to P2-04** ("Products Remembering"): not a name used anywhere in the product.
- **P2-09 to P2-12** (switching from another tool): cold outreach. The CRM is paused until 1 January 2027, and the claims need rewriting.
- **P2-20 What's new:** community release notes already do this job.
- **CM-14 Page visits up:** percentages on small numbers mislead, such as 2 visits becoming 3.

## Emails outside the template system

These are written directly in code, so the template count misses them. Same new look, done in batch 4:

- Product download link
- Booking link, invoice and calendar file resent by support
- Support bot verification code and support reply

Internal alerts to your team stay as they are.

## Steps

1. **Foundation PR.** Export the mascots, seals and icons as PNGs, add the three layouts next to today's one, and fill in the extra details (first names, length, day and month). Nothing looks different yet.
2. **Batch 1.** The 13 booking, code and security emails: 92 of the 243 emails sent in the last 90 days.
3. **Batch 2.** 20 money, KYC, plan and support emails.
4. **Batch 3.** 44 welcome, tip, milestone and nudge emails, plus the weekly summary.
5. **Batch 4.** 22 community and festival emails, plus the ones outside the template system.
6. **New emails.** The other 7 in the "Build" list, in their own PR.

For each batch I render every email before and after, check them at phone and desktop width, and, with your OK, send test copies to your own inbox to check Gmail and Outlook.

## Your decisions

1. Approve the four batches and their order?
2. Approve building 8 new emails, waiting on 16 and dropping 12?
3. Which company name goes in the footer: Rajmudra Media LLP or Timewheel Internet Private Limited?

## Every live email

"Ready" means an approved design exists for that exact email. "Adapt" means it reuses the closest design. Counts exclude test sends; blank means none in 90 days.

### Batch 1: Bookings, codes and security (13)

| Email | Key | Design | Based on | Family | Label or mascot | Sent, 90 days |
|---|---|---|---|---|---|---:|
| OTP Verification | `BOOKING_OTP` | Ready | P0-03 | Transactional | as designed | 23 |
| Booking Reminder - Customer | `BOOKING_REMINDER_CUSTOMER` | Ready | P0-10 | Transactional | as designed | 18 |
| Booking Reminder - Vendor | `BOOKING_REMINDER_VENDOR` | Adapt | P0-10 | Transactional | Upcoming | 17 |
| Booking Confirmed - Customer | `BOOKING_CONFIRMED_CUSTOMER` | Ready | P0-09 | Transactional | as designed | 14 |
| Booking Confirmed - Vendor | `BOOKING_CONFIRMED_VENDOR` | Ready | P0-08 | Transactional | as designed | 14 |
| Booking Rescheduled - Customer | `BOOKING_RESCHEDULED_CUSTOMER` | Ready | P0-11 | Transactional | as designed | 3 |
| Booking Rescheduled - Vendor | `BOOKING_RESCHEDULED_VENDOR` | Adapt | P0-11 (host version) | Transactional | Rescheduled | 3 |
| Email Verification | `AUTH_EMAIL_VERIFICATION` | Ready | P0-02 | Transactional | as designed |  |
| Booking Cancelled - Customer | `BOOKING_CANCELLED_CUSTOMER` | Ready | P0-12 | Transactional | as designed |  |
| Booking Cancelled - Vendor | `BOOKING_CANCELLED_VENDOR` | Adapt | P0-12 (host version) | Transactional | Cancelled |  |
| Password Reset | `PASSWORD_RESET` | Ready | P0-04 | Transactional | as designed |  |
| Login Alert | `SECURITY_LOGIN_ALERT` | Adapt | P0-04 | Transactional | Security notice |  |
| Password Changed | `SECURITY_PASSWORD_CHANGED` | Adapt | P0-04 | Transactional | Security notice |  |

### Batch 2: Money, KYC, plans and support (20)

| Email | Key | Design | Based on | Family | Label or mascot | Sent, 90 days |
|---|---|---|---|---|---|---:|
| KYC Approved | `KYC_APPROVED` | Adapt | P0-09 | Transactional | Confirmed | 7 |
| Gifted Pro Received | `PLAN_GIFT_RECEIVED` | Adapt | P2-15 | Lifecycle | tara-starry | 2 |
| Earning Reversed | `EARNING_REVERSED` | Adapt | P0-12 | Transactional | Cancelled (label: Reversed) |  |
| Feedback Status Update | `FEEDBACK_STATUS_CHANGED` | Adapt | P2-16 | Transactional | Confirmed (label: Updated) |  |
| KYC Rejected | `KYC_REJECTED` | Adapt | P2-17 | Transactional | Action required |  |
| Payout - Bank Holiday Delay | `PAYOUT_DELAY_HOLIDAY` | Adapt | P0-10 | Transactional | Upcoming (label: Delayed) |  |
| Payout - Could Not Complete | `PAYOUT_FAILED` | Adapt | P0-14 | Transactional | Payment failed |  |
| Payout - On The Way | `PAYOUT_SENT` | Adapt | P0-13 | Transactional | Payment received |  |
| Payout - Verification Needed | `PAYOUT_VERIFICATION_NEEDED` | Adapt | P2-17 | Transactional | Action required |  |
| Gifted Pro Expired | `PLAN_GIFT_ENDED` | Adapt | P2-15 | Lifecycle | tara-starry |  |
| Gifted Pro Ending | `PLAN_GIFT_ENDING` | Adapt | P2-15 | Lifecycle | tara-starry |  |
| Verification Rejected | `PROFILE_REJECTED` | Adapt | P2-17 | Transactional | Action required |  |
| Verification Approved | `PROFILE_VERIFIED` | Adapt | P0-09 | Transactional | Confirmed |  |
| Referral Reward Released | `REFERRAL_REWARD_RELEASED` | Adapt | P0-13 | Transactional | Payment received |  |
| Premium Expiring | `SUBSCRIPTION_EXPIRING` | Adapt | P2-17 | Transactional | Action required |  |
| Subscription Payment Failed | `SUBSCRIPTION_HALTED` | Ready | P2-17 | Transactional | as designed |  |
| Premium Activated | `SUBSCRIPTION_PURCHASED` | Ready | P2-16 | Transactional | as designed |  |
| Premium Renewed | `SUBSCRIPTION_RENEWED` | Adapt | P2-16 | Transactional | Payment received |  |
| Support: agent replied | `SUPPORT_REPLY` | Adapt | CM-01 reply block, white header | Transactional | Confirmed (label: New reply) |  |
| Support: request resolved | `SUPPORT_RESOLVED` | Adapt | P0-09 | Transactional | Confirmed (label: Resolved) |  |

### Batch 3: Welcome, tips, milestones and nudges (44)

| Email | Key | Design | Based on | Family | Label or mascot | Sent, 90 days |
|---|---|---|---|---|---|---:|
| Vendor Welcome | `VENDOR_WELCOME` | Ready | P0-05 | Lifecycle | as designed | 14 |
| Booking Completed - Customer | `BOOKING_COMPLETED_CUSTOMER` | Ready | P1-08 | Lifecycle | as designed | 13 |
| Booking Completed - Vendor | `BOOKING_COMPLETED_VENDOR` | Adapt | P1-08 | Lifecycle | pal-happy | 13 |
| Guest - review nudge | `GUEST_REVIEW_NUDGE` | Ready | P1-10 | Lifecycle | as designed | 13 |
| Rebook Nudge - Customer | `REBOOK_NUDGE_CUSTOMER` | Ready | P1-09 | Lifecycle | as designed | 10 |
| Guest → Host Invite | `GUEST_TO_HOST_INVITE` | Adapt | P0-05 | Lifecycle | ankur-wave | 8 |
| Abandoned Booking - Recover | `BOOKING_ABANDONED_CUSTOMER` | Adapt | P1-09 | Lifecycle | pal-curious | 6 |
| First Earning - Set Up Payouts | `KYC_EARN_NUDGE` | Adapt | P0-07 | Lifecycle | rupy-proud | 3 |
| Upgrade - Founder Note | `PRO_UPGRADE_FOUNDER` | Adapt | P2-13 | Lifecycle | none: a personal note | 3 |
| Newsletter Welcome | `NEWSLETTER_WELCOME` | Adapt | P0-01 | Lifecycle | squad-wave | 2 |
| Profile Completion Reminder | `PROFILE_COMPLETION_REMINDER` | Ready | P0-07 | Lifecycle | as designed | 2 |
| Pro Taste - Ended | `PRO_TASTE_ENDED` | Adapt | P2-15 | Lifecycle | tara-starry | 2 |
| Guest Welcome | `GUEST_WELCOME` | Ready | P0-01 | Lifecycle | as designed | 1 |
| Host - start KYC | `HOST_START_KYC_NUDGE` | Adapt | P0-07 | Lifecycle | rupy-proud | 1 |
| Pro Taste - Ending Soon | `PRO_TASTE_ENDING` | Ready | P2-15 | Lifecycle | as designed | 1 |
| Upgrade - 0% Commission | `UPGRADE_COMMISSION_NUDGE` | Ready | P2-13 | Lifecycle | as designed | 1 |
| Account Anniversary | `ACCOUNT_ANNIVERSARY` | Ready | P2-19 | Lifecycle | as designed |  |
| Host - paused by user | `ACCOUNT_PAUSED_BY_USER` | Adapt | P2-18 | Lifecycle | none: sensitive moment |  |
| Needs Improvement Badge | `BADGE_NEEDS_IMPROVEMENT` | Adapt | P1-05 | Lifecycle | pal-curious |  |
| Badge Unlocked | `BADGE_UNLOCKED` | Adapt | P1-01 | Lifecycle | ankur-pal-celebrate |  |
| Birthday | `BIRTHDAY` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Upgrade - Founding Spots Low | `FOUNDING_SPOTS_LOW` | Adapt | P2-13 | Lifecycle | tara-starry |  |
| Guest - comeback | `GUEST_COMEBACK` | Adapt | P0-01 | Lifecycle | pal-happy |  |
| Guest - explorer (5 hosts) | `GUEST_EXPLORER_5_HOSTS` | Adapt | P1-01 | Lifecycle | ankur-wave |  |
| Guest - review landed | `GUEST_REVIEW_LANDED` | Adapt | P1-10 | Lifecycle | pal-happy |  |
| Host - Add First Service | `HOST_ADD_SERVICE_NUDGE` | Adapt | P0-07 | Lifecycle | ankur-wave |  |
| Host - 3-week streak | `HOST_BOOKING_STREAK` | Adapt | P1-14 | Lifecycle | ankur-pal-celebrate |  |
| Host - 30 days quiet | `HOST_DORMANT_30D` | Ready | P1-05 | Lifecycle | as designed |  |
| Host - 60 days quiet | `HOST_DORMANT_60D` | Ready | P2-18 | Lifecycle | as designed |  |
| Host - 90 days quiet (final) | `HOST_DORMANT_90D` | Ready | P2-22 | Lifecycle | as designed |  |
| Host - Get First Booking | `HOST_FIRST_BOOKING_NUDGE` | Adapt | P0-07 | Lifecycle | pal-happy |  |
| Host - first 5-star | `HOST_FIRST_FIVE_STAR` | Adapt | P1-01 | Lifecycle | tara-starry |  |
| Host - first repeat guest | `HOST_FIRST_REPEAT` | Adapt | P1-14 | Lifecycle | pal-ankur-team |  |
| Host - first review | `HOST_FIRST_REVIEW` | Adapt | P1-01 | Lifecycle | ankur-pal-celebrate |  |
| Host - 3 low ratings | `HOST_LOW_RATINGS_RUN` | Adapt | P1-05 | Lifecycle | pal-curious |  |
| Host - Payout Waiting (KYC) | `HOST_PAYOUT_WAITING_NUDGE` | Adapt | P0-07 | Lifecycle | rupy-proud |  |
| Host - perfect month | `HOST_PERFECT_MONTH` | Adapt | P1-14 | Lifecycle | squad-wave |  |
| Host - Share Booking Link | `HOST_SHARE_LINK_NUDGE` | Adapt | P0-06 | Lifecycle | pal-happy |  |
| Milestone - 100 Bookings | `MILESTONE_100_BOOKINGS` | Adapt | P1-14 | Lifecycle | squad-wave |  |
| Milestone - 10 Bookings | `MILESTONE_10_BOOKINGS` | Ready | P1-14 | Lifecycle | as designed |  |
| Milestone - 50 Bookings | `MILESTONE_50_BOOKINGS` | Adapt | P1-14 | Lifecycle | ankur-pal-celebrate |  |
| Milestone - First Booking | `MILESTONE_FIRST_BOOKING` | Ready | P1-01 | Lifecycle | as designed |  |
| Pro Taste - Started | `PRO_TASTE_STARTED` | Adapt | P2-15 | Lifecycle | tara-starry |  |
| Upgrade - Your Regulars | `PRO_UPGRADE_CLIENTS` | Adapt | P2-13 | Lifecycle | tara-starry |  |

### Batch 4: Community and festival greetings (22)

| Email | Key | Design | Based on | Family | Label or mascot | Sent, 90 days |
|---|---|---|---|---|---|---:|
| Community Mention | `COMMUNITY_MENTION` | Ready | CM-02 | Community | as designed | 20 |
| Community Reply | `COMMUNITY_REPLY` | Ready | CM-01 | Community | as designed | 16 |
| Community - Hot this week | `COMMUNITY_ONBOARD_HOT` | Ready | CM-06 | Community | as designed | 8 |
| Community - How it works | `COMMUNITY_ONBOARD_HOW` | Ready | CM-05 | Community | as designed | 3 |
| Community - First-post nudge | `COMMUNITY_ONBOARD_FIRSTPOST` | Ready | CM-07 | Community | as designed | 1 |
| Community - Sequence wind-down | `COMMUNITY_ONBOARD_WINDDOWN` | Ready | CM-08 | Community | as designed | 1 |
| Community Answer Accepted | `COMMUNITY_ANSWER_ACCEPTED` | Ready | CM-03 | Community | as designed |  |
| Community Content Removed | `COMMUNITY_CONTENT_REMOVED` | Ready | CM-12 | Community | as designed |  |
| Community - Welcome | `COMMUNITY_WELCOME` | Ready | CM-04 | Community | as designed |  |
| Greeting - Christmas | `GREETING_CHRISTMAS` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Diwali | `GREETING_DIWALI` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Eid | `GREETING_EID` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Holi | `GREETING_HOLI` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Independence Day | `GREETING_INDEPENDENCE_DAY` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Mental Health Day | `GREETING_MENTAL_HEALTH_DAY` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - New Year | `GREETING_NEWYEAR` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Onam | `GREETING_ONAM` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Pongal / Sankranti | `GREETING_PONGAL_SANKRANTI` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Republic Day | `GREETING_REPUBLIC_DAY` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Teachers' Day | `GREETING_TEACHERS_DAY` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Women's Day | `GREETING_WOMENS_DAY` | Adapt | P2-19 | Lifecycle | squad-wave |  |
| Greeting - Yoga Day | `GREETING_YOGA_DAY` | Adapt | P2-19 | Lifecycle | squad-wave |  |
