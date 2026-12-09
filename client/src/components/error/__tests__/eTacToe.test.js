import { describe, it, expect } from 'vitest';
import { LINES, INNER, emptyBoard, winLine, houseMove, isInner, isCorner } from '../eTacToe';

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
    // the 8 classic lines are all there
    expect(LINES.filter((l) => l.every(isInner))).toHaveLength(8);
  });

  it('three in a row inside the grid wins', () => {
    expect(winLine(board({ 6: 'you', 7: 'you', 8: 'you' }), 'you')).toEqual([6, 7, 8]);
    expect(winLine(board({ 6: 'you', 7: 'you' }), 'you')).toBe(null);
  });

  it('Meeticulous finishes its own row first', () => {
    expect(houseMove(board({ 6: 'e', 7: 'e', 11: 'you', 12: 'you' }))).toBe(8);
  });

  it('Meeticulous steps outside once to close the loop', () => {
    // Inner grid is full with no line: only an outside cell can finish one.
    const before = { 7: 'e', 8: 'e', 6: 'you', 12: 'you', 18: 'you', 16: 'you', 11: 'you', 13: 'e', 17: 'e' };
    const m = houseMove(board(before));
    expect(isInner(m)).toBe(false);
    const b = board(before);
    b[m] = 'e';
    expect(winLine(b, 'e')).toBeTruthy();
  });

  it('never steps outside a second time', () => {
    // already used its outside cell (2); 7+8 could close on 9, but that would be a second step.
    const m = houseMove(board({ 2: 'e', 7: 'e', 8: 'e', 6: 'you', 12: 'you', 16: 'you', 11: 'you', 13: 'you', 17: 'you', 18: 'e' }));
    expect(m === null || isInner(m)).toBe(true);
  });

  it('blocks the guest and otherwise takes the centre', () => {
    expect(houseMove(board({ 6: 'you', 7: 'you', 12: 'e' }))).toBe(8);
    expect(houseMove(board({ 6: 'you' }))).toBe(12);
  });
});
