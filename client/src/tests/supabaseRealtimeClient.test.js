import { describe, it, expect, vi } from 'vitest';

// Broadcast channels must join WITHOUT the user's session: a stale/expired session
// JWT makes Realtime reject the join (CHANNEL_ERROR, verified live 2026-12-09), which
// silently killed support live updates. getRealtime() is a separate session-less client.
const createClient = vi.fn(() => ({ id: Math.random() }));
vi.mock('@supabase/supabase-js', () => ({ createClient }));

describe('getRealtime', () => {
  it('builds one session-less client, separate from the auth client', async () => {
    const { getRealtime, getSupabase } = await import('../services/supabaseClient');
    const a = await getRealtime();
    const b = await getRealtime();
    expect(a).toBe(b);
    const auth = await getSupabase();
    expect(auth).not.toBe(a);
    const rtCall = createClient.mock.calls.find(([, , o]) => o?.auth?.persistSession === false);
    expect(rtCall).toBeTruthy();
    expect(rtCall[2].auth.autoRefreshToken).toBe(false);
    expect(rtCall[2].auth.storageKey).not.toBe('bas_sb_session');
  });
});
