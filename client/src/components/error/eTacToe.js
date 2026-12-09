// e-tac-toe — the game on every error page. Pure rules, no React.
//
// Board: 25 cells, a 5×5 square read row by row. The real grid is the inner
// 3×3 (rows/cols 1–3). The 12 cells around it are "outside the lines"; the four
// corners don't exist. Guest plays 'you' (a random shape), Meeticulous plays
// 'e' (the brand). The guest may only play inside the grid. Meeticulous may
// step outside ONCE per game, and only to finish its own three in a row — the
// "close the loop" move.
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

export const winLine = (board, who) => LINES.find((l) => l.every((i) => board[i] === who)) || null;

export const innerFull = (board) => INNER.every((i) => board[i]);

const completes = (board, cands, who) =>
  cands.find((i) => {
    const b = board.slice();
    b[i] = who;
    return winLine(b, who);
  });

// Meeticulous's move: win (inside, then its one outside step), block the guest,
// centre, an inner corner, anything inside. null when there is no move.
export function houseMove(board, rand = Math.random) {
  const inner = INNER.filter((i) => !board[i]);
  const outsideUsed = board.some((v, i) => v === 'e' && !isInner(i));
  const outside = outsideUsed
    ? []
    : board.map((_, i) => i).filter((i) => !isInner(i) && !isCorner(i) && !board[i]);

  const pick = [
    completes(board, inner, 'e'),
    completes(board, outside, 'e'),
    completes(board, inner, 'you'),
  ].find((m) => m !== undefined);
  if (pick !== undefined) return pick;
  if (!board[CENTRE]) return CENTRE;
  const corners = INNER_CORNERS.filter((i) => !board[i]);
  const pool = corners.length ? corners : inner;
  return pool.length ? pool[Math.floor(rand() * pool.length)] : null;
}
