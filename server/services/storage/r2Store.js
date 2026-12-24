'use strict';

/**
 * One private Cloudflare R2 bucket (S3 API). Same methods as supabaseStore, minus `put`:
 * files arrive straight from the browser through `uploadUrl`.
 * Signed links and keys must never reach an error or a log line.
 */
const { AwsClient, AwsV4Signer } = require('aws4fetch');

const TYPE = 'application/octet-stream';
const TIMEOUT_MS = 15000;
const DELETES_AT_ONCE = 10;
const COPY_TIMEOUT_MS = 60000; // a server-side copy moves up to 100 MB

// encodeURIComponent, plus the characters it leaves alone. Lone surrogates would make it throw.
const enc = (s) => encodeURIComponent(Buffer.from(String(s)).toString())
  .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// "." and ".." would be resolved away by URL and could leave the bucket; "" names the bucket itself.
const encodeKey = (key) => {
  const parts = String(key).split('/');
  if (parts.some((p) => p === '' || p === '.' || p === '..')) throw new Error('r2: bad key');
  return parts.map(enc).join('/');
};

// URL leaves a space in the query as "+" and "*" as is, but they are signed as "%20" and "%2A".
const wire = (url) => String(url).replace(/\+/g, '%20').replace(/\*/g, '%2A');

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = (s) => s.replace(/&(#x?)?(\w+);/g, (all, num, v) => (
  num ? String.fromCodePoint(parseInt(v, num === '#x' ? 16 : 10)) : ENTITIES[v] ?? all
));
const tag = (name, xml) => [...xml.matchAll(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`, 'g'))]
  .map((m) => unxml(m[1]));

/** null unless all four R2 variables are set. */
const r2Store = () => {
  const {
    R2_ACCOUNT_ID: account, R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey, R2_PRIVATE_BUCKET: bucket,
  } = process.env;
  if (!account || !accessKeyId || !secretAccessKey || !bucket) return null;

  const auth = { accessKeyId, secretAccessKey, service: 's3', region: 'auto' };
  const client = new AwsClient({ ...auth, retries: 2 });
  const base = `https://${account}.r2.cloudflarestorage.com/${bucket}`;
  const objectUrl = (key) => `${base}/${encodeKey(key)}`;

  // One signal for the whole call, so retries cannot stretch the limit. Both waits also race a
  // promise held here: fetch only holds the signal weakly, so garbage collection can drop it.
  // `read` runs inside the try because the body can time out too.
  const call = async (op, url, init, read, okStatus) => {
    let res;
    try {
      const signal = AbortSignal.timeout(op === 'copy' ? COPY_TIMEOUT_MS : TIMEOUT_MS);
      const late = new Promise((_, no) => signal.addEventListener('abort', () => no(signal.reason), { once: true }));
      late.catch(() => {});
      res = await Promise.race([client.fetch(url, { ...init, signal }), late]);
      if (res.ok || res.status === okStatus) {
        const out = await Promise.race([read(res), late]);
        if (out !== undefined) return out;
      }
    } catch (e) {
      // Only the name: the message of a fetch error can quote the address.
      throw new Error(`r2 ${op} failed: ${e?.name}`);
    }
    res.body?.cancel().catch(() => {}); // rejects harmlessly if already read
    throw new Error(`r2 ${op} failed: ${res.status}`);
  };

  // A link signed in the query string. `headers` are signed too, so the request must send them.
  const presign = async (method, url, ttlSeconds, headers) => {
    const u = new URL(url);
    u.searchParams.set('X-Amz-Expires', String(ttlSeconds));
    const signed = await new AwsV4Signer({
      ...auth, method, url: u, headers, signQuery: true, allHeaders: true,
    }).sign();
    return wire(signed.url);
  };

  const uploadUrl = async (key, size, ttlSeconds) => ({
    url: await presign('PUT', objectUrl(key), ttlSeconds, { 'content-length': String(size), 'content-type': TYPE }),
    headers: { 'content-type': TYPE }, // the browser sets content-length itself
  });

  // Always `attachment`, so a file downloads instead of rendering in the browser.
  // null when the file is not there, as Supabase does: a dead link must not spend a download.
  const signedUrl = async (key, ttlSeconds, filename) => {
    try {
      if (!(await head(key))) return null;
      const u = new URL(objectUrl(key));
      u.searchParams.set('response-content-disposition',
        filename ? `attachment; filename*=UTF-8''${enc(filename)}` : 'attachment');
      return await presign('GET', u, ttlSeconds);
    } catch { return null; }
  };

  const head = async (key) => call('head', objectUrl(key), { method: 'HEAD' }, (res) => {
    if (res.status === 404) return null;
    const size = res.headers.get('content-length');
    return size === null ? undefined : { size: Number(size), etag: res.headers.get('etag') };
  }, 404);

  // Reads only `count` bytes, so a server that ignores Range cannot make us hold the whole file.
  // With `etag` it fails if the file is no longer the one `head` saw.
  const firstBytes = async (key, count, etag) => call(
    'firstBytes', objectUrl(key), { headers: { range: `bytes=0-${count - 1}`, ...(etag && { 'if-match': etag }) } },
    async (res) => {
      const chunks = [];
      let got = 0;
      const reader = res.body?.getReader();
      while (reader && got < count) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
      }
      reader?.cancel().catch(() => {});
      return Buffer.concat(chunks, Math.min(got, count)); // a copy, not a view of a chunk
    },
  );

  // Server-side copy, refused if the source is no longer the file that was checked.
  const copy = async (fromKey, toKey, etag) => call('copy', objectUrl(toKey), {
    method: 'PUT',
    headers: {
      'content-type': TYPE,
      'x-amz-copy-source': `/${bucket}/${encodeKey(fromKey)}`,
      'x-amz-copy-source-if-match': etag,
      'x-amz-metadata-directive': 'REPLACE',
    },
  }, async (res) => ((await res.text()).includes('<CopyObjectResult') ? true : undefined)); // 200 can carry <Error>

  // Full keys of every file under a folder, sub-folders included. Never throws.
  const list = async (prefix, startsWith = '') => {
    const keys = [];
    try {
      let token;
      do {
        const query = new URLSearchParams({ 'list-type': '2', prefix: `${prefix}/${startsWith}` });
        if (token) query.set('continuation-token', token);
        const xml = await call('list', `${base}?${wire(query)}`, {}, (res) => res.text());
        keys.push(...tag('Key', xml));
        [token] = tag('NextContinuationToken', xml);
      } while (token);
    } catch (e) {
      console.warn('storage: r2 list failed (non-fatal):', e.message);
    }
    return keys;
  };

  // Returns how many were removed. Never throws.
  // ponytail: one request per key; use DeleteObjects if a host ever has thousands of files.
  const remove = async (keys) => {
    const removeOne = async (key) => {
      try {
        return await call('remove', objectUrl(key), { method: 'DELETE' }, () => 1);
      } catch (e) {
        console.warn('storage: r2 remove failed (non-fatal):', e.message);
        return 0;
      }
    };
    let removed = 0;
    for (let i = 0; i < keys.length; i += DELETES_AT_ONCE) {
      const counts = await Promise.all(keys.slice(i, i + DELETES_AT_ONCE).map(removeOne));
      removed += counts.reduce((a, b) => a + b, 0);
    }
    return removed;
  };

  // The saved file_url. Private: it only works once signed.
  const urlFor = (key) => `${base}/${key}`;

  return { uploadUrl, head, firstBytes, copy, signedUrl, list, remove, urlFor };
};

module.exports = r2Store;
