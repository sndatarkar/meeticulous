'use strict';
// exploreSearch — deterministic Explore search over the cached service catalog.
//
// A query like "physio offline in Nagpur" is split into a delivery mode
// ("offline"), a city ("Nagpur") and topic words ("physio"). Every topic word
// (or one of its synonyms) must hit the service's title, category/profession
// label, host name or description. Words match by prefix, so "therap" finds
// "therapist" and "interviews" finds "interview". No LLM and no SQL ILIKE:
// zero added latency, and nothing user-typed ever reaches a PostgREST filter.
//
// ponytail: linear scan + word-prefix match over the whole visible catalog (59
// rows on prod, 2026-10). Fine to ~2k rows; past that move matching into
// Postgres (FTS tsvector + pg_trgm for typos) and keep this parser in front.

const { PRODUCT_KINDS } = require('./exploreTypes');
const { rankByScore, prepareWords, easeCrowding } = require('./exploreRank');

const MAX_RESULTS = 96; // hard cap → at most 8 pages of 12

// Lowercase, collapse anything non-alphanumeric to single spaces. Slugs
// ("mock-interview"), usernames ("priya_s") and "1:1" all become plain words.
// "e-book" is one word.
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\be (books?)\b/g, 'e$1');
const wordsOf = (s) => (s ? s.split(' ') : []);

const STOPWORDS = new Set([
  'a', 'an', 'the', 'in', 'near', 'nearby', 'around', 'at', 'for', 'with', 'of', 'and',
  'to', 'on', 'by', 'from', 'me', 'my', 'i', 'best', 'top', 'good', 'find', 'need',
  'want', 'someone', 'who', 'book', 'booking', 'service', 'services',
]);

// Query word → extra words that also count as a hit. Multi-word entries match
// as a phrase. Prefix matching already covers stems (physio→physiotherapy,
// counsel→counselling), so this only bridges different words for one need.
const SYNONYMS = {
  lawyer: ['advocate', 'legal'],
  advocate: ['lawyer', 'legal'],
  attorney: ['lawyer', 'advocate', 'legal'],
  legal: ['lawyer', 'advocate'],
  ca: ['chartered accountant', 'accountant'],
  accountant: ['chartered accountant', 'ca'],
  tax: ['chartered accountant', 'gst', 'itr'],
  gst: ['tax', 'chartered accountant'],
  physio: ['physiotherapy', 'physiotherapist'],
  doctor: ['physician', 'gp', 'general practitioner'],
  gp: ['doctor', 'general practitioner'],
  derm: ['dermatologist', 'dermatology', 'skin'],
  skin: ['dermatologist', 'dermatology'],
  therapist: ['therapy', 'counsellor', 'counselling', 'psychologist'],
  therapy: ['therapist', 'counselling'],
  counsellor: ['counselling', 'counselor', 'therapist'],
  counselor: ['counselling', 'counsellor', 'therapist'],
  psychologist: ['therapist', 'therapy', 'counselling'],
  cv: ['resume'],
  resume: ['cv'],
  mentor: ['mentorship', 'mentoring', 'coach'],
  coach: ['coaching', 'mentor'],
  consultant: ['consultation', 'consulting', 'advisor', 'advisory'],
  consultation: ['consultant', 'consulting', 'session'],
  advisor: ['advisory', 'consultant'],
  developer: ['engineer', 'software', 'programmer', 'code'],
  programmer: ['developer', 'engineer', 'software', 'code'],
  coding: ['code', 'developer', 'software'],
  fitness: ['trainer', 'gym', 'workout'],
  gym: ['fitness', 'trainer'],
  trainer: ['fitness', 'coach'],
  tutor: ['tutoring', 'teacher', 'tuition'],
  teacher: ['tutor', 'tuition'],
  salon: ['hair', 'beauty'],
  haircut: ['salon', 'hair'],
  hr: ['human resources'],
  startup: ['founder'],
  cowork: ['coworking', 'day pass', 'desk'],
  coworking: ['cowork', 'day pass', 'desk'],
  office: ['coworking', 'desk'],
};

