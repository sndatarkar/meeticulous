import { describe, it, expect } from 'vitest';
import { brailleCells, STAMP_INITIALS } from '../braille';

describe('brailleCells', () => {
  it('spells SD as dots 2-3-4 and 1-4-5', () => {
    expect(brailleCells('SD')).toEqual([
      [[false, true], [true, false], [true, false]],
      [[true, true], [false, true], [false, false]],
    ]);
  });
  it('gives every stamp colourway two cells', () => {
    Object.values(STAMP_INITIALS).forEach((v) => expect(brailleCells(v)).toHaveLength(2));
  });
});
