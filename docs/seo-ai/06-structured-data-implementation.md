# 06 — Structured Data (Schema.org JSON-LD) Implementation

**Core Implementation:** `client/src/utils/seo.js` (client + build prerender) mirrored in `server/controllers/prerenderController.js` (bot shells), validated by `seoGraphParity.test.js` and `prerenderGraphParity.test.js`.

---

## 1. Entity Graph Architecture (`@graph` + Stable `@id`)

Rather than emitting disconnected JSON-LD blobs, Meeticulous emits linked `@graph` objects sharing canonical `@id` references:
- **Organization:** `https://meeticulous.com/#organization` (`legalName: "Rajmudra Media LLP"`, 512×512 `ImageObject` logo at `/web-app-manifest-512x512.png`, `contactPoint` `team@meeticulous.com` in `en`/`hi`, verified `sameAs` links to LinkedIn, Instagram, Facebook, X).
- **WebSite:** `https://meeticulous.com/#website` (`inLanguage: "en-IN"`, `publisher: { @id: ".../#organization" }`, plus `SearchAction` on homepage).
- **Host Person Entity:** `https://meeticulous.com/{username}#person` — full `Person` node on the profile page (with `sameAs`, `hasOccupation`, `knowsAbout`, `makesOffer`, city-only `workLocation` for in-person hosts), referenced as a minimal stub with the identical `@id` on every service, product, course, and membership page so Google and AI engines resolve one unified entity.
- **Founder Byline Entity:** `https://meeticulous.com/sndatarkar#person` via `reviewByline()` on pages rendering `<PageByline />` (`author`, `reviewedBy`, `lastReviewed`, `dateModified`).

---

## 2. Schema Mapping by Page Type

| Page Type | Builder Function | Schema.org `@type` Nodes Emitted | Eligibility & Honesty Safeguards |
|---|---|---|---|
| **Homepage** (`/`) | `HOME_JSONLD` + `FAQ_JSONLD` + `marketingEntityJsonLd('/')` | `SoftwareApplication`, `WebSite` (+ `SearchAction`), `Organization`, `WebPage`, `Person` (founder), `FAQPage` | **No fabricated `aggregateRating`** (quotes on `/wall-of-love` are not star ratings). Free Starter `Offer` (`₹0 INR`). |
| **Pricing** (`/pricing`) | `JSON_LD` + `marketingEntityJsonLd('/pricing')` | `Product` (3 GST-inclusive INR `Offer`s: Starter ₹0, Pro monthly ₹199, Pro yearly ₹1,199), `Organization`, `WebPage`, `Person` | Offers pull live constants directly from `client/src/data/plans.js` — never hardcoded stale numbers. |
| **Profession Landings** (`/for/*`) | `professionGraphJsonLd` | `WebSite`, `Organization`, `Person`, `WebPage` (+ `SpeakableSpecification`), `SoftwareApplication`, `Service`, `HowTo`, `FAQPage`, `BreadcrumbList` | `HowTo` and `FAQPage` emitted only when real visible steps/FAQs exist; no `aggregateRating`. |
| **Competitor Pages** (`/compare/*`) | `comparisonGraphJsonLd` | `WebSite`, `Organization`, `Person`, `WebPage` (+ `SpeakableSpecification`), `SoftwareApplication`, `FAQPage`, `BreadcrumbList` | `FAQPage` emitted only when visible Q&As are passed; no self-serving ratings. |
| **Blog Articles** (`/blog/:slug`) | `articleGraphJsonLd` | `WebSite`, `Organization`, `ImageObject`, `Person` (real author(s)), `WebPage`, `BlogPosting`, `BreadcrumbList`, optional `FAQPage` | `mainEntityOfPage` points to the article's own `#webpage`; never invents dates or dimensions. |
| **Glossary** (`/glossary`, `/glossary/:slug`) | `definedTermSetJsonLd`, `glossaryTermJsonLd` | `DefinedTermSet`, `DefinedTerm`, `WebSite`, `Organization`, `WebPage`, `BreadcrumbList` | Linked by `#termset` and `#term` `@id`s. |
| **Tools / Calculators** (`/tools/*`) | `toolAppJsonLd` | `WebSite`, `Organization`, `WebPage`, `WebApplication` (`isAccessibleForFree: true`, ₹0 Offer), `FAQPage`, `BreadcrumbList` | Uses `WebApplication` (appropriate for interactive utilities). |
| **Host Profile** (`/:username`) | `profileGraphJsonLd` | `WebSite`, `Organization`, `ProfilePage`, `Person` (full), `BreadcrumbList`, optional host-specific `FAQPage` | `aggregateRating` emitted **only** when `rating.count > 0 && rating.avg > 0` from real verified host reviews. `workLocation` emitted only for hosts with ≥1 offline service and valid city. |
| **Service Detail** (`/:u/:slug`) | `serviceGraphJsonLd` | `WebSite`, `Organization`, `Service` (+ `Offer`, `ServiceChannel`, `areaServed`), `Person` (stub), `BreadcrumbList`, optional `FAQPage` | Omits `price` & `priceCurrency` when `price_on_request === true`. |
| **Product Detail** (`/:u/products/:slug`) | `productGraphJsonLd` | `WebSite`, `Organization`, `ItemPage`, `Product` (+ `additionalProperty`, `Offer`), `Person` (stub), `BreadcrumbList`, optional `FAQPage` | `additionalProperty` mirrors visible format, delivery, file size, and included items. |
| **Course Detail** (`/:u/courses/:slug`) | `courseGraphJsonLd` | `WebSite`, `Organization`, `Course` (+ `CourseInstance`, `Syllabus`, `Offer`), `Person` (stub), `BreadcrumbList`, optional `FAQPage` | Never guesses `courseWorkload` since lessons do not store duration. |
| **Membership Tab** (`/:u/membership`) | `membershipGraphJsonLd` | `WebSite`, `Organization`, `CollectionPage`, `ItemList` of tier `Product`s (+ `UnitPriceSpecification` `P1M`/`MON` for paid tiers), `Person` (stub), `BreadcrumbList` | Free tiers emit ₹0 `Offer` without recurring billing spec. |
| **Contact** (`/contact`) | `contactPageJsonLd` | `ContactPage` + `Organization` + `ContactPoint` | Matches legal/support contact email (`team@meeticulous.com`). |

---

## 3. Strict Schema Governance Rules

1. **No Invisible Markup:** Never emit `FAQPage`, `HowTo`, or `Review` schema for content not visibly rendered to visitors.
2. **No Fabricated Ratings or Reviews:** Never hardcode platform ratings or convert qualitative testimonials into numeric star ratings.
3. **XSS-Safe Serialization:** `Seo.jsx` escapes `<` as `\u003c` before injecting JSON-LD into `<script type="application/ld+json">`.
4. **Validation:** Test representative live URLs in Google Rich Results Test and Schema.org Validator after any template change; run `seoGraphParity.test.js` and `prerenderGraphParity.test.js` in CI.
