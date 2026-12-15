# Prompt for Claude — Meeticulous Full Email System Design Migration (100+ Templates)

Copy and paste the prompt below into a fresh Claude session in the Meeticulous repo:

---

```markdown
# Task: Migrate All Meeticulous Emails (100+ Templates) to the New 3-Family Design System

## 1. Source of Truth — Inspect Both Saved Email Systems First

Before touching any existing template or backend code, thoroughly inspect the two newly approved email design systems already saved in this repository:

1. **Core Email System — System A (Lifecycle) & System B (Transactional) (51 emails: P0-01..P0-15, P1-01..P1-14, P2-01..P2-22)**
   - Code & reusable components: `server/services/email/p0/`
     - `tokens.js` (zero raw hexes, sourced from `emailTokens.generated.js`, Poppins ONLY, WCAG 2.2 AA verified)
     - `mascots.js` (8 official `api.meeticulous.com` Server Room mascot poses/combos + 14px pill icons)
     - `components.js` (`EmailHeader`, `EmailEyebrow`, `EmailHero`, `EmailIllustration`, `EmailAction`, `EmailBookingCard`, `EmailFeatureSteps`, `EmailStatus`, `EmailOTP`, `EmailRescheduleDiff`, `EmailPaymentSummary`, `EmailMetricRow`, `EmailNotice`, `EmailHelp`, `EmailFooter`)
     - `layouts.js` (`renderLifecycleLayout`, `renderTransactionalLayout`)
     - `contrastAudit.js` (programmatic WCAG 2.2 AA contrast verifier — 28/28 pairs >= 4.5:1)
     - `templates.js`, `templatesP1.js`, `templatesP2.js`
   - Standalone previews & reports: `meeticulous-email-system/standalone/{p0,p1,p2}/`, `meeticulous-email-system/previews/index.html`, `meeticulous-email-system/manifest/email-manifest.json`, `meeticulous-email-system/reports/`

2. **Community & Membership Email System — System C (Social / Community) (18 emails: CM-01..CM-18)**
   - Code & reusable components: `server/services/email/community/`
     - `components.js` (`CommunityHeader`, `AuthorRow` with scalloped verification seals, `ActionBar`, `CommunityHeroBand`, `CommunityComposerPreview`, `CommunityDarkCtaBand`, `CommunityFeedCard`, `CommunityReplyThread`, `CommunityAcceptedAnswer`, `CommunityTopicPills`, `MemberPassCard`, `CommunityDigestGrid`, `CommunityAction`, `CommunityFooter`)
     - `templates.js` (`CM-01`..`CM-18`)
   - Standalone previews & manifest: `meeticulous-email-system/standalone/community/`, `meeticulous-email-system/previews/community-index.html`, `meeticulous-email-system/manifest/community-manifest.json`

3. **Existing Production Email System to Migrate**
   - `server/config/emailTemplates.js` (100+ seeded templates)
   - `server/services/email/emailLayout.js`, `emailComponents.js`, `communicationEngine.js`
   - `server/tests/unit/emailBrand.test.js`, `p0EmailSystem.test.js`, `communityEmailSystem.test.js`

---

## 2. MANDATORY GATE BEFORE STARTING MIGRATION (Audit + Proposal First)

Do NOT start editing `server/config/emailTemplates.js` or `emailLayout.js` until you complete a full audit of all 100+ existing emails and present a structured migration plan split into **3 explicit buckets** for my approval:

### Bucket 1 — Direct 1:1 Migrations
Existing templates in `server/config/emailTemplates.js` that map directly to one of our 69 approved designs (`P0-01`..`P2-22`, `CM-01`..`CM-18`). List `event_key` → `approved ID` → `Design Family (A / B / C)`.

### Bucket 2 — Template Adaptations (Remaining Existing Emails)
Every existing template in `server/config/emailTemplates.js` (e.g., KYC approved/rejected, payouts sent/failed/holiday, badges, plan gifts, referrals, festival greetings, profile verification, security alerts, abandoned cart, dormancy) that does NOT have a 1:1 file in the 69-email set.
For EACH adapted email, explicitly state BEFORE coding:
- Its assigned **Design Family** (`System A · Lifecycle`, `System B · Transactional`, or `System C · Community`) — must strictly match its category!
- Which **exact reusable components** it will compose
- Which **Server Room mascot pose** (if System A / Community mini-landing) or **top-right pill + icon** it will use
- Any placeholder preservation notes so zero live `{{tokens}}` break

### Bucket 3 — New Approved Designs Whose Backend Event Doesn't Exist Yet
Every design in our 69-email library that does NOT yet have a live backend trigger in `server/` (e.g., `P0-06`, `P0-14`, `P0-15`, `P1-02`, `P1-03`, `P1-06`, `P1-07`, `P2-01`..`P2-12`, `P2-14`, `CM-13`..`CM-18`).
- Do NOT fake or silently wire unapproved backend triggers.
- Propose the **new email sequence, event keys, trigger conditions, sending delays, and suppression rules** for each one so I can approve which sequences to wire in Phase 2.

**STOP after presenting Buckets 1, 2, and 3 and wait for my approval before modifying production templates.**

---

## 3. Non-Negotiable Design, Component & Engineering Rules

Every single migrated AND adapted email MUST follow these rules without exception:

1. **Three Visually Distinct Families (Never Mix):**
   - **System A (Brand / Lifecycle):** Maroon `#960D32` header band, `24px` white card, Server Room mascot poses/combos (never old plush PNGs), crisp **white** icons inside dark-maroon right-corner pills, branded footer with `ee` thread bleed and conditional `Unsubscribe` (only when `isMarketing(event_key)` is true).
   - **System B (Transactional):** **no coloured line or border on top of the email** (founder decision, 2026-12-15: the status pill carries the status), crisp white header with wordmark left + semantic icon pill right (**dark green `#1F7A4D`** icons for `Confirmed`, `Payment received`, `Plan updated`; `#5A3A00` for `Upcoming`; `#B42318` for `Cancelled`/`Failed`; `#960D32` for `Verification`/`Rescheduled`), tabular **`Google Meet | Join It`** row inside `EmailBookingCard` (never expose raw Meet URLs in the body), NO mascots, minimal transactional footer (NO `Unsubscribe`, NO `ee` bleed).
   - **System C (Community / Social):** Clean white header with `Meeticulous` wordmark + blush **`Circle / Gang / Crew / Table / Room`** tag, single-line `AuthorRow` with role-colored **scalloped verification seals** (middle-aligned with `@handle` and timestamp), `.mt-card--feed` and clean reply cards with the **4-icon `Like · Comment · Share · Save` bar** underneath (NO left vertical border line), `3px solid #1F7A4D` Accepted Answer card, `.mt-topic--1..8` multicoloured topic pills, Stamp Club **Member Pass** cards for membership emails, and full mini-landing-page maroon hero bands + live composer previews for Welcome & How-It-Works onboarding emails.

