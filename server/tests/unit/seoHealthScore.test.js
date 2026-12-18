const { score } = require('../../services/seo/healthScore');

test('a clean crawl scores 100 across the board', () => {
  const s = score([]);
  expect(s.overall).toBe(100);
  expect(s.technical).toBe(100);
});

test('P0 technical issues drag the technical + overall score down', () => {
  const s = score([{ category: 'technical', severity: 'P0' }, { category: 'technical', severity: 'P0' }]);
  expect(s.technical).toBeLessThan(100);
  expect(s.overall).toBeLessThan(100);
  expect(s.breakdown.technical.length).toBe(2);
});

test('scores the average page, so a big site is not pinned at 0', () => {
  const issues = Array.from({ length: 46 }, (_, i) => ({ category: 'technical', severity: 'P3', affectedUrl: `/p${i}` }));
  expect(score(issues, 255).technical).toBe(99);
  expect(score(issues, 46).technical).toBe(96);
});

test('one very broken page cannot cost more than one page', () => {
  const issues = Array.from({ length: 10 }, () => ({ category: 'technical', severity: 'P0', affectedUrl: '/bad' }));
  expect(score(issues, 2).technical).toBe(50);
  expect(score(issues, 1).technical).toBe(0);
});
