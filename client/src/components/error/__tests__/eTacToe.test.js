import { describe, it, expect } from 'vitest';
import { LINES, INNER, emptyBoard, winLine, houseMove, isInner, isCorner, MAX_HOUSE_MOVES } from '../eTacToe';

const board = (cells) => {
  const b = emptyBoard();
  for (const [i, v] of Object.entries(cells)) b[i] = v;
  return b;
};

describe('e-tac-toe rules', () => {
  it('the real grid is the inner 3x3 and corners do not exist', () => {
    expect(INNER).toEqual([6, 7, 8, 11, 12, 13, 16, 17, 18]);
    expect([0, 4, 20, 24].every(isCorner)).toBe(true);
  });

  it('a line never holds more than one outside cell or a corner', () => {
    for (const l of LINES) {
      expect(l.filter((i) => !isInner(i)).length).toBeLessThanOrEqual(1);
      expect(l.some(isCorner)).toBe(false);
    }
    expect(LINES.filter((l) => l.every(isInner))).toHaveLength(8);
  });

  it('any straight three wins, inside or through the ring', () => {
    expect(winLine(board({ 6: 'you', 7: 'you', 8: 'you' }), 'you')).toEqual([6, 7, 8]);
    expect(winLine(board({ 6: 'e', 7: 'e', 8: 'e' }), 'e')).toEqual([6, 7, 8]);
    expect(winLine(board({ 5: 'e', 6: 'e', 7: 'e' }), 'e')).toEqual([5, 6, 7]);
  });

  it('opens on the centre, or an inner corner if the guest took it', () => {
    expect(houseMove(board({ 6: 'you' }))).toEqual([12]);
    expect([6, 8, 16, 18]).toContain(houseMove(board({ 12: 'you' }))[0]);
  });

  it('wins inside the 3×3 when it can, through the ring only when it cannot', () => {
    expect(houseMove(board({ 11: 'e', 12: 'e', 6: 'you', 8: 'you' }))).toEqual([13]);
    const m = houseMove(board({ 11: 'e', 12: 'e', 13: 'you', 6: 'you' }));
    expect(m).toHaveLength(1);
    expect(isInner(m[0])).toBe(false);
  });

  // Every possible guest game, guest first, turns alternating.
  it('never loses, and always wins by its 4th move', () => {
    let games = 0;
    let cheats = 0;
    const play = (b, houseMoves) => {
      for (const g of INNER.filter((i) => !b[i])) {
        const next = b.slice();
        next[g] = 'you';
        expect(winLine(next, 'you')).toBe(null);
        const m = houseMove(next, () => 0);
        expect(m.length).toBeGreaterThan(0);
        const before = next.slice();
        for (const i of m) next[i] = 'e';
        const won = winLine(next, 'e');
        if (won) {
          games += 1;
          expect(houseMoves + 1).toBeLessThanOrEqual(MAX_HOUSE_MOVES);
          // the ring is only used when no inside cell would have won
          const insideWin = INNER.some((i) => { if (before[i]) return false; const t = before.slice(); t[i] = 'e'; return winLine(t, 'e'); });
          if (m.length === 1 && insideWin) expect(isInner(m[0])).toBe(true);
          if (m.length > 1) cheats += 1;
        } else {
          expect(houseMoves + 1).toBeLessThan(MAX_HOUSE_MOVES);
          play(next, houseMoves + 1);
        }
      }
    };
    play(emptyBoard(), 0);
    expect(games).toBeGreaterThan(100);
    // honest play wins most games; the cheat is the 4th-move backstop only
    expect(cheats).toBeLessThan(games / 2);
  });
});
