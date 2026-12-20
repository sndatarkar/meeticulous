// Builds the post object for /blog/paid-appointment-booking-apps-india. Run: node docs/content/build-paid-booking-post.mjs > post.json, then replace the post in client/src/data/blogPosts.js.
// Worked-example numbers come from the same data the calculator uses.
import { APP_COSTS, monthlyCost } from '../../client/src/data/bookingAppCosts.js';

const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const worked = APP_COSTS.map((app) => {
  const cells = [20, 50, 100].map((b) => {
    const c = monthlyCost(app, b, 1000);
    return `${inr(c.total)} (${((c.total / (b * 1000)) * 100).toFixed(1)}%)`;
  });
  return [`${app.name} (${monthlyCost(app, 50, 1000).plan})`, ...cells];
});

const L = {
  razorpay: 'https://razorpay.com/pricing/',
  ecb: 'https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html',
  stripe: 'https://support.stripe.com/questions/supported-payment-methods-currencies-and-businesses-for-stripe-accounts-in-india',
  oidar: 'https://www.gstcouncil.gov.in/sites/default/files/e-version-gst-flyers/51_GST_Flyer_Chapter42.pdf',
  npci: 'https://www.npci.org.in/product/upi/product-statistics',
  topmate: 'https://topmate.io/fees',
  superprofile: 'https://superprofile.bio/in/pricing',
  zoho: 'https://www.zoho.com/bookings/pricing.html',
  dayschedule: 'https://dayschedule.com/pricing',
  calendly: 'https://calendly.com/pricing',
  calcom: 'https://cal.com/pricing',
  setmore: 'https://www.setmore.com/pricing',
  picktime: 'https://www.picktime.com/pricing',
  appointy: 'https://www.appointy.com/pricing/',
  simplybook: 'https://simplybook.me/en/pricing',
};

const APPS = [
  ['Meeticulous', 'meeticulous-paid-booking-for-independent-professionals'],
  ['Topmate', 'topmate-commission-only-with-a-marketplace'],
  ['SuperProfile', 'superprofile-bookings-inside-a-creator-store'],
  ['Zoho Bookings', 'zoho-bookings-pricing-in-india-and-razorpay'],
  ['DaySchedule', 'dayschedule-razorpay-or-cashfree-plus-whatsapp'],
  ['Calendly', 'calendly-in-india-usd-billing-no-upi'],
  ['Cal.com', 'cal-com-india-pricing-free-plan-with-payments'],
  ['Setmore', 'setmore-free-plan-no-indian-gateway'],
  ['Picktime', 'picktime-free-and-unlimited-but-paypal-only'],
  ['Appointy', 'appointy-100-free-bookings-usd-plans'],
  ['SimplyBook.me', 'simplybook-me-eur-pricing-and-whatsapp-credits'],
];

