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

  test('accepts the default port written out and a public IP literal', () => {
    expect(parseWebhookUrl('https://a.com:443/x')).toEqual({ ok: true, url: 'https://a.com/x' });
    expect(parseWebhookUrl('https://8.8.8.8/x')).toEqual({ ok: true, url: 'https://8.8.8.8/x' });
  });

  test('rejects a URL that is over the limit once percent-encoded', () => {
    const raw = `https://a.com/${'�'.repeat(900)}`; // under 2000 typed, over after encoding
    expect(raw.length).toBeLessThan(2000);
    expect(parseWebhookUrl(raw).ok).toBe(false);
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

  test('a URL that breaks the rules is refused without a request', async () => {
    for (const u of ['not a url', 'http://a.com/h', 'https://10.0.0.1/h', 'https://a.com:8443/h']) {
      expect(await postJson(u, '{}', {})).toEqual({ ok: false, statusCode: null, error: 'blocked_address' });
    }
    expect(safeRequest).not.toHaveBeenCalled();
  });

  test('the default timeout is 10 seconds', async () => {
    jest.useFakeTimers();
    try {
      safeRequest.mockReturnValue(new Promise(() => {}));
      let out;
      const p = postJson('https://a.com/h', '{}', {}).then((r) => { out = r; });
      await jest.advanceTimersByTimeAsync(9999);
      expect(out).toBeUndefined();
      await jest.advanceTimersByTimeAsync(1);
      await p;
      expect(out.error).toBe('timeout');
    } finally { jest.useRealTimers(); }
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