// Words that name a page rather than a topic: "react course", "resume template".
// They choose the page (lib/exploreChoose.js) and may lift a listing, but a listing
// is never left out for missing one. Two exceptions, where it filters like any word:
//   - it is also a product type ("pdf") and the list has that type;
//   - the query is nothing but type words, on a page they do not name. "courses" lists
//     all courses (`named: true`), but it is not a match for every service.
const TYPE_WORDS = {
  course: 'courses', courses: 'courses', class: 'courses', classes: 'courses',
  template: 'products', templates: 'products', pdf: 'products', pdfs: 'products',
  ebook: 'products', ebooks: 'products', guide: 'products', guides: 'products',
  host: 'hosts', hosts: 'hosts', membership: 'memberships', memberships: 'memberships',
};
const isTypeWord = (w) => Object.hasOwn(TYPE_WORDS, w);
const singular = (w) => (w.startsWith('class') ? 'class' : w.replace(/s$/, ''));
const typeWordOf = (q) => TYPE_WORDS[wordsOf(norm(q)).find(isTypeWord)] || '';

// Phrase → meeting_mode. Longest phrases first so "in person" wins before "in"
// is dropped as a stopword. 'hybrid' is stripped but not filtered on: no
// service is stored hybrid, so filtering would match nothing.
const MODE_PHRASES = [
  ['face to face', 'offline'], ['in person', 'offline'], ['video call', 'online'],
  ['inperson', 'offline'], ['offline', 'offline'], ['online', 'online'],
  ['virtual', 'online'], ['remote', 'online'], ['hybrid', 'hybrid'],
];

// Cities recognised even when no host lives there yet, so "yoga in Delhi" reads
// as a location (and can say "nothing in Delhi yet") instead of a topic word.
const CITIES = [
  'mumbai', 'navi mumbai', 'thane', 'delhi', 'noida', 'gurgaon', 'faridabad', 'ghaziabad',
  'bangalore', 'hyderabad', 'chennai', 'kolkata', 'pune', 'ahmedabad', 'surat', 'vadodara',
  'jaipur', 'nagpur', 'chandrapur', 'wardha', 'amravati', 'akola', 'kolhapur', 'solapur', 'nashik', 'aurangabad', 'lucknow', 'kanpur', 'indore', 'bhopal',
  'chandigarh', 'kochi', 'coimbatore', 'goa', 'patna', 'bhubaneswar', 'visakhapatnam',
];
// Alias → canonical name. Matching a host's location tries canonical + aliases.
const CITY_ALIASES = {
  bengaluru: 'bangalore', gurugram: 'gurgaon', bombay: 'mumbai', 'new delhi': 'delhi',
  calcutta: 'kolkata', madras: 'chennai', cochin: 'kochi', poona: 'pune', vizag: 'visakhapatnam',
};
const canonCity = (c) => CITY_ALIASES[c] || c;
const cityForms = (c) => [c, ...Object.keys(CITY_ALIASES).filter((a) => CITY_ALIASES[a] === c)];
const titleCase = (s) => s.replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
// The one display name for a city, so facets and `applied.city` always agree.
const cityLabel = (c) => titleCase(canonCity(c));
// What guests read for a profession slug, also when its label is missing.
const professionName = (slug, labels) => (slug ? labels.get(slug) || titleCase(norm(slug)) : '');

// Host location is free text ("Nagpur, Maharashtra"); the city is the first part.
function cityOf(location) {
  const c = norm(String(location || '').split(',')[0]);
  // Guard: only short place-like strings become parse candidates, so a stray
  // location like "work from home anywhere in india" can't swallow topic words.
  return c.length >= 3 && wordsOf(c).length <= 3 ? c : '';
}

const hasPhrase = (s, p) => ` ${s} `.includes(` ${p} `);
const dropPhrase = (s, p) => ` ${s} `.split(` ${p} `).join(' ').replace(/\s+/g, ' ').trim();

