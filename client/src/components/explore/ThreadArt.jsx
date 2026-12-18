/**
 * ThreadArt.jsx — the line across the Explore start page. It draws what the headline talks
 * about, left and right of the search box (under the buttons on phones). When the scene
 * changes, the old line is pulled out to the right as the new one runs in from the left.
 * With a mouse it leans to the pointer, like a thread, and swings back.
 *
 * Decoration only: hidden from screen readers, never in the way of a click.
 * It fills its parent, the space under the buttons. Drawings: threadScenes.js.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DRAWINGS, layout, threadPath } from './threadScenes';
import useTurn from './useTurn';
import './exploreHero.css';

const prefers = query => window.matchMedia?.(query)?.matches ?? false;

function Dots({ name, at, x, late }) {
  return (DRAWINGS[name].dots || []).map(([cx, cy, r], i) => (
    <circle key={i} className="xh-dot" style={{ animationDelay: `${(late ? 1000 : 420) + i * 90}ms` }}
      cx={x + (cx / 300) * at.size} cy={at.base + ((cy - 270) / 300) * at.size} r={(r / 300) * at.size} />
  ));
}

export default function ThreadArt({ scene, phone }) {
  const svg = useRef(null);
  const line = useRef(null);
  const leftDots = useRef(null);
  const rightDots = useRef(null);
  const lean = useRef({ x: 0, y: 0, toX: 0, toY: 0, vx: 0, vy: 0 });
  const [at, setAt] = useState(null);
  const { now, old, turn } = useTurn(scene);

  useLayoutEffect(() => {
    const measure = () => {
      const { width, height } = svg.current.parentElement.getBoundingClientRect();
      if (width) setAt(layout({ width, height, phone }));
    };
    measure();
    const watcher = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    watcher?.observe(svg.current.parentElement);
    return () => watcher?.disconnect();
  }, [phone]);

  const paint = useCallback(() => {
    if (!at || !line.current) return;
    const { x, y } = lean.current;
    line.current.setAttribute('d', threadPath(now, at, { x, y }));
    leftDots.current?.setAttribute('transform', `translate(${x / 4} ${y / 4})`);
    rightDots.current?.setAttribute('transform', `translate(${-x / 4} ${y / 4})`);
  }, [at, now]);
  useLayoutEffect(paint, [paint]);

  useEffect(() => {
    if (!at || !prefers('(hover: hover)') || prefers('(prefers-reduced-motion: reduce)')) return undefined;
    let frame = 0;
    const swing = () => {
      const l = lean.current;
      l.vx = (l.vx + (l.toX - l.x) * 0.06) * 0.86;
      l.vy = (l.vy + (l.toY - l.y) * 0.06) * 0.86;
      l.x += l.vx; l.y += l.vy;
      paint();
      const left = Math.abs(l.vx) + Math.abs(l.vy) + Math.abs(l.toX - l.x) + Math.abs(l.toY - l.y);
      frame = left > 0.15 ? requestAnimationFrame(swing) : 0;
    };
    const pull = event => {
      const top = svg.current.getBoundingClientRect().top;
      if (top + at.base < 0) return; // scrolled past
      lean.current.toX = (event.clientX / at.width - 0.5) * 90;
      lean.current.toY = Math.max(-26, Math.min(46, (event.clientY - top - at.base) * 0.12));
      frame ||= requestAnimationFrame(swing);
    };
    const rest = () => { lean.current.toX = 0; lean.current.toY = 0; frame ||= requestAnimationFrame(swing); };
    window.addEventListener('pointermove', pull, { passive: true });
    document.documentElement.addEventListener('pointerleave', rest);
    if (lean.current.x !== lean.current.toX) frame = requestAnimationFrame(swing);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', pull);
      document.documentElement.removeEventListener('pointerleave', rest);
    };
  }, [at, paint]);

  // The old line keeps its element (key) and so its shape: only its stroke moves on.
  return (
    <svg ref={svg} aria-hidden="true" className="xh-art" style={{ '--xh-stroke': at ? `${at.stroke}px` : undefined }}>
      {old && <path key={turn - 1} pathLength="1" className="xh-line xh-line--out" style={{ '--scene': old.colour }} />}
      <path key={turn} ref={line} pathLength="1" className="xh-line" style={{ '--scene': now.colour }} />
      {at && (
        <g key={`dots-${turn}`} style={{ '--scene': now.colour }}>
          <g ref={leftDots}><Dots name={now.left} at={at} x={at.leftX} /></g>
          <g ref={rightDots}><Dots name={now.right} at={at} x={at.rightX} late /></g>
        </g>
      )}
    </svg>
  );
}
