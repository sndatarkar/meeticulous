import { describe, it, expect } from 'vitest';
import { LINES, INNER, emptyBoard, winLine, houseTurn, isInner, isCorner, innerFull } from '../eTacToe';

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

  it('the guest wins on any row; Meeticulous only through the ring', () => {
    expect(winLine(board({ 6: 'you', 7: 'you', 8: 'you' }), 'you')).toEqual([6, 7, 8]);
    expect(winLine(board({ 6: 'e', 7: 'e', 8: 'e' }), 'e')).toBe(null);
    expect(winLine(board({ 5: 'e', 6: 'e', 7: 'e' }), 'e')).toEqual([5, 6, 7]);
  });

  it('finishes a ring line with one outside cell', () => {
    const m = houseTurn(board({ 11: 'e', 12: 'e', 6: 'you', 8: 'you' }));
    expect(m).toHaveLength(1);
    expect(isInner(m[0])).toBe(false);
  });

  it('cheats with a double move when the guest threatens', () => {
    const m = houseTurn(board({ 12: 'e', 6: 'you', 7: 'you' }));
    expect(m).toHaveLength(2);
    const b = board({ 12: 'e', 6: 'you', 7: 'you' });
    for (const i of m) b[i] = 'e';
    expect(winLine(b, 'e')).toBeTruthy();
  });

  it('always wins, through the ring, against any guest', () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let game = 0; game < 2000; game += 1) {
      const b = emptyBoard();
      let winner = null;
      while (!winner) {
        const free = INNER.filter((i) => !b[i]);
        if (!free.length) break;
        b[free[Math.floor(rand() * free.length)]] = 'you';
        if (winLine(b, 'you')) { winner = 'you'; break; }
        for (const i of houseTurn(b, rand)) b[i] = 'e';
        if (winLine(b, 'e')) winner = 'e';
        if (!winner && innerFull(b) && !winLine(b, 'e')) { winner = 'stuck'; }
      }
      expect(winner).toBe('e');
      expect(winLine(b, 'e').some((i) => !isInner(i))).toBe(true);
    }
  });
});
