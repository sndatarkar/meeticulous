# Tithi sample questions: courses and digital products — answer sheet

_2026-12-18. Answers to the founder's and intern's test set (`Sample questions.pdf`: 30 course
questions and 30 product questions, six phrasings each: formal, casual, terse, three Hinglish).
Every answer was checked against the code, not the old help articles. Tithi gives these answers
from the help docs named in the Source column, in the language the guest wrote in (English or
Hinglish in English letters; the prompt rule is in `server/services/botService.js`)._

**Help docs behind these answers:** `docs/help/buying-video-courses.md` (new),
`docs/help/selling-video-courses.md` (new), `docs/help/buying-digital-products.md`,
`docs/help/selling-digital-products.md`, plus `pricing-and-commission.md`, `getting-paid.md`,
`gst-invoices.md`, `whats-not-supported-yet.md`.

Legend for **Route**: `doc` = answered by the model from the help doc; `pricing` = the canned
pricing reply (English only, see "Known misroutes"); `human` = the question contains a money word
(refund), so Tithi hands it to the team with the help article attached (by design, `SENSITIVE_RE`).

## Courses

| # | Question | Answer | Source | Route |
|---|---|---|---|---|
| 1 | What is a course? | A set of video lessons a host sells from their page. You pay once (or join free) and watch any time from your account. Some courses are a Google Drive folder the host shares with you instead. | buying-video-courses | doc |
| 2 | How does a course work / how do I buy and start? | Open the course, play any **Free preview** lesson, choose **Enroll now** (or **Get it free**), enter name, WhatsApp and email, enter the code we send (it signs you in), pay through Razorpay, then **Start watching**. It stays under **Library → Courses**. | buying-video-courses | doc |
| 3 | Where do I find the course I bought? | Sign in with the same WhatsApp number or email you used at checkout and open **Library → Courses** (`/user/courses`). The enrolment email also links to it. | buying-video-courses | doc |
| 4 | I paid but can't open the course | Wait a few minutes (we finish enrolment even if the browser closed). Check you're signed in with the same number/email; for a Drive course the host must share the folder with your Google email first. Don't pay again; contact Help with the payment ID. | buying-video-courses | doc |
| 5 | Course vs digital product? | A product is a file the buyer downloads (PDF, template, audio). A course is video lessons watched inside the buyer's account, no download, no expiry. | selling-video-courses | doc |
| 6 | How do I sell a course? | Dashboard → **Courses** → **Add a course**: title, language, price, summary, lessons (title + YouTube/Vimeo/Drive link + duration), overview, FAQ. Save, then switch it on: **new courses start hidden**. Paid courses need approved KYC. | selling-video-courses | doc |
| 7 | Commission on courses? | **12% on Starter, 6% on Pro, everything included** (gateway fee and TDS/TCS on us). You keep 88% / 94%: ₹880 or ₹940 on ₹1,000. No Platform Fee for the buyer. | selling-video-courses, pricing-and-commission | pricing (all 7 phrasings) |
| 8 | Can I offer a course for free? | Yes, set the price to 0. Learners still sign in with a code to enrol. A 100% promo code also works on a paid course. | selling-video-courses | doc (formal phrasing: pricing, see misroutes) |
| 9 | Course refund? | No self-serve refund. The team reviews each request, may consult the host. Full refund if charged twice or a fault on our side stops you watching; change of mind may be declined. A full refund removes the course. Contact Help; terms at `/refund`. | buying-video-courses, `client/src/pages/Refund.jsx` §6 | human ("refund" phrasings) / doc |
| 10 | When do I get paid for course sales? | Automatically, no withdraw button: each sale is held 7 days, then sent to your bank via Razorpay Route, once KYC is done and the payout account is active. **See gap G1.** | selling-video-courses, getting-paid | doc |
| 11 | Payment failed while buying a course | A failed payment doesn't enrol you or keep your money. Try again. If money left your account, don't pay again; contact Help with amount and date. | buying-video-courses | doc |
| 12 | Payment methods? | Razorpay: UPI, debit/credit cards, netbanking. Prices in rupees. | buying-video-courses | doc |
| 13 | Buy a course from outside India? | Not today: course checkout needs an Indian mobile number for the sign-in code, and payment is in rupees. With an Indian number and Indian UPI/card, yes. | buying-video-courses | doc |
| 14 | Account needed to buy a course? | You need to be signed in (the course lives in your account), but there's no separate sign-up: the checkout code signs you in. | buying-video-courses | doc |
| 15 | How long is access? | It doesn't expire: access lasts as long as the host keeps the course on Meeticulous. A full refund removes it. | buying-video-courses | doc |
| 16 | Watch on my phone? | Yes, in the phone's browser: sign in with the same number, **Library → Courses**. No app to install. | buying-video-courses | doc |
| 17 | Certificate? | No. Meeticulous doesn't issue course certificates. **Gap G4.** | buying-video-courses, whats-not-supported-yet | doc |
| 18 | Review a course? | Not yet; reviews are for completed bookings. **Gap G5.** | buying-video-courses, whats-not-supported-yet | doc |
| 19 | Course invoice? | Not from Meeticulous today: no Meeticulous fee on a course, so no GST invoice; the enrolment email and Razorpay receipt are the record. Business buyers can contact Help. **Gap G2.** | buying-video-courses, gst-invoices | doc |
| 20 | Change the course price after publishing? | Yes. New buyers pay the new price; existing buyers keep access and aren't charged again. | selling-video-courses | **pricing: wrong** (see misroutes) |
| 21 | See who bought my course? | **Courses** page shows the enrolment count. For a Drive course, open it to see **Buyers to share with** (name, Google email, date). Watch courses show a count only. | selling-video-courses | doc |
| 22 | How many courses can I create? | Unlimited, on Starter and Pro. | selling-video-courses | doc |
| 23 | What can I upload / size limit? | No video upload: each lesson is a YouTube, Vimeo or Google Drive link, so no video size limit on our side. Thumbnail: JPG/PNG/WEBP up to 2 MB. Use Unlisted on YouTube, "Anyone with the link" on Drive. | selling-video-courses | doc |
| 24 | Edit a published course? | Yes: lessons, links, text, price. Changes show as soon as you save; buyers see the updated lessons. | selling-video-courses | doc |
| 25 | Hide or delete a course? | **Hide** (Disable / switch off): off your page, no new buyers, existing buyers keep watching. **Delete**: permanent, and every buyer loses access. Hide, don't delete. | selling-video-courses | doc |
| 26 | KYC before earning? | For a paid course, yes: buyers can't pay until KYC is approved with PAN (plus GSTIN if registered). Free courses need none. KYC also sets up payouts. | selling-video-courses | doc |
| 27 | Contact the host about a course? | No in-app chat with hosts yet. Use the contact links on the host's page, or book a session. Payment/access problems: Help page. | buying-video-courses | doc |
| 28 | See what's inside before buying? | Yes: the course page lists every lesson, outcomes, what's included, overview and FAQs; **Free preview** lessons play before you buy. | buying-video-courses | doc |
| 29 | Course video not playing | Reload, check internet, turn off ad blockers, use **Open in new tab**, try another browser or phone. If one lesson still fails, the host's link may be private: tell the host or contact Help. | buying-video-courses | doc |
| 30 | Course not showing on my page | 1) New courses start hidden: switch it on. 2) Paid course and KYC not approved: buyers can't pay and it's not in Explore. 3) Check in a private window. Then contact Help. | selling-video-courses | doc |

