'use strict';
// SSRF cover for GET /api/community/link-preview. Everything runs on loopback with a stubbed
// DNS: 127.0.0.2 plays "the public internet", 127.0.0.1 plays a private service that must
// never receive a request.
jest.mock('../../../config/supabase', () => ({ supabaseAdmin: { from: () => { throw new Error('no db in this test'); } } }));
jest.mock('../../../lib/ipBlocklist', () => {
  const actual = jest.requireActual('../../../lib/ipBlocklist');
  return { ...actual, isPrivateOrReservedIp: (ip) => ip !== '127.0.0.2' && actual.isPrivateOrReservedIp(ip) };
});

const dns = require('dns');
const http = require('http');
const zlib = require('zlib');
const { linkPreview } = require('../../../controllers/communityController');

const page = (title) => `<html><head><meta property="og:title" content="${title}"><meta property="og:image" content="/a.png"></head></html>`;
let pub; let priv; let port; let privPort;
let pubHits; let privHits; let routes; let records;

const listen = (handler, host) => new Promise((ok) => {
  const s = http.createServer(handler).listen(0, host, () => ok(s));
});
beforeAll(async () => {
  pub = await listen((req, res) => { pubHits.push(req.url); routes[req.url](req, res); }, '127.0.0.2');
  priv = await listen((req, res) => {
    privHits += 1;
    res.setHeader('content-type', 'text/html');
    res.end(page('SECRET'));
  }, '127.0.0.1');
  port = pub.address().port;
  privPort = priv.address().port;
});
afterAll(() => { for (const s of [pub, priv]) { s.close(); s.closeAllConnections(); } });

const html = (body) => (req, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(body); };
const redirect = (to) => (req, res) => { res.writeHead(302, { location: to }); res.end(); };

beforeEach(() => {
  pubHits = []; privHits = 0; routes = {};
  records = { 'public.test': ['127.0.0.2'] };
  jest.spyOn(dns, 'lookup').mockImplementation((host, opts, cb) => {
    const list = records[host];
    const addrs = typeof list === 'function' ? list() : list;
    if (!addrs) return process.nextTick(cb, Object.assign(new Error('ENOTFOUND'), { code: 'ENOTFOUND' }));
    const all = addrs.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }));
    return process.nextTick(() => (opts.all ? cb(null, all) : cb(null, all[0].address, all[0].family)));
  });
});

async function preview(url) {
  const res = { set: () => res, status: () => res, json: (b) => { res.body = b; return res; } };
  await linkPreview({ query: { url } }, res);
  return res.body.preview;
}

// Previews are cached by URL, so every test uses its own path.
describe('private targets are never contacted', () => {
  beforeEach(() => {
    records['private.test'] = ['127.0.0.1'];
    records['mapped.test'] = ['::ffff:127.0.0.1'];
    records['mixed.test'] = ['127.0.0.1', '127.0.0.2'];
  });

  test.each([
    ['ipv4', () => `http://127.0.0.1:${privPort}/`],
    ['ipv4-mapped-ipv6', () => `http://[::ffff:127.0.0.1]:${privPort}/`],
    ['private-dns', () => `http://private.test:${privPort}/`],
  ])('public URL redirecting to %s', async (name, target) => {
    routes[`/${name}`] = redirect(target());
    const p = await preview(`http://public.test:${port}/${name}`);
    expect(p).toEqual({ url: `http://public.test:${port}/${name}`, domain: 'public.test', title: 'public.test', description: null, image: null });
    expect(pubHits).toEqual([`/${name}`]);
    expect(privHits).toBe(0);
  });

  test.each(['private.test', 'mapped.test', 'mixed.test', '[::ffff:127.0.0.1]'])('direct URL on %s', async (host) => {
    const p = await preview(`http://${host}:${privPort}/direct`);
    expect(p?.title).not.toBe('SECRET');
    expect(privHits).toBe(0);
  });

  test('second hop of a chain is checked too', async () => {
    routes['/one'] = redirect('/two');
    routes['/two'] = redirect(`http://private.test:${privPort}/`);
    expect((await preview(`http://public.test:${port}/one`)).title).toBe('public.test');
    expect(pubHits).toEqual(['/one', '/two']);
    expect(privHits).toBe(0);
  });

  test('DNS rebinding: the address checked is the address connected to', async () => {
    let n = 0;
    records['rebind.test'] = () => { n += 1; return [n === 1 ? '127.0.0.2' : '127.0.0.1']; };
    routes['/rebind'] = html(page('Public'));
    expect((await preview(`http://rebind.test:${port}/rebind`)).title).toBe('Public');
    expect(n).toBe(1);
  });
});

describe('normal public links keep working', () => {
  test('reads OpenGraph tags and serves the repeat from cache', async () => {
    routes['/ok'] = html(page('Hello'));
    const url = `http://public.test:${port}/ok`;
    const want = { url, domain: 'public.test', title: 'Hello', description: null, image: `http://public.test:${port}/a.png` };
    expect(await preview(url)).toEqual(want);
    expect(await preview(url)).toEqual(want);
    expect(pubHits).toEqual(['/ok']);
  });

  test('follows public redirects, relative ones included', async () => {
    routes['/old'] = redirect('/new');
    routes['/new'] = html(page('Moved'));
    expect((await preview(`http://public.test:${port}/old`)).title).toBe('Moved');
  });

  test('stops at the hop cap', async () => {
    routes['/loop'] = redirect('/loop');
    expect((await preview(`http://public.test:${port}/loop`)).title).toBe('public.test');
    expect(pubHits.length).toBe(6); // first request + 5 redirects
  });

  test('decodes a gzipped page', async () => {
    routes['/gz'] = (req, res) => {
      res.writeHead(200, { 'content-type': 'text/html', 'content-encoding': 'gzip' });
      res.end(zlib.gzipSync(page('Zipped')));
    };
    expect((await preview(`http://public.test:${port}/gz`)).title).toBe('Zipped');
  });

  test('reads only the start of an endless page', async () => {
    routes['/big'] = (req, res) => {
      res.setHeader('content-type', 'text/html');
      res.write(page('Big'));
      const t = setInterval(() => res.write('x'.repeat(65536)), 1);
      res.on('close', () => clearInterval(t));
    };
    expect((await preview(`http://public.test:${port}/big`)).title).toBe('Big');
  });

  test('gives up on a page that stalls mid-body after the timeout', async () => {
    routes['/slow'] = (req, res) => { res.setHeader('content-type', 'text/html'); res.write('<html>'); };
    const t0 = Date.now();
    expect((await preview(`http://public.test:${port}/slow`)).title).toBe('public.test');
    expect(Date.now() - t0).toBeLessThan(6000);
  });

  test('blocked, competitor and plainly local hosts give no preview and no lookup', async () => {
    const { BLOCKED_LINK_HOSTS, COMPETITOR_LINK_HOSTS } = require('../../../services/community/text');
    for (const h of [[...BLOCKED_LINK_HOSTS][0], [...COMPETITOR_LINK_HOSTS][0], 'localhost', '10.0.0.1']) {
      expect(await preview(`http://${h}/`)).toBeNull();
    }
    expect(dns.lookup).not.toHaveBeenCalled();
  });
});
