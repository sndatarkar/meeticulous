import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const chime = vi.hoisted(() => ({ playChime: vi.fn(() => true), unlockAudio: vi.fn() }));
vi.mock('../utils/chime', () => ({ playChime: chime.playChime, unlockAudio: chime.unlockAudio, isMuted: () => false, setMuted: vi.fn() }));
import { useMessageChime } from '../hooks/useMessageChime';

const setVisibility = (v) => Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
const msg = (id, sender) => ({ id, sender, body: id });
const fromTeam = (m) => m.sender === 'admin' || m.sender === 'bot';

let atBottomRef;
const setup = (msgs, tid = 't1') => renderHook(
  ({ list, id }) => useMessageChime(list, { threadId: id, isOther: fromTeam, atBottomRef, label: 'New reply' }),
  { initialProps: { list: msgs, id: tid } },
);

beforeEach(() => { chime.playChime.mockClear(); setVisibility('visible'); atBottomRef = { current: true }; document.title = 'Help'; });
afterEach(() => setVisibility('visible'));

describe('useMessageChime', () => {
  it('history loaded on open never chimes', () => {
    setVisibility('hidden');
    setup([msg('a', 'admin'), msg('b', 'bot')]);
    expect(chime.playChime).not.toHaveBeenCalled();
  });

  it('a new team message while hidden chimes and badges the title until the tab is back', () => {
    const h = setup([msg('a', 'admin')]);
    setVisibility('hidden');
    h.rerender({ list: [msg('a', 'admin'), msg('b', 'admin')], id: 't1' });
    expect(chime.playChime).toHaveBeenCalledTimes(1);
    expect(document.title).toBe('(1) New reply · Help');
    h.rerender({ list: [msg('a', 'admin'), msg('b', 'admin'), msg('c', 'bot')], id: 't1' });
    expect(document.title).toBe('(2) New reply · Help');
    setVisibility('visible');
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(document.title).toBe('Help');
  });

  it('visible and scrolled to the bottom → no chime (they are reading it)', () => {
    const h = setup([msg('a', 'admin')]);
    h.rerender({ list: [msg('a', 'admin'), msg('b', 'admin')], id: 't1' });
    expect(chime.playChime).not.toHaveBeenCalled();
  });

  it('visible but scrolled up through history → chimes', () => {
    const h = setup([msg('a', 'admin')]);
    atBottomRef.current = false;
    h.rerender({ list: [msg('a', 'admin'), msg('b', 'admin')], id: 't1' });
    expect(chime.playChime).toHaveBeenCalledTimes(1);
  });

  it('your own message never chimes', () => {
    const h = setup([msg('a', 'admin')]);
    setVisibility('hidden');
    h.rerender({ list: [msg('a', 'admin'), msg('u', 'user')], id: 't1' });
    expect(chime.playChime).not.toHaveBeenCalled();
  });

  it('switching to another topic loads its history silently', () => {
    const h = setup([msg('a', 'admin')]);
    setVisibility('hidden');
    h.rerender({ list: [msg('x', 'admin'), msg('y', 'bot')], id: 't2' });
    expect(chime.playChime).not.toHaveBeenCalled();
  });
});
