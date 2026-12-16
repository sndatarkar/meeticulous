'use strict';
// exploreChoose: which Explore page a search opens. First rule that fits wins:
//   1. a type word ("react course"), if that page has an exact match
//   2. the page the guest is on, if it has a match
//   3. a host's name
//   4. the page with the strongest word match; quality scores play no part
//   5. Services
const { norm, typeWordOf, parseQuery } = require('./exploreSearch');

// found[type] = { match, strength, total }, or nothing when its list failed to load.
// hostNames are normalised. `open` is in tab order, which also settles ties.
function chooseType({ q, found, hostNames = [], prefer = '', open }) {
  const has = (type) => open.includes(type) && found[type]?.total > 0 && ['exact', 'partial'].includes(found[type].match);

  const named = typeWordOf(q);
  if (has(named) && found[named].match === 'exact') return named;
  if (has(prefer)) return prefer;

  // Every word starts a word of one name. Under three letters says too little.
  const words = norm(parseQuery(q).rest).split(' ');
  if (has('hosts') && words.some((w) => w.length > 2) && hostNames.some((name) => {
    const parts = name.split(' ');
    return words.every((w) => parts.some((part) => part.startsWith(w)));
  })) return 'hosts';

  let best = 'services';
  let top = 0;
  for (const type of open) if (has(type) && found[type].strength > top) { best = type; top = found[type].strength; }
  return best;
}

module.exports = { chooseType };
