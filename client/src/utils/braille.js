import { Crown, Heart, Sparkle, Star, Zap } from 'lucide-react';
// Six-dot Braille for the Stamp Club hero: the team's initials, one pair per colourway.
// Dots 1-2-3 run down the left column of a cell, 4-5-6 down the right.
const DOTS = {
  A: [1], B: [1, 2], C: [1, 4], D: [1, 4, 5], E: [1, 5], F: [1, 2, 4], G: [1, 2, 4, 5],
  H: [1, 2, 5], I: [2, 4], J: [2, 4, 5], K: [1, 3], L: [1, 2, 3], M: [1, 3, 4],
  N: [1, 3, 4, 5], O: [1, 3, 5], P: [1, 2, 3, 4], Q: [1, 2, 3, 4, 5], R: [1, 2, 3, 5],
  S: [2, 3, 4], T: [2, 3, 4, 5], U: [1, 3, 6], V: [1, 2, 3, 6], W: [2, 4, 5, 6],
  X: [1, 3, 4, 6], Y: [1, 3, 4, 5, 6], Z: [1, 3, 5, 6],
};


// [raised-dot stamp, flat-dot stamp] per Stamp Club colourway.
export const STAMP_ICONS = {
  emerald: [Heart, Sparkle], mustard: [Zap, Star], cobalt: [Star, Sparkle], vip: [Crown, Star],
};

export const STAMP_INITIALS = { cobalt: 'SD', emerald: 'AN', mustard: 'PK', vip: 'TM' };

// One cell per letter: 3 rows × 2 columns of booleans (true = raised dot).
export function brailleCells(text) {
  return [...String(text).toUpperCase()].filter((ch) => DOTS[ch]).map((ch) =>
    [0, 1, 2].map((r) => [DOTS[ch].includes(r + 1), DOTS[ch].includes(r + 4)]));
}
