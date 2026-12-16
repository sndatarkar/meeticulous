'use strict';
// The new Explore ranking (flag `explore_ranker_v2`). Score out of 100:
//
//   score = relevance × (75 + trust points)      relevance 0–1, trust 0–25
//
// Relevance decides whether a listing belongs; trust orders the ones that do. A
// listing that barely matches cannot climb on reputation. Research and the reasons
// for each number: docs/superpowers/specs/2026-12-16-search-console-design.md §5.
// All weights are starting guesses, not measured facts.
//
// This file only scores. Filters, fallbacks and pins stay in lib/exploreSearch.js.

const RELEVANCE_POINTS = 75;
const WORDS = 63;  // of the 75: how well the query's words are found
const PHRASE = 12; // of the 75: the query as a phrase in the title

const FIELD = { title: 1, host: 0.9, labels: 0.8, desc: 0.3 };
// The tiers the old ranking uses. Choosing a page (exploreChoose) compares them across
// lists, so both rankings must report the same `strength`.
const TIER = { title: 3, host: 2, labels: 2, desc: 1 };
const MATCH = { exact: 1, prefix: 0.9, synonym: 0.75, related: 0.45 };
const TYPO = { 1: 0.95, 2: 0.85 }; // after correcting one or two letters
const RARITY_FLOOR = 0.4;
const WEAK = 0.2;       // best relevance under this: nothing answers the search
const TAIL = 0.35;      // drop listings under this share of the best one
const CROWDING = 0.94;  // each listing from one host after the second

// Words for a neighbouring need, worth less than a synonym.
const RELATED = {
  clients: ['booking', 'booked', 'customers'], customers: ['booking', 'booked', 'clients'],
  website: ['landing'], resume: ['portfolio'], mentor: ['guidance'],
  coding: ['dsa', 'backend', 'engineer'], advice: ['guidance', 'consultation'],
};
// Question words carry no topic: "how to get more clients" is about clients.
const FILLER = new Set(['how', 'what', 'get', 'more', 'can', 'do', 'is', 'are', 'does', 'should', 'cheap', 'affordable', 'help']);

const wordsOf = (s) => (s ? s.split(' ') : []);
const stem = (w) => (w.length > 4 ? w.replace(/ies$/, 'y').replace(/s$/, '') : w);
const hasPhrase = (s, p) => ` ${s} `.includes(` ${p} `);

// ── Index: which words exist, and how rare each is ───────────
// Built once per list and kept with it. A list is replaced when its cache expires.
// Explore passes every list together, so a typing error is corrected, and a word is as
// rare, the same way on every page.
const indexes = new WeakMap();
function indexOf(catalog) {
  if (indexes.has(catalog)) return indexes.get(catalog);
  const all = new Set();
  const fixes = new Map(); // a word we may correct TO → the words it stands for
  for (const e of catalog) {
    for (const k of Object.keys(FIELD)) wordsOf(e[k]).forEach((w) => all.add(w));
    for (const k of ['title', 'labels', 'host']) {
      wordsOf(e[k]).forEach((w, i, ws) => {
        if (w.length > 2) fixes.set(w, [w]);
        const joined = w + (ws[i + 1] || '');
        // "mocinterview" is two words typed as one
        if (k === 'title' && ws[i + 1] && !fixes.has(joined)) fixes.set(joined, [w, ws[i + 1]]);
      });
    }
  }
  const index = { size: catalog.length, all: [...all], fixes, catalog, rarity: new Map() };
  indexes.set(catalog, index);
  return index;
}

// Every list as one, for the index above. The same lists give back the same array, so the
// index is built once per catalogue load, not per search.
const merged = new WeakMap();
function everythingIn(lists) {
  const parts = Object.values(lists).filter(Boolean);
  if (parts.length < 2) return parts[0] || [];
  const known = merged.get(parts[0]);
  if (known && known.parts.length === parts.length && known.parts.every((p, i) => p === parts[i])) return known.all;
  const all = parts.flat();
  merged.set(parts[0], { parts, all });
  return all;
}

// Letters added, dropped, changed or swapped between two words. Stops past `max`.
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

// A word no listing has → the closest one that exists, or null. Only toward words on
// our own listings, with the same first letter: never a guess from a dictionary.
function correct(word, index) {
  if (word.length < 4 || index.all.some((w) => w.startsWith(word) || stem(w) === stem(word))) return null;
  const max = word.length >= 8 ? 2 : 1;
  let best = null;
  for (const [candidate, words] of index.fixes) {
    if (candidate[0] !== word[0]) continue;
    const d = distance(word, candidate, max);
    if (d <= max && (!best || d < best.d || (d === best.d && words.length < best.words.length))) best = { d, words };
  }
  return best && { words: best.words, factor: best.d ? TYPO[best.d] : 1 };
}

// Takes the search words, returns them corrected: [{ word, factor, typed? }]
// `known(word)` protects words we understand though no listing has them ("doctor").
function prepareWords(tokens, catalog, known) {
  const index = indexOf(catalog);
  const topical = tokens.filter((t) => !FILLER.has(t));
  const out = [];
  for (const typed of topical.length ? topical : tokens) {
    const fix = known(typed) ? null : correct(typed, index);
    for (const word of fix ? fix.words : [typed]) {
      if (!out.some((x) => x.word === word)) out.push(fix ? { word, factor: fix.factor, typed } : { word, factor: 1 });
    }
  }
  return out;
}

