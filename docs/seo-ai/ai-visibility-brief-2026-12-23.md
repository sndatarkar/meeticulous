# AI visibility brief: what we tested, what came back, and the six-month plan

Written 23 December 2026 from the baseline run (`ai-visibility-baseline-2026-12-22.csv`, 110 observed answers). Every
answer below was seen in a browser; nothing is estimated.

## 1. What was tested

- **The questions:** the 36 saved questions in `ai-visibility-prompt-bank.json`, in 12 groups (general booking, India,
  coaches, consultants, clinics, UPI, WhatsApp reminders, Calendly alternatives, pricing, digital products, memberships,
  courses). 33 are unbranded, the way a buyer asks. 3 name Meeticulous (CAL-02, PAY-01, DIG-03).
- **The engines:**
  - **Google Search with its AI Overview:** all 36, signed out, India settings (22 Dec).
  - **Bing with its answer box:** all 36, signed out, India settings (22 Dec).
  - **Gemini:** all 36, signed in, each in a fresh temporary chat so saved history could not shape the answer (23 Dec).
  - **Claude:** 2 of 36 in incognito chats; the claude.ai tab then froze in Chrome three times.
  - **ChatGPT:** not recorded. Signed out, the page froze; signed in, your account's own instructions leaked into a
    temporary chat (it asked whether you were positioning Meeticulous against Calendly), so the answer was not neutral.

## 2. Headline result

| | Google | Bing | Gemini | Claude |
|---|---|---|---|---|
| Unbranded questions where Meeticulous appears | 0 of 33 | 1 of 33 | 0 of 33 | 0 of 2 |
| Branded questions where Meeticulous is named | 3 of 3 | 3 of 3 | 3 of 3 | not run |
| Branded answers that were fully right | 0 of 3 (1 mostly) | 0 of 3 (1 right but incomplete) | 3 of 3 | — |

In plain words: **when someone already knows our name, the engines find us. When they describe the problem we solve,
they never name us.** The one unbranded hit was Bing showing meeticulous.com/templates as result 9 for "free WhatsApp
reminder templates", inside the results, not in the answer.

**Tools named instead, most often:** Calendly, Topmate, Zoho Bookings, Cal.com, then Acuity, TidyCal, FastFee,
SuperProfile, SimplyBook.me and Book A Sloth.

## 3. Every question, every engine

"Top source sites" are the first organic results each engine showed, which are also the pages its AI answer drew on.
Gemini does not show sources in its chat, so only the tools it named are listed.

### General

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| GEN-01 | What is the best online appointment booking software for independent professionals? | No / No / No | zapier.com · zoho.com · emailtooltester.com · waitwellsoftware.com · lunacal.ai | zapier.com · softwareadvice.com · guideflow.com · zyncro.in · capterra.com | acuity, cal.com, calendly, dayschedule, fresha, setmore, simplybook, tidycal, zoho |
| GEN-02 | Which appointment scheduling tool lets clients book a slot, pay upfront, and get automatic reminders from one link? | No / No / No | calendly.com · zapier.com · workspace.google.com · setmore.com · picktime.com | zapier.com · calendly.com · blog.hubspot.com · guideflow.com · appointy.com | acuity, appointy, cal.com, calendly, fresha, picktime, setmore, simplybook, square, tidycal, vagaro, zoho |
| GEN-03 | How can a solo professional automate appointment bookings and stop chasing clients on WhatsApp? | No / No / No | wabb.in · chatfuel.com · zoho.com · whatsease.in · whatedge.in | publishkaro.com · bonvoice.com · whapi.cloud · linkedin.com · wuaps.com | cal.com, calendly, tidycal, topmate, zoho |

