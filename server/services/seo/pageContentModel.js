// server/services/seo/pageContentModel.js
// DB-derived content model for host & service pages (spec: content source).
//
// WHY: Cloudflare 403-blocks the crawler UA, so host/service pages can't be fetched
// as HTML — they were audited meta-only (bodyCrawled:false), leaving our most
// important pages with no content / internal-linking / GEO analysis. We own the
// source data, so we reconstruct the page's *content signals* from the same DB
// payload the public page and prerender route render from. This is more accurate for
// our own content than scraping a JS-rendered SPA; the trade-off (documented in
// docs/seo-scoring-framework.md) is that it won't catch a client-render regression.
//
// Output shape mirrors seoParse.parse() so rules + scoring treat these pages like any
// body page: { headings, links:{internal,external}, images, wordCount, bodyText,
// entity:{type,name,author,sameAs,dates}, evidence:{reviewCount,avgRating} }.

const { roleFor, serviceSummary } = require('./catalogSeo');
const { parse } = require('./seoParse');
const SITE_URL = (process.env.SITE_URL || 'https://meeticulous.com').replace(/\/$/, '');

const clean = (s) => (s == null ? null : String(s).replace(/\s+/g, ' ').trim() || null);
const wc = (parts) => {
  const t = parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return { bodyText: t, wordCount: t ? t.split(' ').length : 0 };
};

