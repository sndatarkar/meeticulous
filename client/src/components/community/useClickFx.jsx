import { useCallback, useEffect, useRef, useState } from 'react';

// Just past the longest effect in brand.css (.fx-*), delays included.
const DURATION_MS = 620;

const ROSE = 'var(--mt-rose)';
const PINK = 'var(--mt-pink)';
const MAROON = 'var(--mt-maroon)';
const GOLD = 'var(--mt-marigold)';

// Particles sit at fixed offsets rather than random ones: a burst that lands differently
// every time reads as a glitch. [class, dx, dy, colour, size, delay, angle (streaks)]
const PARTICLES = {
  like: [
    ['fx-ring'], ['fx-ring fx-ring--soft'],
    ['fx-dot', 16, -13, PINK, 5, 10], ['fx-dot', -16, -11, ROSE, 4.5, 25], ['fx-dot', 0, -19, GOLD, 5, 0],
    ['fx-dot', 17, 9, MAROON, 4, 40], ['fx-dot', -15, 11, PINK, 4.5, 30], ['fx-dot', 4, 16, GOLD, 4, 50],
  ],
  reply: [
    ['fx-echo', 11, -15, PINK, 5, 0], ['fx-echo', 18, -10, ROSE, 4, 65], ['fx-echo', 7, -20, MAROON, 3.5, 110],
  ],
  share: [
    ['fx-streak', 16, -16, MAROON, 0, 0], ['fx-streak', 10, -19, PINK, 0, 50], ['fx-dot', 19, -11, GOLD, 4.5, 70],
  ],
  save: [
    ['fx-ribbon'],
    ['fx-star', 0, -18, GOLD, 0, 0], ['fx-star', 13, -13, PINK, 0, 45], ['fx-star', -13, -13, ROSE, 0, 45],
  ],
  // The blog article reactions (its heart plays `like`).
  fire: [
    ['fx-dot', -7, -24, GOLD, 5, 40], ['fx-dot', 6, -28, ROSE, 4.5, 0], ['fx-dot', 12, -20, PINK, 4, 70],
    ['fx-dot', -12, -17, MAROON, 3.5, 85], ['fx-dot', 1, -22, GOLD, 3.5, 100],
  ],
  idea: [
    ['fx-streak', 0, -24, GOLD, 0, 0, 90], ['fx-streak', -17, -17, PINK, 0, 20, 45], ['fx-streak', 17, -17, PINK, 0, 20, -45],
    ['fx-streak', -23, -2, ROSE, 0, 50, 0], ['fx-streak', 23, -2, ROSE, 0, 50, 0],
  ],
  okay: [['fx-dot', -22, 0, PINK, 4.5, 0], ['fx-dot', 22, 0, PINK, 4.5, 0]],
  question: [
    ['fx-echo', 12, -17, PINK, 5, 0], ['fx-echo', 19, -12, ROSE, 4, 65], ['fx-echo', 7, -23, MAROON, 3.5, 100],
  ],
  sad: [['fx-dot', 6, 21, PINK, 5.5, 60]],
};

const vars = ([, dx, dy, col, sz, del, rot]) => (dx === undefined ? undefined : {
  '--dx': `${dx}px`, '--dy': `${dy}px`, '--col': col, '--del': `${del}ms`, ...(sz && { '--sz': `${sz}px` }), ...(rot !== undefined && { '--rot': `${rot}deg` }),
});

// Plays a click effect on a community icon, independent of any request: the effect answers
// the finger, not the server. Every press gets a new playId, which remounts the animated
// parts, so five quick presses give five plays instead of one stuck mid-flight.
//
// `trigger()` starts it, `playing` is true while it runs, `fx` goes to <CommunityIcon fx>.
export default function useClickFx(type) {
  const [playId, setPlayId] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timer = useRef(null);

  const trigger = useCallback(() => {
    setPlayId((n) => n + 1);
    setPlaying(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPlaying(false), DURATION_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const fx = {
    playId,
    glyphClass: playing ? `fx-${type}-glyph` : '',
    layers: playing ? (
      <span key={`fx${playId}`} className="mt-fx-layer" aria-hidden="true">
        {PARTICLES[type].map((p, i) => <span key={i} className={p[0]} style={vars(p)} />)}
      </span>
    ) : null,
  };
  return { trigger, playing, fx };
}
