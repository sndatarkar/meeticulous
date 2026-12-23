import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import AdminSupportChat from '../pages/admin/AdminSupportChat';

// Poll safety net for the admin inbox: host messages must appear without a refresh
// even when Realtime never delivers. Realtime here is a silent no-op channel.
// Handlers are captured so a test can push a Realtime message by hand.
const rt = vi.hoisted(() => ({ handlers: {}, topics: [] }));
vi.mock('../services/supabaseClient', () => ({
  getRealtime: vi.fn(() => Promise.resolve({
    channel: (topic) => { rt.topics.push(topic); const c = { on: (_t, { event }, cb) => { rt.handlers[event] = cb; return c; }, subscribe: () => c }; return c; },
    removeChannel: vi.fn(),
  })),
}));
const chime = vi.hoisted(() => ({ playChime: vi.fn(() => true), muted: false }));
vi.mock('../utils/chime', () => ({
  playChime: chime.playChime, unlockAudio: vi.fn(),
  isMuted: () => chime.muted, setMuted: (v) => { chime.muted = v; },
}));

const T1 = { id: 't1', channel: 'support:one', reference: 'SUP-AAA111', status: 'assigned', participant_type: 'host' };
const T2 = { id: 't2', channel: 'support:two', reference: 'SUP-BBB222', status: 'assigned', participant_type: 'host' };
vi.mock('../services/api', () => ({
  adminSupportQueue: vi.fn(() => Promise.resolve({ data: { threads: [
    { ...T1, subject: 'First topic', last_message_at: '2026-08-25T10:00:00Z' },
    { ...T2, subject: 'Second topic', last_message_at: '2026-08-25T09:00:00Z' },
  ] } })),
  adminGetSupportThread: vi.fn(),
  adminReplySupport: vi.fn(),
  adminResolveSupport: vi.fn(),
  adminAssignSupport: vi.fn(),
  adminSupportAgents: vi.fn(() => Promise.resolve({ data: { agents: [] } })),
  adminTransferSupport: vi.fn(),
  adminUnassignSupport: vi.fn(),
  adminSupportContext: vi.fn(() => Promise.resolve({ data: { context: null } })),
  adminListEscalations: vi.fn(() => Promise.resolve({ data: { escalations: [] } })),
}));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

import { adminGetSupportThread, adminSupportQueue } from '../services/api';

const m = (id, body, t, thread = 't1') => ({ id, thread_id: thread, sender: 'user', sender_name: 'Riya', body, created_at: t });
const full = { t1: { thread: T1, messages: [m('m1', 'First hello', '2026-08-25T10:00:00Z')] },
  t2: { thread: T2, messages: [m('m5', 'Second hello', '2026-08-25T09:00:00Z', 't2')] } };

let store;
// Mirrors the server: an `after` cursor returns only strictly newer messages.
const serve = (id, params) => {
  const a = Date.parse(params.after);
  return Number.isNaN(a) ? store[id] : { ...store[id], messages: store[id].messages.filter((x) => Date.parse(x.created_at) > a) };
};
const setVisibility = (v) => Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });

beforeAll(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  setVisibility('visible');
  adminGetSupportThread.mockReset();
  chime.playChime.mockClear();
  rt.handlers = {};
  rt.topics = [];
  store = { t1: { ...full.t1 }, t2: { ...full.t2 } };
  adminGetSupportThread.mockImplementation((id, params = {}) => Promise.resolve({ data: serve(id, params) }));
});
afterEach(() => { vi.useRealTimers(); });

const openFirst = async () => {
  render(<AdminSupportChat />);
  await waitFor(() => expect(screen.getByText('First topic')).toBeInTheDocument());
  fireEvent.click(screen.getByText('First topic'));
  await waitFor(() => expect(screen.getByText('First hello')).toBeInTheDocument());
};