// What is left to show in the search box once city and mode moved into their own
// filters: "yoga in Nagpur" → "yoga". Only the ends are trimmed, so a phrase like
// "speak in public" stays whole.
function trimStopwords(s) {
  const ws = wordsOf(s);
  while (ws.length && STOPWORDS.has(ws[0])) ws.shift();
  while (ws.length && STOPWORDS.has(ws[ws.length - 1])) ws.pop();
  return ws.join(' ');
}

// "Mock Interview offline Nagpur" → { tokens:['mock','interview'], location:'nagpur', mode:'offline', rest:'mock interview' }
function parseQuery(q, catalogCities = []) {
  let s = norm(q);
  let mode = '';
  for (const [phrase, m] of MODE_PHRASES) {
    if (hasPhrase(s, phrase)) { mode = mode || m; s = dropPhrase(s, phrase); }
  }
  let location = '';
  const cities = [...new Set([...CITIES, ...Object.keys(CITY_ALIASES), ...catalogCities])]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  for (const c of cities) {
    if (hasPhrase(s, c)) { location = canonCity(c); s = dropPhrase(s, c); break; }
  }
  const tokens = [...new Set(wordsOf(s).filter((t) => t.length > 1 && !STOPWORDS.has(t)))];
  // Nothing taken out → the query exactly as typed ("1:1 Session" keeps its colon).
  const rest = location || mode ? trimStopwords(s) : String(q || '').trim();
  return { tokens, text: tokens.join(' '), location, mode, rest };
}

// One alternative (a query word or a synonym) against one field.
function altHit(s, ws, alt) {
  if (alt.includes(' ')) return hasPhrase(s, alt);
  if (alt.length < 3) return ws.includes(alt); // "ca"/"hr"/"gp": whole word only
  return ws.some((w) =>
    w.startsWith(alt) ||
    // plural/suffix slack the other way: "interviews" ↔ "interview", "designer" ↔ "design"
    (w.length >= 4 && alt.startsWith(w) && alt.length - w.length <= 2));
}

// Field weights, best first. Mapped to the old relevance tiers: all-title 1.6,
// all-label/host 1.3, all-description 1.0 (see mult below).
const FIELDS = [[3, 'title'], [2, 'labels'], [2, 'host'], [1, 'desc']];

// groups: [{ alts, optional }]. Optional words add to a listing's score when they hit.
function rank(entries, groups, requireAll) {
  const required = groups.filter((g) => !g.optional).length;
  const out = [];
  for (const e of entries) {
    const fields = FIELDS.map(([w, k]) => [w, e[k] || '', wordsOf(e[k] || ''), k]);
    let matched = 0;
    let weight = 0;
    let needed = 0; // the same two, counting required words only
    let neededWeight = 0;
    const hits = []; // which field each word matched, for the admin console
    for (const g of groups) {
      const hit = fields.find(([, s, ws]) => g.alts.some((alt) => altHit(s, ws, alt)));
      if (!hit) continue;
      matched++; weight += hit[0]; hits.push({ word: g.alts[0], field: hit[3] });
      if (!g.optional) { needed++; neededWeight += hit[0]; }
    }
    if (required && (requireAll ? needed < required : needed === 0)) continue;
    const mult = matched ? 1 + 0.3 * (weight / matched - 1) : 1;
    out.push({ entry: e, card: e.card, matched, mult, hits, eff: e.eff || 0, final: mult * (e.eff || 0), strength: required ? neededWeight / required : 0 });
  }
  // Relevance breaks ties BEFORE quality, so unscored services (eff 0) still
  // order by how well they match instead of arbitrarily.
  return out.sort((a, b) =>
    b.matched - a.matched || b.final - a.final || b.mult - a.mult || b.eff - a.eff ||
    (b.card.reviewCount || 0) - (a.card.reviewCount || 0) || (b.entry.created || 0) - (a.entry.created || 0));
}

// Bands are in rupees. A listing in another currency can still be free, but is
// never placed in a rupee band; one with no price set matches only "any".
function priceMatches(card, band) {
  if (!band) return true;
  if (card.price == null) return false;
  if (band === 'free') return card.price === 0;
  if (card.currency !== 'INR') return false;
  return band === 'under-1000' ? card.price < 1000 : card.price >= 1000;
}