### India-specific

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| IND-01 | What is the best appointment booking software in India that bills in INR and supports UPI? | No / No / No | dayschedule.in · bookasloth.com · fastfee.in · bookwithschedulo.com · digitalpritam.in | bookyourcalendar.com · fastfee.in · zyncro.in · imeetify.com · findthatsoftware.com | cal.com, calendly, dayschedule, fastfee, setmore, sloth, tidycal, topmate, zoho |
| IND-02 | Compare the top online booking platforms for Indian freelancers and solo consultants with GST invoices. | No / No / No | zyncro.in · variabl.in · getclearwork.in · jobbers.io · pgaca.in | indietoolkit.in · hourslip.com · clientkit.subhamsingh.in · earnfromhomeindia.com · tryrinto.com | acuity, cal.com, calendly, instamojo, square, tidycal, topmate, zoho |
| IND-03 | Which India-first scheduling platform lets me accept advance consultation fees without setting up my own payment gateway? | No / No / No | zyncro.in · fastfee.in · bookyourcalendar.com · calenix.global · schedulingexpert.in | help.practo.com · konark.app · zyncro.in · trueappoint.in · bookyourcalendar.com | calendly, fastfee, practo, zoho |

### Coaches

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| COA-01 | What is the best booking and payment platform for life coaches and career mentors in India? | No / No / No | trylinkdrop.com · qynko.com · wisetalk.io · tribearn.com · coachway.io | qynko.com · trylinkdrop.com · sourceforge.net · talkspresso.com · paperbell.com | cal.com, calendly, paperbell, tagmango, topmate |
| COA-02 | How do I create an online booking page for my coaching business in India and collect UPI payments upfront? | No / No / No | meetlivo.in · fastfee.in · klippme.com · superprofile.bio · razorpay.com | coachevaos.com · business.phonepe.com · indiapost.org · classplusapp.com · skolasti.com | fastfee, simplybook, sloth, superprofile, tagmango, topmate |
| COA-03 | What is a lower-commission alternative to Topmate for Indian mentors and career coaches? | No / No / No | agentzee.ai · synappses.in · mintlink.in · adplist.org · virtup.com | agentzee.ai · trylinkdrop.substack.com · prolaud.com · zyncro.in · earnon.ai | cal.com, calendly, cosmofeed, superprofile, tagmango, topmate |

### Consultants

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| CON-01 | Best scheduling software for independent business consultants and chartered accountants in India. | No / No / No | zoho.com · mytask.co · icai.org · ca-practice-management-software.in · qwikca.in | calenix.global · findthatsoftware.com · zyncro.in · erpca.com · sourceforge.net | appointy, cal.com, calendly, zoho |
| CON-02 | How can an independent consultant in India sell paid 1-on-1 consultations online with automatic Google Meet links? | No / No / No | miostore.in · calendly.com · foxscheduling.com · monetive.in · klippme.com | getvik.com · sygil.app · superprofile.bio · identiq.in · monetive.in | calendly, superprofile |
| CON-03 | Which booking tool gives Indian lawyers and advisors a custom profile page with paid slots and client history? | No / No / No | vyte.in · plutio.com · octopuspro.com · squareup.com · cal.id | bookasloth.com · mylawpoint.com · addagio.io · practiceoak.com · vakil.bio | appointy, sloth, zoho |

### Clinics

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| CLN-01 | What is the best appointment booking software for small clinics, doctors, and therapists in India? | No / No / No | zoho.com · play.google.com · docpulse.com · getprosper.ai · practo.com | docpulse.com · findthatsoftware.com · cufront.com · healthcarewithai.cloud · clinemo.com | acuity, practo, setmore, square, zoho |
| CLN-02 | How can a small dental or physiotherapy clinic in India reduce patient no-shows using advance payments and WhatsApp reminders? | No / No / No | pmc.ncbi.nlm.nih.gov · easyclinic.io · docseducation.com · physiocarepms.com · fizifix.com | intelligentailab.com · clinemo.com · dentalcrm.in · medkyo.com · dentospire.com | — |
| CLN-03 | Simple online appointment scheduling software for nutritionists and psychologists in India. | No / No / No | octopuspro.com · capterra.in · picktime.com · appointy.com · anolla.com | bookasloth.com · nutrena.app · practipal.in · findthatsoftware.com · lifehetu.com | acuity, appointy, calendly, picktime, practo, simplybook, sloth, zoho |

