// ErrorGame — e-tac-toe, the small game on every branded error page.
//
// The guest plays a random shape in a random colour (circle/square/diamond/
// triangle × grey/marigold/green/blue); Meeticulous plays the brand's single
// e (one half of the official ee path) in maroon, wins through the outer ring
// and cheats to make sure it always does. Rules live in eTacToe.js (pure,
// tested); this file only draws. Styles: .ett-* in styles/error-pages.css.
import { useEffect, useRef, useState } from 'react';
import { emptyBoard, houseTurn, isCorner, isInner, winLine } from './eTacToe';

const SHAPES = ['circle', 'square', 'diamond', 'triangle'];
const TONES = ['grey', 'marigold', 'green', 'blue'];
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const fresh = () => ({ board: emptyBoard(), turn: 'you', winner: null, line: null, shape: pickOne(SHAPES), tone: pickOne(TONES) });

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

function EMark() {
  return (
    <svg viewBox="2 8 86 92" className="ett-mark" aria-hidden="true">
      <path transform="translate(-4.8 0) skewX(5)" d={E_ENTRY + loopD((x, y) => `${x} ${y}`)} fill="none" stroke="currentColor" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// The win: the same e written three times, upright, one per winning cell,
// joined by the ee's own connecting stroke. Points are the ee path's, skewed,
// scaled by S and centred on each cell.
const S = 0.13; // = the cell mark: 62% of an 18-unit cell over the 86-unit viewBox
const place = (c) => (x, y) => [c.x + S * (x - 4.8 + y * 0.0875 - 45), c.y + S * (y - 54)];
const fmt = (f) => (x, y) => f(x, y).map((n) => n.toFixed(2)).join(' ');
function threadPath(cells) {
  const f0 = fmt(place(cells[0]));
  let d = `M ${f0(14, 63)} C ${f0(30, 62)} ${f0(55, 56)} ${f0(62, 44)}${loopD(f0)}`;
  for (let i = 1; i < cells.length; i += 1) {
    const [ex, ey] = place(cells[i - 1])(72, 78);
    const [tx, ty] = place(cells[i])(62, 44);
    const k = Math.hypot(tx - ex, ty - ey) / 60;
    const n = (v) => v.toFixed(2);
    d += ` C ${n(ex + 18 * k)} ${n(ey - 12 * k)} ${n(tx - 12 * k)} ${n(ty + 12 * k)} ${n(tx)} ${n(ty)}${loopD(fmt(place(cells[i])))}`;
  }
  const fl = fmt(place(cells[cells.length - 1]));
  return `${d} C ${fl(84, 71)} ${fl(92, 66)} ${fl(98, 62)}`;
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
    board[i] = 'you'; // the guest never wins: houseTurn answers every threat with a win
    setG({ ...g, board, turn: 'house' });
    timer.current = setTimeout(() => {
      setG((cur) => {
        const b = cur.board.slice();
        for (const m of houseTurn(b)) b[m] = 'e';
        const line = winLine(b, 'e');
        return { ...cur, board: b, turn: 'you', winner: line ? 'house' : null, line };
      });
    }, 450);
  };

  const reset = () => { clearTimeout(timer.current); setG(fresh()); };

  let status = `Your move. You're the ${g.shape}.`;
  if (g.turn === 'house') status = 'Meeticulous is thinking…';
  if (g.winner) status = 'We stepped outside the lines. We always do.';

  const winSet = new Set(g.line || []);
  // Written left to right (top to bottom on a vertical line).
  const thread = g.line && g.line.map(centre).sort((p, q) => p.x - q.x || p.y - q.y);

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
              {v === 'e' && !winSet.has(i) && <EMark />}
              {v === 'you' && <Shape shape={g.shape} />}
            </button>
          );
        })}
        {thread && (
          <svg className="ett-line" viewBox="0 0 100 100" aria-hidden="true">
            <path d={threadPath(thread)} pathLength="1" />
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
