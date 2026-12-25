// /changelog releases — the public record of what changed in Meeticulous.
// Pure ESM data (no JSX/lucide) so scripts/prerender.mjs can import it to bake
// every /changelog/:version page. History starts at the Nov 1, 2026 launch;
// add new releases on top.
//
// VERSIONING (approved 2026-12-20, docs/CHANGELOG.md "Versioning"):
//   - A release NAME is a half-month cycle (1st–15th, 16th–end), named A→Z:
//     Agni, Brahmastra, Chakra, Dhanush, Eklavya, Falcon, Garuda, Himalaya,
//     Indra, Jatayu, Kavach, Lakshya, Meru, Nandi, Ojas, Pushpak, Qila, Rudra,
//     Surya, Trishul, Utkarsh, Vayu, Waman, Xitij, Yamuna, Zorawar.
//   - One name = one MINOR version (Agni 1.0, Brahmastra 1.1 …).
//   - A PATCH = one production ship (or a tight cluster of ship days) inside it.
//   - `date` = the day the last change in the entry reached production
//     (merge to main), never a merge-to-release date.
//   - A feature behind a feature flag is listed only from the release in which
//     the flag was switched on. Built-but-off features are never listed.
//
// `version` doubles as the URL slug: /changelog/1.0.0. KEEP IN SYNC with
// CHANGELOG_DATES in server/services/sitemapService.js (mirrored by hand).
// Version numbers retired by the 2026-12-20 renumbering redirect via
// RENAMED_VERSIONS below.
//
// `sections` uses only New / Improved / Fixed / Deprecated / Security. `tags`
// and `points` are derived from it. The FIRST non-empty section picks the road
// sign on /changelog:
//   New → destination board · Improved → KM stone · Fixed → turn sign · Security → shield.
// PR numbers for every line live in docs/CHANGELOG.md, not here.
const SECTION_ORDER = ['New', 'Improved', 'Fixed', 'Deprecated', 'Security'];

