import { renderHook, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import useSupportUnread from '../hooks/useSupportUnread';

const { api } = vi.hoisted(() => ({ api: { getSupportUnread: vi.fn() } }));

vi.mock('../services/api', () => ({ getSupportUnread: api.getSupportUnread }));
const { channelSpy, removeSpy } = vi.hoisted(() => ({ channelSpy: vi.fn(), removeSpy: vi.fn() }));
vi.mock('../services/supabaseClient', () => ({
  getRealtime: vi.fn(() => Promise.resolve({
    channel: (name) => { channelSpy(name); const c = { on: () => c, subscribe: () => c }; return c; },
    removeChannel: removeSpy,
  })),
}));

beforeEach(() => { api.getSupportUnread.mockReset(); channelSpy.mockReset(); removeSpy.mockReset(); });

describe('useSupportUnread', () => {
  it('returns the server unread count', async () => {
    api.getSupportUnread.mockResolvedValue({ data: { count: 4, thread_id: 't1' } });
    const { result } = renderHook(() => useSupportUnread());
    await waitFor(() => expect(result.current).toBe(4));
  });

  it('refetches when SupportChat signals a read', async () => {
    api.getSupportUnread
      .mockResolvedValueOnce({ data: { count: 2, thread_id: 't1' } })
      .mockResolvedValue({ data: { count: 0, thread_id: 't1' } });
    const { result } = renderHook(() => useSupportUnread());
    await waitFor(() => expect(result.current).toBe(2));
    act(() => window.dispatchEvent(new Event('support:unread-changed')));
    await waitFor(() => expect(result.current).toBe(0));
  });

  it('stays at 0 on error, never throwing', async () => {
    api.getSupportUnread.mockRejectedValue(new Error('boom'));
    const { result } = renderHook(() => useSupportUnread());
    await waitFor(() => expect(api.getSupportUnread).toHaveBeenCalled());
    expect(result.current).toBe(0);
  });

  it('follows the channel the server names, and resubscribes when it changes', async () => {
    api.getSupportUnread
      .mockResolvedValueOnce({ data: { count: 1, thread_id: 't1', channel: 'support:aaa' } })
      .mockResolvedValue({ data: { count: 3, thread_id: 't2', channel: 'support:bbb' } });
    const { result } = renderHook(() => useSupportUnread());
    await waitFor(() => expect(channelSpy).toHaveBeenCalledWith('support:aaa'));
    act(() => window.dispatchEvent(new Event('support:unread-changed')));
    await waitFor(() => expect(result.current).toBe(3));
    await waitFor(() => expect(channelSpy).toHaveBeenCalledWith('support:bbb'));
    expect(channelSpy).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(removeSpy).toHaveBeenCalledTimes(1));
  });

  it('schedules no timer: no refetch after 5 minutes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    try {
      api.getSupportUnread.mockResolvedValue({ data: { count: 1, thread_id: 't1' } });
      renderHook(() => useSupportUnread());
      await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60 * 1000); });
      expect(api.getSupportUnread).toHaveBeenCalledTimes(1);
    } finally { vi.useRealTimers(); }
  });

  it('refetches when the tab becomes visible', async () => {
    api.getSupportUnread.mockResolvedValue({ data: { count: 1, thread_id: 't1' } });
    renderHook(() => useSupportUnread());
    await waitFor(() => expect(api.getSupportUnread).toHaveBeenCalledTimes(1));
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(api.getSupportUnread).toHaveBeenCalledTimes(2));
  });

  it('a window focus event alone makes no request; visible makes exactly one', async () => {
    api.getSupportUnread.mockResolvedValue({ data: { count: 1, thread_id: 't1' } });
    renderHook(() => useSupportUnread());
    await waitFor(() => expect(api.getSupportUnread).toHaveBeenCalledTimes(1));
    act(() => window.dispatchEvent(new Event('focus')));
    await act(async () => { await Promise.resolve(); });
    expect(api.getSupportUnread).toHaveBeenCalledTimes(1);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    await waitFor(() => expect(api.getSupportUnread).toHaveBeenCalledTimes(2));
  });

  it('ignores a stale out-of-order response', async () => {
    let first;
    api.getSupportUnread
      .mockImplementationOnce(() => new Promise((res) => { first = res; }))
      .mockResolvedValue({ data: { count: 5, thread_id: 't1' } });
    const { result } = renderHook(() => useSupportUnread());
    act(() => window.dispatchEvent(new Event('support:unread-changed')));
    await waitFor(() => expect(result.current).toBe(5));
    await act(async () => { first({ data: { count: 1, thread_id: 't1' } }); });
    expect(result.current).toBe(5);
  });
});
