'use strict';
// No network, no real DNS. safeRequest is a jest.fn: mocked per test, except the one test
// that runs the real address check against a stubbed dns.lookup.
jest.mock('../../lib/safeFetch', () => ({ safeRequest: jest.fn() }));

const dns = require('dns');
const { safeRequest } = require('../../lib/safeFetch');
const { parseWebhookUrl, postJson } = require('../../lib/webhookHttp');

afterEach(() => { jest.restoreAllMocks(); safeRequest.mockReset(); });

const reply = (statusCode) => ({ statusCode, destroy: jest.fn() });

describe('parseWebhookUrl', () => {
  test.each([
    'http://a.com/x', 'https://a.com:8443/x', 'https://u:p@a.com/x', 'https://127.0.0.1/x',
    'https://[::1]/x', 'https://localhost/x', 'https://LOCALHOST./x', 'https://app.localhost/x',
    'https://db.internal/x', 'https://printer/x', 'https://10.1.2.3/x', 'ftp://a.com', 'nope', '', null, undefined, 42,
    `https://a.com/${'x'.repeat(2000)}`,
  ])('rejects %s', (u) => {
    const r = parseWebhookUrl(u);
    expect(r.ok).toBe(false);
    expect(typeof r.message).toBe('string');
    expect(r.message.length).toBeGreaterThan(0);
  });

  test('accepts a normal hook URL', () => {
    expect(parseWebhookUrl(' https://hook.make.com/abc ')).toEqual({ ok: true, url: 'https://hook.make.com/abc' });
  });

  test('says what to fix for http', () => {
    expect(parseWebhookUrl('http://a.com')).toEqual({ ok: false, message: 'Use a link that starts with https://' });
  });
});

describe('postJson (safeRequest mocked)', () => {
  test('204 is a success; sends a JSON POST with exact byte length', async () => {
    const res = reply(204);
    safeRequest.mockResolvedValue(res);
    const body = JSON.stringify({ name: 'José é' });
    const out = await postJson('https://a.com/h', body, { 'X-Sig': 'abc' });
    expect(out).toEqual({ ok: true, statusCode: 204, error: null });
    const [url, opts] = safeRequest.mock.calls[0];
    expect(url).toBe('https://a.com/h');
    expect(opts.method).toBe('POST');
    expect(opts.body).toBe(body);
    expect(opts.headers['Content-Type']).toBe('application/json');
    expect(opts.headers['X-Sig']).toBe('abc');
    expect(opts.headers['Content-Length']).toBe(String(Buffer.byteLength(body)));
    expect(Buffer.byteLength(body)).toBeGreaterThan(body.length);
    expect(res.destroy).toHaveBeenCalled();
  });

  test('a redirect is not followed', async () => {
    const res = reply(302);
    safeRequest.mockResolvedValue(res);
    expect(await postJson('https://a.com/h', '{}', {})).toEqual({ ok: false, statusCode: 302, error: 'redirect' });
    expect(safeRequest).toHaveBeenCalledTimes(1);
    expect(res.destroy).toHaveBeenCalled();
  });

  test('500 is an http error', async () => {
    const res = reply(500);
    safeRequest.mockResolvedValue(res);
    expect(await postJson('https://a.com/h', '{}', {})).toEqual({ ok: false, statusCode: 500, error: 'http_error' });
    expect(res.destroy).toHaveBeenCalled();
  });

  test('a failed connection is a network error', async () => {
    safeRequest.mockRejectedValue(Object.assign(new Error('refused'), { code: 'ECONNREFUSED' }));
    expect(await postJson('https://a.com/h', '{}', {})).toEqual({ ok: false, statusCode: null, error: 'network' });
  });

  test('a blocked address is reported as such', async () => {
    safeRequest.mockRejectedValue(Object.assign(new Error('x'), { code: 'ESSRF' }));
    expect((await postJson('https://a.com/h', '{}', {})).error).toBe('blocked_address');
  });

  test('no reply within timeoutMs is a timeout, and a late reply is destroyed', async () => {
    const res = reply(200);
    let late;
    safeRequest.mockReturnValue(new Promise((ok) => { late = ok; }));
    expect(await postJson('https://a.com/h', '{}', {}, { timeoutMs: 20 })).toEqual({ ok: false, statusCode: null, error: 'timeout' });
    late(res);
    await new Promise((r) => setImmediate(r));
    expect(res.destroy).toHaveBeenCalled();
  });

  test('a request aborted by the timeout signal is a timeout', async () => {
    safeRequest.mockImplementation((u, { signal }) => new Promise((_, no) => {
      signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }));
    expect((await postJson('https://a.com/h', '{}', {}, { timeoutMs: 20 })).error).toBe('timeout');
  });

  test('never rejects on a malformed URL', async () => {
    safeRequest.mockRejectedValue(new TypeError('Invalid URL'));
    expect(await postJson('not a url', '{}', {})).toEqual({ ok: false, statusCode: null, error: 'network' });
  });

  test('never rejects when safeRequest throws synchronously', async () => {
    safeRequest.mockImplementation(() => { throw new Error('boom'); });
    expect((await postJson('https://a.com/h', '{}', {})).error).toBe('network');
  });
});

describe('postJson (real address check, stubbed DNS)', () => {
  test('refuses a hostname that resolves to a private address', async () => {
    safeRequest.mockImplementation(jest.requireActual('../../lib/safeFetch').safeRequest);
    jest.spyOn(dns, 'lookup').mockImplementation((h, o, cb) => cb(null, [{ address: '10.0.0.5', family: 4 }]));
    expect(await postJson('https://evil.example/x', '{}', {})).toEqual({ ok: false, statusCode: null, error: 'blocked_address' });
  });
});
