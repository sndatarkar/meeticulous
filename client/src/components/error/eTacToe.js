// e-tac-toe — the game on every error page. Pure rules, no React.
//
// Board: 25 cells, a 5×5 square read row by row. The real grid is the inner
// 3×3 (rows/cols 1–3). The 12 cells around it are "outside the lines"; the four
// corners don't exist. Guest plays 'you' (a random shape), Meeticulous plays
// 'e' (the brand). The guest may only play inside the grid; Meeticulous wins
// through the ring outside it, and cheats to make sure it always does.
export const SIZE = 5;
export const CELLS = SIZE * SIZE;
export const CENTRE = 12;

export const isCorner = (i) => i === 0 || i === 4 || i === 20 || i === 24;
export const isInner = (i) => {
  const r = Math.floor(i / SIZE);
  const c = i % SIZE;
  return r >= 1 && r <= 3 && c >= 1 && c <= 3;
};
export const INNER = Array.from({ length: CELLS }, (_, i) => i).filter(isInner);
const INNER_CORNERS = [6, 8, 16, 18];

// Every straight run of 3 real cells that holds at most one outside cell.
export const LINES = (() => {
  const out = [];
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      for (const [dr, dc] of dirs) {
        const run = [0, 1, 2].map((k) => [r + dr * k, c + dc * k]);
        if (run.some(([y, x]) => y < 0 || y >= SIZE || x < 0 || x >= SIZE)) continue;
        const idx = run.map(([y, x]) => y * SIZE + x);
        if (idx.some(isCorner)) continue;
        if (idx.filter((i) => !isInner(i)).length > 1) continue;
        out.push(idx);
      }
    }
  }
  return out;
})();

export const emptyBoard = () => Array(CELLS).fill(null);

// Meeticulous only ever wins through the outer ring: its lines all hold one
// outside cell. The guest wins on any line (but can never reach the ring).
export const OUTER_LINES = LINES.filter((l) => l.some((i) => !isInner(i)));

export const winLine = (board, who) =>
  (who === 'e' ? OUTER_LINES : LINES).find((l) => l.every((i) => board[i] === who)) || null;

export const innerFull = (board) => INNER.every((i) => board[i]);

// Meeticulous doesn't play fair. Its turn returns the cells it takes:
// - one outside cell finishes a ring line → take it, win;
// - the guest threatens a row, or the grid is full → cheat: fill the cheapest
//   ring line in one turn (two cells, or over the guest's shape if it must);
// - otherwise an ordinary move: centre, an inner corner, anything inside.
// The guest can only win from a threat, and every threat is answered by a
// win, so Meeticulous always wins.
export function houseTurn(board, rand = Math.random) {
  const cost = (l) => l.reduce((n, i) => n + (board[i] === 'e' ? 0 : board[i] ? 10 : 1), 0);
  const best = OUTER_LINES.reduce((a, l) => (cost(l) < cost(a) ? l : a));
  const take = best.filter((i) => board[i] !== 'e');
  if (cost(best) === 1) return take;

  const threat = LINES.some((l) => {
    const empty = l.filter((i) => !board[i]);
    return empty.length === 1 && isInner(empty[0]) && l.filter((i) => board[i] === 'you').length === 2;
  });
  if (threat || innerFull(board)) return take;

  if (!board[CENTRE]) return [CENTRE];
  const corners = INNER_CORNERS.filter((i) => !board[i]);
  const pool = corners.length ? corners : INNER.filter((i) => !board[i]);
  return [pool[Math.floor(rand() * pool.length)]];
}
