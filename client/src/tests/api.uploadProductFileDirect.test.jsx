/**
 * Direct upload to R2: start -> PUT -> finish. Real axios over a fake
 * XMLHttpRequest, so these are the headers that really leave the browser.
 */
import { vi } from 'vitest';

vi.mock('../services/supabaseClient', () => ({ getSupabase: () => Promise.resolve({ auth: { refreshSession: vi.fn() } }) }));

import { getProductFileOptions, uploadProductFileDirect } from '../services/api';

const R2_URL = 'https://acc.r2.cloudflarestorage.com/bucket/incoming/products/h1/1_a.pdf?X-Amz-Signature=x';
let sent;
let replies;

class FakeXHR {
  onloadend = null; // axios looks for the property before using it
  constructor() { this.headers = {}; this.listeners = {}; this.upload = { addEventListener: (type, fn) => { this.listeners[type] = fn; }, removeEventListener() {} }; }
  open(method, url) { Object.assign(this, { method, url }); }
  setRequestHeader(k, v) { this.headers[k.toLowerCase()] = v; }
  addEventListener() {}
  getAllResponseHeaders() { return 'content-type: application/json'; }
  abort() {}
  send(body) {
    this.body = body;
    sent.push(this);
    const [status, data] = replies.shift();
    setTimeout(() => {
      if (status === 0) return this.onerror();
      this.listeners.progress?.({ lengthComputable: true, loaded: 21, total: 50 });
      Object.assign(this, { status, readyState: 4, responseText: JSON.stringify(data) });
      this.onloadend();
    }, 0);
  }
}

const file = new File(['%PDF-1.4'], 'My Guide.pdf', { type: 'application/pdf' });
const started = [200, { key: 'incoming/products/h1/1_a.pdf', url: R2_URL, headers: { 'content-type': 'application/octet-stream' } }];
const finished = [200, { url: 'https://acc.r2.cloudflarestorage.com/bucket/products/h1/1_a.pdf', size: 8 }];

beforeEach(() => {
  sent = [];
  vi.stubGlobal('XMLHttpRequest', FakeXHR);
  localStorage.setItem('user', JSON.stringify({ token: 'login-token' }));
});
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

test('asks the API for the upload options', async () => {
  replies = [[200, { direct: true, max_bytes: 104857600 }]];
  const { data } = await getProductFileOptions();
  expect(data).toEqual({ direct: true, max_bytes: 104857600 });
  expect(sent[0].method).toBe('GET');
  expect(sent[0].url).toMatch(/\/upload\/product-file\/options$/);
});

test('starts, sends the file to R2 with only the signed headers, then finishes', async () => {
  replies = [started, [200, ''], finished];
  const onProgress = vi.fn();
  const res = await uploadProductFileDirect(file, onProgress);

  const [start, put, finish] = sent;
  expect(start.url).toMatch(/\/upload\/product-file\/start$/);
  expect(JSON.parse(start.body)).toEqual({ name: 'My Guide.pdf', size: file.size });
  expect(start.headers.authorization).toBe('Bearer login-token');

  expect(put.method).toBe('PUT');
  expect(put.url).toBe(R2_URL);
  expect(put.body).toBe(file);
  expect(put.headers).toEqual({ 'content-type': 'application/octet-stream' });
  expect(put.withCredentials).toBeFalsy();
  expect(onProgress).toHaveBeenCalledWith(42);

  expect(finish.url).toMatch(/\/upload\/product-file\/finish$/);
  expect(JSON.parse(finish.body)).toEqual({ key: 'incoming/products/h1/1_a.pdf' });
  expect(res).toEqual({ data: { url: finished[1].url, name: 'My Guide.pdf', size: 8 } });
});

test.each([[403], [0]])('marks a failed PUT (status %s) and does not finish', async (status) => {
  replies = [started, [status, '']];
  await expect(uploadProductFileDirect(file)).rejects.toMatchObject({ putFailed: true });
  expect(sent).toHaveLength(2);
});

test('an error from start keeps the API message and sends nothing to R2', async () => {
  replies = [[409, { message: 'Please refresh the page and try again.' }]];
  const err = await uploadProductFileDirect(file).catch((e) => e);
  expect(err.response.data.message).toBe('Please refresh the page and try again.');
  expect(err.putFailed).toBeUndefined();
  expect(sent).toHaveLength(1);
});

// A lost reply is safe to ask again: finish returns the finished file the second time.
test.each([['no response', 0], ['a gateway timeout', 504]])('finishes again with the same key after %s', async (_name, status) => {
  replies = [started, [200, ''], [status, ''], finished];
  const res = await uploadProductFileDirect(file);
  expect(res.data.url).toBe(finished[1].url);
  expect(sent).toHaveLength(4);
  expect(sent[3].url).toBe(sent[2].url);
  expect(sent[3].body).toBe(sent[2].body);
  expect(sent[2].timeout).toBe(120000); // the server may take over a minute
});

test('retries finish only once', async () => {
  replies = [started, [200, ''], [0, ''], [0, '']];
  await expect(uploadProductFileDirect(file)).rejects.toBeTruthy();
  expect(sent).toHaveLength(4);
});

test('does not retry an answer from finish', async () => {
  replies = [started, [200, ''], [500, { message: 'File upload failed. Please try again.' }]];
  const err = await uploadProductFileDirect(file).catch((e) => e);
  expect(err.response.data.message).toBe('File upload failed. Please try again.');
  expect(sent).toHaveLength(3);
});

test('an abort stops the upload, and finish is not asked again', async () => {
  replies = [started, [200, ''], [200, {}]];
  const controller = new AbortController();
  // Abort while the PUT is running.
  const err = await uploadProductFileDirect(file, () => controller.abort(), controller.signal).catch((e) => e);
  expect(err.code).toBe('ERR_CANCELED');
  expect(sent).toHaveLength(2);
});

test('an abort during finish does not retry it', async () => {
  replies = [started, [200, ''], finished, finished];
  const controller = new AbortController();
  const send = FakeXHR.prototype.send;
  vi.spyOn(FakeXHR.prototype, 'send').mockImplementation(function abortOnFinish(body) {
    send.call(this, body);
    if (this.url.endsWith('/finish')) controller.abort();
  });
  await expect(uploadProductFileDirect(file, undefined, controller.signal)).rejects.toMatchObject({ code: 'ERR_CANCELED' });
  await new Promise((r) => setTimeout(r, 20));
  expect(sent).toHaveLength(3);
  vi.restoreAllMocks();
});
