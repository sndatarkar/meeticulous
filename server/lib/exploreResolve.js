'use strict';
// exploreResolve: one Explore search, from what was typed to the results of every page.
//
//   "free seo in Nagpur"        → words "seo", Price: Free, City: Nagpur
//   "software engineer courses" → the Courses page, Profession: Software Engineer
//
// Fixed rules, no AI. City and online/in person are read by exploreSearch itself; this
// adds price, profession and product type. A word becomes a filter only if the results
// are as good a match as before and no listing that answers the words is lost, so
// "pain free back programme" still finds the programme of that name.
const { search, searchHosts, pinKey, facetsOf, trimStopwords, typeWordOf, norm, wordsOf } = require('./exploreSearch');
const { chooseType, PEOPLE } = require('./exploreChoose');
const { everythingIn } = require('./exploreRank');
const { TYPE_FILTERS } = require('./exploreTypes');

// Removes a stretch of the typed text, then filler words left at the ends. Works on the
// text as typed, so "C++" and other scripts come through unharmed.
const without = (text, match) => `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`.replace(/\s+/g, ' ').trim();
const filler = (word) => norm(word) && !trimStopwords(norm(word));
function trimEnds(text) {
  const ws = text.split(' ').filter(Boolean);
  while (ws.length && filler(ws[0])) ws.shift();
  while (ws.length && filler(ws[ws.length - 1])) ws.pop();
  return ws.join(' ');
}

const AMOUNT = '(?:(?:rs\\.?|inr|rupees)\\s*)?(\\d+)(?:\\.\\d+)?\\s*(k)?\\b(?:\\s*(?:rs|inr|rupees)\\b)?';
// "under 5 lakh", "above 2000 calories": a limit, but not on our price.
const NOT_MONEY = '(?!\\s*(?:lakhs?|lacs?|crores?|years?|yrs?|months?|weeks?|days?|hours?|hrs?|minutes?|mins?|kgs?|kilos?|calories|kcal|words?|people|students|followers)\\b)';
const UNDER = new RegExp(`\\b(?:under|below|less than|up to|upto)\\s+${AMOUNT}${NOT_MONEY}`, 'i');
const OVER = new RegExp(`\\b(?:over|above|more than)\\s+${AMOUNT}${NOT_MONEY}`, 'i');
const FREE = /\bfree(?: of cost)?\b/i;
const amount = (m) => Number(m[1]) * (m[2] ? 1000 : 1);
// In the order that decides when several are typed. Under ₹100 is an age or a count
// ("under 14 cricket"), not a price.
const PRICES = [
  ['free', FREE, () => true],
  ['under-1000', UNDER, (m) => amount(m) >= 100 && amount(m) <= 1000],
  ['1000-plus', OVER, (m) => amount(m) >= 1000],
];

// The bands are Free, Under ₹1,000 and ₹1,000 and up. A limit inside a band opens the
// whole band, which the guest sees and can change; one that fits none stays a word.
function typedPrice(q) {
  let rest = String(q || '').replace(/(\d),(?=\d)/g, '$1').replace(/₹/g, ' ').replace(/\s+/g, ' ').trim();
  let price = '';
  const phrases = [];
  for (const [band, pattern, fits] of PRICES) {
    const m = rest.match(pattern);
    if (!m || !fits(m)) continue;
    price = price || band;
    phrases.push(norm(m[0]));
    rest = without(rest, m);
  }
  return price ? { q: trimEnds(rest), price, phrases } : null;
}

const KIND_WORDS = { pdf: /\bpdfs?\b/i, template: /\btemplates?\b/i, ebook: /\be-? ?books?\b/i, prompt_pack: /\bprompt packs?\b/i };