2. **Typography & Theme:**
   - **Poppins ONLY** (`'Poppins', sans-serif`) — no Bricolage Grotesque, Instrument Serif, Inter, or Roboto.
   - **Light Mode Locked (`color-scheme: light only`)** — warm cream `#FBF5F3` canvas + crisp white `#FFFFFF` cards; never auto-invert into dark maroon in dark-mode browsers or mail clients.

3. **WCAG 2.2 AA Contrast & Token Purity:**
   - Zero raw hex values in email code outside `server/services/email/emailTokens.generated.js` and `mascots.js`.
   - All text/background pairs MUST pass WCAG 2.2 AA (`>= 4.5:1`): `#5A3A00` on yellow/marigold (`#FDF0D2` / `#F6C35A`), `#6B524F` for secondary/muted/footer text.

4. **Production Email-Client Compatibility (Critical for Gmail & Outlook):**
   - Gmail and Outlook Desktop strip inline `<svg>` tags in live delivered mail. During the production migration into `communicationEngine.js`, rasterize our approved Server Room mascot SVGs, scalloped seals, and pill icons into `@2x` transparent PNGs in `client/public/images/email/ds/` (generated from the exact SVG sources — never redrawn!) so every email renders identically in Gmail, Outlook, and Apple Mail.
   - Preserve all Outlook VML `<v:roundrect>` button twins, `< 60 KB` HTML size, zero emojis, descriptive `alt` attributes, and zero banned pricing claims (`keep every rupee`, `zero commission`, `₹0`).

5. **Safety, Placeholders & Git Workflow (`CLAUDE.md`):**
   - Work in a **fresh git worktree** from `origin/main` (never `git switch` in the shared checkout).
   - Preserve 100% of existing `{{placeholders}}` and `RAW_HTML_KEYS` (`invoice_block`, etc.) so zero live callers break.
   - Do NOT activate live sending, do NOT run `scripts/seedEmailTemplates.js` blindly against production DB, and do NOT modify auth, booking, or payment logic.
   - Run and pass ALL tests before finishing:
     - `cd server && npx jest tests/unit/emailBrand.test.js tests/unit/p0EmailSystem.test.js tests/unit/communityEmailSystem.test.js`
     - `node server/services/email/p0/contrastAudit.js`
     - `cd server && node scripts/emailGallery.js` (to visually verify all 100+ migrated templates)
   - Stop at the PR against the active `release/YYYY-MM` branch — do not merge.
```
