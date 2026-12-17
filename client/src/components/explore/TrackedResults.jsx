import { useEffect, useRef } from 'react';
import { startView } from '../../utils/searchView';

const HALF = 0.5;
const LOOK_MS = 1000;

/**
 * Wraps the results grid and reports which cards were seen (half visible for a second)
 * and opened. The cards know nothing about it: the first element inside must be the grid,
 * with one child per item, in order.
 *
 * answer      — the API answer on screen. A new one is a new view.
 * items       — its cards. `own` is the signed-in host's username: their own listings are
 *               never counted, so nobody can raise their numbers by looking at them.
 * view        — { type, query, filters, page } as asked.
 */
export default function TrackedResults({ answer, items, view, own, rankOffset = 0, children }) {
  const root = useRef(null);
  const tracker = useRef(null);
  const latest = useRef(null);
  latest.current = { items, view, own, rankOffset };

  useEffect(() => {
    if (!answer) return undefined;
    const now = latest.current;
    const meta = answer.meta || {};
    const track = startView({ ...now.view, match: meta.match || 'none', total: meta.total || 0 });
    tracker.current = track;
    if (!track) return undefined;
    if (!now.items.length) track.send({ empty: true });

    const cardAt = (element) => {
      const index = [...(root.current?.firstElementChild?.children || [])].indexOf(element);
      const item = now.items[index];
      return item && item.hostUsername !== now.own ? { id: item.id, rank: now.rankOffset + index + 1 } : null;
    };
    const timers = new Map();
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
      for (const { target, intersectionRatio } of entries) {
        clearTimeout(timers.get(target));
        if (intersectionRatio >= HALF) {
          timers.set(target, setTimeout(() => { track.saw(cardAt(target)); observer.unobserve(target); }, LOOK_MS));
        }
      }
    }, { threshold: [0, HALF] });
    if (now.items.length) for (const card of root.current?.firstElementChild?.children || []) observer?.observe(card);

    // Leaving the page or the tab: the last chance to report.
    const leave = () => track.send();
    const hide = () => { if (document.visibilityState === 'hidden') leave(); };
    document.addEventListener('visibilitychange', hide);
    window.addEventListener('pagehide', leave);
    track.cardAt = cardAt;
    return () => {
      document.removeEventListener('visibilitychange', hide);
      window.removeEventListener('pagehide', leave);
      observer?.disconnect();
      timers.forEach(clearTimeout);
      track.send();
      tracker.current = null;
    };
  }, [answer]);

  // Any way of opening a card: click, Enter, or a middle click into a new tab.
  const opened = (event) => {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const grid = root.current?.firstElementChild;
    if (!event.target.closest?.('a') || !grid) return;
    const card = [...grid.children].find((child) => child.contains(event.target));
    if (card) tracker.current?.opened(tracker.current.cardAt(card));
  };

  return <div ref={root} onClickCapture={opened} onAuxClickCapture={opened}>{children}</div>;
}