const RAW_RELEASES = [
  // ── Dhanush (1.3, 1.4) · Dec 16–31, 2026 ────────────────────────────────
  {
    version: '1.4.1', name: 'Dhanush', date: 'Dec 25, 2026',
    title: 'One 9% on Starter, a new pricing page and reviews you can turn off',
    sections: {
      New: [
        'On the free Starter plan, our 9% on appointments now covers the payment charge, GST, TDS and TCS. You charge ₹1,000, you get ₹910, with your PAN on file. Without a PAN, a higher TDS applies and the extra comes off your payout. It applies to bookings made from this release on.',
        'Hosts whose profession doesn’t allow client reviews can turn guest reviews off in Settings. Nothing is deleted, and they can be turned back on.',
        'Tithi and Shubham have new Community profiles that say what each can help with, with a calendar of their posts.',
        'Blog articles now show how many readers picked each reaction.',
      ],
      Improved: [
        'Redesigned the pricing page, with a full bill for a ₹1,000 appointment and a one-year comparison of Starter and Pro.',
        'All 36 profession pages now show both plans side by side, with Pro’s monthly price and the yearly charge below it.',
        'Redesigned Refer & earn: see what you earn, follow each invite, and pick from three ready-made WhatsApp messages.',
        'At login and checkout, a wrong code now shows the reason right under the boxes, and a correct one turns them green.',
        'On phones, pop-up messages now appear at the top of the screen, clear of the buttons and keyboard.',
        'Badge rarity now comes from how many hosts hold the badge.',
        'Tithi now replies to greetings in 13 languages.',
        'Pricing, plan and fee pages, help articles and guides now agree on prices and fees.',
      ],
      Fixed: [
        'Fixed the Pro card on the pricing page showing ₹1,199 a year while checkout charged the founding price of ₹899.',
        'Fixed checkout adding +91 twice when a phone filled in the number with its country code.',
        'Fixed product pages leaving out buyers’ star ratings in the version search engines read.',
        'Fixed visitors seeing that a host was waiting for our approval.',
      ],
    },
  },
  {
    // 1.4 while still in the Dhanush half-month: founder's call for this ship (2026-12-24).
    version: '1.4.0', name: 'Dhanush', date: 'Dec 24, 2026',
    title: 'Member passes, new pages and fairer late cancellations',
    sections: {
      New: [
        'A guest’s memberships now appear as member passes in folders: Free, Monthly, Yearly and Past.',
        'Hosts can choose a pass style for their membership and a colour for each tier.',
        'Hosts can close their public page; buyers keep access to what they paid for.',
        'Added Security, Features, and Cancellations and refunds pages.',
        'Added a free-or-Pro guide and step-by-step drawings to the homepage.',
        'Added a GST credit note when a refunded booking had an invoice.',
        'Added a links page with live times for a free demo.',
        'Added a guide to Cal.com alternatives in India.',
      ],
      Improved: [
        'Redesigned the homepage opening, the About page and the booking software page.',
        'Redesigned seven comparison pages: Calendly, Cal.com, Acuity, Setmore, SimplyBook.me, TidyCal and Zoho Bookings.',
        'When a guest cancels late, the host now receives the part of the price that is not refunded, after the usual deductions.',
        'Members-only posts in the Community have a new card that shows how to join.',
        'Tithi now reads the whole post and thread before replying, and answers refund questions from the help articles.',
        'Tithi’s profile now shows her real posts and replies, and says clearly that she is an AI.',
        'Members of a suspended host are told by email how to stop their payment.',
        'Membership refund wording now matches on every page, and hosts see a notice when their membership is not live yet.',
        'Updated plan, reminder, payout and pricing details across public pages, help and the blog.',
      ],
      Fixed: [
        'Fixed festival greetings and three other kinds of email to hosts and guests never being sent.',
        'Fixed membership tiers that nobody can join yet showing a price and an Unlock button.',
        'Fixed members not being told when Tithi replies to them.',
      ],
      Security: [
        'Your account now belongs to whoever proves its email or phone; hosts are signed out on other devices once at their next Google or LinkedIn sign-in.',
        'Product downloads are now checked against the paid order.',
        'Live support chat now uses private channels.',
        'One-time codes no longer appear in our message logs.',
      ],
    },
  },
  {
    version: '1.3.5', name: 'Dhanush', date: 'Dec 23, 2026',
    title: 'New menus, reviews on every listing and clearer cookie choices',
    sections: {
      New: [
        'Added reviews to service, product and course pages, including reviews from enrolled course buyers.',
        'Added search to the Community, with topics and an audience filter in the new top bar.',
        'Added new menus across the public site, and phone navigation with a More sheet for hosts.',
        'Added feature pages for courses and memberships, each with a demo you can try.',
        'Added comparison pages for Cal.com and TidyCal.',
        'Added eight guides to the blog on booking apps, UPI payments, reminders and selling courses.',
        'Members can now switch tier or billing period, change how they pay, or undo a cancellation themselves.',
        'Added two help articles on memberships: one for hosts, one for members.',
      ],
      Improved: [
        'Redesigned the Your page editor, with a live preview, LinkedIn connect and sheets that fit phones.',
        'Redesigned the homepage, and the Memberships page in the dashboard.',
        'Host pages have a compact header, and the bottom bar on phones has new icons.',
        'Service, product and course pages now carry the host’s own header, with a way back to their profile.',
        'A host’s badges page now shows their profile card beside the badges.',
        'Redesigned the footer on host pages, in the host’s own colour.',
        'New loading animation across the site, in the host’s own colour on host pages.',
        'Confirmation pop-ups open in the centre on desktop and slide up on phones.',
        'Community posts with collaborators show the co-author’s photo and a clearer byline.',
        'The booking page has a bigger calendar and a shorter summary; the service name opens its page.',
        'Membership tiers can now be published as live straight from the editor.',
        'Moving up a membership tier costs only the difference for the days left.',
        'Hosts can archive a membership tier without affecting the people on it.',
        'Public pages now say clearly that Pro’s 0% commission is on appointments.',
        'Updated 16 badge icons to sharper artwork.',
      ],
      Fixed: [
        'Fixed the GST calculator offering old rates; it now uses 0%, 5%, 18% and 40%.',
        'Fixed public pages disagreeing on reminder times, the free WhatsApp reminder period and GST invoices.',
        'Fixed page views always showing as not tracked in Intelligence.',
        'Fixed setup reminders not reaching hosts who have no phone number saved.',
        'Fixed a membership tier being deletable while it still had members.',
        'Fixed the action icons in the Services, Products and Courses lists shrinking or vanishing on laptops.',
      ],
      Security: [
        'Google Analytics, Meta, Clarity and PostHog now load only after you allow them in the cookie choices.',
        'Updated the privacy page to describe how those choices work.',
      ],
    },
  },
  {
    version: '1.3.4', name: 'Dhanush', date: 'Dec 20, 2026',
    title: 'QR cards, a simpler first day and a new changelog',
    sections: {
      New: [
        'Added a QR kit for hosts: three QR styles, countertop and visiting cards, and SVG, PNG or print-ready PDF downloads.',
        'Added topic tabs you can pin in the Community, with a filter for hosts or guests.',
        'Added a road-trip changelog with release names, a What’s new panel in the dashboard and an RSS feed.',
      ],
      Improved: [
        'New hosts now see how to share their booking link first on Today, without empty number tiles.',
        'Added quick price choices when you create your first service.',
        'New hosts now start on India time (IST); you can change it on the availability page.',
        'Updated the app icon.',
      ],
      Fixed: [
        'Fixed onboarding saying Google Calendar was connected when it was not.',
      ],
    },
  },
  {
    version: '1.3.3', name: 'Dhanush', date: 'Dec 19, 2026',
    title: 'Fairer plan limits and share cards',
    sections: {
      Improved: [
        'Social links and testimonials are now unlimited on every plan.',
        'Pro now keeps working for 3 days while a failed renewal payment is retried.',
        'Every plan-limit message now links to the Pro plan.',
        'Added branded preview cards when public pages are shared on WhatsApp, LinkedIn, Facebook and X.',
        'Updated the footer: one colour, every profession page listed, and a short footer on host pages.',
      ],
      Fixed: [
        'Fixed downloads of products that use a linked file URL.',
        'Fixed course and product checkout promising a GST invoice that is not issued.',
        'Fixed a course or product that has already sold being deletable.',
        'Fixed guests without an email address not being told when their booking was moved.',
        'Fixed the dashboard showing Pro after the plan had expired.',
      ],
      Security: [
        'Guest phone numbers in host transactions now stay hidden until shortly before the booking.',
      ],
    },
  },
  {
    version: '1.3.2', name: 'Dhanush', date: 'Dec 18, 2026',
    title: 'One checkout for everything',
    sections: {
      New: [
        'Added one shared checkout for service bookings, products, courses, memberships and Pro.',
        'Added a commission tax invoice for product, course and membership sales.',
        'Added question-and-answer sections to Explore results and service pages.',
      ],
      Improved: [
        'Pricing pages, dashboards and admin now show the same commission rates.',
        'Improved blog search: every word must match, related words count, and empty results suggest guides.',
        'Updated the site footer to six columns with links to every Explore page.',
      ],
      Fixed: [
        'Fixed blog links that pointed at retired posts.',
      ],
    },
  },
  {
    version: '1.3.1', name: 'Dhanush', date: 'Dec 17, 2026',
    title: 'A new Explore, badge pages and a new blog list',
    sections: {
      New: [
        'Added one Explore page to search services, hosts, courses and products, with filters and suggestions.',
        'Added public badge pages with a podium for the first hosts to earn each badge.',
        'Added a new blog list page with search and topics.',
      ],
      Improved: [
        'Team picks on Explore are now labelled, and Meeticulous’s own accounts are never picked.',
        'Tithi now answers from help articles before passing you to the team.',
        'Blog pages load right-sized images on phones.',
        'Marketing pages now mark integrations that are not built yet as Planned, or no longer list them.',
      ],
      Fixed: [
        'Fixed the phone keyboard hiding buttons and the tab bar, and forms being cleared by pull-to-refresh.',
        'Fixed names showing as “Dr.” in greetings and emails.',
      ],
      Security: [
        'Link previews no longer fetch addresses on private networks.',
      ],
    },
  },
  {
    version: '1.3.0', name: 'Dhanush', date: 'Dec 16, 2026',
    title: 'Redesigned emails, a new invoice and member access fixes',
    sections: {
      New: [
        'Added emails for a failed guest payment, a host page going live, new members-only posts and new members.',
        'Added a Pro offer page that Starter hosts see first when they choose Upgrade.',
        'Added overviews, outcomes, included items and FAQs to course and product pages.',
        'Added a new blog post page with comments and reactions from verified readers.',
      ],
      Improved: [
        'Moved 77 emails, including community and festival emails, to the new email design.',
        'Updated the GST tax invoice layout.',
        'Rupee amounts now use Indian digit grouping, for example ₹1,00,000.',
        'The booking page opens with a compact header so the calendar is visible straight away.',
        'Product and course pages keep the price and Buy button in view while you scroll.',
        'Connect LinkedIn on a badge page now links your account and returns you to the badge.',
      ],
      Fixed: [
        'Fixed paying members being unable to open members-only posts or see their memberships.',
        'Fixed hosts being told their plan was paused when a renewal payment failed.',
        'Fixed unsubscribe having no effect on six community emails.',
        'Fixed the first membership payment being reported as a renewal.',
        'Fixed course access not opening when only the payment confirmation from Razorpay arrived.',
        'Fixed hosts’ Google connection being dropped after reconnecting.',
        'Fixed shared slot links stalling on the calendar.',
        'Fixed floating buttons covering content on phones.',
        'Fixed TDS/TCS amounts set at booking being lost when the payment was captured.',
      ],
    },
  },

  // ── Chakra (1.2) · Dec 1–15, 2026 ───────────────────────────────────────
  {
    version: '1.2.3', name: 'Chakra', date: 'Dec 12, 2026',
    title: 'Member passes, a new course page and richer products',
    sections: {
      New: [
        'Added member passes: each membership tier has a pass, its own page, a checkout with yearly billing and a member number.',
        'Added joining a membership from the host’s page after confirming a one-time code sent by email.',
        'Added a new course page and checkout with delivery options, a compare-at price and course promo codes.',
        'Added richer product pages: included items, previews, FAQs, product discount codes, verified reviews and a Downloads library for buyers.',
        'Added a public Report a bug page.',
      ],
      Improved: [
        'Changed commission on products, courses and memberships to all-in (Starter 12%, Pro 6%): the gateway fee, GST on commission and TDS/TCS now come out of it.',
        'Selling paid products, courses and memberships now requires completed KYC.',
        'Your payout balance now includes product, course and membership earnings.',
        'Notifications are now grouped by day, and pop-up messages match the new design.',
        'The homepage loads faster with responsive images and preloaded fonts.',
      ],
      Fixed: [
        'Fixed membership access staying open after a full refund or after a failed renewal’s grace period.',
        'Fixed disputed product, course and membership sales being counted as payable.',
        'Fixed the booking code screen naming WhatsApp when the code was sent by email.',
      ],
      Security: [
        'An IP address is now blocked only after repeated attack patterns, not after a single suspicious request.',
      ],
    },
  },
  {
    version: '1.2.2', name: 'Chakra', date: 'Dec 10, 2026',
    title: 'New public pages and a lighter homepage',
    sections: {
      Improved: [
        'Redesigned all five public profile tabs and the service page: new sidebar, host card, sticky navigation and a mobile booking screen.',
        'Added page transitions on the public site and swipe-to-close sheets on phones; the site can be installed to the home screen.',
        'The homepage now loads about 0.25 MB of images instead of 9.5 MB, and text no longer jumps when fonts load.',
        'Open slots now show in soft rose; marigold marks highlights only.',
        'Book now and slot tiles in community posts open the booking page, and choosing a slot skips straight to details.',
      ],
      Fixed: [
        'Fixed bookings being created without a Google Meet link after a host signed in again.',
        'Fixed login codes not arriving when the main email provider reached its daily limit.',
        'Fixed star ratings counting sample reviews; only real reviews and consented testimonials are shown.',
      ],
    },
  },
  {
    version: '1.2.1', name: 'Chakra', date: 'Dec 9, 2026',
    title: 'A better support experience',
    sections: {
      New: [
        'Added support notifications: hosts get a bell alert and an email when the team replies to or resolves their request.',
        'Added support topics, expected reply times, a rating after a request is resolved, and a Reopen button.',
        'Added browser push alerts for new bookings, with an unread badge on the app icon.',
        'Added a Meeticulous app icon for browser tabs and home-screen installs.',
      ],
      Improved: [
        'Every 404 and 403 now uses the branded error page, and signed-in screens show a clear “no access” page.',
        'Improved contrast and keyboard navigation on public pages, with a skip link and a visible focus ring.',
        'Signing up with Google or LinkedIn now keeps the username you claimed and your Go Pro choice.',
        '/support now opens Help, or the dashboard chat for hosts.',
      ],
      Fixed: [
        'Fixed new hosts being unable to publish a first service whose title another host had already used.',
        'Fixed the onboarding preview not showing the default cover and mascot.',
        'Fixed Tithi forgetting earlier messages in a chat and losing hand-offs to the team.',
      ],
    },
  },
  {
    version: '1.2.0', name: 'Chakra', date: 'Dec 8, 2026',
    title: 'Booking widget, badges and redesigned emails',
    sections: {
      New: [
        'Added an inline booking widget: paste one snippet, or install the WordPress plugin, to show your booking page on your own site.',
        'Added badges for a business email, tenure, a featured testimonial and five-star reviews, with a Grow › Badges tab that shows your progress.',
      ],
      Improved: [
        'All emails now share one design, with Help, Privacy, Terms and Refunds links in the footer.',
        'Improved the product checkout: pick your state from a searchable list, see your billing address on the GST invoice, and see the Platform Fee and its GST on separate lines.',
        'Every pricing page now states the same plans and fees.',
        'Onboarding asks one question per screen, and the username check now matches what can be saved.',
        'Signed-in visitors can open the homepage; an Open App button takes them to their dashboard.',
        'Cancelled bookings now record who cancelled.',
        'Named our four mascots: Tara, Rupy, Ankur and Pal.',
      ],
      Fixed: [
        'Fixed new sign-ups failing at account creation.',
        'Fixed the review dialog not opening for guests on mobile.',
        'Fixed paid bookings showing “Free to cancel”.',
      ],
      Security: [
        'Tightened access to phone numbers and the checks on billing and payouts.',
        'Authenticator apps now show “Meeticulous” as the issuer for admin two-factor codes.',
      ],
    },
  },

  // ── Brahmastra (1.1) · Nov 16–30, 2026 ──────────────────────────────────
  {
    version: '1.1.6', name: 'Brahmastra', date: 'Nov 28, 2026',
    title: 'A new guest area and simpler fees',
    sections: {
      New: [
        'Added a redesigned guest area: your next session up front, Upcoming, Past and Cancelled bookings, and one page per booking with every action.',
        'Added cookie settings with Customize, Reject and Accept, and separate Analytics and Marketing choices.',
      ],
      Improved: [
        'Changed the guest Platform Fee to ₹10 including GST, with no fee on appointments under ₹300 or on products and courses.',
        'Changed commission on appointments: Starter 9%, Pro 0% Meeticulous platform commission.',
        'Tithi now replies to @mentions in any community reply thread and hands requests it can’t help with to the team.',
        'Starter is shown again under Pro in the homepage pricing section.',
        'Redesigned the account menu with your cover and photo, compact rows, and a fit for short screens.',
      ],
      Security: [
        'The Meta Pixel now loads only after a visitor allows Marketing cookies.',
      ],
    },
  },
  {
    version: '1.1.5', name: 'Brahmastra', date: 'Nov 27, 2026',
    title: 'Products, courses and memberships on your page',
    sections: {
      New: [
        'Added Products, Courses and Membership tabs to public host pages, each with its own link.',
      ],
      Improved: [
        'Service cards now show “You’ll get ₹X” after commission.',
        'Product and course links now use readable addresses, such as /name/products/slug.',
        'Dashboard metrics on phones show one per row, with no clipped labels.',
      ],
      Fixed: [
        'Fixed adding a new service or course from the Catalog doing nothing.',
        'Fixed the bottom tab bar being hidden behind pinned page buttons on phones.',
        'Fixed a white strip on the right edge of the dashboard on phones.',
      ],
    },
  },
  {
    version: '1.1.4', name: 'Brahmastra', date: 'Nov 26, 2026',
    title: 'The redesigned host dashboard',
    sections: {
      New: [
        'Added time off for part of a day, with a private reason; guests can no longer book inside it.',
        'Added a Your page editor in Grow, with a phone preview and a share kit (copy link, WhatsApp, QR code).',
      ],
      Improved: [
        'Redesigned the host dashboard: one highlight band per page, larger type and borderless cards.',
        'Schedule: tap a day to edit hours, see your week at a glance, and pick days off on a calendar.',
        'Bookings: your next booking up top, payment status on every row, search and a filter sheet.',
        'Clients: contact-style rows, win-back suggestions and a client profile with one-tap Message, Call and Email.',
        'Money: balance first, a payout timeline grouped by bank deposit, and a per-payment breakdown of commission, fees and tax.',
        'Insights: Overview, Revenue, Audience and Demand are now tabs on one page.',
        'Settings: one grouped list for Account, Notifications, Integrations, Plan & billing and Verification.',
        'Catalog: everything you sell in one list with type tabs, your own order and the price guests pay; coupons are now called Discounts.',
        'Updated the earnings calculator and pricing cards.',
      ],
      Fixed: [
        'Fixed pull-to-refresh on the host dashboard triggering mid-page on phones.',
      ],
    },
  },
  {
    version: '1.1.3', name: 'Brahmastra', date: 'Nov 25, 2026',
    title: 'Calendars, bookings and availability on phones',
    sections: {
      New: [
        'Added a Connected calendars card on Availability for Google Calendar; Apple and Outlook are marked as coming soon.',
      ],
      Improved: [
        'Bookings now has filterable stat cards, status pills with icons, and appointment cards on phones.',
        'Availability on phones shows one card per day, with Booking rules and Daily limits adjusted by − and + buttons.',
        'Dropdowns across the site now use one picker, with a searchable state list for billing.',
        'Today now shows a bookings-by-source chart and Meet and WhatsApp buttons on bookings; Starter hosts see a Pro offer.',
      ],
    },
  },
  {
    version: '1.1.2', name: 'Brahmastra', date: 'Nov 21, 2026',
    title: 'A clearer booking step and post collaborators',
    sections: {
      New: [
        'Added collaborators on community posts: tag up to two hosts who worked on a post with you.',
      ],
      Improved: [
        'The booking time step now shows service details on the left and the calendar and times on the right, in one column on phones.',
        'Updated the host profile card, grid cards and community feed.',
        'Form fields across the site now have the label above and a single bottom border.',
      ],
    },
  },
  {
    version: '1.1.1', name: 'Brahmastra', date: 'Nov 19, 2026',
    title: 'Numbers that line up',
    sections: {
      Improved: [
        'Dashboard headings and figures now line up across every section.',
        'Rebuilt the community feed on the new design.',
      ],
    },
  },
  {
    version: '1.1.0', name: 'Brahmastra', date: 'Nov 18, 2026',
    title: 'Memberships, discount codes and a new dashboard',
    sections: {
      New: [
        'Added memberships: hosts offer paid tiers with members-only posts, and guests subscribe monthly.',
        'Added discount codes for services.',
        'Added a redesigned host dashboard: Today, Bookings, Catalog, Clients, Money, Schedule, Grow and Settings on one layout with your real data.',
        'Added Insights: Overview, Revenue, Audience and Demand, plus community Activity, Answer and Spaces views.',
        'Added emails that ask guests for a review, send festival greetings and nudge hosts who have gone quiet.',
      ],
      Improved: [
        'TDS and TCS on host earnings now use the statutory rates (0.1% and 0.5%) instead of a flat 1% each.',
        'The host profile header now uses a text tab rail on desktop and a photo drawer with a bottom tab bar on phones.',
        'Updated profession pages with new hero images and corrected colours.',
        'The guest area now matches the host dashboard’s styling.',
      ],
      Fixed: [
        'Fixed the About page crashing on load.',
        'Fixed opening a client from a booking showing “not found”.',
      ],
    },
  },

  // ── Agni (1.0) · Oct 29 – Nov 15, 2026 (launch) ────────────────────────
  {
    version: '1.0.3', name: 'Agni', date: 'Nov 15, 2026',
    title: 'Courses, dashboard insights and Tithi on your bookings',
    sections: {
      New: [
        'Added video courses: Pro hosts sell courses and guests buy them from the host’s page.',
        'Added cancellation and refund terms at checkout, shown before guests pay.',
        'Added a plan comparison, a commission-paid meter and profile view counts to the dashboard.',
        'Added a views-to-bookings funnel for Pro hosts.',
        'Added a way to report a completed session that didn’t happen.',
        'Added your account manager’s card to the dashboard.',
        'Tithi can now look up your bookings, refunds and payouts, and resend confirmations and invoices on request.',
      ],
      Improved: [
        'The booking confirmation email now shows the cancellation terms; free bookings no longer show an invoice line.',
        'The dashboard sidebar is now one column, with money pages grouped together.',
        'Updated dashboard stat cards and setup progress.',
        'Public pages load faster under traffic spikes.',
      ],
      Fixed: [
        'Fixed Tithi replies appearing only after a refresh; they now show within seconds.',
        'Fixed dead links and wheel scrolling in the guest area.',
        'Fixed the phone field resetting on the profile page.',
      ],
    },
  },
  {
    version: '1.0.2', name: 'Agni', date: 'Nov 12, 2026',
    title: 'One login, a mobile app shell and safer data',
    sections: {
      New: [
        'Added a single login page for hosts and guests.',
        'Added a bottom tab bar and pull-to-refresh to the host and guest dashboards on phones.',
        'Added a go-live checklist to the dashboard home.',
        'Added a KYC prompt on every dashboard page, showing how much money is waiting for you.',
        'Added booking counts and a free-intro button to public profiles.',
      ],
      Improved: [
        'One-time codes are now entered in separate digit boxes.',
        'The booking time step now groups times by time of day.',
        'Updated the Settings page.',
        'The support team is now alerted when a chat has waited too long.',
      ],
      Fixed: [
        'Fixed contacts who had opted out being subscribed again.',
        'Fixed a rare duplicate payout transfer.',
        'Fixed booking lists showing the other party’s contact details.',
      ],
      Security: [
        'Restricted public access to profile data, enforced a Content Security Policy, and rate-limited public forms and one-time codes.',
        'Updated server dependencies with known vulnerabilities.',
        'Matured earnings are now held until KYC is approved.',
      ],
    },
  },
  {
    version: '1.0.1', name: 'Agni', date: 'Nov 4, 2026',
    title: 'A new design, LinkedIn sign-in and Community',
    sections: {
      New: [
        'Added Community, where hosts and guests post and reply.',
        'Added LinkedIn sign-in for hosts.',
        'Added a 60-day reminder trial: Starter hosts get reminders and reschedule alerts for 60 days from their first confirmed booking, with a countdown on the dashboard.',
        'Added a founding-price offer for the first 100 Pro hosts, with the spots left shown on pricing and upgrade pages.',
        'Added gifted Pro: hosts can receive complimentary Pro, extend it by sharing, and pay it forward.',
        'Added Pro pricing in US dollars for visitors outside India.',
        'Added a 16-colour profile palette for Pro hosts.',
        'Added a calendar step to onboarding.',
        'Added share images for host profiles and services.',
        'Added a page for reviewing Meeticulous itself.',
      ],
      Improved: [
        'Redesigned the home, about, careers and pricing pages.',
        'Redesigned the host dashboard, booking page, service page and host profile.',
        'Redesigned the sign-in and sign-up pages.',
        'Booking and account emails now use a new layout with illustrated headers.',
        'Raised the image upload limit from 2 MB to 5 MB.',
      ],
      Fixed: [
        'Fixed Google Calendar showing as connected when calendar access had not been granted.',
        'Fixed Pro hosts being locked out of Customers and Products.',
        'Fixed old blog links; removed posts now redirect to the blog.',
      ],
      Security: [
        'Restricted anonymous access to internal database functions and views.',
      ],
    },
  },
  {
    version: '1.0.0', name: 'Agni', date: 'Nov 1, 2026',
    title: 'Meeticulous is here',
    sections: {
      New: [
        'Launched Meeticulous: hosts publish services, guests book them, and payments go through Razorpay.',
        'Added one-click unsubscribe to marketing and lifecycle emails.',
      ],
      Improved: [
        'Renamed the plans to Starter and Pro.',
        'Account and booking emails now come from Meeticulous addresses and land in the Primary inbox; replies go to the team.',
        'Redesigned host onboarding into three screens.',
        'New usernames now default to your email handle plus four characters.',
        'Renamed the support assistant to Tithi.',
      ],
      Fixed: [
        'Fixed “Chat with Tithi” on the Help page not opening the assistant.',
      ],
    },
  },
];

