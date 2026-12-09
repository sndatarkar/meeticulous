// e-tac-toe — the game on every error page. Pure rules, no React.
//
// Board: 25 cells, a 5×5 square read row by row. The real grid is the inner
// 3×3 (rows/cols 1–3). The 12 cells around it are "outside the lines"; the four
// corners don't exist. Guest plays 'you' (a random shape), Meeticulous plays
// 'e' (the brand). The guest may only play inside the grid; Meeticulous wins
// through the ring outside it.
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

// Any straight three wins, for either side. Only Meeticulous can reach the
// ring, so only Meeticulous can win through it.
export const winLine = (board, who) => LINES.find((l) => l.every((i) => board[i] === who)) || null;

export const innerFull = (board) => INNER.every((i) => board[i]);

// Turns alternate, guest first: you, us, you, us, you, us, you, us.
// Meeticulous plays proper tic-tac-toe and searches the whole game tree:
// - first move: the centre, or an inner corner if the guest took it;
// - after that, the move whose worst case is best: never lose, win as early
//   as possible, inside the 3×3 when it can; the ring only when no inside
//   cell wins.
// - a guest who defends well can hold an honest board past our 3rd move. Our
//   4th move always wins anyway: if no honest win is there, we cheat and
//   finish a ring line in one turn (two cells, over a shape if we must).
// Every move returns the list of cells Meeticulous takes.
export const MAX_HOUSE_MOVES = 4;
const WIN = 10;
const CHEAT = 1;
const FAIL = -50;
const LOSS = -100;

const winningCells = (b) =>
  b.map((v, i) => i).filter((i) => {
    if (b[i] || isCorner(i)) return false;
    b[i] = 'e';
    const w = winLine(b, 'e');
    b[i] = null;
    return Boolean(w);
  });

// The cheapest ring line to fill in one cheating turn: fewest cells to take,
// a guest's shape counting ten.
export function cheat(board) {
  const ring = LINES.filter((l) => l.some((i) => !isInner(i)));
  const cost = (l) => l.reduce((n, i) => n + (board[i] === 'e' ? 0 : board[i] ? 10 : 1), 0);
  return ring.reduce((a, l) => (cost(l) < cost(a) ? l : a)).filter((i) => board[i] !== 'e');
}

export function houseMove(board, rand = Math.random) {
  const b = board.slice();
  const made = b.filter((v) => v === 'e').length;
  if (made === 0) {
    if (!b[CENTRE]) return [CENTRE];
    const corners = INNER_CORNERS.filter((i) => !b[i]);
    return [corners[Math.floor(rand() * corners.length)]];
  }

  const memo = new Map();
  const key = (k) => b.map((v) => (v ? v[0] : '-')).join('') + k;
  // A win is always taken: inside the 3×3 if any inside cell wins, else the ring.
  const options = () => {
    const wins = winningCells(b);
    const inside = wins.filter(isInner);
    if (wins.length) return inside.length ? inside : wins;
    return INNER.filter((i) => !b[i]);
  };
  // Value with Meeticulous to move, `k` moves already made.
  const ours = (k) => {
    if (k >= MAX_HOUSE_MOVES) return FAIL;
    const id = key(k);
    if (memo.has(id)) return memo.get(id);
    if (k === MAX_HOUSE_MOVES - 1 && !winningCells(b).length) return CHEAT;
    let best = FAIL;
    for (const m of options()) {
      b[m] = 'e';
      const v = winLine(b, 'e') ? WIN - (k + 1) : theirs(k + 1);
      b[m] = null;
      if (v > best) best = v;
    }
    memo.set(id, best);
    return best;
  };
  // Value with the guest to move: they pick what's worst for us.
  const theirs = (k) => {
    const free = INNER.filter((i) => !b[i]);
    if (!free.length) return FAIL;
    let worst = Infinity;
    for (const m of free) {
      b[m] = 'you';
      const v = winLine(b, 'you') ? LOSS : ours(k);
      b[m] = null;
      if (v < worst) worst = v;
    }
    return worst;
  };

  if (made >= MAX_HOUSE_MOVES - 1 && !winningCells(b).length) return cheat(b);
  let best = -Infinity;
  let picks = [];
  for (const m of options()) {
    b[m] = 'e';
    const v = winLine(b, 'e') ? WIN - (made + 1) : theirs(made + 1);
    b[m] = null;
    if (v > best) { best = v; picks = [m]; } else if (v === best) picks.push(m);
  }
  return picks.length ? [picks[Math.floor(rand() * picks.length)]] : cheat(b);
}