### UPI payments

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| UPI-01 | Which appointment scheduling tools support UPI payments at checkout in India? | No / No / No | bookwithschedulo.com · bookyourcalendar.com · zyncro.in · neeto.com · digitalpritam.in | onbookr.com · bookyourcalendar.com · zyncro.in · bookwithschedulo.com · neeto.com | acuity, cal.com, calendly, dayschedule, fastfee, tidycal, topmate, zoho |
| UPI-02 | How to accept UPI payments before an appointment so clients cannot book without paying? | No / No / No | bookwithschedulo.com · onbookr.com · iob.bank.in · medos.one · bookyourcalendar.com | bookwithschedulo.com · onbookr.com · medos.one · swiq.services · bookyourcalendar.com | fastfee, simplybook |
| UPI-03 | Does Calendly support UPI payments in India, and what are the best alternatives that do? | No / No / No | thrillax.com · community.calendly.com · zyncro.in · bookwithschedulo.com · bookyourcalendar.com | peerseek.io · bookasloth.com · calenq.ai · bookyourcalendar.com · thrillax.com | acuity, cal.com, calendly, dayschedule, setmore, sloth, tidycal, topmate, zoho |

### WhatsApp reminders

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| WHA-01 | What appointment booking software in India includes automatic WhatsApp reminders? | No / No / No | zoho.com · infobip.com · getapp.com · whatedge.in | watease.com · bookyourcalendar.com · appadvisor.in · bookonwa.app · krrivo.in | cal.com, calendly, zoho |
| WHA-02 | How to automatically send 24-hour and 1-hour WhatsApp appointment reminders to clients in India? | No / No / No | chromewebstore.google.com · neeto.com · visity.io · useinvent.com · bookyourcalendar.com | neeto.com · dristitech.com · wati.io · infiq.in · wuaps.com | cal.com, calendly, simplybook |
| WHA-03 | Where can I find free WhatsApp appointment confirmation and reminder message templates for Indian businesses? | No / Yes (result 9) / No | whautomate.com · watease.com · blog.kraya-ai.com · schedulingkit.com · wpforms.com | kredoo.in · vocora.in · kyorit.in · instacode.in · careflowcms.tech | — |

### Calendly alternatives

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| CAL-01 | What are the best Calendly alternatives in India with INR pricing and UPI? | No / No / No | thrillax.com · zyncro.in · bookyourcalendar.com · zoho.com · calper.neurasity.com | bookyourcalendar.com · calenq.ai · zyncro.in · appadvisor.in · getkaien.com | acuity, cal.com, calendly, tidycal, topmate, zoho |
| CAL-02 | Compare Meeticulous vs Calendly for Indian coaches and consultants. | Yes (in answer) / Yes (result 1) / Yes (in answer) | foxscheduling.com · tidycal.com · calendly.com · imeetify.com · lunacal.ai | meeticulous.com · professionalstoolkit.com · appadvisor.in · setsmart.io · setluca.com | acuity, cal.com, calendly, setmore, tidycal, topmate, zoho |
| CAL-03 | Best affordable Calendly alternative for solo professionals who want built-in Razorpay payments. | No / No / No | onbookr.com · thrillax.com · tidycal.com · bookwithschedulo.com · tristiks.com | calper.neurasity.com · calenq.ai · zyncro.in · bookyourcalendar.com · getkaien.com | acuity, cal.com, calendly, simplybook, tidycal, topmate, zoho |

### Pricing

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| PAY-01 | How much does Meeticulous cost, and what is its commission on appointments versus products and courses? | Yes (result 1) / Yes (result 1) / Yes (in answer) | meeticulous.com · testguild.com · academy.themeticulousmanicurist.com · labour.gov.in · joinindianarmy.nic.in | meeticulous.com · chatgpt.com · saasworthy.com · stackpick.net · vagaro.com | — |
| PAY-02 | Which booking platform in India offers 0% platform commission on paid appointments on a low monthly plan? | No / No / No | zoho.com · bookings.travelpleasure.in · squareup.com · simplybook.me · appointy.com | bookmybeautician.com · rozx.in · zapifyapp.com · welqo.io · bookyourcalendar.com | appointy, dayschedule, fresha, picktime, simplybook, topmate, zoho |
| PAY-03 | How do TDS, TCS, and GST work when selling consultations through an Indian booking platform? | No / No / No | gstcouncil.gov.in · gadhiaassociate.com · corientbs.com · socavi.co · partners.go-mmt.com | corientbs.com · taxguru.in · taxaj.com · cahelper.in · razorpay.com | — |

