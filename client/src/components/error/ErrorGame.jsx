// ErrorGame — e-tac-toe, the small game on every branded error page.
//
// The guest plays a random shape in a random colour (circle/square/diamond/
// triangle × grey/marigold/green/blue); Meeticulous plays "e" in brand maroon.
// Meeticulous may step outside the 3×3 grid once, to close its own row of
// three: the loop. Rules live in eTacToe.js (pure, tested); this file only
// draws. Styles: .ett-* in styles/error-pages.css.
import { useEffect, useRef, useState } from 'react';
import { emptyBoard, houseMove, innerFull, isCorner, isInner, winLine } from './eTacToe';

const SHAPES = ['circle', 'square', 'diamond', 'triangle'];
const TONES = ['grey', 'marigold', 'green', 'blue'];
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
const fresh = () => ({ board: emptyBoard(), turn: 'you', winner: null, line: null, outsideWin: false, shape: pickOne(SHAPES), tone: pickOne(TONES) });

// Cell centre in the board's 0–100 viewBox (5 cells, 4 gaps of 2.5%).
const centre = (i) => ({ x: (i % 5) * 20.5 + 9, y: Math.floor(i / 5) * 20.5 + 9 });

// The ee thread, redrawn live: one cursive stroke that curls an "e" loop
// around each winning cell, written left to right. Built flat along +x with
// loops every `d` units, then rotated onto the winning line.
const R = 7.5;
function threadPath(d) {
  let p = `M ${-1.6 * R} ${0.6 * R}`;
  for (const c of [0, d, 2 * d]) {
    p += ` C ${c - R} ${0.6 * R} ${c + R} ${0.2 * R} ${c + R} ${-0.4 * R}`;
    p += ` C ${c + R} ${-1.3 * R} ${c - R} ${-1.3 * R} ${c - R} ${-0.2 * R}`;
    p += ` C ${c - R} ${0.9 * R} ${c + 0.6 * R} ${1.1 * R} ${c + 1.6 * R} ${0.6 * R}`;
  }
  return `${p} L ${2 * d + 2.3 * R} ${0.4 * R}`;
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
    board[i] = 'you';
    const line = winLine(board, 'you');
    if (line) { setG({ ...g, board, winner: 'you', line }); return; }
    setG({ ...g, board, turn: 'house' });
    timer.current = setTimeout(() => {
      setG((cur) => {
        const b = cur.board.slice();
        const m = houseMove(b);
        if (m == null) return { ...cur, turn: 'you' };
        b[m] = 'e';
        const hl = winLine(b, 'e');
        return { ...cur, board: b, turn: 'you', winner: hl ? 'house' : null, line: hl, outsideWin: Boolean(hl) && !isInner(m) };
      });
    }, 450);
  };

  const reset = () => { clearTimeout(timer.current); setG(fresh()); };

  let status = `Your move. You're the ${g.shape}.`;
  if (g.turn === 'house') status = 'Meeticulous is thinking…';
  if (g.winner === 'you') status = 'You beat us. Fair and square.';
  if (g.winner === 'house') status = g.outsideWin ? 'We stepped outside the grid to close the loop: e, e, e.' : "Three e's, one loop. We win this one.";
  if (!g.winner && innerFull(g.board)) status = 'A draw. Another round?';

  const winSet = new Set(g.line || []);
  // Always written left to right (top to bottom on a vertical line).
  let [a, b] = g.line ? [centre(g.line[0]), centre(g.line[2])] : [];
  if (a && (b.x < a.x || (b.x === a.x && b.y < a.y))) [a, b] = [b, a];
  const angle = a && (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const step = a && Math.hypot(b.x - a.x, b.y - a.y) / 2;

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
              {v === 'e' && <span className="ett-e" aria-hidden="true">e</span>}
              {v === 'you' && <Shape shape={g.shape} />}
            </button>
          );
        })}
        {g.line && (
          <svg className="ett-line" viewBox="0 0 100 100" aria-hidden="true">
            {g.winner === 'house' ? (
              <path d={threadPath(step)} pathLength="1" transform={`translate(${a.x} ${a.y}) rotate(${angle})`} className="ett-line--house" />
            ) : (
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} pathLength="1" className="ett-line--you" />
            )}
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