## Digital products

| # | Question | Answer | Source | Route |
|---|---|---|---|---|
| 1 | What is a digital product? | A file a host sells or gives away from their page (ebook, PDF, template, worksheet, audio). The buyer pays or claims it and gets a secure download link. | selling-digital-products | doc |
| 2 | How does buying work? | **Buy now** / **Get it for free** → name, email, WhatsApp (and state if paid) → code sent to WhatsApp and email (skipped if signed in) → pay via Razorpay. The link shows at checkout and is emailed. | buying-digital-products | doc |
| 3 | How do I sell one? | Dashboard → **Products** → **Add a product**: title, type, price, description, overview, FAQ, what's included, upload the file. Save: it's live straight away. Paid products need approved KYC. | selling-digital-products | doc |
| 4 | Free digital product? | Yes, set the price to 0; buyers verify with a code and download without paying. | selling-digital-products | doc (formal phrasing: pricing, see misroutes) |
| 5 | File types and size? | **Up to 2 MB**; PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, ZIP, EPUB, MP3, PNG, JPG. Content must match the extension. **No video**: use a course. Thumbnail: JPG/PNG/WEBP up to 2 MB. _(Resolves the "under 2 MB but recordings" contradiction: audio recordings as MP3 under 2 MB yes, video no.)_ | selling-digital-products | doc |
| 6 | Download link expired | On the product's checkout page: **Already bought it? Get your link again**, enter the purchase email and the code sent to it, get a fresh link (24 h, 3 downloads). No need to contact the host. _(Resolves the contradiction: "contact the creator" was wrong.)_ | buying-digital-products | doc |
| 7 | Paid but no link | Wait a few minutes, check spam, then **Already bought it? Get your link again**. Don't pay again. Then contact Help with the payment ID. | buying-digital-products | doc |
| 8 | Payment failed | Purchase not completed, no link. A failed debit usually reverses on its own. Try again; if money doesn't come back, contact Help. | buying-digital-products | doc |
| 9 | Share the link / other device? | Any of your devices, while the link is valid and downloads remain. Don't share it: every download someone else makes uses one of your 3. | buying-digital-products | doc |
| 10 | Commission on products? | **12% on Starter, 6% on Pro, everything included**: keep 88% / 94% (₹880 / ₹940 on ₹1,000). | selling-digital-products, pricing-and-commission | pricing (6 of 7) / doc |
| 11 | Change price after publishing? | Yes. New buyers pay the new price; past buyers unaffected. | selling-digital-products | **pricing: wrong** (see misroutes) |
| 12 | Replace the file? | Yes, any time. Every download from then on, including new links for earlier buyers, gets the new file. | selling-digital-products | doc |
| 13 | Hide or delete? | **Disable** (hide): off your page, no new buyers, past buyers can still download and get new links. **Delete**: permanent, removes purchase records, past buyers lose the file. Hide if anyone bought it. _(Resolves the "if activation is available" hedge.)_ | selling-digital-products | doc |
| 14 | Who bought my product? | **Products** page shows purchase counts; every sale or free download emails you and rings the dashboard bell with the buyer's name and amount. No buyer list yet. **Gap G6.** | selling-digital-products | doc |
| 15 | When do I get product earnings? | Automatic, no withdraw button: held 7 days, then to your bank via Razorpay Route, once KYC is done. **See gap G1.** | selling-digital-products, getting-paid | doc |
| 16 | Extra fee for the buyer? | No. The buyer pays exactly the listed price; no Platform Fee on products (₹10 fee is appointments only). | buying-digital-products, pricing-and-commission | pricing (overview now says this) |
| 17 | Sign in to buy? | No account needed: confirm email and number with the code. Signed-in buyers skip the code. | buying-digital-products | doc |
| 18 | Review a product? | Not yet: the server supports verified-buyer product reviews but no screen lets a buyer write one. **Gap G5.** _(Resolves the "if supported" hedge.)_ | buying-digital-products | doc |
| 19 | Product invoice? | Not from Meeticulous today (no Meeticulous fee on products); confirmation email + Razorpay receipt are the record. **Gap G2.** | buying-digital-products, gst-invoices | doc |
| 20 | Product not showing | 1) Disabled on the **Products** page → **Enable**. 2) Save failed (missing field, file over 2 MB). 3) Paid and KYC not approved: not in Explore, buyers can't pay. | selling-digital-products | doc |
| 21 | How many products? | Unlimited on Starter and Pro. | selling-digital-products | doc |
| 22 | What can I sell? | Ebooks, guides, templates, worksheets, checklists, presentations, spreadsheets, audio, images, in the file types of Q5. Video lessons → course; live sessions → service. | selling-digital-products | doc |
| 23 | Where do buyers see it? | On your public page and at `meeticulous.com/<you>/products/<name>`; paid products also in Explore once KYC is approved. | selling-digital-products | doc |
| 24 | How many downloads? | 3 downloads per link, link valid 24 hours. Get a new link any time with **Already bought it? Get your link again**. | buying-digital-products | doc |
| 25 | Product refund? | Not refundable once the link is issued; full refund if charged twice, wrong amount, or a fault on our side; "materially different" is looked into. Contact Help; terms at `/refund`. | buying-digital-products, `Refund.jsx` §5 | human ("refund" phrasings) / doc |
| 26 | Download without paying? | No. Only buyers (or claimers of a free product) get a link, and each download is a short-lived link. | selling-digital-products | doc |
| 27 | Buy the same product again? | You can, but don't: a lost file or used-up link is replaced free with **Get your link again**. Buying again charges again. | buying-digital-products | doc |
| 28 | Duplicate a product? | Yes: **Duplicate** on the **Products** page opens a copy to edit and save. _(Resolves "if the Duplicate feature is available".)_ | selling-digital-products | doc |
| 29 | Discount coupon on a product? | Yes: **Discounts** in the dashboard (percent or flat, expiry, use limit, minimum). On a paid product the code must leave at least ₹1; to give it away, price it at 0. | selling-digital-products | doc |
| 30 | Paid plan needed to sell products? | No. Products are on both plans including free Starter; Pro lowers commission 12% → 6%. | selling-digital-products | doc |

