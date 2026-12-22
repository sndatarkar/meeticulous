// client/src/utils/blogSearch.js
// Search for the /blog list page. Every word has to match, in any order, against a
// guide's title, summary and topic. Related words and small typos count as matches.
// ponytail: plain scan per keystroke, fine for a few hundred guides; index on the server past that.

// Words people use for the same thing. A guide that has one of a row has them all.
const SAME = [
  ['law', 'lawyer', 'legal', 'advocate'],
  ['ca', 'accountant', 'chartered'],
  ['tax', 'gst'],
  ['price', 'pricing', 'fee', 'charge', 'rate'],
  ['pay', 'paid', 'payment', 'upi'],
  ['review', 'feedback', 'rating', 'testimonial'],
  ['fitness', 'gym', 'trainer'],
  ['tutor', 'teacher', 'tuition', 'teaching'],
  ['therapist', 'psychologist', 'counsellor'],
  ['web', 'website', 'developer', 'development'],
  ['noshow', 'cancellation', 'missed'],
];
const FILLER = new Set('a an and are as at by do for from get how i in is it my of on or the to what with you your'.split(' '));

const stem = (w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export const wordsOf = (text) => (text || '').toLowerCase()
  .replace(/no[\s-]?shows?\b/g, 'noshow')
  .split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean).map(stem);

const vocabulary = (text) => {
  const words = new Set(wordsOf(text));
  SAME.filter((row) => row.some((w) => words.has(w))).forEach((row) => row.forEach((w) => words.add(w)));
  return [...words];
};

// One letter missing, added, changed, or swapped with its neighbour.
const oneTypo = (a, b) => {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  const rest = (s, n) => s.slice(i + n);
  return rest(a, 1) === rest(b, 1) || rest(a, 1) === rest(b, 0) || rest(a, 0) === rest(b, 1)
    || (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, 2) === rest(b, 2));
};

// Strictest first: a looser way to match is only tried when no guide matches the stricter one.
const WAYS = [
  (q, w) => w === q || (q.length > 3 && w.startsWith(q)),
  (q, w) => w.startsWith(q),
  (q, w) => q.length > 4 && oneTypo(q, w),
];

/**
 * @param posts  guides, newest first
 * @param query  what was typed
 * @param labelOf  (slug) => extra text to match, such as the topic
 * @returns {{hits: object[], near: object[]}} hits match every word, best first;
 *   near match only some of them, the rarest words counting most.
 */
export const searchPosts = (posts, query, labelOf = () => '') => {
  const typed = wordsOf(query);
  const words = typed.filter((w) => !FILLER.has(w));
  if (!words.length) return { hits: posts, near: [] };

  const docs = posts.map((post) => ({
    post,
    title: vocabulary(post.title),
    all: vocabulary(`${post.title} ${post.excerpt || ''} ${labelOf(post.slug)}`),
    matched: 0,
    score: 0,
  }));
  words.forEach((q) => {
    const way = WAYS.find((m) => docs.some((d) => d.all.some((w) => m(q, w))));
    if (!way) return;
    const found = docs.filter((d) => d.all.some((w) => way(q, w)));
    found.forEach((d) => {
      d.matched += 1;
      d.score += (d.title.some((w) => way(q, w)) ? 2 : 1) / found.length;
    });
  });
  const ranked = docs.filter((d) => d.matched).sort((a, b) => b.score - a.score);
  return {
    hits: ranked.filter((d) => d.matched === words.length).map((d) => d.post),
    near: ranked.filter((d) => d.matched < words.length).map((d) => d.post),
  };
};