// Browsing only: at most `perHost` cards per host in the first `first` places, so
// one busy host cannot fill the top of the page. Skipped cards follow in their
// normal order; with too few hosts to fill the places, the order just continues.
function diversify(cards, { first = 8, perHost = 2 } = {}) {
  const top = [];
  const rest = [];
  const seen = new Map();
  for (const c of cards) {
    const n = seen.get(c.hostUsername) || 0;
    if (top.length < first && n < perHost) { top.push(c); seen.set(c.hostUsername, n + 1); } else rest.push(c);
  }
  return [...top, ...rest];
}

// Filter choices: only professions and cities that have a listing right now.
function facetsOf(catalog) {
  const profs = new Map();
  const cities = new Set();
  const kinds = new Set((catalog || []).map((e) => e.kind));
  for (const e of catalog || []) {
    if (e.prof) profs.set(e.prof, e.profLabel || titleCase(norm(e.prof)));
    if (e.city) cities.add(cityLabel(e.city));
  }
  return {
    professions: [...profs].map(([slug, label]) => ({ slug, label })).sort((a, b) => a.label.localeCompare(b.label)),
    cities: [...cities].sort(),
    kinds: Object.entries(PRODUCT_KINDS).filter(([value]) => kinds.has(value)).map(([value, label]) => ({ value, label })),
  };
}

const locMatches = (loc, city) => cityForms(city).some((c) => hasPhrase(loc || '', c));

// Never dead-end. Each step only runs if the one before found nothing:
//   exact            every topic word hits, inside the location/mode filters
//   partial          at least one topic word hits ("closest matches")
//   relaxed_topic    drop the topic, keep location/mode ("other services in Nagpur")
//   relaxed_location nothing in that city → online services, which work anywhere
//
// Courses and products belong to no place (mode null): city and mode are still read
// from the words, but never leave one out.
//
// category, service, kind and price are strict: no step ever drops them. City and mode
// can come from the typed words or from their filters; typed words win.
//
// `ranker: 'v2'` scores with lib/exploreRank.js instead of rank(), and corrects typing
// errors. `everything` is all lists together, for judging words. The rest is shared.
function match(catalog, { category = '', service = '', q = '', city = '', mode = '', price = '', kind = '', named = false, ranker = '', everything = catalog } = {}) {
  const pool = (catalog || []).filter((e) =>
    (!category || e.prof === category) && (!service || e.svc === service) && (!kind || e.kind === kind) && priceMatches(e.card, price));
  const p = parseQuery(q, (catalog || []).map((e) => e.city));
  const kinds = new Set((catalog || []).map((e) => e.kind));
  const v2 = ranker === 'v2';
  const understood = (t) => isTypeWord(t) || Object.hasOwn(SYNONYMS, t);
  const words = v2 ? prepareWords(p.tokens, everything || [], understood) : p.tokens.map((word) => ({ word, factor: 1 }));
  const onlyTypeWords = words.every((w) => isTypeWord(w.word));
  const groups = words.map(({ word: t, factor }) => (isTypeWord(t)
    ? { factor, alts: [t, singular(t)], optional: !kinds.has(singular(t)) && (named || !onlyTypeWords) }
    : { factor, alts: [t, ...(SYNONYMS[t] || [])], optional: false }));
  const order = v2 ? (list, wanted, all) => rankByScore(list, wanted, all, everything || []) : rank;
  const topic = groups.some((g) => !g.optional);
  const modeFilter = [p.mode, mode].find((m) => m === 'online' || m === 'offline') || '';
  const location = p.location || canonCity(norm(String(city).split(',')[0]));
  const filtered = pool.filter((e) => e.mode === null ||
    ((!location || locMatches(e.loc, location)) && (!modeFilter || e.mode === modeFilter)));

  let how = 'exact';
  let ranked = order(filtered, groups, true);
  if (!ranked.length && topic) {
    how = 'partial';
    ranked = order(filtered, groups, false);
  }
  // Nothing here belongs to a place, so a place offers no other choice.
  const placed = pool.some((e) => e.mode !== null);
  if (!ranked.length && topic && placed && (location || modeFilter)) {
    how = 'relaxed_topic';
    ranked = order(filtered, [], true);
  }
  if (!ranked.length && placed && location && modeFilter !== 'offline') {
    how = 'relaxed_location';
    const online = pool.filter((e) => e.mode === 'online');
    ranked = order(online, groups, true);
    if (!ranked.length && topic) ranked = order(online, groups, false);
  }
  if (!ranked.length) how = 'none';

  return {
    ranked,
    eligible: filtered, // what the guest's own filters allow, before any fallback
    parsed: { text: p.text, location: p.location ? titleCase(p.location) : '', mode: p.mode, rest: p.rest },
    applied: { city: location ? cityLabel(location) : '', mode: modeFilter },
    // The words searched instead of a typing error, to tell the guest. Empty when none.
    corrected: words.some((w) => w.typed) ? words.map((w) => w.word).join(' ') : '',
    match: how,
    // 0 to 3: how well the best listing answers the words. A fallback answers none.
    strength: how === 'exact' || how === 'partial' ? Math.max(0, ...ranked.map((r) => r.strength)) : 0,
  };
}

