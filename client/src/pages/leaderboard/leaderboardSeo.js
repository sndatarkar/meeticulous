// Leaderboard naming for search — pure, tested in leaderboardSeo.test.js.
//
// Target queries: "best physiotherapists in nagpur", "top gynecologists in delhi".
// So the H1 and the title lead with "Best <plural profession> in <City>", the
// title adds "Top N" (the other half of how people search) plus a month for
// freshness, and the H2s / FAQ repeat the pair in natural sentences — no stuffing.
// The visit is called what that customer calls it (BRAND_RULES "Words").

const SMALL = new Set(['and', 'of', 'in', 'for', 'the', 'a', 'an', 'to']);
const KEEP_UPPER = new Set(['AI', 'UX', 'HR', 'QA', 'IELTS', 'ENT', 'CA']);

// "CAREER COUNSELLING" / "digital marketer" → "Career Counselling" / "Digital Marketer"
export const titleCase = (s) => String(s || '').trim().split(/\s+/).map((w, i) => {
  const up = w.toUpperCase();
  if (KEEP_UPPER.has(up)) return up;
  const low = w.toLowerCase();
  return i > 0 && SMALL.has(low) ? low : low.charAt(0).toUpperCase() + low.slice(1);
}).join(' ');

// A practice or service name ("Career Counselling", "Production") isn't a person,
// so it can't be pluralised; it reads as "<Name> Experts" instead.
const ACTIVITY = /(ing|tion|ment)$/i;

export const pluralize = (label) => {
  const t = titleCase(label);
  if (!t) return 'Professionals';
  if (ACTIVITY.test(t)) return `${t} Experts`;
  const words = t.split(' ');
  const last = words.pop();
  let p;
  if (/[^aeiou]y$/i.test(last)) p = `${last.slice(0, -1)}ies`;          // Academy → Academies
  else if (/(s|sh|ch|x|z)$/i.test(last)) p = `${last}es`;                // Coach → Coaches
  else p = `${last}s`;
  return [...words, p].join(' ');
};

// Clinics, salons and spas → appointment; everyone else → session (BRAND_RULES "Words").
const APPOINTMENT = /(doctor|dentist|dermatolog|gyn|pediatric|paediatric|ophthalm|ent specialist|cardiolog|orthop|physician|vet|salon|spa|hair|makeup|nail|tattoo|clinic)/i;
export const visitWord = (label) => (APPOINTMENT.test(String(label || '')) ? 'appointment' : 'session');

const slugify = (s) => String(s || '').toLowerCase().normalize('NFKD')
  .replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-');

// The weekly static list this board maps to: /lists/best-physiotherapists-in-nagpur.
// TWIN of server/services/lists/listNaming.js listSlug — must produce the same slug.
export const listSlug = (professionLabel, citySlug) =>
  `best-${slugify(professionLabel ? pluralize(professionLabel) : 'professionals')}-in-${citySlug || 'india'}`;

/**
 * @param {object} board  GET /api/leaderboard response
 * @returns {{ h1, title, description, h2Top, h2All, h2How, who, where, faqs, featured }}
 */
// Ranked hosts needed before the board is called a "Top" list.
export const FULL_BOARD = 10;

export function leaderboardSeo(board) {
  const label = board?.profession?.label || '';
  const who = label ? pluralize(label) : 'Professionals';
  const whoLower = who.toLowerCase();
  const city = board?.city?.name ? titleCase(board.city.name) : '';
  const where = city ? `in ${city}` : 'in India';
  const n = Math.min(board?.total || 0, 10);
  const visit = visitWord(label);
  const topHosts = (board?.hosts || []).slice(0, 3);
  const first = topHosts[0];

  // The live hub says "Top"; the weekly static /lists page owns "Best" (founder, 2026-12-11).
  // Under a full top ten, "Top 4 professionals" oversells a thin board: the heading
  // says "Featured" instead. The <title> keeps the searched-for "Top" phrase.
  const featured = !!board && (board.total || 0) < FULL_BOARD;
  const top = `Top ${who} ${where}`;
  const h1 = featured ? `Featured ${whoLower} ${where}` : top;
  const core = `${top}: Live Leaderboard`;
  const title = `${core} | Meeticulous`.length <= 60 ? `${core} | Meeticulous` : core;

  const description = n > 1
    ? `Compare the top ${n} ${whoLower} ${where}, ranked by real bookings, repeat clients and verified reviews. See ratings and badges, then book ${visit === 'appointment' ? 'an' : 'a'} ${visit} online.`
    : `Find the best ${whoLower} ${where}, ranked by real bookings, repeat clients and verified reviews. Book ${visit === 'appointment' ? 'an' : 'a'} ${visit} online on Meeticulous.`;

  const faqs = [];
  if (first) {
    const rated = first.rating ? `, rated ${first.rating} out of 5 by guests` : '';
    faqs.push({
      q: `Who is the best ${label ? titleCase(label).toLowerCase() : 'professional'} ${where}?`,
      a: `${first.name} ranks #1 ${where} on Meeticulous ${{ all: 'of all time', month: 'this month' }[board?.period] || 'this season'}${rated}.`
        + (topHosts.length > 1 ? ` ${topHosts.slice(1).map((h) => h.name).join(' and ')} follow.` : '')
        + ' Rankings update every hour from completed bookings, repeat guests and verified reviews.',
    });
  }
  faqs.push(
    { q: `How are ${whoLower} ${where} ranked?`, a: `By karma earned from what clients actually experience: ${visit}s delivered, clients who come back, verified reviews and slots kept. Cancelling on clients and poor reviews lower the rank. Ties go to the higher average rating.` },
    { q: `Can ${whoLower} pay to rank higher?`, a: 'No. Plans, payments and revenue never earn karma. Only how clients are treated does.' },
    { q: `How do I book one of these ${whoLower}?`, a: `Open a profile, pick a time that suits you and book the ${visit} online. You get a confirmation and reminders on WhatsApp and email.` },
  );

  return {
    who, where, h1, title, description, faqs, featured,
    listSlug: listSlug(label, board?.city?.slug),
    h2Top: (board?.total || 0) > 1
      ? `Top ${Math.min(3, board.total)} ${whoLower} ${where}`
      : `Top-ranked ${label ? titleCase(label).toLowerCase() : 'professional'} ${where}`,
    h2All: `All ranked ${whoLower} ${where}`,
    h2How: `How we rank ${whoLower} ${where}`,
  };
}
