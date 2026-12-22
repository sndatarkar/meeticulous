# AI visibility baseline: 22 December 2026

The first real run of the 36 saved questions in `ai-visibility-prompt-bank.json`. Every row in
`ai-visibility-baseline-2026-12-22.csv` was observed in a browser on 22 or 23 December; nothing is estimated.

## How it was run

- **Engines:** Google Search (with its AI Overview) and Bing (with its answer box), signed out, India locale
  (`hl=en&gl=in`, `setlang=en-IN&cc=IN`), one fresh query per question.
- **Recorded per answer:** whether Meeticulous was named anywhere on the page, whether meeticulous.com was a
  linked result and at what position among the organic results, the first six result sites, and which tracked
  competitors appeared.
- **Gemini (23 Dec):** all 36 questions in Chrome, signed in, each in a fresh temporary chat so saved context could not shape the answer.
- **Claude (22-23 Dec):** 2 of 36 (GEN-01, GEN-02), in incognito chats. The claude.ai tab then stopped responding in Chrome three times, so the run was stopped.
- **ChatGPT: not recorded.** Signed out, the answer page stopped responding. Signed in, the account's own instructions leaked into a temporary chat (GEN-01 ended by asking whether the user was positioning Meeticulous against Calendly), so its answers are not a neutral baseline. Re-run it signed out in a separate Chrome profile.

## Results

Three of the 36 questions name Meeticulous (CAL-02, PAY-01, DIG-03). The other 33 are unbranded.

| | Google | Bing |
|---|---|---|
| Unbranded questions where Meeticulous appears | 0 of 33 | 1 of 33 (WHA-03, organic result 9: /templates) |
| Branded questions where Meeticulous is named | 3 of 3 | 3 of 3 |
| Branded questions where meeticulous.com is a linked result | 1 of 3 (PAY-01, result 1) | 3 of 3 (positions 1, 1 and 5) |
| AI answer shown | 35 of 36 (AI Overview) | not counted |

**Gemini (36 questions):** named Meeticulous on the 3 branded questions only, 0 of 33 unbranded. All three branded answers were accurate: India-focused booking with UPI, WhatsApp reminders and GST invoicing (CAL-02); Starter 9% on appointments and 12% on goods with the ₹10 guest fee (PAY-01); an appointment-first tool that also sells downloads, Pro ₹199/month or ₹1,199/year (DIG-03). Its most-named competitors: Topmate (15), Calendly (14), Cal.com (11), Zoho Bookings (10).

**Claude (2 questions):** recommended Cal.com both times, with Zoho Bookings for UPI. No mention of Meeticulous.

**Who wins instead.** Competitors named most often across both engines: Calendly (25 answers), Topmate (20),
Zoho Bookings (19), Cal.com (12), Acuity and TidyCal (10 each), FastFee (9). The result sites that recur most
are listicle and alternatives pages from small Indian SaaS sites: zyncro.in and bookyourcalendar.com (16 each),
then zoho.com, prolaud.com, bookwithschedulo.com.

## What the engines get wrong about Meeticulous

| Question | Engine | What it said | What is true | Likely source |
|---|---|---|---|---|
| PAY-01 | Google | Pro takes **4%** on products, courses and memberships ("though older pages also list 6%"); USD pricing of $19/month or $99/year (that USD price is real, for hosts outside India) | 6% on Pro, 12% on Starter (all-in); ₹199/month or ₹1,199/year | Pages crawled before the 11 December rate change; the repo no longer says 4% anywhere. Should correct itself as Google recrawls. |
| PAY-01 | Bing | Starter 9%, Pro ₹199/month or ₹1,199/year with 0% on appointments | Right, but it leaves out the 6% / 12% goods rates the question asked about | Glossary "What is Commission?" page, which covers appointments only |
| CAL-02 | Google | Pro "around ₹99 to ₹100/mo billed ₹1,199/year" | ₹199/month, or ₹1,199/year (about ₹100/month) | Yearly figure right; the monthly price is not stated |
| DIG-03 | Google | "There is no verified self-serve Indian creator storefront called Meticulous"; matched a Pune consulting firm instead | Meeticulous sells consultations and digital downloads | Entity not recognised under the misspelling; no brand knowledge panel |
| DIG-03 | Bing | Meeticulous takes "payments through Square, Stripe, or PayPal" | UPI and cards through Razorpay | Bing merged the Setmore line on /compare ("payments through Square, Stripe or PayPal") into Meeticulous |

## What to do next

1. **Brand entity (DIG-03).** Google does not recognise Meeticulous as a creator platform. The external profiles
   (G2, Capterra, SoftwareSuggest, Product Hunt) and an Organization `sameAs` list pointing at them are the
   strongest fix; this is the open profile-sync item.
2. **Unbranded answers (0 of 33 on Google).** The pages that win are "best X in India" listicles. The new
   comparison pages (#836) and feature pages (#840) target these, but they are not live yet; re-run after they
   ship and are indexed.
3. **/compare wording.** Rephrase the Setmore verdict so a summariser cannot attach "Square, Stripe or PayPal" to
   Meeticulous, for example by naming Setmore in the same clause.
4. **Re-run monthly** with the same questions and engines, and add ChatGPT, Gemini and Claude once signed in.
