import { describe, it, expect, vi, afterEach } from 'vitest';
import axios from 'axios';

// The preview must be inert unless explicitly switched on, and when on it must
// never let a request reach a server.
afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); localStorage.clear(); });

describe('dashPreview', () => {
  it('stays off under the test runner even when .env switches it on', async () => {
    vi.stubEnv('VITE_DASH_PREVIEW', '1');
    const { DASH_PREVIEW } = await import('../dashPreview');
    expect(DASH_PREVIEW).toBe(false);
  });

  it('does nothing unless VITE_DASH_PREVIEW=1', async () => {
    vi.stubEnv('VITE_DASH_PREVIEW', '');
    const { installDashPreview, DASH_PREVIEW } = await import('../dashPreview');
    const api = axios.create();
    const before = api.defaults.adapter;
    installDashPreview(api);
    expect(DASH_PREVIEW).toBe(false);
    expect(api.defaults.adapter).toBe(before);
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('answers from fixtures and swallows writes when on', async () => {
    vi.stubEnv('VITE_DASH_PREVIEW', '1');
    vi.stubEnv('MODE', 'development');
    const { installDashPreview } = await import('../dashPreview');
    const api = axios.create({ baseURL: 'http://localhost:9/api' });
    installDashPreview(api);

    const { data: kyc } = await api.get('/kyc/me?x=1');
    expect(kyc.status).toBe('not_started');
    const { data: unknown } = await api.get('/nope');
    expect(unknown).toEqual([]);
    const { data: wrote } = await api.post('/bookings/abc/confirm', {});
    expect(wrote.preview).toBe(true);
    expect(JSON.parse(localStorage.getItem('user')).token).toBe('dash-preview');
  });

  it('answers webhook writes like the server would', async () => {
    vi.stubEnv('VITE_DASH_PREVIEW', '1');
    vi.stubEnv('MODE', 'development');
    const { installDashPreview } = await import('../dashPreview');
    const api = axios.create({ baseURL: 'http://localhost:9/api' });
    installDashPreview(api);

    const { data } = await api.post('/host-webhooks', { url: 'https://hook.make.com/x', events: ['booking.confirmed'] });
    expect(data.webhook).toMatchObject({ url: 'https://hook.make.com/x', events: ['booking.confirmed'], status: 'active' });
    expect(data.secret).toMatch(/^whsec_/);
    expect((await api.post(`/host-webhooks/${data.webhook.id}/test`)).data.ok).toBe(true);
    expect((await api.patch('/host-webhooks/wh-2', { status: 'active' })).data.webhook).toMatchObject({ id: 'wh-2', status: 'active' });
    await expect(api.post('/host-webhooks', { url: 'http://x.com', events: ['booking.confirmed'] }))
      .rejects.toMatchObject({ response: { status: 400, data: { message: 'Use a link that starts with https://' } } });
    // The card reloads its list after a delete, so writes have to last until a page reload.
    await api.delete('/host-webhooks/wh-2');
    const { data: list } = await api.get('/host-webhooks');
    expect(list.webhooks.map((w) => w.id)).not.toContain('wh-2');
    expect(list.webhooks.map((w) => w.id)).toContain(data.webhook.id);
  });
});
