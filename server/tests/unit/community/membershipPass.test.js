'use strict';
// Member pass rules (founder decisions 2026-12-11): per-host member number,
// Pass ID, seat cap ("Full", "3 of 50 left" at ≤20%), host badge, pass style.
const {
  formatMemberNo, passId, seatState, capError, cleanBadge, cleanPassFamily, cleanColourway,
} = require('../../../lib/membershipPass');

describe('formatMemberNo', () => {
  test('pads to 4 digits', () => {
    expect(formatMemberNo(42)).toBe('0042');
    expect(formatMemberNo(7)).toBe('0007');
  });
  test('grows past 9999 instead of wrapping', () => expect(formatMemberNo(12481)).toBe('12481'));
  test('no number yet → null', () => {
    expect(formatMemberNo(null)).toBeNull();
    expect(formatMemberNo(0)).toBeNull();
  });
});

describe('passId', () => {
  test('host code · tier initials · member no.', () => {
    expect(passId({ hostUsername: 'sndatarkar', tierName: 'Inner Circle', memberNo: 42 })).toBe('SNDA-IC-0042');
  });
  test('a one-word tier uses its first two letters', () => {
    expect(passId({ hostUsername: 'aastha', tierName: 'Patron', memberNo: 7 })).toBe('AAST-PA-0007');
  });
  test('initials cap at 3 and skip symbols', () => {
    expect(passId({ hostUsername: 'ab', tierName: '1:1 Mentorship Club & more', memberNo: 3 })).toBe('AB-1MC-0003');
  });
  test('no member number → null', () => expect(passId({ hostUsername: 'x', tierName: 'y', memberNo: null })).toBeNull());
});

describe('seatState', () => {
  test('uncapped tier is never full and shows no count', () => {
    expect(seatState({ cap: null, taken: 999 })).toEqual({ capped: false, left: null, full: false, showLeft: false });
  });
  test('counts seats left', () => {
    expect(seatState({ cap: 50, taken: 20 })).toMatchObject({ capped: true, left: 30, full: false, showLeft: false });
  });
  test('shows "N left" once 20% or fewer remain', () => {
    expect(seatState({ cap: 50, taken: 40 }).showLeft).toBe(true);   // 10 left = 20%
    expect(seatState({ cap: 50, taken: 39 }).showLeft).toBe(false);  // 11 left
  });
  test('full at the cap, and never negative when paid overflow went past it', () => {
    expect(seatState({ cap: 50, taken: 50 })).toMatchObject({ full: true, left: 0, showLeft: false });
    expect(seatState({ cap: 50, taken: 52 })).toMatchObject({ full: true, left: 0 });
  });
  test('a tiny cap still shows its last seat', () => expect(seatState({ cap: 3, taken: 2 }).showLeft).toBe(true));
});

describe('capError', () => {
  test('empty = no cap', () => {
    expect(capError(null, 10)).toBeNull();
    expect(capError('', 10)).toBeNull();
  });
  test('must be a positive whole number', () => {
    expect(capError(0, 0)).toMatch(/whole number/);
    expect(capError(2.5, 0)).toMatch(/whole number/);
    expect(capError('abc', 0)).toMatch(/whole number/);
  });
  test('cannot go below current members', () => {
    expect(capError(5, 8)).toMatch(/8 members/);
    expect(capError(8, 8)).toBeNull();
  });
});

describe('cleanBadge', () => {
  test('trims and caps at 24 characters', () => {
    expect(cleanBadge('  Popular  ')).toBe('Popular');
    expect(cleanBadge('x'.repeat(40))).toHaveLength(24);
  });
  test('empty → null', () => {
    expect(cleanBadge('   ')).toBeNull();
    expect(cleanBadge(null)).toBeNull();
  });
});

describe('pass style', () => {
  test('family must be one of the three', () => {
    expect(cleanPassFamily('mascot')).toBe('mascot');
    expect(cleanPassFamily('neon')).toBeUndefined();
    expect(cleanPassFamily(null)).toBeNull();
  });
  test('colourway must exist', () => {
    expect(cleanColourway('volt')).toBe('volt');
    expect(cleanColourway('chartreuse')).toBeUndefined();
    expect(cleanColourway('')).toBeNull();
  });
});