// A pin belongs to the topic words only, so "Resume" and "best resume in Nagpur"
// share one pin. Empty = browsing.
const pinKey = (q) => parseQuery(q).text && norm(trimStopwords(norm(parseQuery(q).rest)));

const pinFor = (e, key, now) => (e.pins || []).find((p) =>
  p.query === key && Date.parse(p.starts) <= now && now < Date.parse(p.ends));

// Puts pinned listings at their places. A pin only ever moves a listing the guest's
// filters already allow. When nothing matched the words, the pins ARE the answer.
function applyPins({ ranked, eligible, match: how, ...found }, q, now) {
  const key = pinKey(q);
  const pins = eligible.map((entry) => ({ entry, pin: pinFor(entry, key, now) })).filter((x) => x.pin)
    .sort((a, b) => a.pin.position - b.pin.position);
  if (!pins.length) return { rows: ranked.map((r) => ({ ...r, pinned: false })), match: how, ...found };

  const pinned = new Set(pins.map((x) => x.entry));
  const unanswered = how === 'none' || how === 'relaxed_topic';
  const rows = unanswered ? [] : ranked.filter((r) => !pinned.has(r.entry)).map((r) => ({ ...r, pinned: false }));
  for (const { entry, pin } of pins) {
    const own = ranked.find((r) => r.entry === entry)
      || { entry, card: entry.card, matched: 0, mult: 0, hits: [], eff: entry.eff || 0, final: 0 };
    rows.splice(pin.position - 1, 0, { ...own, pinned: true });
  }
  return { rows, match: unanswered ? 'exact' : how, ...found };
}

// The final order with the reason for every place. `search` is this, cards only.
// `plain` (Surprise Me) leaves team picks out; ads, once there are any, go the same way. It is
// not something the guest asked for, so it is kept apart from the options that end browsing.
function explain(catalog, { plain = false, ranker, everything, ...options } = {}, now = Date.now()) {
  const found = match(catalog, { ...options, ranker, everything });
  if (Object.values(options).some(Boolean)) {
    if (ranker === 'v2' && found.parsed.text) found.ranked = easeCrowding(found.ranked);
  } else {
    const byCard = new Map(found.ranked.map((r) => [r.card, r]));
    found.ranked = diversify(found.ranked.map((r) => r.card)).map((c) => byCard.get(c));
  }
  const { rows, ...rest } = applyPins(plain ? { ...found, eligible: [] } : found, options.q, now);
  return { rows: rows.slice(0, MAX_RESULTS), ...rest };
}

// A listing that has every word. The new ranking may list weaker ones after it.
const isWhole = (row) => row.whole !== false;