## Retrieval check (Hinglish and terse phrasings)

Production retrieval today is **FTS only** (`search_kb_chunks`, English config, OR-match):
`VOYAGE_API_KEY` is not set on Render (checked 2026-12-18), so there is no vector search, and
`BOT_INTENT_ENABLED` is not set either. The check replayed the exact `search_kb_chunks` query
(same tsvector weights, same `plainto_tsquery` → OR rewrite, same `MIN_RANK` 0.01, top 8) over
these docs as chunked by `seedKnowledgeBase.js`, for all 420 phrasings.

- **415 / 420** retrieve the chunk that holds the answer in the top 8.
- The fix for the Hinglish misses was the smallest one: a one-line *Also searched as:* keyword
  line in four sections (course preview, course refund, product payment failed, buy again,
  product refund). Hinglish filler words (kya, hai, ho, ke, se) are kept out of those lines on
  purpose: putting them in made unrelated Hinglish questions match those sections.
- The 5 remaining misses still get a usable answer:
  - P2f "Ye kaise milega, process kya hai?" has no topic word at all. It works only inside a chat,
    where retrieval adds the guest's previous turns.
  - P6b "My link expired" retrieves the sellers' download-link section, which gives the same
    **Get your link again** answer.
  - P10f "Mujhe ek sale mein kitna paisa milega?" retrieves `pricing-and-commission` (88% / 94%).
  - P16e "Price ke upar koi fee toh nahi lagegi?" is caught by the pricing reply, which now says
    there's no Platform Fee on products.
  - P30c "Paid plan needed?" retrieves the course twin of the answer (both plans), which is also
    true for products.