export const RELEASES = RAW_RELEASES.map((r) => {
  const tags = SECTION_ORDER.filter((s) => r.sections[s]?.length);
  return { ...r, tags, points: tags.flatMap((s) => r.sections[s]) };
});

// Version numbers used before the 2026-12-20 renumbering whose slug no longer
// exists → the release that now holds that content. /changelog/<old> redirects.
// (Old 1.0.0, 1.1.0, 1.2.0, 1.2.1, 1.3.0 and 1.4.0 are reused by the new scheme and
// now show the new release of that number.)
export const RENAMED_VERSIONS = {
  '1.5.0': '1.1.0', '1.6.0': '1.1.1', '1.7.0': '1.1.2',
  '2.0.0': '1.1.3', '2.1.0': '1.2.0', '2.2.0': '1.2.3', '2.3.0': '1.2.3',
  '2.4.0': '1.3.0', '2.5.0': '1.3.1', '2.6.0': '1.3.3',
};

// Sort by date, newest first. `new Date('Jul 19, 2026')` parses the display
// string fine; sort is stable so same-day entries keep their authored order.
export const SORTED_RELEASES = [...RELEASES].sort((a, b) => new Date(b.date) - new Date(a.date));

// ISO yyyy-mm-dd for markup (<time dateTime>, JSON-LD). Built from the display
// string by hand (no Date) so a timezone can never shift the day. Returns
// undefined when the date does not parse, so a release is never given a
// made-up date.
const MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
export const releaseIso = (r) => {
  const m = /^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})$/.exec(r?.date || '');
  if (!m || !MONTHS[m[1]]) return undefined;
  return `${m[3]}-${String(MONTHS[m[1]]).padStart(2, '0')}-${m[2].padStart(2, '0')}`;
};

