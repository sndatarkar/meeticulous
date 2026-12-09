// ErrorGame — e-tac-toe, the small game on every branded error page.
//
// The guest plays a random shape in a random colour (circle/square/diamond/
// triangle × grey/marigold/green/blue); Meeticulous plays the brand's single
// e (one half of the official ee path) in maroon. Guest first, turns
// alternate, and Meeticulous always wins by its 4th move. Rules live in eTacToe.js (pure,
// tested); this file only draws. Styles: .ett-* in styles/error-pages.css.
import { useEffect, useRef, useState } from 'react';
import { emptyBoard, houseMove, isCorner, isInner, winLine } from './eTacToe';
import { fireCelebration } from '../../utils/celebration';

const SHAPES = ['circle', 'square', 'diamond', 'triangle'];
const TONES = ['grey', 'marigold', 'green', 'blue'];
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
// Win beat: the 3rd e lands (rose) → the three e's turn to face along the
// line (skipped when it's level) → the burgundy e-e-e stroke writes over
// them, lead-in to tail → the onboarding confetti.
const LAND_MS = 600;
const TURN_MS = 550; // = .ett-mark transition
const STROKE_MS = 1200; // = .ett-line path animation
const fresh = () => ({ board: emptyBoard(), turn: 'you', winner: null, line: null, phase: null, shape: pickOne(SHAPES), tone: pickOne(TONES) });

// Cell centre in the board's 0–100 viewBox (5 cells, 4 gaps of 2.5%).
const centre = (i) => ({ x: (i % 5) * 20.5 + 9, y: Math.floor(i / 5) * 20.5 + 9 });

// One e of the official ee mark (design-system/assets/02-ee): the first half
// of its path, same skew. Never redrawn, only cropped.
const E_ENTRY = 'M14 63 C30 62 55 56 62 44';
const E_LOOP = [68, 30, 55, 18, 42, 22, 25, 27, 18, 50, 22, 68, 26, 86, 50, 92, 72, 78];
const loopD = (f) => {
  let out = '';
  for (let k = 0; k < E_LOOP.length; k += 6) {
    out += ` C ${f(E_LOOP[k], E_LOOP[k + 1])} ${f(E_LOOP[k + 2], E_LOOP[k + 3])} ${f(E_LOOP[k + 4], E_LOOP[k + 5])}`;
  }
  return out;
};

