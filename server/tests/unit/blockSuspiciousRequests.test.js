'use strict';
/**
 * blockSuspiciousRequests — a hit always gets a 400. It counts as a strike (ban after
 * repeated hits) only when the visitor sent it on purpose: another page or a post can
 * make a browser send a GET, so a GET never counts. No single request bans.
 * Regression: 2026-10-05 the founder's IP was
 * banned importing a cold-call CSV whose WhatsApp cell held "..." (bare `..`
 * matched anywhere in the JSON body). Path traversal is now URL/query-only and
 * must have a real traversal shape (`../`, `..\`, `%2e%2e%2f`).
 */
jest.mock('../../lib/ipBlocklist', () => ({
  isBlocked: jest.fn(() => false),
  recordAttack: jest.fn(() => Promise.resolve()),
  recordRateLimitViolation: jest.fn(() => Promise.resolve()),
}));

const ipBlocklist = require('../../lib/ipBlocklist');
const { blockSuspiciousRequests } = require('../../middleware/security');

function mockRes() {
  const res = { statusCode: 200 };
  res.status = jest.fn((c) => { res.statusCode = c; return res; });
  res.json = jest.fn(() => res);
  return res;
}

function run({ method = 'POST', url = '/api/x', query = {}, body = {}, headers = {} }) {
  const req = { method, url, query, body, ip: '203.0.113.7', headers };
  const res = mockRes();
  const next = jest.fn();
  blockSuspiciousRequests(req, res, next);
  return { res, next };
}

beforeEach(() => ipBlocklist.recordAttack.mockClear());

describe('blockSuspiciousRequests', () => {
  test('dots in a JSON body pass and never ban', () => {
    const { res, next } = run({
      url: '/api/admin/crm/cold-calls/import',
      body: { note: 'see you.. Currently...', whatsapp: '...', name: 'Dr.. Mehta', path: '../notes' },
    });
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(ipBlocklist.recordAttack).not.toHaveBeenCalled();
  });

  test('bare ".." in the query (no slash) passes', () => {
    const { next } = run({ url: '/api/x?q=wait..what', query: { q: 'wait..what' } });
    expect(next).toHaveBeenCalled();
    expect(ipBlocklist.recordAttack).not.toHaveBeenCalled();
  });

  test.each([
    ['GET', '/x?file=../../etc/passwd', { file: '../../etc/passwd' }],
    ['GET', '/api/community/link-preview?url=https%3A%2F%2Fmeeticulous.com%2Fa%2F..%2Fb', { url: 'https://meeticulous.com/a/../b' }],
    ['GET', '/api/search?q=drop+table', { q: 'drop table' }],
    ['HEAD', '/static/%2e%2e%2f%2e%2e%2fsecret', {}],
  ])('%s %s gets a 400 and never counts towards a ban', (method, url, query) => {
    const { res, next } = run({ method, url, query });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(ipBlocklist.recordAttack).not.toHaveBeenCalled();
  });

  test('a form posted from another site gets a 400 and does not count', () => {
    const { res } = run({ url: '/api/x?f=../../a', query: { f: '../../a' }, headers: { 'sec-fetch-site': 'cross-site' } });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(ipBlocklist.recordAttack).not.toHaveBeenCalled();
  });

  test('traversal in a POST is one strike', () => {
    const { res } = run({ url: '/api/%2e%2e%2f%2e%2e%2fsecret' });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(ipBlocklist.recordAttack).toHaveBeenCalledTimes(1);
    expect(ipBlocklist.recordAttack).toHaveBeenCalledWith('203.0.113.7', 'traversal');
  });

  test('SQLi/XSS hit is a strike, not an instant ban (typed text can match)', () => {
    const { res } = run({ body: { note: 'please insert into my calendar' } });
    expect(res.status).toHaveBeenCalledWith(400);
    expect(ipBlocklist.recordAttack).toHaveBeenCalledWith('203.0.113.7', 'pattern');
  });

  test('backslash traversal in the query is blocked', () => {
    const { res } = run({ url: '/x', query: { f: '..\\..\\windows' } });
    expect(res.status).toHaveBeenCalledWith(400);
  });

  test('"<script" in the body is still blocked', () => {
    const { res, next } = run({ body: { bio: 'hi <script>alert(1)</script>' } });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(ipBlocklist.recordAttack).toHaveBeenCalled();
  });

  test('SQLi hint in the body is still blocked', () => {
    const { res } = run({ body: { q: "1 UNION SELECT password FROM users" } });
    expect(res.status).toHaveBeenCalledWith(400);
  });
});
