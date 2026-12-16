'use strict';
// exploreChoose: which Explore page a search opens. First rule that fits wins:
//   1. a type word ("react course"), if that page has an exact match
//   2. the page the guest is on, if it has a match
//   3. a host's name
//   4. the page with the strongest word match; quality scores play no part. Hosts takes no
//      part either: it finds the same words as Services, but cannot filter by price. Asking for a
//      city or "in person" means a person, so courses and products do not compete:
//      "lawyer in Delhi" is better answered by lawyers online than by a lawyer's PDF
//   5. Services
const { norm, typeWordOf, parseQuery } = require('./exploreSearch');

const PEOPLE = ['services', 'hosts'];

// found[type] = { match, strength, total }, or nothing when its list failed to load.
// `place`: the search asks for a city or in person. hostNames are normalised. `open` is in tab order, which also settles ties.
function chooseType({ q, found, hostNames = [], prefer = '', place = false, open }) {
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
  const running = open.filter((type) => type !== 'hosts' && (!place || PEOPLE.includes(type)));
  for (const type of running) if (has(type) && found[type].strength > top) { best = type; top = found[type].strength; }
  return best;
}

module.exports = { chooseType, PEOPLE };
