'use strict';

const r2Store = require('../../services/storage/r2Store');

const ENV = {
  R2_ACCOUNT_ID: 'acct123',
  R2_ACCESS_KEY_ID: 'AKIDDUMMY',
  R2_SECRET_ACCESS_KEY: 'dummy-secret',
  R2_PRIVATE_BUCKET: 'private-files',
};
const HOST = 'acct123.r2.cloudflarestorage.com';
const OCTET = 'application/octet-stream';

const saved = {};
beforeEach(() => {
  for (const [k, v] of Object.entries(ENV)) { saved[k] = process.env[k]; process.env[k] = v; }
  global.fetch = jest.fn(async () => { throw new Error('unexpected fetch'); });
});
const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
  for (const k of Object.keys(ENV)) {
    if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  }
});

const reply = (...responses) => {
  for (const r of responses) global.fetch.mockImplementationOnce(async () => r);
};
const sent = (i = 0) => global.fetch.mock.calls[i][0];
const xml = (body, status = 200) => new Response(body, { status });

describe('configuration', () => {
  it.each(Object.keys(ENV))('is null without %s', (name) => {
    delete process.env[name];
    expect(r2Store()).toBeNull();
  });

  it('urlFor gives the private https address of a key', () => {
    expect(r2Store().urlFor('products/h1/a.pdf')).toBe(`https://${HOST}/private-files/products/h1/a.pdf`);
  });
});