// Identity links backing schema.org sameAs (entity-clarity + evidence signals).
// Host socials live in the profiles.social_links JSONB (keys: instagram/youtube/
// linkedin/facebook/twitter/website/github/email/whatsapp) — NOT flat columns.
// Keep only real http(s) identity URLs (drops email/whatsapp + blank fields).
// ponytail: add a key here if the socials object grows; no other change needed.
const IDENTITY_SOCIALS = ['instagram', 'youtube', 'linkedin', 'facebook', 'twitter', 'website', 'github'];
function sameAsFrom(row = {}) {
  const s = row.social_links || {};
  return [...new Set(
    IDENTITY_SOCIALS
      .map((k) => (typeof s[k] === 'string' ? s[k].trim() : ''))
      .filter((v) => /^https?:\/\//i.test(v)),
  )];
}

// Templated profile FAQ — MIRRORS client/src/utils/profileFaqs.js (kept identical
// so the crawler's answer-coverage/structure score reflects what the page renders).
// Only real profile data → the FAQPage schema always matches visible content.
function profileFaqs(host = {}, services = []) {
  const name = clean(host.name) || 'this host';
  const priced = (services || []).map((s) => Number(s && s.price)).filter((p) => p > 0);
  // Every listed service is free (none "price on request"): never tell the guest to pay.
  const allFree = !!(services && services.length) && services.every((s) => !(s && s.price_on_request) && !(Number(s && s.price) > 0));
  const faqs = [{
    q: `How do I book ${name}?`,
    a: allFree
      ? `Pick a service on ${name}'s page and choose a time that suits you. It is free to book, your booking is confirmed instantly and you get reminders before the session.`
      : `Pick a service on ${name}'s page, choose a time that suits you and pay securely online. Your booking is confirmed instantly and you get reminders before the session.`,
  }];
  if (services && services.length) {
    faqs.push(priced.length ? {
      q: `How much does ${name} charge?`,
      a: `${name} has ${services.length} bookable service${services.length > 1 ? 's' : ''}, starting from ₹${Math.min(...priced).toLocaleString('en-IN')}.`,
    } : {
      q: `What can I book with ${name}?`,
      a: `${name} offers ${services.length} bookable service${services.length > 1 ? 's' : ''} you can schedule directly on this page.`,
    });
  }
  const role = roleFor(host);
  if (role) {
    faqs.push({
      q: `What does ${name} do?`,
      a: `${name} is ${an(role)} ${clean(role)}${host.location ? ` based in ${clean(host.location)}` : ''} taking bookings on Meeticulous.`,
    });
  }
  if (!allFree) {
    faqs.push({
      q: 'Is payment secure?',
      a: 'Yes — payments are processed securely online and you receive booking confirmation and reminders automatically.',
    });
  }
  return faqs;
}

// Templated service FAQ — MIRRORS client/src/utils/serviceFaqs.js. Host-authored
// service.faqs ([{question,answer}]) always win; otherwise a data-derived set so the
// bot shell + FAQPage schema always carry real, extractable Q&A. Returns {q,a}.
function serviceFaqs(service = {}, vendor = {}) {
  const authored = (service.faqs || [])
    .filter((f) => f && (f.question || f.q) && (f.answer || f.a))
    .map((f) => ({ q: String(f.question || f.q), a: String(f.answer || f.a) }));
  if (authored.length) return authored;

  const name = clean(service.title) || 'this service';
  const provider = clean(vendor.name);
  const price = Number(service.price);
  // A free service never asks the guest to pay. MIRRORS client serviceFaqs.
  const free = !service.price_on_request && service.price != null && service.price !== '' && price === 0;
  const faqs = [{
    q: `How do I book ${name}?`,
    a: `${free ? 'Choose a time that suits you on this page. It is free to book.' : 'Choose a time that suits you on this page and pay securely online.'}${provider ? ` Your session with ${provider} is confirmed instantly,` : ` Your booking is confirmed instantly,`} with reminders before it starts.`,
  }];

  if (price > 0) {
    faqs.push({ q: `How much does ${name} cost?`, a: `${name} costs ₹${price.toLocaleString('en-IN')}, paid securely online when you book.` });
  } else if (service.price === 0) {
    faqs.push({ q: `Is ${name} free?`, a: `Yes — ${name} is free to book on Meeticulous.` });
  }
  if (service.duration) {
    faqs.push({ q: `How long is ${name}?`, a: `${name} runs for about ${service.duration} minutes, held ${service.meeting_mode === 'offline' ? 'in person' : 'online'}.` });
  }
  const inc = (service.included_items || []).filter(Boolean);
  if (inc.length) {
    faqs.push({ q: `What's included in ${name}?`, a: `${name} includes: ${inc.join(', ')}.` });
  }
  if (!free) {
    faqs.push({
      q: `Is payment secure?`,
      a: `Yes — payments are processed securely online and you receive booking confirmation and reminders automatically.`,
    });
  }
  return faqs;
}

// ── Catalog FAQ (products / courses / membership tabs, product + course pages) ──
// Visible 3–4 question FAQ built ONLY from real catalog data and how the purchase
// flow actually works (download link rules, course unlock, monthly billing and
// cancel-at-period-end). No refund question: there is no refund policy field to
// answer it from, and policy is never invented. MIRRORS catalogFaqs in
// client/src/utils/profileFaqs.js VERBATIM (bot shell renders the same Q&A).
const DOWNLOAD_A = 'Right after payment you get a secure download link on screen and by email. Each link works for 24 hours and up to 3 downloads, and you can request a fresh one from the product page.';
const COURSE_A = 'Log in and buy the course once. It unlocks on the course page straight away and stays in your account under My courses, so you can watch anytime.';
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const priceOf = (n) => (Number(n) > 0 ? inr(n) : 'free');
const listOf = (items, fmt) => items.slice(0, 5).map(fmt).join('; ');

// kind: 'products' | 'courses' | 'membership' | 'product' | 'course'
function catalogFaqs({ kind, host = {}, items = [], item = null, program = null } = {}) {
  const name = host.name || 'this host';
  const list = (items || []).filter((i) => i && (i.title || i.name));
  const paid = (arr, key = 'price') => arr.map((i) => Number(i[key])).filter((p) => p > 0);

  if (kind === 'products') {
    const p = paid(list);
    return [
      { q: `What digital products does ${name} sell?`, a: `${name} sells ${list.length} digital product${list.length === 1 ? '' : 's'}: ${listOf(list, (i) => `${i.title} (${priceOf(i.price)})`)}.` },
      { q: 'How do I get my download after paying?', a: DOWNLOAD_A },
      { q: 'How do I pay?', a: `Pay securely online with UPI, card or wallet${p.length ? `; prices start at ${inr(Math.min(...p))}` : ''}. Free products only need a one-time code sent to your email.` },
    ];
  }
  if (kind === 'courses') {
    const p = paid(list);
    return [
      { q: `What courses does ${name} offer?`, a: `${name} offers ${list.length} online course${list.length === 1 ? '' : 's'}: ${listOf(list, (c) => `${c.title} (${Number(c.lesson_count) || 0} lessons, ${priceOf(c.price)})`)}.` },
      { q: 'How do I get access after paying?', a: COURSE_A },
      { q: 'How much do the courses cost?', a: p.length ? `Courses start at ${inr(Math.min(...p))}. You pay once and keep lifetime access, with no subscription.` : 'These courses are free. Log in to unlock them.' },
    ];
  }
  if (kind === 'membership') {
    const prog = (program && program.name) || `${name}'s membership`;
    const perks = (t) => (Array.isArray(t.perks) && t.perks.length ? `: ${t.perks.join(', ')}` : '');
    const tierPrice = (t) => (t.type === 'free' || !(Number(t.price_inr) > 0) ? 'free' : `${inr(t.price_inr)}/month${Number(t.price_inr_yearly) > 0 ? ` or ${inr(t.price_inr_yearly)}/year` : ''}`);
    // The host's own questions first (v3.273).
    const own = (Array.isArray(program && program.faqs) ? program.faqs : []).filter((f) => f && f.question && f.answer).map((f) => ({ q: f.question, a: f.answer }));
    const anyPaid = list.some((t) => t.type !== 'free' && Number(t.price_inr) > 0);
    return [
      ...own,
      { q: `What do ${prog} members get?`, a: `${listOf(list, (t) => `${t.name} (${tierPrice(t)})${perks(t)}`)}.` },
      { q: 'How much does it cost?', a: anyPaid ? `${listOf(list, (t) => `${t.name}: ${tierPrice(t)}`)}.${list.some((t) => Number(t.price_inr_yearly) > 0) ? '' : ' Paid tiers are billed monthly.'}` : 'Joining is free.' },
      ...(anyPaid ? [{ q: 'Can I cancel?', a: 'Yes. Cancel anytime from My memberships in your account; your access stays on until the end of the period you have paid for.' }] : []),
      { q: 'How do I get access after joining?', a: 'Log in and pick a tier. Free tiers open instantly and paid tiers right after secure payment; member posts then unlock on this page.' },
    ];
  }
  if (kind === 'product' && item) {
    const authored = (item.faqs || [])
      .filter((f) => f && String(f.question || f.q || '').trim() && String(f.answer || f.a || '').trim())
      .map((f) => ({ q: String(f.question || f.q).trim(), a: String(f.answer || f.a).trim() }));
    if (authored.length) return authored;
    const t = item.title || 'This product';
    const desc = item.short_description || item.description;
    const inc = (Array.isArray(item.included_items) ? item.included_items : [])
      .map((x) => String(x || '').trim()).filter(Boolean);
    return [
      { q: `What's included in ${t}?`, a: `${t} is a ${String(item.type || 'digital product').replace(/_/g, ' ')} by ${name}.${desc ? ` ${String(desc).trim()}` : ''}${inc.length ? ` Includes: ${inc.join(', ')}.` : ''}` },
      { q: 'How do I get access after paying?', a: DOWNLOAD_A },
      { q: `How much does ${t} cost?`, a: Number(item.price) > 0 ? `${t} costs ${inr(item.price)}. Any platform fee and GST are shown before you pay.` : `${t} is free. Verify with a one-time code sent to your email to download it.` },
    ];
  }
  if (kind === 'course' && item) {
    const custom = item.public_details?.faqs;
    if (custom?.length) return custom.map(({ question, answer }) => ({ q: question, a: answer }));
    const t = item.title || 'This course';
    const lessons = (item.course_lessons || []).map((l) => l && l.title).filter(Boolean);
    const n = Number(item.lesson_count ?? lessons.length) || 0;
    return [
      { q: `What's included in ${t}?`, a: `${n} ${isOnline(item) ? 'part' : 'video lesson'}${n === 1 ? '' : 's'}${lessons.length ? `: ${lessons.slice(0, 5).join(', ')}${lessons.length > 5 ? ' and more' : ''}` : ''}${isOnline(item) ? ' in a shared Google Drive folder' : ''}.` },
      Number(item.price) > 0
        ? { q: 'How do I get access after paying?', a: isOnline(item) ? COURSE_ONLINE_A(name) : COURSE_A }
        : { q: 'How do I get access after enrolling?', a: isOnline(item) ? 'Your host shares the Google Drive folder with your Google email.' : 'Enroll for free to watch the lessons here or open them from My courses.' },
      { q: `How much does ${t} cost?`, a: Number(item.price) > 0 ? `${t} costs ${inr(item.price)}, paid once for lifetime access. Any platform fee and GST are shown before you pay.` : `${t} is free. Log in to unlock it.` },
    ];
  }
  return [];
}

// ── Catalog + profile sections (answer-first, self-contained, real data only) ──
// Clearly headed blocks a reader or an answer engine can lift on their own: what
// the item is, who made it, how you get it (the real purchase flow), and on the
// profile an "About" block of real stats. A section is omitted when its data is
// missing; nothing is invented. MIRRORS catalogSections + updatedLabel in
// client/src/utils/profileFaqs.js VERBATIM (the bot shell renders the same blocks);
// the parity fixture asserts both.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "Updated 27 Nov 2026" from an ISO timestamp (UTC date, so build box and browser agree).
function updatedLabel(ts) {
  const d = new Date(ts || '');
  if (!ts || Number.isNaN(d.getTime())) return '';
  return `Updated ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
// Newest updated_at among rows (ISO string) or ''.
function latestUpdate(rows = []) {
  return (rows || []).map((r) => r && r.updated_at).filter(Boolean).sort().pop() || '';
}

const an = (w) => (/^[aeiou]/i.test(String(w || '')) ? 'an' : 'a');
const TYPE_WORD = { pdf: 'PDF', template: 'template', ebook: 'eBook', prompt_pack: 'prompt pack', resource: 'resource', other: 'digital product' };
const DOWNLOAD_STEPS = (paid) => [
  'Enter your name, email and state.',
  'Verify with the one-time code sent to your email.',
  ...(paid ? ['Pay securely with UPI, card or wallet through Razorpay.'] : []),
  'Download straight away: the secure link shows on screen and arrives by email.',
  'Each link works for 24 hours and up to 3 downloads, and you can request a fresh one from the product page.',
];
// delivery_mode 'online' (v3.247): access is a shared Google Drive folder, not in-site video.
const isOnline = (item) => item && item.delivery_mode === 'online';
const COURSE_ONLINE_A = (name) => `After you pay, ${name} shares the course's Google Drive folder with the Google email you give at checkout. Open it any time from Your courses.`;
const COURSE_ONLINE_STEPS = (paid, name) => [
  'Enter your details and the Google email to share the folder with.',
  'If you are signed out, verify your email with the code we send.',
  paid ? 'Pay securely with UPI, card or netbanking through Razorpay.' : 'Unlock the course for free.',
  `${name} shares the Drive folder with that Google email.`,
  'Open it any time from Your courses.',
];
const COURSE_STEPS = (paid) => [
  'Sign in or verify your email at checkout.',
  paid ? 'Buy the course once, paying securely through Razorpay.' : 'Unlock the course for free.',
  'Every lesson unlocks on the course page straight away.',
  'The course stays in your account under My courses, so you can watch it anytime.',
];
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const rupee = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Who made it: only when there is something beyond a bare name to say.
function creatorSection(host = {}) {
  const name = host.name || 'The host';
  const prof = String(host.profession || '').trim();
  if (!prof && !host.tagline) return null;
  return {
    key: 'creator',
    heading: 'Who made it',
    paras: [
      `${name}${prof ? ` is ${an(prof)} ${prof}` : ''}${host.location ? ` based in ${host.location}` : ''}, selling on Meeticulous.`,
      ...(host.tagline ? [String(host.tagline).trim()] : []),
    ],
  };
}

// kind: 'profile' | 'products' | 'courses' | 'membership' | 'product' | 'course'
// Section shape: { key, heading, paras?: string[], list?: string[], steps?: string[] }
function catalogSections({ kind, host = {}, items = [], item = null, services = [], rating = null } = {}) {
  const name = host.name || 'this host';
  const list = (items || []).filter((i) => i && (i.title || i.name));
  const paidPrices = list.map((i) => Number(i.price)).filter((p) => p > 0);

  if (kind === 'profile') {
    const facts = [];
    const svc = (services || []).filter((s) => s && s.title);
    if (svc.length) facts.push(plural(svc.length, 'bookable service'));
    if (Number(host.booking_count) > 0) facts.push(`${plural(Number(host.booking_count), 'booking')} on Meeticulous`);
    if (rating && rating.count > 0 && rating.avg > 0) facts.push(`Rated ${Number(rating.avg).toFixed(1)} out of 5 from ${plural(rating.count, 'review')}`);
    if (Number(host.product_count) > 0) facts.push(plural(Number(host.product_count), 'digital product'));
    if (Number(host.course_count) > 0) facts.push(plural(Number(host.course_count), 'online course'));
    const since = host.created_at && !Number.isNaN(new Date(host.created_at).getTime()) ? new Date(host.created_at).getUTCFullYear() : null;
    if (since) facts.push(`On Meeticulous since ${since}`);
    if (!facts.length) return [];
    const prof = roleFor(host);
    return [{
      key: 'about',
      heading: `About ${name}`,
      paras: [`${name}${prof ? ` is ${an(prof)} ${prof}` : ' takes bookings on Meeticulous'}${host.location ? ` based in ${host.location}` : ''}.`],
      list: facts.map((f) => f.charAt(0).toUpperCase() + f.slice(1)),
    }];
  }

  if (kind === 'products' || kind === 'courses') {
    if (!list.length) return [];
    const products = kind === 'products';
    const from = paidPrices.length ? `, from ${rupee(Math.min(...paidPrices))}` : '';
    return [
      {
        key: 'intro',
        heading: products ? `About ${name}'s digital products` : `About ${name}'s online courses`,
        paras: [
          `${name} sells ${plural(list.length, products ? 'digital product' : 'online course')} on Meeticulous${from}.`,
          products
            ? 'Every product is a download: pay once and the link is yours, with nothing to subscribe to.'
            : 'Every course is a set of video lessons you buy once and keep, with nothing to subscribe to.',
        ],
      },
      products
        ? { key: 'access', heading: 'How buying works', steps: DOWNLOAD_STEPS(paidPrices.length > 0) }
        : { key: 'access', heading: 'How access works', steps: COURSE_STEPS(paidPrices.length > 0) },
    ];
  }

  if (kind === 'membership') {
    if (!list.length) return [];
    const anyPaid = list.some((t) => t.type !== 'free' && Number(t.price_inr) > 0);
    const anyFree = list.some((t) => t.type === 'free' || !(Number(t.price_inr) > 0));
    // A tier with a yearly price (v3.254) changes the billing + cancel lines; a
    // monthly-only program keeps the original copy word for word.
    const anyYearly = list.some((t) => t.type !== 'free' && Number(t.price_inr_yearly) > 0);
    return [{
      key: 'how',
      heading: 'How membership works',
      steps: [
        'Log in and pick a tier.',
        ...(anyFree ? ['Free tiers open instantly.'] : []),
        ...(anyPaid ? [anyYearly
          ? 'Paid tiers are billed monthly, or yearly where offered, through Razorpay and open as soon as the payment goes through.'
          : 'Paid tiers are billed monthly through Razorpay and open as soon as the payment goes through.'] : []),
        `Member posts from ${name} unlock on this page as soon as you join.`,
        ...(anyPaid ? [
          'Move up a tier any time: you pay only the difference for the days left on your current one.',
          anyYearly
            ? 'Cancel anytime from My memberships; your access stays on until the end of the month or year you have paid for.'
            : 'Cancel anytime from My memberships; your access stays on until the end of the period you have paid for.',
        ] : []),
      ],
    }];
  }

  if (kind === 'product' && item) {
    const t = item.title || 'This product';
    const type = TYPE_WORD[item.type] || TYPE_WORD.other;
    const paid = Number(item.price) > 0;
    const creator = creatorSection(host);
    const desc = item.short_description || item.description;
    const b = Number(item.file_size_bytes);
    const sizeLabel = !(b > 0) ? '' : b >= 1024 * 1024 ? `${(b / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB` : b >= 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;
    const inc = (Array.isArray(item.included_items) ? item.included_items : [])
      .map((x) => String(x || '').trim()).filter(Boolean);
    return [
      {
        key: 'included',
        heading: "What's included",
        paras: [`${t} is ${an(type)} ${type} by ${name}.`, ...(desc ? [String(desc).trim()] : [])],
        list: [
          `Format: ${type.charAt(0).toUpperCase()}${type.slice(1)}`,
          ...(sizeLabel ? [`File size: ${sizeLabel}`] : []),
          `Price: ${paid ? rupee(item.price) : 'Free'}`,
          'Delivery: instant download',
          ...inc,
        ],
      },
      ...(creator ? [creator] : []),
      { key: 'access', heading: 'How you get it', steps: DOWNLOAD_STEPS(paid) },
    ];
  }

  if (kind === 'course' && item) {
    const lessons = (item.course_lessons || []).map((l) => l && l.title).filter(Boolean);
    const paid = Number(item.price) > 0;
    const creator = creatorSection(host);
    return [
      ...(lessons.length || item.description || item.public_details?.outcomes?.length ? [{
        key: 'learn',
        heading: "What you'll learn",
        paras: item.description ? [String(item.description).trim()] : [],
        steps: item.public_details?.outcomes?.length ? item.public_details.outcomes : lessons,
      }] : []),
      ...(creator ? [creator] : []),
      { key: 'access', heading: 'How access works', steps: isOnline(item) ? COURSE_ONLINE_STEPS(paid, name) : COURSE_STEPS(paid) },
    ];
  }
  return [];
}

// ── Evidence lines (audit T-1 follow-up) ────────────────────────────────────
// The rendered page carries concrete facts the meta-only model used to drop: each
// service's price + duration, the hero stats (services / bookings / rating), and
// review text shown in quotation marks. Same data, same wording shape, so host/
// service mode scores evidence like the live page does. Real payload fields only.
const priceLabel = (s) => (s.price_on_request ? 'Price on request'
  : Number(s.price) > 0 ? rupee(s.price) : (s.price === 0 || Number(s.price) === 0 ? 'Free' : null));
function serviceLine(s) {
  return [clean(s.title), s.duration ? `${s.duration} min` : null,
    s.meeting_mode === 'offline' ? 'In person' : 'Online', priceLabel(s),
    Number(s.booking_count) > 0 ? `Booked ${Number(s.booking_count)}×` : null].filter(Boolean).join(' · ');
}
const quoted = (reviews = []) => (reviews || []).map((r) => clean(r && (r.comment || r.text))).filter(Boolean).map((t) => `“${t}”`);
function ratingLine(count, avg) {
  return count > 0 && avg > 0 ? `Rated ${Number(avg).toFixed(1)} out of 5 from ${plural(count, 'review')}.` : null;
}

function hostContent(payload) {
  const { host = {}, services = [] } = payload || {};
  const name = clean(host.name) || 'Host';
  const headings = [{ tag: 'h1', text: name }];
  if (host.profession) headings.push({ tag: 'h2', text: clean(host.profession) });
  const internal = [`${SITE_URL}/${host.username}`];
  const images = [];
  if (host.profile_image) images.push({ src: host.profile_image, alt: name });

  for (const s of services) {
    if (!s || !s.title) continue;
    headings.push({ tag: 'h2', text: clean(s.title) });
    if (s.slug) internal.push(`${SITE_URL}/${host.username}/${s.slug}`);
    if (s.thumbnail_url) images.push({ src: s.thumbnail_url, alt: clean(s.title) || '' });
  }

  // FAQ questions become extractable headings; answers feed body text — this is
  // what lifts the crawler's structure + answer-coverage dimensions.
  const faqs = profileFaqs(host, services);
  for (const f of faqs) headings.push({ tag: 'h3', text: f.q });

  const reviews = payload?.reviews || [];
  const bookable = services.filter((s) => s && s.title);
  const stats = [bookable.length ? plural(bookable.length, 'service') : null,
    Number(host.booking_count) > 0 ? plural(Number(host.booking_count), 'booking') : null].filter(Boolean).join(', ');
  const { bodyText, wordCount } = wc([
    host.bio, host.profession, stats ? `${stats}.` : null, ratingLine(reviews.length, payload?.avgRating),
    ...bookable.flatMap((s) => [serviceLine(s), serviceSummary(s)]),
    ...faqs.flatMap((f) => [f.q, f.a]),
    ...quoted(reviews),
  ]);

  return {
    headings, images, wordCount, bodyText, faqs,
    links: { internal: [...new Set(internal)], external: sameAsFrom(host) },
    entity: {
      type: 'Person', name, author: name, sameAs: sameAsFrom(host),
      dates: { published: null, updated: host.updated_at || null },
    },
    evidence: { reviewCount: reviews.length, avgRating: payload?.avgRating || 0 },
  };
}

function serviceContent(payload) {
  const { service = {}, vendor = {}, reviews = [], avgRating = 0 } = payload || {};
  const title = clean(service.title) || 'Service';
  const providerName = clean(vendor.name) || null;
  const headings = [{ tag: 'h1', text: title }];
  if (providerName) headings.push({ tag: 'h2', text: `With ${providerName}` });
  const internal = [];
  if (vendor.username) internal.push(`${SITE_URL}/${vendor.username}`);
  for (const s of payload.moreServices || []) if (vendor.username && s && s.slug) internal.push(`${SITE_URL}/${vendor.username}/${s.slug}`);
  const images = [];
  const thumb = service.seo_image || service.thumbnail_url;
  if (thumb) images.push({ src: thumb, alt: title });

  // FAQ questions become extractable headings; answers feed body text — this is
  // what lifts the crawler's structure + answer-coverage dimensions.
  const faqs = serviceFaqs(service, vendor);
  for (const f of faqs) headings.push({ tag: 'h3', text: f.q });

  // Reviews tab: per-star share + "% of guests recommend" (ServiceDetail.jsx ReviewsTab).
  const total = reviews.length;
  const breakdown = total ? (payload.ratingBreakdown || []).map((b) => `${b.star} star ${Math.round(((b.count || 0) / total) * 100)}%`) : [];
  const positive = (payload.ratingBreakdown || []).filter((b) => b.star >= 4).reduce((n, b) => n + (b.count || 0), 0);
  const recommend = total && positive ? `${Math.round((positive / total) * 100)}% of guests recommend this session.` : null;
  const hostStats = [Number(payload.totalBookings) > 0 ? `${payload.totalBookings} booked` : null,
    Number(payload.totalServices) > 0 ? plural(Number(payload.totalServices), 'service') : null].filter(Boolean).join(', ');
  const inc = (service.included_items || []).filter(Boolean);
  const { bodyText, wordCount } = wc([
    serviceLine(service), serviceSummary(service),
    service.description !== serviceSummary(service) ? serviceSummary({ title: service.title, description: service.description }) : null, ...inc,
    providerName, hostStats ? `${providerName || 'Host'}: ${hostStats}.` : null,
    ratingLine(total, avgRating), breakdown.length ? `${breakdown.join(', ')}.` : null, recommend,
    ...faqs.flatMap((f) => [f.q, f.a]),
    ...quoted(reviews),
  ]);

  return {
    headings, images, wordCount, bodyText, faqs,
    links: { internal: [...new Set(internal)], external: [] },
    entity: {
      type: 'Service', name: title, author: providerName,
      sameAs: [], dates: { published: null, updated: service.updated_at || null },
    },
    evidence: { reviewCount: reviews.length, avgRating },
  };
}

// Product, course, list and membership pages. `body` is the HTML our page builder serves to
// search engines (prerenderController.catalogBody), read like any fetched page, so the
// score can never drift from what is on the page. `m` is the resolver's answer.
function catalogContent(m, body) {
  try {
    const { host = {} } = m.payload || {};
    const page = parse(`<body>${body}</body>`);
    const reviews = m.extras?.reviews || [];
    return {
      headings: page.headings, images: page.images, wordCount: page.wordCount,
      bodyText: page.bodyText.slice(0, 4000), faqs: m.faqs || [],
      links: { internal: [...new Set(page.links.internal)], external: sameAsFrom(host) },
      entity: {
        type: m.tab ? 'CollectionPage' : m.kind === 'courses' ? 'Course' : 'Product',
        name: clean(m.item?.title || m.program?.name || page.h1[0]), author: clean(host.name), sameAs: sameAsFrom(host),
        dates: { published: m.item?.created_at || null, updated: m.item?.updated_at || m.program?.updated_at || latestUpdate(m.items) || null },
      },
      evidence: { reviewCount: reviews.length, avgRating: m.extras?.avgRating || 0 },
    };
  } catch {
    return null; // same fail-soft rule as build()
  }
}

// payload is the SAME object the prerender resolver returns (outcome.payload). Fail
// soft: an unknown type or empty payload returns null so the crawler falls back to
// meta-only signals rather than throwing mid-crawl.
function build(pageType, payload) {
  try {
    if (!payload) return null;
    if (pageType === 'host') return hostContent(payload);
    if (pageType === 'service') return serviceContent(payload);
    return null;
  } catch {
    return null;
  }
}

module.exports = { build, catalogContent, sameAsFrom, profileFaqs, serviceFaqs, catalogFaqs, catalogSections, updatedLabel, latestUpdate };
