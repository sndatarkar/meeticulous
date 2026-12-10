import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

let flags = {};
let user = null;
vi.mock('../../../context/FeatureContext', () => ({ useFeatures: () => ({ flags }) }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user }) }));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn() } }));

const pushMock = vi.hoisted(() => ({
  isIos: vi.fn(() => false),
  isStandalone: vi.fn(() => false),
  pushSupported: vi.fn(() => true),
  currentSubscription: vi.fn(() => Promise.resolve(null)),
  enablePush: vi.fn(() => Promise.resolve({ ok: true })),
  disablePush: vi.fn(),
  getMarketingOptIn: vi.fn(() => Promise.resolve(false)),
  setMarketingOptIn: vi.fn(() => Promise.resolve(true)),
}));
vi.mock('../../../utils/push', () => pushMock);

import PushPrompt, { PROMPT_KEY } from '../PushPrompt';

const setPhone = (phone) => { window.matchMedia = vi.fn(() => ({ matches: phone })); };

async function renderAt(path = '/dashboard') {
  const r = render(<MemoryRouter initialEntries={[path]}><PushPrompt /></MemoryRouter>);
  await act(async () => { await Promise.resolve(); });          // subscription check
  await act(async () => { vi.advanceTimersByTime(1500); });     // show delay
  return r;
}

beforeEach(() => {
  vi.useFakeTimers();
  flags = { web_push: true };
  user = { id: 'h1', is_host: true };
  sessionStorage.clear();
  vi.clearAllMocks();
  pushMock.isIos.mockReturnValue(false);
  pushMock.isStandalone.mockReturnValue(false);
  pushMock.pushSupported.mockReturnValue(true);
  pushMock.currentSubscription.mockResolvedValue(null);
  globalThis.Notification = { permission: 'default' };
  setPhone(true);
});
afterEach(() => vi.useRealTimers());

describe('PushPrompt', () => {
  test('phone: bottom sheet with Turn on alerts', async () => {
    await renderAt();
    expect(screen.getByRole('dialog').className).toContain('mt-dialog--sheet');
    expect(screen.getByRole('button', { name: 'Turn on alerts' })).toBeInTheDocument();
  });

  test('desktop: corner popover with a toggle', async () => {
    setPhone(false);
    await renderAt();
    expect(screen.getByRole('dialog').className).toContain('mt-dialog--popover');
    expect(screen.getByRole('checkbox')).toBeInTheDocument();
  });

  test('iPhone Safari tab: sheet with Add to Home Screen steps, no enable button', async () => {
    pushMock.isIos.mockReturnValue(true);
    await renderAt();
    expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn on alerts' })).toBeNull();
  });

  test('Turn on enables push and closes', async () => {
    await renderAt();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Turn on alerts' })); });
    expect(pushMock.enablePush).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('offers checkbox: only with marketing_push, never pre-ticked, saved after alerts turn on', async () => {
    const a = await renderAt();
    expect(screen.queryByText(/offers & tips/)).toBeNull();
    a.unmount();

    flags = { web_push: true, marketing_push: true };
    await renderAt();
    const box = screen.getByRole('checkbox', { name: /offers & tips/ });
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Turn on alerts' })); });
    expect(pushMock.setMarketingOptIn).toHaveBeenCalledWith(true);
  });

  test('offers left unticked are not saved', async () => {
    flags = { web_push: true, marketing_push: true };
    pushMock.setMarketingOptIn.mockClear();
    await renderAt();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Turn on alerts' })); });
    expect(pushMock.setMarketingOptIn).not.toHaveBeenCalled();
  });

  test('Not now hides it for the rest of the session', async () => {
    const { unmount } = await renderAt();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sessionStorage.getItem(PROMPT_KEY)).toBe('1');
    unmount();
    await renderAt();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('new session (flag cleared) shows it again', async () => {
    sessionStorage.setItem(PROMPT_KEY, '1');
    sessionStorage.clear(); // = logout / app reopened
    await renderAt();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test.each([
    ['alerts already on', () => { globalThis.Notification = { permission: 'granted' }; pushMock.currentSubscription.mockResolvedValue({}); }],
    ['alerts blocked', () => { globalThis.Notification = { permission: 'denied' }; }],
    ['unsupported browser', () => { pushMock.pushSupported.mockReturnValue(false); }],
    ['flag off', () => { flags = {}; }],
    ['guest, not host', () => { user = { id: 'g1', role: 'user' }; }],
  ])('hidden when %s', async (_n, setup) => {
    setup();
    await renderAt();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // Bug 2026-12-10: permission already granted (e.g. via the cold-calling reminder
  // ask, or a subscribe that failed after Allow) but no push subscription → state
  // was 'idle' and the nudge came back every session. Granted must never prompt:
  // re-subscribe silently instead.
  test.each([
    ['re-subscribe works', { ok: true }],
    ['re-subscribe fails', { ok: false, reason: 'error' }],
  ])('permission granted, no subscription (%s): never shown, subscribes silently', async (_n, result) => {
    globalThis.Notification = { permission: 'granted' };
    pushMock.enablePush.mockResolvedValueOnce(result);
    setPhone(false);
    await renderAt();
    expect(pushMock.enablePush).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  test('hidden off host pages and on the notifications page (card is there)', async () => {
    const a = await renderAt('/user');
    expect(screen.queryByRole('dialog')).toBeNull();
    a.unmount();
    await renderAt('/dashboard/notifications');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