// Words only the chosen page can read: the professions and product types it has listed.
// Two of a kind are left as words: reading one now and the other after a reload would
// give one address two results.
function typedPage(q, list, type) {
  const { professions, kinds } = facetsOf(list);
  let rest = q;
  const out = {};
  const read = (key, choices) => {
    let left = rest;
    const hits = choices.filter(([, pattern]) => {
      const m = left.match(pattern);
      if (m) left = without(left, m);
      return m;
    });
    if (hits.length === 1) { [[out[key]]] = hits; rest = left; }
  };
  // Longest name first, so "software engineering manager" is not read as "software".
  read('category', professions.map((p) => [p.slug, norm(p.label)]).filter(([, name]) => name)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([slug, name]) => [slug, new RegExp(`\\b${name.split(' ').join('[^a-z0-9]+')}s?\\b`, 'i')]));
  if (TYPE_FILTERS[type].includes('kind')) read('kind', kinds.map(({ value }) => [value, KIND_WORDS[value]]).filter(([, pattern]) => pattern));
  if (!Object.keys(out).length) return null;
  rest = trimEnds(rest);
  // "software engineer courses", on Courses: the page already says the rest.
  if (wordsOf(norm(rest)).every((w) => typeWordOf(w) === type) && (norm(rest) || !rest)) rest = '';
  return { q: rest, ...out };
}

const listOf = (type) => (type === 'hosts' ? 'services' : type);
const QUALITY = { exact: 2, partial: 1 };
const quality = (result) => (result ? QUALITY[result.match] || 0 : 0);
// With the filter read from the words (b) against without it (a). `counts` picks the
// listings that must not go missing.
const asGood = (a, b) => Boolean(b?.total) && quality(b) >= quality(a);
const losesNone = (a, b, counts = () => true) => {
  if (a?.match !== 'exact') return true;
  const kept = new Set((b?.cards || []).map((card) => card.id));
  const whole = new Set(a.whole); // only listings that have every word can be "lost"
  return a.cards.every((card) => kept.has(card.id) || !whole.has(card.id) || !counts(card));
};

function searchAll(lists, controls, open) {
  const found = {};
  const named = typeWordOf(controls.q);
  const everything = everythingIn(lists);
  for (const name of open) {
    const list = lists[listOf(name)];
    if (!list) continue;
    // Each page searches with the filters it has, so a tab's count is what the tab shows.
    const options = { q: controls.q, named: name === named, ranker: controls.ranker, everything, ...Object.fromEntries(TYPE_FILTERS[name].map((key) => [key, controls[key]])) };
    const result = name === 'hosts' ? searchHosts(list, { ...options, courses: lists.courses, products: lists.products }) : search(list, { ...options, plain: controls.plain });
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
  const readable = () => Boolean(controls.q) && (controls.plain || !isPinned(lists.services, controls.q));

  // Judged on every page that has prices, whichever was asked for, so an address opened
  // again is read the same way. Hosts has none: it would call any price a match.
  const priced = open.filter((type) => TYPE_FILTERS[type].includes('price'));
  const best = (results) => priced.map((type) => results[type]).filter(Boolean)
    .reduce((a, b) => (!a || quality(b) > quality(a) || (!a.total && b.total) ? b : a), undefined);
  const price = readable() ? typedPrice(controls.q) : null;
  if (price) {
    const { phrases, ...read } = price;
    const next = { ...controls, ...read };
    const result = searchAll(lists, next, open);
    // A paid listing that is *called* "pain free…" uses the word in another sense.
    const named = (card) => phrases.some((phrase) => ` ${norm(card.title)} `.includes(` ${phrase} `));
    if (asGood(best(found), best(result)) && priced.every((type) => losesNone(found[type], result[type], named))) { controls = next; found = result; }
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

  const page = readable() ? typedPage(controls.q, lists[listOf(type)], type) : null;
  if (page) {
    const next = { ...controls, ...page };
    // Service names belong to one profession.
    if (page.category && page.category !== controls.category) next.service = '';
    const result = searchAll(lists, next, open);
    if (asGood(found[type], result[type]) && losesNone(found[type], result[type])) { controls = next; found = result; }
  }

  // Real matches only: "here is everything else" is not a match.
  const counts = Object.fromEntries(Object.entries(found).map(([name, r]) => [name, quality(r) ? r.total : 0]));
  return { type, found, counts, controls };
}

module.exports = { resolve, typedPrice, typedPage, listOf };