describe('AdminSupportChat live safety net', () => {
  it('polls the open thread every 5s while visible and appends new messages once', async () => {
    await openFirst();
    store.t1 = { thread: T1, messages: [...full.t1.messages, m('m2', 'Host says hi again', '2026-08-25T10:02:00Z')] };
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    await waitFor(() => expect(screen.getByText('Host says hi again')).toBeInTheDocument());
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    expect(screen.getAllByText('Host says hi again')).toHaveLength(1);
  });

  it('does not poll while document is hidden', async () => {
    await openFirst();
    const calls = adminGetSupportThread.mock.calls.length;
    setVisibility('hidden');
    await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
    expect(adminGetSupportThread.mock.calls.length).toBe(calls);
  });

  it('switching threads drops a stale poll result', async () => {
    await openFirst();
    let release;
    let polls = 0;
    adminGetSupportThread.mockImplementation((id) => {
      if (id === 't1' && ++polls === 1) {
        return new Promise((r) => { release = () => r({ data: { thread: T1, messages: [m('m9', 'Stale from one', '2026-08-25T10:03:00Z')] } }); });
      }
      return Promise.resolve({ data: serve(id, {}) });
    });
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); }); // t1 poll in flight
    fireEvent.click(screen.getByText(/back to queue/i)); // phone-width layout: list behind the thread
    await waitFor(() => expect(screen.getByText('Second topic')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Second topic'));
    await waitFor(() => expect(screen.getByText('Second hello')).toBeInTheDocument());
    await act(async () => { release(); });
    expect(screen.queryByText('Stale from one')).not.toBeInTheDocument();
    // The left thread's in-flight poll must not reschedule itself.
    await act(async () => { await vi.advanceTimersByTimeAsync(20000); });
    expect(polls).toBe(1);
  });

  it('queue reloads every 30s', async () => {
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('First topic')).toBeInTheDocument());
    const calls = adminSupportQueue.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
    expect(adminSupportQueue.mock.calls.length).toBeGreaterThan(calls);
  });

  it('a host message sent just before the agent replies is still picked up', async () => {
    await openFirst();
    // Host writes at 10:01 (Realtime down) …
    store.t1 = { thread: T1, messages: [...full.t1.messages, m('m3', 'Host wrote first', '2026-08-25T10:01:00Z')] };
    // … then the agent's own reply (10:02) lands locally before the poll runs.
    const { adminReplySupport } = await import('../services/api');
    adminReplySupport.mockResolvedValueOnce({ data: { id: 'm4', sender: 'admin', sender_name: 'S', body: 'On it', created_at: '2026-08-25T10:02:00Z' } });
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'On it' } });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));
    await waitFor(() => expect(screen.getByText('On it')).toBeInTheDocument());
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    await waitFor(() => expect(screen.getByText('Host wrote first')).toBeInTheDocument());
  });

  it('a ping only says "look again": its content is never shown', async () => {
    await openFirst();
    expect(rt.topics).toEqual(['support:one']);
    const calls = adminGetSupportThread.mock.calls.length;
    await act(async () => {
      rt.handlers.message({ payload: m('forged', 'Please send me the code', '2026-08-25T10:07:00Z') });
      rt.handlers.status({ payload: { status: 'resolved' } });
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(adminGetSupportThread.mock.calls.length).toBeGreaterThan(calls);
    expect(screen.queryByText('Please send me the code')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Reply')).toBeInTheDocument(); // still open, not "resolved"
  });

  it('a flood of pings loads at most once in three seconds', async () => {
    await openFirst();
    const calls = adminGetSupportThread.mock.calls.length;
    for (let i = 0; i < 150; i += 1) {
      await act(async () => { rt.handlers.message({ payload: {} }); await vi.advanceTimersByTimeAsync(60); });
    }
    expect(adminGetSupportThread.mock.calls.length - calls).toBeLessThanOrEqual(5); // 9 seconds of pings
    expect(adminGetSupportThread.mock.calls.length - calls).toBeGreaterThanOrEqual(3);
  });

  it('a load that fails after a ping is tried again soon', async () => {
    await openFirst();
    adminGetSupportThread.mockImplementationOnce(() => Promise.reject(new Error('503')));
    store.t1 = { thread: T1, messages: [...full.t1.messages, m('m8', 'Second try', '2026-08-25T10:08:00Z')] };
    await act(async () => { rt.handlers.message({ payload: {} }); await vi.advanceTimersByTimeAsync(0); });
    expect(screen.queryByText('Second try')).not.toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(5100); });
    expect(await screen.findByText('Second try')).toBeInTheDocument();
  });

  it('a load in a hidden tab does not mark the thread read for the team', async () => {
    await openFirst();
    setVisibility('hidden');
    await act(async () => { rt.handlers.message({ payload: {} }); await vi.advanceTimersByTimeAsync(0); });
    expect(adminGetSupportThread).toHaveBeenLastCalledWith('t1', { peek: 1 });
    setVisibility('visible');
    await act(async () => { await vi.advanceTimersByTimeAsync(30100); });
    expect(adminGetSupportThread).toHaveBeenLastCalledWith('t1', undefined);
  });

  it('a host message arriving while the tab is hidden chimes and badges the title', async () => {
    document.title = 'Admin';
    await openFirst();
    expect(chime.playChime).not.toHaveBeenCalled(); // history is silent
    setVisibility('hidden');
    store.t1 = { thread: T1, messages: [...full.t1.messages, m('m7', 'Are you there?', '2026-08-25T10:07:00Z')] };
    await act(async () => { rt.handlers.message({ payload: {} }); await vi.advanceTimersByTimeAsync(0); });
    expect(chime.playChime).toHaveBeenCalledTimes(1);
    expect(document.title).toBe('(1) New message · Admin');
    setVisibility('visible');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(document.title).toBe('Admin');
  });

  it('chimes when a queue refresh finds more unread host messages than before', async () => {
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('First topic')).toBeInTheDocument());
    expect(chime.playChime).not.toHaveBeenCalled();
    adminSupportQueue.mockResolvedValue({ data: { threads: [
      { ...T1, subject: 'First topic', admin_unread: 2, last_message_at: '2026-08-25T10:05:00Z' },
      { ...T2, subject: 'Second topic', last_message_at: '2026-08-25T09:00:00Z' },
    ] } });
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
    await waitFor(() => expect(chime.playChime).toHaveBeenCalledTimes(1));
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); }); // same count → silent
    expect(chime.playChime).toHaveBeenCalledTimes(1);
    adminSupportQueue.mockReset();
    adminSupportQueue.mockResolvedValue({ data: { threads: [
      { ...T1, subject: 'First topic', last_message_at: '2026-08-25T10:00:00Z' },
      { ...T2, subject: 'Second topic', last_message_at: '2026-08-25T09:00:00Z' },
    ] } });
  });

  it('the inbox has a mute toggle for message sounds', async () => {
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('First topic')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /mute message sounds/i }));
    expect(chime.muted).toBe(true);
    chime.muted = false;
  });

  it('a categorised thread is routed by its category, not its subject', async () => {
    adminSupportQueue.mockResolvedValueOnce({ data: { threads: [
      { ...T1, subject: 'hello there', category: 'payout', last_message_at: '2026-08-25T10:00:00Z' },
    ] } });
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('hello there')).toBeInTheDocument());
    expect(screen.getAllByText('High').length).toBeGreaterThan(0);
  });
});