- No `bot_faqs` row was added: FAQ answers are fixed English text, so they would answer a
  Hinglish question in English, and FTS already finds every answer.

## Known misroutes (need a founder decision: code change)

`pricingReply` in `server/services/botService.js` runs before retrieval and catches any question
with a price word (`price`, `charge`, `fee`, `commission`, `cut`, `percent`…). Its replies are
fixed English text.

- **Fixed here (copy only):** the "Two plans" overview it gives for commission questions said only
  "9% on appointments", so "commission on courses?" got a wrong number. It now gives 12% / 6% on
  products, courses and memberships, everything included, and no Platform Fee on goods.
- **Still wrong, 16 phrasings:** "change the price" questions (Courses Q20 ×7, Products Q11 ×7)
  get the plans overview instead of "yes, you can change it". "…free of charge?" (Courses Q8a,
  Products Q4a) gets the Starter-plan reply. Proposed fix (not applied: it changes bot routing):
  return `null` from `pricingReply` when the question is about changing a price or making an item
  free, so it falls through to the docs, e.g.
  `if (/\b(change|edit|update|badal\w*|free of charge)\b/.test(nq) && /\b(course|product|service|membership)s?\b/.test(nq)) return null;`
- The pricing and FAQ layers answer in English even when the guest wrote Hinglish. Only the
  model path follows the guest's language.

## Gaps (the product can't answer these yet: not guesses)

| # | Gap | What's true today | Where |
|---|---|---|---|
| G1 | **Goods payouts are off.** The help docs say product/course/membership sales are held 7 days, then paid out automatically through Razorpay Route. That's the code, but the `route_sale_payouts` flag is **OFF** in prod (checked 2026-12-18), so today no goods sale is transferred. Turn it on before these docs ship, or change the answer. | `courseController.js:671-675`, `paymentController.js:1315-1318`, `platformConfig.js:11` (7 days) |
| G2 | **No invoice for goods buyers**, but checkout promises one. Course checkout says "Receipt and invoice", "Needed for your GST invoice" and the enrolled page links **Invoice** to `/user/invoices`, which lists only booking and subscription invoices. Product checkout asks for state/GSTIN "for your GST invoice". No invoice is generated (product invoice only runs when `platformFee > 0`, which is always 0). | `CourseCheckout.jsx:437-466`, `CourseEnrolled.jsx:151-156`, `ProductCheckout.jsx:359`, `paymentController.js:1322`, `invoiceController.js:70` |
| G3 | **Deleting a course or product deletes its purchases** (`ON DELETE CASCADE`): buyers lose access, and the sale rows that payouts are computed from disappear. The docs tell hosts to hide instead; the delete button should probably be blocked once something has sold. | `v3.214_video_courses.sql:46`, `v1.6_catchup.sql:174` |
| G4 | No course certificates. | — |
| G5 | No course reviews; product reviews exist on the server (`POST /api/reviews` with `product_purchase_id`, `GET /api/products/purchased`) but no screen uses them, and there is no buyer Downloads page. | `reviewController.js:15-60`, `productController.js:474` |
| G6 | No buyer list for products (count + sale alerts only). | `Products.jsx:186` |
| G7 | **"File URL" products can't be downloaded.** The product editor lets a host paste an external file link instead of uploading, but the download endpoint signs every `file_url` as a Supabase Storage key, so an external link returns "File not found. Contact the seller." after payment. The docs don't offer File URL as an option. | `ProductEditor.jsx:273-281`, `productController.js:24-41, 264-269` |
| G8 | Download and expiry errors still tell the buyer to "Contact the seller" although the self-serve **Get your link again** exists. | `productController.js:256, 258` |
| G9 | Whether a card issued outside India works depends on the Razorpay account settings, which weren't checked. The docs say it "may be declined". | — |
| G10 | No in-app chat between a buyer and a host. | — |