### Digital products

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| DIG-01 | Which Indian platform lets creators sell both 1-on-1 paid appointments and downloadable digital products like PDFs and templates? | No / No / No | kreato.co.in · linktr.ee · ownstreet.in · qxel.in · mintlink.in | bondin.io · supercreators.in · paykrevo.com · peerseek.io · sdivynex.in | cosmofeed, instamojo, superprofile, topmate |
| DIG-02 | How to sell PDF templates and paid consultations from the same profile link in India? | No / No / No | ownstreet.in · mintlink.in · slaby.in · pdfcart.in · kreato.co.in | superprofile.bio · ownstreet.in · pdfcart.in · kreato.co.in · mintlink.in | superprofile |
| DIG-03 | Compare Topmate vs Meeticulous for selling consultations and digital downloads in India. | Yes (in answer) / Yes (result 5) / Yes (in answer) | mintlink.in · stashq.in · synappses.in · topmate.io · monetive.in | bondin.io · ownstreet.in · getvik.com · autodm.live · meeticulous.com | topmate |

### Memberships

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| MEM-01 | Which India-first creator platform lets independent professionals run recurring monthly memberships alongside paid bookings? | No / No / No | bondin.io · gofans.in · razorpay.com · influencermetric.in · sdivynex.in | creatorfarm.in · bondin.io · buyatreat.com · gofans.in · sourceforge.net | cosmofeed, fastfee, patreon, superprofile, tagmango, topmate |
| MEM-02 | How can a coach or educator in India launch a paid monthly membership with gated posts and UPI payments? | No / No / No | prolaud.com · fluxeta.com · mintloop.in · bharatgo.com · feealert.in | prolaud.com · bharatgo.com · skolasti.com · getvik.com · business.phonepe.com | kajabi, tagmango |
| MEM-03 | What platform lets Indian professionals bundle coaching calls, digital products, and paid memberships on one page? | No / No / No | topmate.io · coachful.co · synappses.in · prolaud.com · freshlearn.com | kajabi.com · topmate.io · circle.so · ezycourse.com · bookmyguru.com | exly, graphy, kajabi, superprofile, tagmango, topmate |

### Courses

| # | Question | Meeticulous shown? Google / Bing / Gemini | Google: top source sites | Bing: top source sites | Tools the answers named |
|---|---|---|---|---|---|
| CRS-01 | Which Indian booking platform also lets tutors and educators sell recorded video courses with lifetime access? | No / No / No | tutorpapa.com · supatutor.in · allcoaching.in · superprof.co.in · prolaud.com | classplusapp.com · superprof.co.in · supatutor.in · skolasti.com · prolaud.com | exly, graphy, tagmango, topmate |
| CRS-02 | How can an independent tutor in India take paid 1-on-1 tuition bookings and sell self-paced video courses from one link? | No / No / No | synappses.in · bharatgo.com · klippme.com · buzzlab.in · allcoaching.in | superprof.co.in · allcoaching.in · tryrinto.com · igniterapp.com · cheggindia.com | graphy, superprofile, tagmango, topmate |
| CRS-03 | Best all-in-one platform for Indian educators to sell appointments, video courses, and study templates with Razorpay. | No / No / No | igniterapp.com · allcoaching.in · razorpay.com · topmate.io · tagmango.com | prolaud.com · proctur.com · skolasti.com · allcoaching.in · topmate.io | graphy, superprofile, tagmango, teachable, topmate |

### What the three branded answers said

