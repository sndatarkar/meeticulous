/**
 * listNaming.js — names + slugs for the weekly "Best <profession> in <city>" lists.
 * PURE (tests/unit/listNaming.test.js).
 *
 * TWIN: client/src/pages/leaderboard/leaderboardSeo.js carries the same
 * titleCase / pluralize / visitWord / listSlug for the live /leaderboard hub, which
 * points its canonical at /lists/<slug>. Change both together — the slug MUST match.
 *
 * Naming: H1 = the search itself ("Best Physiotherapists in Nagpur"); the title adds
 * "Top N" (the other half of how people search) + the week, ≤ 60 chars.
 */

const SMALL = new Set(['and', 'of', 'in', 'for', 'the', 'a', 'an', 'to']);
const KEEP_UPPER = new Set(['AI', 'UX', 'HR', 'QA', 'IELTS', 'ENT', 'CA']);

const titleCase = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).map((w, i) => {
  const up = w.toUpperCase();
  if (KEEP_UPPER.has(up)) return up;
  const low = w.toLowerCase();
  return i > 0 && SMALL.has(low) ? low : low.charAt(0).toUpperCase() + low.slice(1);
}).join(' ');

// A practice ("Career Counselling", "Production") isn't a person → "<Name> Experts".
const ACTIVITY = /(ing|tion|ment)$/i;
const pluralize = (label) => {
  const t = titleCase(label);
  if (!t) return 'Professionals';
  if (ACTIVITY.test(t)) return `${t} Experts`;
  const words = t.split(' ');
  const last = words.pop();
  let p;
  if (/[^aeiou]y$/i.test(last)) p = `${last.slice(0, -1)}ies`;
  else if (/(s|sh|ch|x|z)$/i.test(last)) p = `${last}es`;
  else p = `${last}s`;
  return [...words, p].join(' ');
};

// Clinics, salons, spas → appointment; everyone else → session (BRAND_RULES "Words").
const APPOINTMENT = /(doctor|dentist|dermatolog|gyn|pediatric|paediatric|ophthalm|ent specialist|cardiolog|orthop|physician|vet|salon|spa|hair|makeup|nail|tattoo|clinic)/i;
const visitWord = (label) => (APPOINTMENT.test(String(label || '')) ? 'appointment' : 'session');

const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD')
  .replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');

// /lists/best-physiotherapists-in-nagpur · best-professionals-in-india
const listSlug = (professionLabel, citySlug) =>
  `best-${slugify(professionLabel ? pluralize(professionLabel) : 'professionals')}-in-${citySlug || 'india'}`;

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
const weekLabel = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/**
 * @param {object} p { professionLabel, cityName, citySlug, hosts:[{name, rating, review_count, from_price}], total, weekOf }
 */
function listSeo({ professionLabel = '', cityName = '', citySlug = '', hosts = [], total = 0, weekOf }) {
  const who = professionLabel ? pluralize(professionLabel) : 'Professionals';
  const one = professionLabel ? titleCase(professionLabel).toLowerCase() : 'professional';
  const whoLower = who.toLowerCase();
  const city = cityName ? titleCase(cityName) : '';
  const where = city ? `in ${city}` : 'in India';
  const n = Math.min(total, 10);
  const visit = visitWord(professionLabel);
  const week = weekLabel(weekOf || Date.now());

  const h1 = `Best ${who} ${where}`;
  const core = n > 1 ? `${h1}: Top ${n} This Week` : h1;
  const title = `${core} | Meeticulous`.length <= 60 ? `${core} | Meeticulous` : core;
  const description = n > 1
    ? `The top ${n} ${whoLower} ${where} this week, ranked by real bookings, repeat clients and verified reviews. Compare ratings and prices, then book ${visit === 'appointment' ? 'an' : 'a'} ${visit} online.`
    : `The best ${whoLower} ${where}, ranked by real bookings, repeat clients and verified reviews. Compare ratings and prices, then book ${visit === 'appointment' ? 'an' : 'a'} ${visit} online.`;

  const faqs = [];
  const first = hosts[0];
  if (first) {
    const rated = first.rating ? `, rated ${first.rating} out of 5 by ${first.review_count || 'their'} guest${first.review_count === 1 ? '' : 's'}` : '';
    const next = hosts.slice(1, 3).map((h) => h.name);
    faqs.push({
      q: `Who is the best ${one} ${where}?`,
      a: `${first.name} is ranked #1 ${where} on Meeticulous for the week of ${week}${rated}.`
        + (next.length ? ` ${next.join(' and ')} ${next.length > 1 ? 'follow' : 'follows'}.` : '')
        + ' The list is recalculated every Sunday from completed bookings, repeat guests and verified reviews.',
    });
  }
  const prices = hosts.map((h) => Number(h.from_price)).filter((p) => p > 0).sort((a, b) => a - b);
  if (professionLabel && prices.length >= 2) { // a price range across mixed professions means nothing
    faqs.push({
      q: `How much does a ${one} ${visit} cost ${where}?`,
      a: `On this list, ${visit}s start from ${inr(prices[0])} and go up to ${inr(prices[prices.length - 1])}. Each host sets their own price; it is shown on their profile before you book.`,
    });
  }
  faqs.push(
    { q: `How are these ${whoLower} ranked?`, a: `By karma: points earned from what clients actually experience. Completed ${visit}s, clients who come back, verified reviews and slots kept raise it. Cancelling on clients and poor reviews lower it. Ties go to the higher average rating.` },
    { q: `Can ${whoLower} pay to appear on this list?`, a: 'No. Plans, payments and revenue never earn karma. Only how clients are treated does.' },
    { q: 'How often is this list updated?', a: 'Every week. Rankings are recalculated on Sunday from the last 90 days of activity.' },
    { q: `How do I book one of these ${whoLower}?`, a: `Open a profile, pick a time that suits you and book the ${visit} online. You get a confirmation and reminders on WhatsApp and email.` },
  );

  return {
    who, one, where, h1, title, description, faqs, visit,
    h2Top: total > 1 ? `Top ${Math.min(3, total)} ${whoLower} ${where} this week` : `Top-ranked ${one} ${where} this week`,
    h2All: `All ranked ${whoLower} ${where}`,
    // Key phrase in the H2 too (founder, 2026-12-11): "How the top digital marketers in Nagpur list is made".
    phrase: `top ${whoLower} ${where}`,
    h2How: `How the top ${whoLower} ${where} list is made`,
    h2Faq: `Questions about ${whoLower} ${where}`,
  };
}

module.exports = { titleCase, pluralize, visitWord, slugify, listSlug, listSeo };
