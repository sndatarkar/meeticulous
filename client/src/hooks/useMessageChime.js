import { useEffect, useRef } from 'react';
import { playChime, unlockAudio } from '../utils/chime';

// Chime + "(n) New reply" title badge for messages from the other side of a support
// chat (audit M10). Only messages that ARRIVE after a topic is opened count: the
// history loaded on open (or on switching topic) is marked seen silently. It chimes
// when the tab is hidden or the reader is scrolled up — not while they're watching
// the bottom of the chat. The title badge shows while hidden and clears on return.
export function useMessageChime(messages, { threadId, isOther, atBottomRef, label = 'New reply' }) {
  const seen = useRef(null);
  const tid = useRef(undefined);
  const badge = useRef({ n: 0, base: null });

  // Audio can only start after a user gesture — unlock on the first one.
  useEffect(() => {
    const once = () => { unlockAudio(); window.removeEventListener('pointerdown', once); window.removeEventListener('keydown', once); };
    window.addEventListener('pointerdown', once);
    window.addEventListener('keydown', once);
    return () => { window.removeEventListener('pointerdown', once); window.removeEventListener('keydown', once); };
  }, []);

  // Clear the title badge when the tab comes back.
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState !== 'visible' || !badge.current.n) return;
      document.title = badge.current.base;
      badge.current = { n: 0, base: null };
    };
    document.addEventListener('visibilitychange', onVis);
    return () => { document.removeEventListener('visibilitychange', onVis); onVis(); };
  }, []);

  useEffect(() => {
    const list = messages || [];
    if (seen.current === null || tid.current !== threadId) {
      tid.current = threadId;
      seen.current = new Set(list.map((m) => m.id));
      return;
    }
    const fresh = list.filter((m) => !seen.current.has(m.id));
    fresh.forEach((m) => seen.current.add(m.id));
    const incoming = fresh.filter(isOther).length;
    if (!incoming) return;
    const hidden = document.visibilityState !== 'visible';
    if (hidden || !atBottomRef?.current) playChime();
    if (hidden) {
      if (badge.current.base === null) badge.current.base = document.title;
      badge.current.n += incoming;
      document.title = `(${badge.current.n}) ${label} · ${badge.current.base}`;
    }
  }, [messages, threadId]); // eslint-disable-line react-hooks/exhaustive-deps
}