function search(catalog, options = {}, now = Date.now()) {
  const { rows, ...found } = explain(catalog, options, now);
  // A pinned card says so: guests see a "Team pick" label.
  return { cards: rows.map((r) => (r.pinned ? { ...r.card, teamPick: true } : r.card)), whole: rows.filter(isWhole).map((r) => r.card.id), ...found };
}

// A host's rating is that of all their reviews, so a service with one review weighs one.
function ratingOf(entries) {
  const reviews = entries.reduce((n, e) => n + (e.card.reviewCount || 0), 0);
  const sum = entries.reduce((n, e) => n + (e.card.avgRating || 0) * (e.card.reviewCount || 0), 0);
  return { reviewCount: reviews, avgRating: reviews ? Math.round((sum / reviews) * 10) / 10 : null };
}

// How many of a list are this host's. null when the list did not load: not known, not none.
const countOf = (list, username) => (list ? list.filter((e) => e.card.hostUsername === username).length : null);

// Hosts come from the services list: a host ranks by their best matching service.
// Pins belong to services, so they do not move hosts.
function searchHosts(catalog, options = {}) {
  const listed = (catalog || []).filter((e) => e.hostIndexable && e.card.hostUsername);
  const { ranked, eligible, ...found } = match(listed, options); // eslint-disable-line no-unused-vars
  const cards = new Map();
  const whole = new Set(ranked.filter(isWhole).map((r) => r.entry.card.hostUsername));
  for (const { entry } of ranked) {
    const { hostUsername, hostName, hostAvatar } = entry.card;
    if (cards.has(hostUsername)) continue;
    const own = listed.filter((e) => e.card.hostUsername === hostUsername);
    cards.set(hostUsername, {
      id: hostUsername, hostName, hostUsername, hostAvatar,
      profession: entry.profLabel || '',
      city: entry.city ? cityLabel(entry.city) : '',
      serviceCount: own.length,
      courseCount: countOf(options.courses, hostUsername),
      productCount: countOf(options.products, hostUsername),
      ...ratingOf(own),
      ...entry.hostFacts,
      url: `/${hostUsername}`,
    });
  }
  return { cards: [...cards.values()].slice(0, MAX_RESULTS), whole: [...whole], ...found };
}

// Suggestions while typing: the best matching host, then up to two services. Only
// real matches count; a fallback ("other services in Nagpur") is not a suggestion,
// and neither is everything we have for a word that only names a page ("course").
function suggest(catalog, q, { ranker, everything } = {}) {
  const { ranked, match: how } = match(catalog, { q, ranker, everything });
  if (how !== 'exact' && how !== 'partial') return [];
  const out = [];
  const host = ranked.map((x) => x.entry).find((e) => e.hostIndexable && e.card.hostUsername);
  if (host) {
    out.push({
      type: 'host',
      title: host.card.hostName || host.card.hostUsername,
      subtitle: [host.profLabel, host.city && cityLabel(host.city)].filter(Boolean).join(', '),
      url: `/${host.card.hostUsername}`,
    });
  }
  for (const { card } of ranked.filter((x) => x.card.url).slice(0, 2)) {
    out.push({
      type: 'service', title: card.title, subtitle: `Service by ${card.hostName || card.hostUsername}`, url: card.url,
    });
  }
  return out;
}

// The best matching course or product, or none.
function suggestGood(catalog, q, type, { ranker, everything } = {}) {
  const named = typeWordOf(q) === type;
  const { ranked, strength } = match(catalog, { q, named, ranker, everything });
  if (!ranked.length || (!strength && !named)) return [];
  const { card } = ranked[0];
  const name = type === 'courses' ? 'Course' : 'Product';
  return [{ type: name.toLowerCase(), title: card.title, subtitle: `${name} by ${card.hostName || card.hostUsername}`, url: card.url }];
}

module.exports = { search, searchHosts, explain, pinKey, suggest, suggestGood, parseQuery, diversify, facetsOf, typeWordOf, trimStopwords, wordsOf, professionName, norm, cityOf, MAX_RESULTS };