function EMark({ angle = 0 }) {
  return (
    <svg viewBox="2 8 86 92" className="ett-mark" aria-hidden="true" style={angle ? { transform: `rotate(${angle}deg)` } : undefined}>
      <path transform="translate(-4.8 0) skewX(5)" d={E_ENTRY + loopD((x, y) => `${x} ${y}`)} fill="none" stroke="currentColor" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// The win: the same e written three times in one stroke, joined by the ee's
// own connecting stroke, laid flat along +x with an e every `d` units, then
// rotated onto the winning line. Points are the ee path's, skewed and scaled.
const S = 0.13; // = the cell mark: 62% of an 18-unit cell over the 86-unit viewBox
const place = (cx) => (x, y) => [cx + S * (x - 4.8 + y * 0.0875 - 45), S * (y - 54)];
const fmt = (f) => (x, y) => f(x, y).map((n) => n.toFixed(2)).join(' ');
function threadPath(d) {
  const n = (v) => v.toFixed(2);
  const f0 = fmt(place(0));
  // Lead-in: the pen comes in from before the first e, so it reads as
  // writing over the marks rather than starting on one.
  const [sx, sy] = place(0)(14, 63);
  let out = `M ${n(-0.6 * d)} ${n(sy + 1.5)} C ${n(-0.3 * d)} ${n(sy + 1.5)} ${n(sx - 3)} ${n(sy + 0.2)} ${n(sx)} ${n(sy)}`;
  out += ` C ${f0(30, 62)} ${f0(55, 56)} ${f0(62, 44)}${loopD(f0)}`;
  for (const i of [1, 2]) {
    const [ex, ey] = place((i - 1) * d)(72, 78);
    const [tx, ty] = place(i * d)(62, 44);
    const k = Math.hypot(tx - ex, ty - ey) / 60;
    out += ` C ${n(ex + 18 * k)} ${n(ey - 12 * k)} ${n(tx - 12 * k)} ${n(ty + 12 * k)} ${n(tx)} ${n(ty)}${loopD(fmt(place(i * d)))}`;
  }
  const fl = fmt(place(2 * d));
  const [tx, ty] = place(2 * d)(98, 62);
  // Tail: carries on past the last e.
  return `${out} C ${fl(84, 71)} ${fl(92, 66)} ${fl(98, 62)} C ${n(tx + 3)} ${n(ty - 0.6)} ${n(2.45 * d)} ${n(ty - 1)} ${n(2.6 * d)} ${n(ty - 1.2)}`;
}

// The stroke's geometry for a winning line: written left to right (top to
// bottom on a vertical line), laid flat then rotated by `angle` from `from`.
function lineGeom(line) {
  const ends = line.map(centre).sort((p, q) => p.x - q.x || p.y - q.y);
  return {
    from: ends[0],
    angle: (Math.atan2(ends[2].y - ends[0].y, ends[2].x - ends[0].x) * 180) / Math.PI,
    step: Math.hypot(ends[2].x - ends[0].x, ends[2].y - ends[0].y) / 2,
  };
}

function Shape({ shape }) {
  if (shape === 'triangle') {
    return (
      <svg viewBox="0 0 40 38" className="ett-shape ett-shape--triangle" aria-hidden="true">
        <path d="M20 5 L35 32 L5 32 Z" fill="none" stroke="currentColor" strokeWidth="6" strokeLinejoin="round" />
      </svg>
    );
  }
  return <span className={`ett-shape ett-shape--${shape}`} aria-hidden="true" />;
}

export default function ErrorGame() {
  const [g, setG] = useState(fresh);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const play = (i) => {
    if (g.winner || g.turn !== 'you' || g.board[i] || !isInner(i)) return;
    const board = g.board.slice();
    board[i] = 'you'; // the guest never wins: houseMove never loses (eTacToe.test.js)
    setG({ ...g, board, turn: 'house' });
    timer.current = setTimeout(() => {
      const b = board.slice();
      for (const m of houseMove(b)) b[m] = 'e';
      const line = winLine(b, 'e');
      setG((cur) => ({ ...cur, board: b, turn: 'you', winner: line ? 'house' : null, line }));
      if (line) {
        const turns = lineGeom(line).angle !== 0;
        const to = (phase) => setG((cur) => ({ ...cur, phase }));
        timer.current = setTimeout(() => {
          if (turns) to('turned');
          timer.current = setTimeout(() => {
            to('drawn');
            timer.current = setTimeout(fireCelebration, STROKE_MS);
          }, turns ? TURN_MS : 0);
        }, LAND_MS);
      }
    }, 450);
  };

  const reset = () => { clearTimeout(timer.current); setG(fresh()); };

  let status = `Your move. You're the ${g.shape}.`;
  if (g.turn === 'house') status = 'Meeticulous is thinking…';
  if (g.winner) status = g.line.every(isInner) ? 'Three in a row. Told you, we play to win.' : 'We stepped outside the lines. We always do.';

  const winSet = new Set(g.line || []);
  const thread = g.line && lineGeom(g.line);
  const turned = g.phase === 'turned' || g.phase === 'drawn';

  return (
    <div className={`ett ett--${g.tone}`}>
      <div className="ett-board" role="group" aria-label="e-tac-toe board">
        {g.board.map((v, i) => {
          if (isCorner(i)) return <span key={i} className="ett-void" aria-hidden="true" />;
          const inner = isInner(i);
          const label = v === 'e' ? 'Meeticulous e' : v === 'you' ? `Your ${g.shape}` : inner ? `Place your ${g.shape}` : 'Outside the grid';
          return (
            <button
              key={i}
              type="button"
              className={`ett-cell${inner ? '' : ' ett-cell--outside'}${winSet.has(i) ? ' ett-cell--won' : ''}`}
              disabled={!inner || Boolean(v) || Boolean(g.winner) || g.turn !== 'you'}
              onClick={() => play(i)}
              aria-label={label}
            >
              {v === 'e' && <EMark angle={turned && winSet.has(i) ? thread.angle : 0} />}
              {v === 'you' && <Shape shape={g.shape} />}
            </button>
          );
        })}
        {thread && g.phase === 'drawn' && (
          <svg className="ett-line" viewBox="0 0 100 100" aria-hidden="true">
            <path d={threadPath(thread.step)} pathLength="1" transform={`translate(${thread.from.x} ${thread.from.y}) rotate(${thread.angle})`} />
          </svg>
        )}
      </div>
      <div className="ett-foot">
        <p className="ett-status" role="status" aria-live="polite">{status}</p>
        <button type="button" className="ett-again" onClick={reset}>New game</button>
      </div>
    </div>
  );
}
