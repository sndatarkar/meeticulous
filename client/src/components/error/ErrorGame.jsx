// ErrorGame — e-tac-toe, the small game on every branded error page.
//
// The guest plays a random shape in a random colour (circle/square/diamond/
// triangle × grey/marigold/green/blue); Meeticulous plays the brand's single
// e (one half of the official ee path) in maroon. Guest first, turns
// alternate, and Meeticulous always wins by its 4th move: a rose strip
// strikes through its three e's, then confetti. Rules live in eTacToe.js (pure,
// tested); this file only draws. Styles: .ett-* in styles/error-pages.css.
import { useEffect, useRef, useState } from 'react';
import { emptyBoard, houseMove, isCorner, isInner, winLine } from './eTacToe';
import { fireCelebration } from '../../utils/celebration';

const SHAPES = ['circle', 'square', 'diamond', 'triangle'];
const TONES = ['grey', 'marigold', 'green', 'blue'];
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
// Win beat: the 3rd e lands, a pause, the strip draws over the three e's,
// then the confetti (the onboarding celebration).
const WIN_PAUSE_MS = 700;
const STRIP_MS = 600;
const fresh = () => ({ board: emptyBoard(), turn: 'you', winner: null, line: null, drawn: false, shape: pickOne(SHAPES), tone: pickOne(TONES) });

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
        timer.current = setTimeout(() => {
          setG((cur) => ({ ...cur, drawn: true }));
          timer.current = setTimeout(fireCelebration, STRIP_MS);
        }, WIN_PAUSE_MS);
      }
    }, 450);
  };

  const reset = () => { clearTimeout(timer.current); setG(fresh()); };

  let status = `Your move. You're the ${g.shape}.`;
  if (g.turn === 'house') status = 'Meeticulous is thinking…';
  if (g.winner) status = 'We stepped outside the lines. We always do.';

  const winSet = new Set(g.line || []);
  // The strip runs left to right (top to bottom on a vertical line).
  const ends = g.line && g.line.map(centre).sort((p, q) => p.x - q.x || p.y - q.y);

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
              {v === 'e' && <EMark />}
              {v === 'you' && <Shape shape={g.shape} />}
            </button>
          );
        })}
        {ends && g.drawn && (
          <svg className="ett-line" viewBox="0 0 100 100" aria-hidden="true">
            <line x1={ends[0].x} y1={ends[0].y} x2={ends[2].x} y2={ends[2].y} pathLength="1" />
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