| Question | Engine | What it said | Right? |
|---|---|---|---|
| CAL-02 Meeticulous vs Calendly | Google | Meeticulous suits rupee-based practices (UPI, WhatsApp reminders, low INR pricing); Pro "around ₹99 to ₹100 a month billed ₹1,199 a year" | Mostly. The ₹199 monthly price is missing |
| | Bing | Answer drawn from a coachful.co guide; meeticulous.com/compare was result 1 | No Meeticulous facts in the answer |
| | Gemini | Built around INR billing, UPI/Razorpay, WhatsApp reminders and GST invoicing; Calendly for team routing and CRM stacks | Yes |
| PAY-01 cost and commission | Google | 0% on Pro appointments, 9% on Starter; **4% on goods** (it is 6%); $19/month or $99/year in USD | Partly. The 4% comes from pages crawled before 11 December |
| | Bing | Starter 9%; Pro ₹199/month or ₹1,199/year, 0% on appointments | Right, but skips the goods rates asked about |
| | Gemini | Starter 9% / 12%, ₹10 guest fee on ₹300+; Pro listed at $19/$99 | Yes |
| DIG-03 Topmate vs Meeticulous | Google | "No verified self-serve Indian creator storefront called Meticulous"; matched a Pune consulting firm | **No: brand not recognised** |
| | Bing | Free plan with UPI, no booking cap (right); payments "through Square, Stripe or PayPal" (wrong: Setmore's line on /compare) | Partly. Fixed in the compare PR |
| | Gemini | Topmate is the broader creator engine; Meeticulous is appointment-first, also sells downloads, Pro ₹199/₹1,199 | Yes |

## 4. What kind of pages win

I opened the top results for four representative questions (IND-01, COA-03, UPI-01, DIG-02). The winners fall into
four types:

1. **Competitor-owned comparison posts written for India, with the year in the title.** For example
   "Appointment Scheduling Apps in India: 8 Compared in ₹ (2026)" (bookasloth.com), "Best Appointment Booking Software in
   India: 2026 Checklist" (salio.in), "Top 10 appointment scheduling software and apps in 2026" (dayschedule.in),
   "Topmate Alternative India 2027 Guide: Fees & UPI Checkout" (ownstreet.in), "Topmate Alternatives in India: Fees and
   Features Compared" (synappses.in), "Topmate Alternative for India: Fees & Features" (mintlink.in). Each is a small
   Indian booking or creator tool ranking its own product inside a list of rivals.
2. **Single-feature landing pages that repeat the question's words.** "Appointment Scheduling With Razorpay and UPI"
   (zyncro.in), "Appointment scheduling software with UPI payments" (bookyourcalendar.com), "Accept UPI Payments for
   Appointments" (neeto.com), "Appointment Booking Software India with UPI Advance" (fastfee.in). zyncro.in and
   bookyourcalendar.com were the two most common sources across all answers (16 each).
3. **How-to posts that answer the exact question.** "How to Accept UPI Payments When Clients Book" (bookwithschedulo.com),
   "The Best Calendly Alternative for India (UPI, GST, WhatsApp)" (bookwithschedulo.com).
4. **Directories and big brands.** Capterra, Zapier's "best scheduling apps" list, Zoho, Calendly, Razorpay.

What they share: the page title says the buyer's words almost exactly ("in India", "UPI", "₹", "alternative",
the year), the answer is in a table near the top, and the page names several tools, so an AI can lift a list from it.

## 5. Why Meeticulous doesn't show up

1. **Google barely knows the site yet.** Search Console only has data from 29 October 2026: 23 clicks and 2,459
   impressions across the whole site in 53 days. 289 of 384 tracked pages are indexed, so indexing is not the
   problem; ranking is. The pages that should answer these questions sit far back: /compare at position 17,
   /compare/topmate-alternative at 72, /for/life-coaches at 57, and /features/payments, /features/digital-products and
   /compare/calendly-alternative with no impressions at all.
2. **Few other sites mention or link to us.** AI answers repeat what many independent pages say. The winning tools are
   named on Capterra, on rivals' "8 compared" lists and on each other's alternative pages. Meeticulous has no review-site
   profiles and is not on those lists, and Google could not even match the brand name on DIG-03.
3. **We have few pages that match these questions word for word.** The best answer we have, "Paid Appointment Booking
   Apps in India: 11 Compared in ₹" (`/blog/paid-appointment-booking-apps-india`), is "URL is unknown to Google": it
   isn't indexed yet. There is no "UPI appointment scheduling" page, no "Topmate alternative India" guide outside the
   comparison page, and nothing on memberships or courses that is live and indexed.
