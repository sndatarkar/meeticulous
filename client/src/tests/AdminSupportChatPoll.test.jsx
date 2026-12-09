import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import AdminSupportChat from '../pages/admin/AdminSupportChat';

// Poll safety net for the admin inbox: host messages must appear without a refresh
// even when Realtime never delivers. Realtime here is a silent no-op channel.
vi.mock('../services/supabaseClient', () => ({
  getRealtime: vi.fn(() => Promise.resolve({
    channel: () => { const c = { on: () => c, subscribe: () => c }; return c; },
    removeChannel: vi.fn(),
  })),
}));

const T1 = { id: 't1', reference: 'SUP-AAA111', status: 'assigned', participant_type: 'host' };
const T2 = { id: 't2', reference: 'SUP-BBB222', status: 'assigned', participant_type: 'host' };
vi.mock('../services/api', () => ({
  adminSupportQueue: vi.fn(() => Promise.resolve({ data: { threads: [
    { ...T1, subject: 'First topic', last_message_at: '2026-08-25T10:00:00Z' },
    { ...T2, subject: 'Second topic', last_message_at: '2026-08-25T09:00:00Z' },
  ] } })),
  adminGetSupportThread: vi.fn(),
  adminReplySupport: vi.fn(),
  adminResolveSupport: vi.fn(),
  adminAssignSupport: vi.fn(),
  adminSupportContext: vi.fn(() => Promise.resolve({ data: { context: null } })),
  adminListEscalations: vi.fn(() => Promise.resolve({ data: { escalations: [] } })),
}));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

import { adminGetSupportThread, adminSupportQueue } from '../services/api';

const m = (id, body, t, thread = 't1') => ({ id, thread_id: thread, sender: 'user', sender_name: 'Riya', body, created_at: t });
const full = { t1: { thread: T1, messages: [m('m1', 'First hello', '2026-08-25T10:00:00Z')] },
  t2: { thread: T2, messages: [m('m5', 'Second hello', '2026-08-25T09:00:00Z', 't2')] } };

const setVisibility = (v) => Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });

beforeAll(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  setVisibility('visible');
  adminGetSupportThread.mockReset();
  adminGetSupportThread.mockImplementation((id, params = {}) =>
    Promise.resolve({ data: params.after ? { thread: full[id].thread, messages: [] } : full[id] }));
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
    const fresh = m('m2', 'Host says hi again', '2026-08-25T10:02:00Z');
    adminGetSupportThread.mockImplementation((id, params = {}) =>
      Promise.resolve({ data: params.after ? { thread: T1, messages: [fresh] } : full[id] }));
    await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
    await waitFor(() => expect(screen.getByText('Host says hi again')).toBeInTheDocument());
    expect(adminGetSupportThread).toHaveBeenLastCalledWith('t1', { after: '2026-08-25T10:00:00Z' });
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
    adminGetSupportThread.mockImplementation((id, params = {}) => {
      if (id === 't1' && params.after) {
        return new Promise((r) => { release = () => r({ data: { thread: T1, messages: [m('m9', 'Stale from one', '2026-08-25T10:03:00Z')] } }); });
      }
      return Promise.resolve({ data: params.after ? { thread: full[id].thread, messages: [] } : full[id] });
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
    const t1Polls = adminGetSupportThread.mock.calls.filter(([id, p]) => id === 't1' && p?.after).length;
    expect(t1Polls).toBe(1);
  });

  it('queue reloads every 30s', async () => {
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('First topic')).toBeInTheDocument());
    const calls = adminSupportQueue.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(30000); });
    expect(adminSupportQueue.mock.calls.length).toBeGreaterThan(calls);
  });
});