const slugOf = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const post = {
  slug: 'paid-appointment-booking-apps-india',
  title: 'Paid Appointment Booking Apps in India: 11 Compared in ₹ (2027)',
  date: 'Dec 20, 2026',
  icons: ['wallet', 'scale', 'calendar'],
  author: 'Shubham N Datarkar',
  readMins: 18,
  category: 'Comparison',
  image: null,
  ogImage: 'https://meeticulous.com/og/blog-paid-appointment-booking-apps-india.jpg',
  excerpt: 'Apps where clients pay by UPI when they book, compared in ₹ for Indian independent professionals: free-to-start plans, commission, GST and reminders.',
  summary: [
    '“Paid appointment” means your client pays when booking, not that you pay for the app. Meeticulous Starter and Topmate are free to start and charge only when a client pays.',
    'If your clients pay in rupees, pick an app where they pay by UPI inside the booking. Only five of the eleven apps here can do that.',
    'At 50 paid bookings of ₹1,000 a month, those five cost between ₹1,280 (Meeticulous Pro) and ₹7,080 (Topmate) a month. Commission is what makes the gap, not the subscription.',
    'Calendly, Cal.com, Setmore, Picktime and Appointy cannot take UPI at booking, and SimplyBook.me does not say it can. With those, you add a separate payment link, and clients can book without paying.',
    'None of the apps we checked issues a GST invoice to your client for your fee. If you are GST-registered, you still raise that invoice yourself.',
  ],
  body: [
    { p: '<b>What “paid appointment” means here:</b> an appointment your client pays for when they book. You do not have to pay to use these apps. Several, including Meeticulous, are free to start and charge only when a client pays you.' },
    { p: '<b>Short answer:</b> if you are an independent professional in India and your clients pay in rupees, choose an appointment scheduling app that takes advance payment: the client pays by UPI inside the booking. Of the eleven apps below, five do that: Meeticulous, Topmate and SuperProfile with UPI built in, and Zoho Bookings and DaySchedule through your own Razorpay account. That is paid appointment booking for Indians: rupee prices, UPI at booking, and a client who has paid before you block the hour.' },
    { p: 'The deciding factor is how your clients pay. Rupees by UPI points to the Indian tools. Dollars by card, from clients abroad, points to Calendly or Cal.com. After that, the cheapest choice depends on how many paid bookings you take each month, because commission grows with your bookings and a subscription does not.' },
    { info: { title: 'How we compared', text: 'Prices were checked on each vendor’s own pricing and help pages on 20 December 2026 and re-checked on publishing. Every ₹ figure includes 18% GST. Dollar and euro prices use the [ECB reference rates](' + L.ecb + ') of 18 December 2026 (US$1 = ₹92.31, €1 = ₹98.81), plus a 3.5% + GST card forex markup (what SBI Card and ICICI charge; some cards charge less). The gateway charge is [Razorpay’s standard 2% + GST](' + L.razorpay + '); SuperProfile does not publish its rate, so we assume the same. Fees your client pays on top (such as Meeticulous’s or Topmate’s ₹10) and TDS/TCS are left out, because neither is a cost to you. Where a vendor does not publish a fact, the table says “Not stated”. Disclosure: Meeticulous is our product. We wrote its section to the same standard, limits included. Last updated: 20 December 2026.' } },
    { itemList: { name: 'The 11 apps compared', items: [] } },

    { h2: 'Paid appointment booking apps in India compared' },
    { p: 'The table shows the cheapest plan on which each app takes paid bookings, in rupees with GST. “UPI at booking” means the client can pay by UPI inside the booking flow, without leaving it for a separate link.' },
    { table: {
      head: ['App', 'Cheapest plan for paid bookings (₹/month, incl. GST)', 'UPI at booking', 'Commission per booking', 'WhatsApp reminders', 'GST invoice to your client', 'Free to start with paid bookings'],
      rows: [
        ['Meeticulous', '₹0 (Starter) or ₹199; ₹1,199 a year for Pro', 'Yes, built in (Razorpay)', '9% on Starter, 0% on Pro (GST included)', 'Yes: every booking on Pro, the first 60 days of bookings on Starter', 'No; GST invoice for its own commission', 'Yes'],
        ['Topmate', '₹0, no subscription', 'Yes, built in', '10% on your own link, 20% for marketplace buyers, + 18% GST; about 2% transaction charge', 'WhatsApp booking confirmation; reminders not stated', 'Not stated', 'Yes'],
        ['SuperProfile', '₹417 (₹4,999 a year) or ₹499 monthly, GST included', 'Yes, built in', '5% + GST', 'Not stated; email reminders', 'Not stated', 'No'],
        ['Zoho Bookings', '₹637 (Premium, yearly) or ₹850 monthly', 'Through your own Razorpay account', '0%', 'Premium, with your own WhatsApp Business account', 'Not stated', 'No'],
        ['DaySchedule', '₹825 (Professional)', 'Through your own Razorpay or Cashfree account', '0%', 'Yes, on paid plans', 'Not stated', 'No'],
        ['Calendly', '₹1,134 (Standard, yearly, billed in US$)', 'No', '0% (Stripe or PayPal fees apply)', 'No; email and SMS, WhatsApp only through add-ons', 'Not stated', 'No'],
        ['Cal.com', '₹0', 'No', '0% on Stripe and PayPal', 'Workflow messages with fixed text', 'Not stated', 'Card only (Stripe, PayPal), in practice clients abroad'],
        ['Setmore', '₹0; Pro ₹567 a user (yearly)', 'No', '0%', 'No; SMS not sent to +91 numbers', 'Not stated', 'Card only (Square, Stripe, PayPal), in practice clients abroad'],
        ['Picktime', '₹0; Starter ₹340 a user (yearly)', 'No', '0.5% on PayPal (Free, Starter), per its FAQ', 'No', 'Invoices, but GST fields not stated', 'PayPal only, which cannot take payments within India'],
        ['Appointy', '₹0 up to 100 bookings; Growth ₹2,267 (yearly)', 'No', 'Not stated', 'No; email and paid SMS', 'Tax by %, GST fields not stated', 'Square only, which does not operate in India'],
        ['SimplyBook.me', '₹1,445 (Basic, yearly, billed in €)', 'Not stated', '0%', 'Yes, paid credits (US$8 per 100)', 'Tax-rate invoices, GST fields not stated', 'No (10 bookings a month, no payments)'],
      ],
    } },
    { p: 'Sources: each app’s own pricing page, linked in its section below. Meeticulous figures are from our [pricing page](/pricing) and the [host fee schedule](/host-fees).' },

    { h2: 'What each app really costs at 20, 50 and 100 paid bookings' },
    { p: 'A subscription price tells you very little on its own. What matters is the total you pay each month: subscription, GST, commission, the gateway charge and, for tools billed in dollars or euros, your card’s forex markup. Here is that total for a practice charging ₹1,000 a session. The percentage is how much of your bookings the app and gateway take together.' },
    { table: { head: ['App (plan)', '20 bookings (₹20,000)', '50 bookings (₹50,000)', '100 bookings (₹1,00,000)'], rows: worked } },
    { p: 'Three things stand out. Commission-only apps are cheap to start and expensive to grow: Topmate takes the same 14.2% at every volume. Flat-fee apps get cheaper per booking as you grow. And the six tools at the bottom look cheapest only because the payment happens outside the booking, which is the problem this article is about. For them we assume the cheapest plan that handles your volume plus a separate Razorpay payment link.' },
    { p: 'Apps that collect the money for you also withhold tax from payouts: on Meeticulous, TDS of 0.1% (with PAN) and TCS of 0.5% (only if GST-registered). You claim it back in your returns, so it is not a cost, but each payout is smaller. Apps paying into your own Razorpay account withhold nothing.' },
    { calc: 'paid-booking-cost' },

    { h2: 'How the client pays: booking-to-payment flow' },
    { p: 'For a paid appointment, the order of events matters more than the price. If the slot is confirmed before money arrives, you are back to chasing payments over WhatsApp. UPI carries a huge share of everyday payments: NPCI recorded about 2,472 crore UPI transactions in November 2026 alone ([NPCI UPI statistics](' + L.npci + ')). A client on a phone should be able to pay by UPI without typing a card number.' },
    { table: {
      head: ['App', 'Paid before the slot is confirmed', 'UPI on mobile without a card', 'Where the money goes'],
      rows: [
        ['Meeticulous', 'Yes. A paid booking stays pending until the payment is verified', 'Yes', 'Razorpay Route to your linked account, released about 24 hours after the session'],
        ['Topmate', 'Yes, the client pays when booking', 'Yes', 'Your Topmate balance; withdrawals processed within 7 days'],
        ['SuperProfile', 'Yes, paid upfront', 'Yes', 'SuperProfile’s checkout, settled T+1 after KYC'],
        ['DaySchedule', 'Yes, confirmed when the payment succeeds', 'Yes, through your Razorpay or Cashfree', 'Your own gateway account'],
        ['Zoho Bookings', 'Payment is taken in the booking (Premium); confirmation rule not stated', 'Yes, through your Razorpay', 'Your own gateway account'],
        ['Calendly, Cal.com, Setmore, Picktime, Appointy', 'Card payment at booking, through Stripe, PayPal or Square; in practice only from clients abroad', 'No', 'Your Stripe, PayPal or Square account'],
        ['SimplyBook.me', 'Deposits or full payment on paid plans', 'Not stated', 'Your own processor (CCAvenue is among its India options)'],
      ],
    } },
    { p: 'One detail catches many Indian professionals out. [Stripe’s India support page](' + L.stripe + ') says it does not support UPI, netbanking or EMIs for India-based accounts, and new Stripe India accounts are by invitation only. Square does not take card payments in India, and PayPal stopped payments within India in April 2021. So “card payments” on a foreign tool usually means clients abroad, not your clients in Pune.' },
    { p: '<b>Razorpay fees on UPI and cards:</b> on Razorpay’s standard plan, UPI, Indian cards and netbanking all cost 2% + 18% GST (2.36%), international cards up to 3%, and money settles in two working days (T+2). UPI carries no MDR by RBI policy, but Razorpay still charges its 2% platform fee.' },

    { h2: 'No-show math: what paying at booking changes' },
    { p: 'This is an illustration, not a study. We found no published figure for no-show rates across private practices in India, so treat the 10% below as an assumption and replace it with your own.' },
    { ul: [
      'A therapist takes 40 bookings a month at ₹1,500 each.',
      'If 4 of them (10%) do not turn up and nothing was paid in advance, that is ₹6,000 of empty time a month, or ₹72,000 a year.',
      'If every client pays by UPI when booking and your policy keeps the fee for a no-show, those 4 slots are paid. If you allow a free reschedule instead, the slot is at least kept by someone committed to coming.',
    ] },
    { p: 'Reminders help, but they do not pay you for the hour. [Work out what no-shows cost your practice](/tools/no-show-cost-calculator) with your own numbers.' },

    { h2: 'Meeticulous: paid booking for independent professionals', },
    { p: '<b>Who it is for:</b> paid appointment booking for independent professionals in India: therapists, coaches, consultants, tutors, doctors and CAs who want clients to pay by UPI when they book. Meeticulous is our product.' },
    { p: '<b>Price in ₹:</b> Starter is free and charges 9% commission per paid appointment. Pro is ₹199 a month or ₹1,199 a year and charges 0% Meeticulous platform commission on appointments. Both prices include GST, and a founding offer of ₹899 a year for the first 100 Pro hosts was open when we checked. The client pays a ₹10 Platform Fee (GST included) on appointments of ₹300 or more. You pay the actual gateway charge, passed through at cost. Full details are on the [host fee schedule](/host-fees).' },
    { p: '<b>How payment at booking works:</b> the client picks a slot and pays by UPI, card or netbanking on Razorpay’s checkout. The booking is confirmed only after the payment is verified. Your payout goes to your Razorpay linked account about 24 hours after the session. See [how UPI payments at booking work](/features/payments).' },
    { p: '<b>Strengths:</b> pay-at-booking by UPI without opening your own gateway account; 0% platform commission on Pro; WhatsApp and email reminders 24 hours and 1 hour before (WhatsApp on every booking on Pro, for your first 60 days of bookings on Starter); TDS and TCS worked out for you and shown on your dashboard.' },
    { p: '<b>Limits:</b> payouts wait until your KYC is complete. Meeticulous issues a GST invoice for its own commission, not for your fee to your client. It is single-host (no multi-staff or round-robin), syncs with Google Calendar only (no Outlook or iCloud), has no mobile app, Zapier or public API, and is built for clients paying in India. It is also a young product with no marketplace audience of the size Topmate has. Full list: [what Meeticulous does not do yet](/help/docs/whats-not-supported-yet).' },
    { p: '<b>Choose it if</b> your clients pay in rupees. Stay on Starter until your paid bookings pass about ₹1,111 a month (Pro yearly) or ₹2,212 a month (Pro monthly); above that, Pro costs less than the 9%.' },

    { h2: 'Topmate: commission-only with a marketplace' },
    { p: '<b>Who it is for:</b> creators, mentors and coaches who want a page that works on day one and may find clients through Topmate’s marketplace.' },
    { p: '<b>Price in ₹:</b> no subscription. Per the [Topmate fees page](' + L.topmate + '), it takes 10% through your own link and 20% when a new buyer finds you through its marketplace, plus 18% GST on that fee, and a transaction charge of at least 2% (+ GST). On a ₹1,000 session through your own link, Topmate’s example leaves you ₹880 before GST. The buyer pays up to ₹10 extra.' },
    { p: '<b>Payment at booking:</b> yes, by UPI or card; Topmate collects the money and processes INR withdrawals within 7 days of your request.' },
    { p: '<b>Strengths:</b> nothing to pay until you earn; UPI built in; WhatsApp booking confirmation; pages for therapists, astrologers, CAs and tutors, and a marketplace that can send you new clients.' },
    { p: '<b>Limits:</b> the cost grows with every booking. At 50 bookings of ₹1,000 a month you pay about ₹7,080. It is Google Calendar only. It issues a monthly tax invoice for its own fee to creators with a GSTIN, but not, as far as its pages say, a GST invoice to your client.' },
    { p: '<b>Choose it if</b> you are testing paid sessions with a few bookings a month, or the marketplace is a real source of clients for you. More in our [Topmate alternative comparison](/compare/topmate-alternative).' },

    { h2: 'SuperProfile: bookings inside a creator store' },
    { p: '<b>Who it is for:</b> creators who sell on Instagram and want bookings next to their link-in-bio store and DM automation. SuperProfile is run by Cosmofeed Technologies, so Cosmofeed sign-ups now land here, and we have not listed Cosmofeed separately.' },
    { p: '<b>Price in ₹:</b> the free plan cannot publish paid sessions. Basic is ₹499 a month (₹99 for the first month) or ₹4,999 a year, GST included, per [SuperProfile’s India pricing](' + L.superprofile + '). Indian accounts pay a 5% platform fee on sales, plus GST on that fee.' },
    { p: '<b>Payment at booking:</b> yes, through SuperProfile’s own checkout (UPI, cards, netbanking) after KYC, settled T+1. It does not publish its gateway rate.' },
    { p: '<b>Strengths:</b> bookings, a link-in-bio store and Instagram DM automation in one place; UPI checkout without your own gateway; T+1 payouts.' },
    { p: '<b>Limits:</b> reminders are by email; WhatsApp reminders are not mentioned. There is no free trial and subscriptions are not refundable.' },
    { p: '<b>Choose it if</b> bookings are one part of an Instagram-led creator business and you already use its store.' },

    { h2: 'Zoho Bookings: pricing in India and Razorpay' },
    { p: '<b>Who it is for:</b> clinics and small teams, especially if you already use Zoho products.' },
    { p: '<b>Price in ₹:</b> Zoho shows Indian visitors rupee prices. The plan that takes payments is Premium: ₹540 a user a month billed yearly, or ₹720 monthly, plus GST, per [Zoho Bookings pricing](' + L.zoho + '). That is ₹637 or ₹850 with GST. Basic (₹360 yearly) has no payments. The free plan is one user and one event type, without payments.' },
    { p: '<b>Payment at booking:</b> through your own Razorpay account (UPI comes from Razorpay’s checkout), Stripe, PayPal and others, one gateway at a time. Zoho takes no transaction fee.' },
    { p: '<b>Strengths:</b> no commission, rupee billing, native WhatsApp notifications on Premium (up to three reminders), and per-user pricing that suits a clinic with a front desk. A 15-day Premium trial.' },
    { p: '<b>Limits:</b> WhatsApp needs your own WhatsApp Business account, a verified Meta Business Manager and approved templates. You open and run your own Razorpay account, with its own KYC. Refunds are handled in the gateway. More in our [Zoho Bookings alternative comparison](/compare/zoho-bookings-alternative).' },
    { p: '<b>Choose it if</b> you run a multi-staff practice and can set up Razorpay and WhatsApp Business yourself. Against Calendly in India, Zoho Bookings costs less for paid bookings (₹637 vs ₹1,134 a month) and is the one of the two that can take UPI.' },

    { h2: 'DaySchedule: Razorpay or Cashfree, plus WhatsApp' },
    { p: '<b>Who it is for:</b> professionals who want a Calendly-style scheduler with Indian payments and are happy to run their own gateway account.' },
    { p: '<b>Price in ₹:</b> Professional is ₹699 a user a month plus 18% GST (₹825), per [DaySchedule pricing](' + L.dayschedule + '). The free plan has no payments or reminders. Paid plans come with a 7-day trial.' },
    { p: '<b>Payment at booking:</b> through your own Razorpay or Cashfree account; the booking is confirmed when the payment succeeds. DaySchedule takes 0% and never holds the money.' },
    { p: '<b>Strengths:</b> native WhatsApp reminders on paid plans, from DaySchedule’s number or your own (through the WhatsApp Cloud API, Wati or AiSensy); no commission.' },
    { p: '<b>Limits:</b> refunds are manual in your gateway dashboard; cancelling a booking does not refund it. Cancelling the subscription deletes your bookings and data.' },
    { p: '<b>Choose it if</b> WhatsApp reminders matter most to you and you already have, or are happy to open, a Razorpay account.' },

    { h2: 'Calendly price in rupees, and why there is no UPI' },
    { p: '<b>Who it is for:</b> consultants whose clients are mostly abroad and pay by card in dollars.' },
    { p: '<b>Price in ₹:</b> payments need the Standard plan, US$10 a seat a month billed yearly, per [Calendly pricing](' + L.calendly + '). With GST and a 3.5% + GST card markup that is about ₹1,134 a month. Calendly bills Indian cards in US dollars; the free plan has one event type and no payments.' },
    { p: '<b>Payment at booking:</b> Stripe or PayPal only, and Stripe on Calendly does not take INR. Calendly’s community team confirmed in December 2025 that it does not support UPI. The usual workaround is a Razorpay link on the confirmation page, which means a client can book without paying. For that workaround the free plan is enough, since Standard is only needed for payments inside Calendly.' },
    { p: '<b>Strengths:</b> the most polished scheduling experience here, with wide integrations; the free plan is enough for one discovery-call link.' },
    { p: '<b>Limits:</b> no native WhatsApp reminders; refunds are processed by hand in Stripe or PayPal. See our [Calendly alternative for India](/compare/calendly-alternative) for the rupee side.' },
    { p: '<b>Choose it if</b> your clients pay in dollars and you never need UPI.' },

    { h2: 'Cal.com India pricing: free plan with payments' },
    { p: '<b>Who it is for:</b> professionals with clients abroad who want a free, open-source scheduler they can also self-host.' },
    { p: '<b>Price in ₹:</b> the Individuals plan is free forever, with unlimited event types and Stripe or PayPal payments, per [Cal.com pricing](' + L.calcom + '). Teams is US$12 a user a month billed yearly (US$16 monthly).' },
    { p: '<b>Strengths:</b> unlimited event types and payments on the free plan, open source, and a self-hosting option.' },
    { p: '<b>Payment at booking:</b> card only, through Stripe, PayPal or Cal Pay. No Razorpay, Cashfree or UPI. With Stripe you can save a card and charge a no-show fee later, which is useful for clients abroad.' },
    { p: '<b>Limits:</b> WhatsApp workflow messages exist but use fixed text. For rupee clients you would add a separate payment link.' },
    { p: '<b>Choose it if</b> you want the best free scheduler for clients who pay by card, or you can self-host.' },

    { h2: 'Setmore: free plan, no Indian gateway' },
    { p: '<b>Who it is for:</b> small teams who want a free shared calendar and take payment some other way.' },
    { p: '<b>Price in ₹:</b> free for up to 4 users with unlimited appointments and card payments; Pro is US$5 a user a month billed yearly (about ₹567 with GST and forex), per [Setmore pricing](' + L.setmore + '). Setmore takes no commission.' },
    { p: '<b>Payment at booking:</b> by card through Square, Stripe, PayPal or LawPay, with no UPI and, in practice, nothing an Indian client can use.' },
    { p: '<b>Strengths:</b> four users and unlimited appointments free; deposits on Pro.' },
    { p: '<b>Limits:</b> Setmore’s SMS policy lists India (+91) among the countries its text reminders cannot reach, so Indian clients get email only.' },
    { p: '<b>Choose it if</b> you need a free shared calendar for a small team and collect payment some other way.' },

    { h2: 'Picktime: free and unlimited, but PayPal only' },
    { p: '<b>Who it is for:</b> class-based teachers and small teams on a tight budget.' },
    { p: '<b>Price in ₹:</b> free forever with unlimited appointments for up to 3 users. Starter is US$3 a user a month billed yearly (about ₹340), per [Picktime pricing](' + L.picktime + '). No trial, because the free plan is the trial.' },
    { p: '<b>Payment at booking:</b> PayPal on the free plan; Stripe and Square from Starter. Picktime lists UPI under its Stripe connector, but Stripe does not offer UPI to India-based accounts. Its FAQ says Picktime keeps 0.5% of PayPal payments on Free and Starter, while other Picktime pages say it keeps nothing; we report the higher figure.' },
    { p: '<b>Strengths:</b> unlimited appointments free, classes and resources, invoices on any plan.' },
    { p: '<b>Limits:</b> PayPal, its only free-plan option, cannot take payments within India; no WhatsApp reminders.' },
    { p: '<b>Choose it if</b> you run classes or a small team on a tight budget and take fees outside the booking.' },

    { h2: 'Appointy: 100 free bookings, USD plans' },
    { p: '<b>Who it is for:</b> salons, spas and studios with several staff or locations and clients who pay by card.' },
    { p: '<b>Price in ₹:</b> the free plan covers 1 staff member, 5 services and 100 appointments a month, with Square payments. Growth is US$19.99 a month billed yearly (about ₹2,267 with GST and forex), per [Appointy pricing](' + L.appointy + '). Its terms say prices exclude taxes. A 14-day trial on paid plans.' },
    { p: '<b>Payment at booking:</b> full prepayment, a fixed fee or a percentage, through Square, Stripe, PayPal or Authorize.Net. No UPI, and Square does not operate in India.' },
    { p: '<b>Strengths:</b> multi-staff and multi-location plans, deposits and in-app Stripe refunds.' },
    { p: '<b>Limits:</b> no Indian gateway. Reminders are email and pay-per-credit SMS. You can add a tax percentage, but GST invoice fields are not described.' },
    { p: '<b>Choose it if</b> you take under 100 bookings a month and your clients can pay by card.' },

    { h2: 'SimplyBook.me: EUR pricing and WhatsApp credits' },
    { p: '<b>Who it is for:</b> clinics and salons that want a full booking website with deposits.' },
    { p: '<b>Price in ₹:</b> the free plan allows 10 bookings a month with no online payments. Basic is €11.90 a month billed yearly for 100 bookings (about ₹1,445 with GST and forex), per [SimplyBook.me pricing](' + L.simplybook + '). It charges no transaction fee. A 7-day trial.' },
    { p: '<b>Payment at booking:</b> on paid plans, through processors SimplyBook.me lists for India, such as PayPal and CCAvenue. It does not say whether UPI works. Deposits can be kept on a no-show.' },
    { p: '<b>Strengths:</b> native WhatsApp messages at US$8 per 100, and invoices with tax rates. GST-specific fields (GSTIN, SAC, CGST/SGST split) are not described.' },
    { p: '<b>Limits:</b> euro pricing, no Razorpay, UPI not confirmed, and only 10 bookings a month on the free plan.' },
    { p: '<b>Choose it if</b> you want a full-featured booking site with deposits and are fine paying in euros.' },

    { h2: 'Best paid booking app by profession' },
    { p: 'Picks assume a solo professional with clients in India who should pay before the session. A clinic, a team or clients abroad change the answer, and the runner-up says how. There is more for [therapists](/for/therapists) and [coaches](/for/coaches), plus guides on [getting coaching clients](/blog/how-to-get-coaching-clients) and [starting yoga classes online](/blog/how-to-start-online-yoga-classes).' },
    { table: {
      head: ['Profession', 'Our pick', 'Runner-up', 'Why'],
      rows: [
        ['Therapists and psychologists', 'Meeticulous Pro', 'Topmate', 'Paid by UPI before the session, no platform commission on Pro, payout after the session. Topmate if you want its marketplace and accept 10–20%.'],
        ['Coaches and consultants', 'Meeticulous Pro', 'Calendly', 'Rupee clients pay at booking. Calendly only if most clients pay in dollars by card.'],
        ['Doctors and clinics', 'Zoho Bookings', 'Meeticulous Pro', 'Zoho for a multi-staff clinic that can run its own Razorpay and WhatsApp Business; Meeticulous for a solo doctor taking paid online consultations.'],
        ['Tutors', 'DaySchedule', 'Meeticulous Pro', 'DaySchedule’s WhatsApp reminders and no commission suit regular sessions; Meeticulous if you would rather not run your own gateway.'],
        ['Yoga and fitness', 'Meeticulous Pro', 'Picktime', 'Paid sessions by UPI. Picktime if you mostly need a free class timetable and collect fees separately.'],
        ['Fitness trainers', 'Meeticulous Pro', 'DaySchedule', 'Paid sessions by UPI; DaySchedule if WhatsApp reminders on your own number matter most.'],
        ['Astrologers', 'Topmate', 'Meeticulous Pro', 'Topmate has an astrologer page and a marketplace for new clients; Meeticulous once repeat clients make 10–20% commission costly.'],
        ['Lawyers and CAs', 'Meeticulous Pro', 'Zoho Bookings', 'A paid consultation by UPI from your own link, with no marketplace listing (the Bar Council and ICAI restrict soliciting work); Zoho for a firm with several partners.'],
        ['Creators', 'Topmate', 'SuperProfile', 'Topmate’s marketplace can bring buyers; SuperProfile if your sales start in Instagram DMs.'],
      ],
    } },

    { h2: 'Free appointment booking apps in India: what free really includes' },
    { p: '“Free” rarely means free paid bookings. Here is what each free plan lets you charge for:' },
    { ul: [
      'Takes UPI at booking on the free plan: Meeticulous Starter (9% commission) and Topmate (10–20% commission + GST). You pay per booking instead of per month.',
      'Takes card payments only, and in practice only from clients abroad: Cal.com, Setmore, Picktime (PayPal) and Appointy (Square, up to 100 bookings a month). Square does not operate in India and PayPal stopped payments within India in 2021.',
      'No payments on the free plan: Zoho Bookings, DaySchedule, Calendly, SimplyBook.me (also capped at 10 bookings a month) and SuperProfile (cannot publish paid sessions).',
    ] },
    { p: 'For a practice that is just starting, a commission-only free plan is the safest way to test paid sessions. Once bookings are regular, a flat monthly fee costs less.' },

    { h2: 'GST invoices for consultations and 18% GST on SaaS' },
    { p: 'Two different GST questions get mixed up here.' },
    { p: '<b>Your invoice to your client.</b> If your turnover from services crosses ₹20 lakh a year (₹10 lakh in some states), you must register for GST and issue tax invoices for your fees. Health care by an authorised medical practitioner is exempt from GST, so many doctors never need to register; check with your CA. None of the eleven apps says it issues a GST invoice to your client on your behalf. Meeticulous, Topmate and DaySchedule invoice you for their own fees, and if you are registered you can claim the GST on those invoices as input tax credit; Picktime, Appointy and SimplyBook.me can generate invoices with a tax rate, but do not describe GST fields. Our [GST calculator](/tools/gst-calculator) works out the tax on a fee.' },
    { p: '<b>GST on the software you buy.</b> Indian vendors add 18% GST to your subscription (Zoho and DaySchedule show prices before GST; SuperProfile and Meeticulous include it). For foreign tools billed in dollars or euros, a GST-registered buyer pays GST under reverse charge, as the [GST Council’s OIDAR guide](' + L.oidar + ') explains. Your card may also add a forex markup on every foreign-currency charge.' },

    { h2: 'Where Meeticulous fits, and where it doesn’t' },
    { p: 'Meeticulous is built for one job: paid appointment booking for independent professionals in India. Your client sees your rupee price, pays by UPI inside the booking, and you are paid after the session. On Pro, Meeticulous takes no platform commission on appointments.' },
    { p: 'It is not the right choice for everyone:' },
    { ul: [
      'If most of your clients pay in dollars from abroad, Calendly or Cal.com fit better.',
      'If you want a marketplace to bring you clients, Topmate has a far larger one.',
      'If you run a clinic with several staff sharing one calendar, Zoho Bookings is built for that.',
      'If you need a mobile app, Zapier, a public API or Outlook sync, Meeticulous does not have them yet.',
      'If you need a GST invoice to your client generated for you, no app here does that, including ours.',
    ] },
    { p: 'If it does fit, you can see the full [Meeticulous pricing](/pricing) and the [appointment reminders](/features/notifications) that go out today.' },

    { faqTitle: 'Paid appointment booking in India: FAQ', faq: [
      { q: 'Do I have to pay to use a paid appointment booking app?', a: 'No. “Paid appointment” means your client pays when booking, not that you pay for the app. Meeticulous Starter and Topmate are free to start and take a commission only when a client pays. A monthly plan, such as Meeticulous Pro at ₹199, makes sense once that commission costs you more.' },
      { q: 'Which appointment booking app takes UPI payments at booking in India?', a: 'Of the eleven apps we checked, Meeticulous, Topmate and SuperProfile take UPI inside the booking with no gateway account of your own. Zoho Bookings (Premium) and DaySchedule take UPI through your own Razorpay or Cashfree account. Calendly, Cal.com, Setmore, Picktime and Appointy do not offer UPI.' },
      { q: 'Can I collect UPI payments with Calendly in India?', a: 'Not inside Calendly. Its payments run through Stripe or PayPal on the paid Standard plan, and Stripe on Calendly does not take INR. Calendly’s community team confirmed in December 2025 that UPI is not supported. The workaround is a separate Razorpay link, which lets clients book without paying.' },
      { q: 'Is Zoho Bookings cheaper than Calendly in India?', a: 'Yes, for paid bookings. Zoho Bookings Premium, the plan that takes payments, is ₹540 a user a month billed yearly plus GST, about ₹637. Calendly Standard is US$10 billed yearly, about ₹1,134 with GST and a typical card forex markup. Zoho also connects to Razorpay for UPI; Calendly does not.' },
      { q: 'What commission does Topmate charge?', a: 'Topmate takes 10% of each sale through your own page or link and 20% when a new buyer finds you through its marketplace, plus 18% GST on that fee. A transaction charge of at least 2% plus GST also comes out of your earnings. There is no monthly subscription.' },
      { q: 'Is there a free appointment booking app in India that takes payments?', a: 'Yes, if you accept commission instead of a monthly fee. Meeticulous Starter (9% per paid appointment) and Topmate (10–20% plus GST) take UPI on a free plan. Cal.com, Setmore, Picktime and Appointy have free plans with card payments only, which in practice work for clients abroad, not by UPI.' },
      { q: 'Do booking apps send WhatsApp appointment reminders?', a: 'DaySchedule sends WhatsApp reminders on paid plans, Zoho Bookings on Premium with your own WhatsApp Business account, and SimplyBook.me through paid credits. Topmate sends a WhatsApp booking confirmation. Meeticulous sends WhatsApp and email reminders 24 hours and 1 hour before: on every booking on Pro, and for your first 60 days of bookings on Starter.' },
      { q: 'Do I need to issue a GST invoice for online consultations?', a: 'Only if you are GST-registered, which is required once your turnover from services passes ₹20 lakh a year (₹10 lakh in some states). Then you issue your own tax invoice to each client. None of the booking apps we compared issues that invoice on your behalf.' },
      { q: 'How do refunds and no-shows work when clients pay at booking?', a: 'You set the policy. Meeticulous’s standard policy refunds 100% if the client cancels 24 hours or more ahead, 50% at 6 to 24 hours, and nothing later or for a no-show. On Topmate you can keep the fee for no-shows on non-refundable sessions. DaySchedule refunds are manual in Razorpay.' },
      { q: 'When do I get paid?', a: 'It depends on who holds the money. Meeticulous releases your payout to your Razorpay linked account about 24 hours after the session, once KYC is complete. Topmate processes INR withdrawals within 7 days of your request. SuperProfile settles T+1. Apps that use your own Razorpay account follow Razorpay’s T+2 cycle.' },
    ] },

    { cta: { title: 'Take paid bookings by UPI', text: 'Set up a Meeticulous booking page free. Clients pay by UPI when they book, and Pro charges 0% Meeticulous platform commission on appointments.', href: '/become-a-host', label: 'Start free' } },
  ],
};

const h2s = post.body.filter((b) => b.h2).map((b) => b.h2);
post.body.find((b) => b.itemList).itemList.items = APPS.map(([name]) => {
  const h = h2s.find((t) => t.startsWith(name + ':') || t.startsWith(name + ' '));
  if (!h) throw new Error('no heading for ' + name);
  return { name, anchor: slugOf(h) };
});
process.stdout.write(JSON.stringify(post, null, 2));