// ── Scoring ──────────────────────────────────────────────────
function wordIn(text, words, alt) {
  if (alt.includes(' ')) return hasPhrase(text, alt) ? MATCH.exact : 0;
  let best = 0;
  for (const w of words) {
    if (w === alt || stem(w) === stem(alt)) return MATCH.exact;
    if (alt.length > 2 && w.startsWith(alt)) best = MATCH.prefix;
  }
  return best;
}

// Best field for one search word: { value 0–1, field }
function bestField(fields, group) {
  const [word, ...synonyms] = group.alts;
  let best = { value: 0, field: '' };
  for (const { key, text, words } of fields) {
    if (!text) continue;
    let m = wordIn(text, words, word);
    if (m < MATCH.synonym && synonyms.some((s) => wordIn(text, words, s))) m = MATCH.synonym;
    if (m < MATCH.related && (RELATED[word] || []).some((s) => wordIn(text, words, s))) m = MATCH.related;
    const value = m * (group.factor || 1) * FIELD[key];
    if (value > best.value) best = { value, field: key };
  }
  return best;
}

const fieldsOf = (e) => Object.keys(FIELD).map((key) => ({ key, text: e[key] || '', words: wordsOf(e[key]) }));

function rarityOf(group, index) {
  const key = group.alts[0];
  if (!index.rarity.has(key)) {
    const n = index.catalog.filter((e) => bestField(fieldsOf(e), group).value > 0).length;
    // A word no listing has cannot tell listings apart, so it must not sink the rest.
    index.rarity.set(key, n ? Math.max(RARITY_FLOOR, Math.log(1 + (index.size - n + 0.5) / (n + 0.5))) : 1);
  }
  return index.rarity.get(key);
}

function phraseIn(title, words) {
  const phrase = words.join(' ');
  if (!phrase) return 0;
  if (title === phrase) return 1;
  if (hasPhrase(title, phrase)) return words.length > 1 ? 0.9 : 0.6;
  return words.every((w) => wordIn(title, wordsOf(title), w) === MATCH.exact) ? 0.5 : 0;
}

// Same contract as exploreSearch.rank: rows best first. With `requireAll`, answers only
// when some listing has every word; weaker matches then follow it. Without, any match.
// groups: [{ alts, optional, factor }]
function rankByScore(entries, groups, requireAll, catalog) {
  const index = indexOf(catalog);
  const required = groups.filter((g) => !g.optional);
  const weights = required.map((g) => rarityOf(g, index));
  const total = weights.reduce((a, b) => a + b, 0);
  let complete = !required.length;

  let rows = entries.map((e) => {
    const fields = fieldsOf(e);
    const hits = [];
    let found = 0;
    let tiers = 0;
    let needed = 0;
    required.forEach((g, i) => {
      const { value, field } = bestField(fields, g);
      if (!value) return;
      found += value * weights[i];
      tiers += TIER[field];
      needed++;
      hits.push({ word: g.alts[0], field });
    });
    const extra = groups.filter((g) => g.optional).map((g) => ({ word: g.alts[0], field: bestField(fields, g).field })).filter((h) => h.field);
    if (required.length && needed === required.length) complete = true;
    const words = required.length ? found / total : 1;
    const said = (list) => phraseIn(e.title || '', list.map((g) => g.alts[0]));
    const phrase = required.length ? Math.max(said(groups), said(required)) : 1;
    const relevance = (WORDS * words + PHRASE * phrase) / RELEVANCE_POINTS;
    const trust = e.trust?.points || 0;
    return {
      entry: e, card: e.card, matched: needed + extra.length, hits: [...hits, ...extra], strength: required.length ? tiers / required.length : 0,
      mult: relevance, eff: trust, final: relevance * (RELEVANCE_POINTS + trust), phrase, extra: extra.length, needed, whole: needed === required.length,
    };
  });

  if (required.length) {
    if (requireAll && !complete) return [];
    rows = rows.filter((r) => r.needed);
    const best = Math.max(0, ...rows.map((r) => r.mult));
    if (best < WEAK) return [];
    rows = rows.filter((r) => r.mult >= best * TAIL);
  }
  // Whole points, then clear reasons, then the ID: equal listings never swap places.
  return rows.sort((a, b) =>
    b.extra - a.extra || Math.round(b.final) - Math.round(a.final) || b.phrase - a.phrase || b.mult - a.mult ||
    b.eff - a.eff || (b.entry.created || 0) - (a.entry.created || 0) || String(a.card.id).localeCompare(String(b.card.id)));
}

// After a search, a host's third result and later ones give way to close rivals.
function easeCrowding(rows) {
  const left = [...rows];
  const out = [];
  const seen = new Map();
  while (left.length) {
    let pick = 0;
    let top = -1;
    left.forEach((r, i) => {
      const value = r.final * CROWDING ** Math.max(0, (seen.get(r.card.hostUsername) || 0) - 1);
      if (Math.round(value * 10) > Math.round(top * 10)) { top = value; pick = i; }
    });
    const [row] = left.splice(pick, 1);
    seen.set(row.card.hostUsername, (seen.get(row.card.hostUsername) || 0) + 1);
    out.push(row);
  }
  return out;
}

module.exports = { everythingIn, rankByScore, prepareWords, easeCrowding, RELEVANCE_POINTS };