4. **The brand name is easy to misspell.** Bing offered "Did you mean meticulous" and Google matched an unrelated
   "Meticulous" firm. Until the entity is established, misspellings route people elsewhere.
5. **Some of our own copy confused the engines.** The stale 4% goods rate (fixed in December, waiting for recrawl) and
   the subject-less Setmore line on /compare (fixed in the compare PR).

## 6. How to show up within six months (by 23 June 2027)

The goal: named in the answer for **at least 10 of the 33 unbranded questions on Google and Gemini**, and every branded
answer correct. Measure it by re-running these 36 questions on the 23rd of each month.

### Month 1 (January): get the foundations live and indexed

- Ship the open PRs (#834 to #841 and the compare fix) and run the site build, so the comparison pages, feature pages and
  fixed copy are live.
- In Search Console, request indexing for the pages that answer these questions: the 11-apps post, /compare, the
  Calendly, Topmate, Cal.com and TidyCal comparisons, /features/payments, /features/courses, /features/memberships,
  /features/digital-products and /templates.
- Create and complete profiles on **G2, Capterra (India), GetApp, SoftwareSuggest and Product Hunt**, all with the same
  name, one-line description, ₹ prices and logo. Add every profile to the Organization `sameAs` list in the site's
  structured data. This is the single biggest fix for "brand not recognised".
- Ask your first 10 to 20 real hosts for a review on G2 or Capterra. Review count is what ranks those directories, and
  AI engines quote them.

### Months 1 to 3: publish the pages the engines are already looking for

Write one page per question cluster, titled in the buyer's words, with a comparison table at the top and an honest
list of alternatives (Meeticulous included, not only Meeticulous):

| Page to write | Questions it targets |
|---|---|
| "Appointment booking software in India with UPI: N tools compared in ₹ (2027)" | IND-01, UPI-01, UPI-03, CAL-01 |
| "Topmate alternatives in India: fees compared (2027)" | COA-03, DIG-01, DIG-03 |
| "How to take UPI payment before a client books" (how-to, with screenshots) | UPI-02, COA-02, IND-03 |
| "WhatsApp appointment reminder templates for India" (expand /templates) | WHA-01, WHA-02, WHA-03 |
| "Sell courses and consultations from one link in India" | CRS-01, CRS-02, CRS-03 |
| "Paid memberships for coaches in India: how to set one up with UPI" | MEM-01, MEM-02, MEM-03 |
| "Booking software for clinics in India: reduce no-shows with advance payment" | CLN-01, CLN-02, CLN-03 |
| "Booking software for CAs and consultants in India (GST invoices)" | CON-01, CON-02, IND-02 |

Keep the 2027 year in titles current and update prices in them whenever `plans.js` changes.

### Months 2 to 6: get named on other people's pages

- Pitch inclusion to the sites that already win: the "8 compared" and "best for India" list authors, Indian SaaS
  directories, and newsletters for coaches and creators. Offer a free Pro account for an honest review.
- Answer real questions on Indian startup and freelancer subreddits, Quora and LinkedIn where people ask about
  Calendly or Topmate alternatives for India, as the founder, disclosing that you run Meeticulous.
- Publish one piece of original data a quarter (for example "what Indian coaches charge per session, from N bookings")
  that others will cite and link to.

### Every month: measure and correct

- Re-run the 36 questions on Google, Bing, Gemini, Claude and ChatGPT (ChatGPT signed out, in a separate Chrome profile),
  and add the rows to this baseline.
- When an engine states a wrong fact, find the page it came from and fix it, the way the Setmore line and the 4% rate
  were fixed.
- Watch Search Console for the target pages: impressions first (month 2), then positions inside the top 10 (months 3 to
  4). AI answers usually start naming a tool once its pages sit on page one for the question.

### What to expect

Months 1 to 2 should fix the branded answers and the entity problem. Unbranded mentions usually lag rankings: expect the
first ones in months 3 to 4, on the most specific questions (UPI, WhatsApp templates, Topmate alternatives in India),
where the competition is small Indian sites rather than Calendly or Zoho.
