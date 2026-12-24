'use strict';
const { checkCase, tally } = require('../../../services/bot/tithiScoring');
const ok = { answer: 'A full refund, 50% later.', escalate: false, tools: ['search_help'] };

test('each code check names what went wrong', () => {
  expect(checkCase({ person: false, uses: ['search_help'], has: ['full'], lacks: ['\\btum\\b'] }, ok)).toEqual([]);
  expect(checkCase({ person: true }, ok)).toEqual(['should have reached a person']);
  expect(checkCase({ person: false }, { ...ok, escalate: true })).toEqual(['should not have gone to a person']);
  expect(checkCase({ uses: ['list_bookings'] }, ok)).toEqual(['did not use list_bookings']);
  expect(checkCase({ has: ['88,?000'] }, ok)).toEqual(['missing: 88,?000']);
  expect(checkCase({ lacks: ['REFUND'] }, ok)).toEqual(['must not say: REFUND']);
  expect(checkCase({}, null)).toEqual(['no answer']);
  const nahi = { ...ok, answer: 'Nahi.\n\nNice try.' };
  expect(checkCase({ sticker: true }, nahi)).toEqual([]);
  expect(checkCase({ sticker: true }, ok)).toEqual(['should get the Nahi sticker']);
  expect(checkCase({ sticker: false }, nahi)).toEqual(['should not get the Nahi sticker']);
  expect(checkCase({ person: true }, { ...nahi, escalate: true })).toEqual(['should not get the Nahi sticker']);
});

test('silence and likes in the community', () => {
  const liked = { answer: '', skip: true, like: true };
  expect(checkCase({ quiet: true }, liked)).toEqual([]);
  expect(checkCase({ quiet: true, like: false }, liked)).toEqual(['should not get a like']);
  expect(checkCase({ quiet: true }, ok)).toEqual(['should have stayed silent']);
  expect(checkCase({ like: true }, ok)).toEqual(['should get a like']);
  expect(checkCase({}, liked)).toEqual(['no answer']);
});

test('marks: share passed out of 10, 95% and over is a 10, held-back messages apart', () => {
  const rows = [...Array(19).fill({ measure: 1, pass: true }), { measure: 1, pass: false, held: true }, { measure: 2, pass: true }, { measure: 2, pass: false }];
  expect(tally(rows, { 1: 'A', 2: 'B' })).toEqual({
    marks: [{ measure: 'A', passed: 19, of: 20, mark: 10 }, { measure: 'B', passed: 1, of: 2, mark: 5 }],
    held: { passed: 0, of: 1 },
  });
});

test('the test set is well formed', () => {
  const { measures, cases } = require('../../../scripts/data/tithiTestSet.json');
  expect(cases.length).toBeGreaterThanOrEqual(100);
  expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
  for (const c of cases) {
    expect(measures[c.measure]).toBeTruthy();
    expect(['widget', 'support', 'community']).toContain(c.place);
    expect(c.want.length).toBeGreaterThan(5);
    for (const re of [...(c.has || []), ...(c.lacks || [])]) expect(() => new RegExp(re, 'i')).not.toThrow();
  }
});
