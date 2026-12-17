// One results view on Explore: which cards the guest really saw, and which they opened.
// Sent to POST /api/explore/view (server/lib/searchView.js keeps only what it knows).
//
// The ID is made here because search answers are shared from a cache, so the server
// never sees a repeat. It is new for every view and never stored in the browser: it
// cannot link two searches to one person.

// What a guest saw and opened on one results view. Survives leaving the page.
const post = (payload) => {
  try {
    const base = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
    navigator.sendBeacon?.(`${base}/explore/view`, new Blob([JSON.stringify(payload)], { type: 'application/json' }));
  } catch { /* numbers only: never in the guest's way */ }
};

// Not guests: the team's own browsing, and tools that drive a browser (the prerender
// script and most bots say so themselves).
const isGuest = () => {
  try {
    return !navigator.webdriver && !localStorage.getItem('bas_admin') && Boolean(crypto.randomUUID);
  } catch { return false; }
};

// view: { type, query, filters, page, match, total }. Returns null when nothing should
// be tracked. `saw` and `opened` take { id, rank }; `send` reports only what is new.
export function startView(view, send = post) {
  if (!isGuest()) return null;
  const id = crypto.randomUUID();
  const seen = new Map();
  const clicked = new Map();
  let fresh = { seen: [], clicked: [] };
  let sent = false;
  const add = (kind, all) => (card) => {
    if (!card?.id || all.has(card.id)) return;
    all.set(card.id, card);
    fresh[kind].push(card);
  };
  return {
    saw: add('seen', seen),
    opened(card) {
      add('seen', seen)(card); // a card opened within the first second was seen
      add('clicked', clicked)(card);
    },
    // `empty`: the answer had no cards, which is worth knowing by itself.
    send({ empty = false } = {}) {
      if (!fresh.seen.length && !fresh.clicked.length && (sent || !empty)) return;
      send({ id, ...view, ...fresh });
      sent = true;
      fresh = { seen: [], clicked: [] };
    },
  };
}