export const findRelease = (version) => SORTED_RELEASES.find((r) => r.version === version);

// People who worked on a release: credited on /changelog/:version and as a face
// stack beside the version number on each road sign. Photos are the person's own
// Meeticulous profile photo, copied into /public/changelog/people. No photo ->
// initials. `href` = their public Meeticulous page.
export const PEOPLE = {
  shubham: { name: 'Shubham Datarkar', role: 'Principal Engineer', photo: '/changelog/people/shubham.webp', href: '/sndatarkar' },
  aastha: { name: 'Aastha Nikhare', role: 'Product Designer', photo: '/changelog/people/aastha.webp', href: '/aastha-nikhare' },
  mohini: { name: 'Mohini Daf', role: 'Web Designer' },
};

// Every release credits the core team. Mohini worked on the Tithi (chatbot)
// releases 1.0.2 and 1.0.3 (numbered 1.3.0 and 1.4.0 before the renumbering), so those also credit her.
// A release can list its own people with `people: ['shubham', …]`.
const CORE_TEAM = ['shubham', 'aastha'];
const MOHINI_RELEASES = new Set(['1.0.2', '1.0.3']);

export const peopleFor = (r) => {
  const keys = r?.people || [...CORE_TEAM, ...(MOHINI_RELEASES.has(r?.version) ? ['mohini'] : [])];
  return keys.map((k) => PEOPLE[k]).filter(Boolean);
};