describe('presigned links', () => {
  it('uploadUrl signs length and type, and only hands the browser the type', async () => {
    const { url, headers } = await r2Store().uploadUrl('incoming/h1/my file+1.pdf', 1234, 300);
    const u = new URL(url);
    expect(u.host).toBe(HOST);
    expect(u.pathname).toBe('/private-files/incoming/h1/my%20file%2B1.pdf');
    expect(u.searchParams.get('X-Amz-Expires')).toBe('300');
    expect(u.searchParams.get('X-Amz-SignedHeaders')).toBe('content-length;content-type;host');
    expect(u.searchParams.get('X-Amz-Credential')).toMatch(/^AKIDDUMMY\/\d{8}\/auto\/s3\/aws4_request$/);
    expect(u.searchParams.get('X-Amz-Signature')).toMatch(/^[0-9a-f]{64}$/);
    expect(headers).toEqual({ 'content-type': OCTET });
    expect(url).not.toContain('dummy-secret');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('uploadUrl signature changes with the size', async () => {
    jest.useFakeTimers({ now: 0 });
    try {
      const sig = async (size) => new URL((await r2Store().uploadUrl('k', size, 60)).url).searchParams.get('X-Amz-Signature');
      expect(await sig(1)).not.toBe(await sig(2));
    } finally { jest.useRealTimers(); }
  });

  const stored = () => reply(new Response(null, { status: 200, headers: { 'content-length': '9' } }));

  it.each([404, 403])('signedUrl is null when the file check answers %i', async (status) => {
    reply(new Response(null, { status }));
    await expect(r2Store().signedUrl('products/h1/a.pdf', 60)).resolves.toBeNull();
    expect(sent().method).toBe('HEAD');
  });

  it('signedUrl downloads as an attachment with an encoded file name', async () => {
    stored();
    const url = await r2Store().signedUrl('products/h1/a.pdf', 60, 'My "plan" (v2) ₹.pdf\r\n');
    const u = new URL(url);
    expect(u.pathname).toBe('/private-files/products/h1/a.pdf');
    expect(u.searchParams.get('X-Amz-Expires')).toBe('60');
    expect(u.searchParams.get('X-Amz-SignedHeaders')).toBe('host');
    expect(u.searchParams.get('response-content-disposition'))
      .toBe("attachment; filename*=UTF-8''My%20%22plan%22%20%28v2%29%20%E2%82%B9.pdf%0D%0A");
    expect(u.search).not.toContain('+'); // a space must travel as %20, as it was signed
  });

  it('signedUrl sends no raw * (it is signed as %2A)', async () => {
    stored();
    const url = await r2Store().signedUrl('a', 60, 'a*b.pdf');
    expect(url).not.toContain('*');
    expect(url).toContain('filename%2A%3D');
  });

  it('signedUrl without a name is a plain attachment', async () => {
    stored();
    const u = new URL(await r2Store().signedUrl('a', 60));
    expect(u.searchParams.get('response-content-disposition')).toBe('attachment');
  });

  it.each(['', 'a/../b', '../other-bucket/x', 'a//b', './a'])('refuses the key %j', async (key) => {
    await expect(r2Store().signedUrl(key, 60)).resolves.toBeNull();
    await expect(r2Store().uploadUrl(key, 1, 60)).rejects.toThrow('r2: bad key');
  });
});

describe('head and firstBytes', () => {
  it('head returns size and quoted etag', async () => {
    reply(new Response(null, { status: 200, headers: { 'content-length': '42', etag: '"abc"' } }));
    await expect(r2Store().head('incoming/h1/a')).resolves.toEqual({ size: 42, etag: '"abc"' });
    expect(sent().method).toBe('HEAD');
    expect(new URL(sent().url).pathname).toBe('/private-files/incoming/h1/a');
    expect(sent().headers.get('authorization')).toContain('/auto/s3/aws4_request');
  });

  it('head is null on 404', async () => {
    reply(new Response(null, { status: 404 }));
    await expect(r2Store().head('a')).resolves.toBeNull();
  });

  it('head refuses a reply without a length', async () => {
    reply(new Response(null, { status: 200, headers: { etag: '"abc"' } }));
    await expect(r2Store().head('a')).rejects.toThrow('r2 head failed');
  });

  it('firstBytes asks for a range and returns a Buffer', async () => {
    reply(new Response('%PDF', { status: 206 }));
    const bytes = await r2Store().firstBytes('a', 4, '"abc"');
    expect(sent().headers.get('if-match')).toBe('"abc"');
    expect(Buffer.isBuffer(bytes)).toBe(true);
    expect(bytes.toString()).toBe('%PDF');
    expect(sent().method).toBe('GET');
    expect(sent().headers.get('range')).toBe('bytes=0-3');
  });
});

it('firstBytes fails when the file is no longer the one that was checked', async () => {
  reply(new Response(null, { status: 412 }));
  await expect(r2Store().firstBytes('a', 4, '"old"')).rejects.toThrow('r2 firstBytes failed: 412');
});

describe('firstBytes on a server that ignores Range', () => {
  it('stops reading at count and cancels the rest', async () => {
    let pulls = 0;
    const cancel = jest.fn();
    const body = new ReadableStream({
      pull(c) { pulls += 1; c.enqueue(new Uint8Array([1, 2, 3])); if (pulls === 100) c.close(); },
      cancel,
    }, { highWaterMark: 0 });
    reply(new Response(body, { status: 200 }));
    const bytes = await r2Store().firstBytes('a', 4);
    expect([...bytes]).toEqual([1, 2, 3, 1]);
    expect(pulls).toBe(2);
    expect(cancel).toHaveBeenCalled();
  });

  it('returns what there is of a shorter file', async () => {
    reply(new Response('ab', { status: 200 }));
    await expect(r2Store().firstBytes('a', 4)).resolves.toEqual(Buffer.from('ab'));
  });
});

describe('copy', () => {
  it('copies on the server side only while the etag still matches', async () => {
    reply(xml('<CopyObjectResult><ETag>"abc"</ETag></CopyObjectResult>'));
    await r2Store().copy('incoming/h1/my file.pdf', 'products/h1/b.pdf', '"abc"');
    const req = sent();
    expect(req.method).toBe('PUT');
    expect(new URL(req.url).pathname).toBe('/private-files/products/h1/b.pdf');
    expect(req.headers.get('x-amz-copy-source')).toBe('/private-files/incoming/h1/my%20file.pdf');
    expect(req.headers.get('x-amz-copy-source-if-match')).toBe('"abc"');
    expect(req.headers.get('x-amz-metadata-directive')).toBe('REPLACE');
    expect(req.headers.get('content-type')).toBe(OCTET);
    expect(req.headers.get('authorization')).toContain('x-amz-copy-source-if-match');
  });

  it('fails on a 200 that carries an error body', async () => {
    reply(xml('<?xml version="1.0"?><Error><Code>InternalError</Code></Error>'));
    await expect(r2Store().copy('a', 'b', '"e"')).rejects.toThrow(/^r2 copy failed: 200$/);
  });

  it('fails when the etag no longer matches', async () => {
    reply(xml('<Error/>', 412));
    await expect(r2Store().copy('a', 'b', '"e"')).rejects.toThrow(/^r2 copy failed: 412$/);
  });
});

describe('list', () => {
  const page = (keys, token) => xml(`<ListBucketResult>${keys.map((k) => `<Contents><Key>${k}</Key></Contents>`).join('')}`
    + `<IsTruncated>${!!token}</IsTruncated>${token ? `<NextContinuationToken>${token}</NextContinuationToken>` : ''}</ListBucketResult>`);

  it('follows continuation tokens and decodes keys', async () => {
    reply(page(['products/h1/a&amp;b.pdf', 'products/h1/&lt;&#39;&#x41;&quot;&gt;'], 'to/k=en&amp;2'), page(['products/h1/c']));
    await expect(r2Store().list('products/h1'))
      .resolves.toEqual(['products/h1/a&b.pdf', 'products/h1/<\'A">', 'products/h1/c']);
    const first = new URL(sent(0).url);
    expect(first.pathname).toBe('/private-files');
    expect(first.searchParams.get('list-type')).toBe('2');
    expect(first.searchParams.get('prefix')).toBe('products/h1/');
    expect(first.searchParams.has('continuation-token')).toBe(false);
    expect(new URL(sent(1).url).searchParams.get('continuation-token')).toBe('to/k=en&2');
  });

  it('sends a space in the query as %20', async () => {
    reply(page([]));
    await r2Store().list('products/h1', 'my file*');
    expect(new URL(sent().url).search).toContain('prefix=products%2Fh1%2Fmy%20file%2A');
  });

  it('narrows to a name start', async () => {
    reply(page([]));
    await r2Store().list('products/h1', 'cover-');
    expect(new URL(sent().url).searchParams.get('prefix')).toBe('products/h1/cover-');
  });

  it('never throws: an error returns what was found', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    reply(page(['p/a'], 't'), xml('', 403));
    await expect(r2Store().list('p')).resolves.toEqual(['p/a']);
    expect(warn.mock.calls.flat().join(' ')).toContain('r2 list failed: 403');
  });
});

describe('remove', () => {
  it('deletes each key and counts the ones that went', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    // Deletes run at the same time, so the failing one is picked by path, not by turn.
    global.fetch.mockImplementation(async (r) => (new URL(r.url).pathname.endsWith('/p/b')
      ? xml('', 403) : new Response(null, { status: 204 })));
    await expect(r2Store().remove(['p/a', 'p/b', 'p/c'])).resolves.toBe(2);
    expect(global.fetch.mock.calls.map(([r]) => `${r.method} ${new URL(r.url).pathname}`).sort())
      .toEqual(['a', 'b', 'c'].map((k) => `DELETE /private-files/p/${k}`));
    expect(warn.mock.calls.flat().join(' ')).toContain('r2 remove failed: 403');
  });

  it('does nothing for no keys, and never deletes the bucket', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(r2Store().remove([])).resolves.toBe(0);
    await expect(r2Store().remove([''])).resolves.toBe(0);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('time limit, even when fetch ignores the signal', () => {
  const realTimeout = AbortSignal.timeout.bind(AbortSignal);
  let timeout;
  beforeEach(() => { timeout = jest.spyOn(AbortSignal, 'timeout').mockImplementation(() => realTimeout(50)); });
  const never = () => new Promise(() => {});
  const endless = (status) => new Response(new ReadableStream({ pull: never }), { status });

  it('rejects when the headers never come', async () => {
    global.fetch.mockImplementation(never);
    await expect(r2Store().head('a')).rejects.toThrow(/^r2 head failed: TimeoutError$/);
    expect(timeout).toHaveBeenCalledWith(15000);
  }, 2000);

  it('rejects when the body never finishes', async () => {
    reply(endless(206));
    await expect(r2Store().firstBytes('a', 4)).rejects.toThrow(/^r2 firstBytes failed: TimeoutError$/);
  }, 2000);

  it('gives copy 60 seconds', async () => {
    reply(endless(200));
    await expect(r2Store().copy('a', 'b', '"e"')).rejects.toThrow(/^r2 copy failed: TimeoutError$/);
    expect(timeout).toHaveBeenCalledWith(60000);
  }, 2000);
});

describe('failures', () => {
  it('cancels the body of a failed response', async () => {
    const cancel = jest.fn();
    reply(new Response(new ReadableStream({ cancel }), { status: 403 }));
    await expect(r2Store().firstBytes('a', 1)).rejects.toThrow(/^r2 firstBytes failed: 403$/);
    expect(cancel).toHaveBeenCalled();
  });

  it('retries a 500 twice, then reports only the operation and status', async () => {
    global.fetch.mockImplementation(async () => xml('<Error>secret detail</Error>', 500));
    await expect(r2Store().head('a')).rejects.toThrow(/^r2 head failed: 500$/);
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it('never puts the address or keys into an error', async () => {
    global.fetch.mockImplementation(async (req) => { throw new TypeError(`cannot reach ${req.url}`); });
    const err = await r2Store().firstBytes('a', 1).catch((e) => e);
    expect(err.message).toBe('r2 firstBytes failed: TypeError');
    expect(err.cause).toBeUndefined();
  });

  it('gives up after 15 seconds, retries included', async () => {
    const timeout = jest.spyOn(AbortSignal, 'timeout')
      .mockReturnValue(AbortSignal.abort(new DOMException('slow', 'TimeoutError')));
    global.fetch.mockImplementation(async (req) => { throw req.signal.reason; });
    await expect(r2Store().head('a')).rejects.toThrow(/^r2 head failed: TimeoutError$/);
    expect(timeout).toHaveBeenCalledWith(15000);
    expect(timeout).toHaveBeenCalledTimes(1);
  });
});
