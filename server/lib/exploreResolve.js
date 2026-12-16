'use strict';
// exploreResolve: one Explore search, from what was typed to the results of every page.
//
//   "free seo in Nagpur"        → words "seo", Price: Free, City: Nagpur
//   "software engineer courses" → the Courses page, Profession: Software Engineer
//
// Fixed rules, no AI. City and online/in person are read by exploreSearch itself; this
// adds price, profession and product type. A filter read from the words is kept only if
// the results are at least as good a match with it as without it, so a misread word can
// never empty the page.
const { search, searchHosts, pinKey, facetsOf, trimStopwords, typeWordOf, norm, wordsOf } = require('./exploreSearch');
const { chooseType, PEOPLE } = require('./exploreChoose');
const { everythingIn } = require('./exploreRank');
const { TYPE_FILTERS } = require('./exploreTypes');

const UNIT = '(?:(?:rs|inr|rupees) ?)?';
const AMOUNT = `${UNIT}(\\d+) ?(k)?(?: ?(?:rs|inr|rupees))?`;
const UNDER = new RegExp(`\\b(?:under|below|less than|up to|upto) ${AMOUNT}\\b`);
const OVER = new RegExp(`\\b(?:over|above|more than) ${AMOUNT}\\b`);
const FREE = /\bfree(?: of cost)?\b/;
const amount = (m) => Number(m[1]) * (m[2] ? 1000 : 1);

// The bands are Free, Under ₹1,000 and ₹1,000 and up. A limit inside a band opens the
// whole band, which the guest sees and can change; one that fits none stays a word.
function typedPrice(q) {
  const s = norm(String(q || '').replace(/(\d),(?=\d)/g, '$1'));
  const under = s.match(UNDER);
  const over = s.match(OVER);
  const free = s.match(FREE);
  const [hit, price] = free ? [free, 'free']
    : under && amount(under) <= 1000 ? [under, 'under-1000']
      : over && amount(over) >= 1000 ? [over, '1000-plus'] : [];
  return hit ? { q: trimStopwords(s.replace(hit[0], ' ').replace(/\s+/g, ' ').trim()), price } : null;
}

const KIND_WORDS = { pdf: /\bpdfs?\b/, template: /\btemplates?\b/, ebook: /\bebooks?\b/, prompt_pack: /\bprompt packs?\b/ };

// Words only the chosen page can read: the professions and product types it has listed.
function typedPage(q, list, type) {
  const { professions, kinds } = facetsOf(list);
  let s = norm(q);
  const out = {};
  const take = (pattern) => {
    if (!pattern.test(s)) return false;
    s = s.replace(pattern, ' ').replace(/\s+/g, ' ').trim();
    return true;
  };
  // Longest name first, so "software engineering manager" is not read as "software".
  const names = professions.map((p) => [p.slug, norm(p.label)]).filter(([, name]) => name).sort((a, b) => b[1].length - a[1].length);
  const prof = names.find(([, name]) => take(new RegExp(`\\b${name}s?\\b`)));
  if (prof) [out.category] = prof;
  if (TYPE_FILTERS[type].includes('kind')) {
    const kind = kinds.find(({ value }) => KIND_WORDS[value] && take(KIND_WORDS[value]));
    if (kind) out.kind = kind.value;
  }
  if (!Object.keys(out).length) return null;
  s = trimStopwords(s);
  // "software engineer courses", on Courses: the page already says the rest.
  if (wordsOf(s).every((w) => typeWordOf(w) === type)) s = '';
  return { q: s, ...out };
}

const listOf = (type) => (type === 'hosts' ? 'services' : type);
const QUALITY = { exact: 2, partial: 1 };
const quality = (result) => (result ? QUALITY[result.match] || 0 : 0);
// With the filter read from the words (b) against without it (a).
const asGood = (a, b) => Boolean(b?.total) && quality(b) >= quality(a);

function searchAll(lists, controls, open) {
  const found = {};
  const named = typeWordOf(controls.q);
  const everything = everythingIn(lists);
  for (const name of open) {
    const list = lists[listOf(name)];
    if (!list) continue;
    // Each page searches with the filters it has, so a tab's count is what the tab shows.
    const options = { q: controls.q, named: name === named, ranker: controls.ranker, everything, ...Object.fromEntries(TYPE_FILTERS[name].map((key) => [key, controls[key]])) };
    const result = name === 'hosts' ? searchHosts(list, options) : search(list, options);
    found[name] = { ...result, total: result.cards.length };
  }
  return found;
}

// Pins are stored by the words of a search. Read as filters, those words would be gone
// and the pin with them, so a search with a live pin is left as typed.
function isPinned(services, q, now = Date.now()) {
  const key = pinKey(q);
  return Boolean(key) && (services || []).some((e) => (e.pins || []).some((p) =>
    p.query === key && Date.parse(p.starts) <= now && now < Date.parse(p.ends)));
}

// lists: { services: entry[], courses: entry[], … }, without any that failed to load.
// Returns { type, found, counts, controls } with the controls actually used, or null when
// the one list this answer needs is missing.
function resolve(lists, asked, open) {
  let controls = asked;
  let found = searchAll(lists, controls, open);
  const best = (results) => (asked.type === 'auto' ? open.map((t) => results[t]).filter(Boolean) : [results[asked.type]])
    .reduce((a, b) => (quality(b) > quality(a) || !a?.total ? b : a), undefined);

  const readable = Boolean(asked.q) && !isPinned(lists.services, asked.q);
  const price = readable ? typedPrice(controls.q) : null;
  if (price) {
    const next = { ...controls, ...price };
    const result = searchAll(lists, next, open);
    if (asGood(best(found), best(result))) { controls = next; found = result; }
  }

  // A city or "in person" typed now, or a filter the guest can see. On Courses and
  // Products a remembered city is in the address but not on the page.
  const seen = found.services || {};
  const typedPlace = seen.parsed?.location || seen.parsed?.mode === 'offline';
  const placeFilter = (!asked.prefer || PEOPLE.includes(asked.prefer)) && (seen.applied?.city || seen.applied?.mode === 'offline');
  const type = asked.type !== 'auto' ? asked.type : chooseType({
    q: controls.q, found, prefer: asked.prefer, place: Boolean(typedPlace || placeFilter), open,
    hostNames: (lists.services || []).filter((e) => e.hostIndexable).map((e) => norm(e.card.hostName)),
  });
  if (!found[type]) return null;

  const page = readable && controls.q ? typedPage(controls.q, lists[listOf(type)], type) : null;
  if (page) {
    const next = { ...controls, ...page };
    // Service names belong to one profession.
    if (page.category && page.category !== controls.category) next.service = '';
    const result = searchAll(lists, next, open);
    if (asGood(found[type], result[type])) { controls = next; found = result; }
  }

  // Real matches only: "here is everything else" is not a match.
  const counts = Object.fromEntries(Object.entries(found).map(([name, r]) => [name, quality(r) ? r.total : 0]));
  return { type, found, counts, controls };
}

module.exports = { resolve, typedPrice, typedPage, listOf };