export const initialsOf = (name) => String(name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

// Release names ("towns" on the /changelog road trip), oldest first. `window`
// is the half-month cycle the name covers. Add the next one when its first
// release ships.
export const RELEASE_NAMES = [
  { name: 'Agni', window: 'Oct 29 – Nov 15, 2026', meaning: 'Fire, energy, transformation' },
  { name: 'Brahmastra', window: 'Nov 16 – 30, 2026', meaning: 'Supreme power' },
  { name: 'Chakra', window: 'Dec 1 – 15, 2026', meaning: 'Precision, movement, continuity' },
  { name: 'Dhanush', window: 'Dec 16 – 31, 2026', meaning: 'Strength, focus, direction' },
];

export const CATEGORIES = ['New', 'Improved', 'Fixed', 'Security'];

// Does a release match the trip planner? `kind` = a category or 'all';
// `query` = free text, every word must appear in the title or a line.
export const releaseMatches = (r, kind = 'all', query = '') => {
  if (kind !== 'all' && !r.sections?.[kind]?.length) return false;
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = [r.version, r.name, r.title, ...r.points].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
};

// Which mascot fronts a release page: the domain most of its lines are about
// (BRAND_RULES "Mascots": Rupy = money, Pal = bookings, Tara = insights / Pro,
// Ankur = growth). Counted by keywords per line; a tie goes to the earlier
// mascot in MASCOTS order.
export const MASCOTS = [
  { key: 'rupy', name: 'Rupy', words: /pay|payout|commission|invoice|gst|tds|tcs|kyc|fee|price|pricing|refund|checkout|earning|money|discount|coupon|membership|course|product|plan|₹/i },
  { key: 'pal', name: 'Pal', words: /book|calendar|slot|schedule|availability|reminder|guest|meet link|time off|reschedul|cancel|session/i },
  { key: 'tara', name: 'Tara', words: /insight|dashboard|pro\b|explore|search|analytics|views|funnel|tithi|notification|figures|numbers/i },
  { key: 'ankur', name: 'Ankur', words: /badge|profile|community|blog|share|onboarding|footer|go-live|collaborator|your page|public page|homepage|launch/i },
];
// Picked by hand for the releases so far; the keyword count is the fallback for
// a new release without an entry here.
const MASCOT_BY_VERSION = {
  '1.4.1': 'rupy', '1.4.0': 'rupy',
  '1.3.5': 'ankur', '1.3.4': 'ankur',
  '1.3.3': 'rupy', '1.3.2': 'rupy', '1.3.1': 'tara', '1.3.0': 'ankur',
  '1.2.3': 'rupy', '1.2.2': 'ankur', '1.2.1': 'tara', '1.2.0': 'pal',
  '1.1.6': 'pal', '1.1.5': 'ankur', '1.1.4': 'tara', '1.1.3': 'pal', '1.1.2': 'pal', '1.1.1': 'tara', '1.1.0': 'rupy',
  '1.0.3': 'tara', '1.0.2': 'pal', '1.0.1': 'ankur', '1.0.0': 'ankur',
};
export const mascotFor = (r) => {
  const picked = MASCOTS.find((m) => m.key === MASCOT_BY_VERSION[r?.version]);
  if (picked) return picked;
  const score = MASCOTS.map((m) => (r?.points || []).filter((p) => m.words.test(p)).length);
  return MASCOTS[score.indexOf(Math.max(...score))];
};

// ── Share text ─────────────────────────────────────────────────────────────
// X counts a link as 23 characters and most non-Latin symbols (₹, emoji) as 2.
// Twitter's weighting: these code-point ranges count 1, everything else 2.
const LIGHT = [[0, 4351], [8192, 8205], [8208, 8223], [8242, 8247]];
export const tweetLength = (text) => [...String(text)].reduce((n, ch) => {
  const c = ch.codePointAt(0);
  return n + (LIGHT.some(([a, b]) => c >= a && c <= b) ? 1 : 2);
}, 0);
const TWEET_MAX = 280;
const URL_WEIGHT = 23;

// "Meeticulous Dhanush – v1.3.1: A new Explore, …" plus as many of the
// release's lines as fit, leaving room for the link.
export const shareText = (r) => {
  const head = `Meeticulous ${r.name ? `${r.name} – ` : ''}v${r.version}: ${r.title}`;
  const room = TWEET_MAX - URL_WEIGHT - 2; // a blank line before the link
  let text = head;
  for (const p of r.points) {
    const next = `${text}\n• ${p}`;
    if (tweetLength(next) > room) break;
    text = next;
  }
  return text;
};
