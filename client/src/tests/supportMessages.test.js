import { describe, it, expect } from 'vitest';
import { mergeMessages, ATTACH_REFRESH_MS } from '../utils/supportMessages';

// Signed attachment URLs expire after 1h and every signing returns a new token, so a
// held message's url is replaced only once it is old enough — never on every poll
// (that would reload every image every few seconds).
describe('mergeMessages', () => {
  const now = 1_000_000_000;
  it('appends new messages and stamps the ones with an attachment', () => {
    const out = mergeMessages([{ id: 'a' }], [{ id: 'a' }, { id: 'b', attachment_url: 'https://s/b1' }], now);
    expect(out.map((m) => m.id)).toEqual(['a', 'b']);
    expect(out[1]._signedAt).toBe(now);
  });
  it('returns the same array when nothing changed', () => {
    const prev = [{ id: 'a', body: 'x' }];
    expect(mergeMessages(prev, [{ id: 'a', body: 'x' }], now)).toBe(prev);
  });
  it('keeps a fresh signed url (no image reload on every poll)', () => {
    const prev = [{ id: 'b', attachment_url: 'https://s/b1', _signedAt: now - 60_000 }];
    expect(mergeMessages(prev, [{ id: 'b', attachment_url: 'https://s/b2' }], now)).toBe(prev);
  });
  it('replaces an attachment url held longer than the refresh window', () => {
    const prev = [{ id: 'b', body: 'keep', attachment_url: 'https://s/b1', _signedAt: now - ATTACH_REFRESH_MS - 1 }];
    const out = mergeMessages(prev, [{ id: 'b', body: 'ignored', attachment_url: 'https://s/b2' }], now);
    expect(out[0]).toEqual({ id: 'b', body: 'keep', attachment_url: 'https://s/b2', _signedAt: now });
  });
  it('treats an unstamped held url (initial load) as stale', () => {
    const prev = [{ id: 'b', attachment_url: 'https://s/b1' }];
    expect(mergeMessages(prev, [{ id: 'b', attachment_url: 'https://s/b2' }], now)[0].attachment_url).toBe('https://s/b2');
  });
  it('refresh window is under the 1h signed-url lifetime', () => {
    expect(ATTACH_REFRESH_MS).toBeLessThan(60 * 60 * 1000);
  });
});
