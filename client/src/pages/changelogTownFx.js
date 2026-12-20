// Easter eggs on the /changelog route map. Each done town reacts to taps with
// an effect that grows for 4 taps; the 5th tap settles it back to its tick.
//   Agni       → a fire burst from the pin
//   Brahmastra → arrows fly to random places on screen (6, 8, 16, 32)
//   Chakra     → chakras open around the screen, then roam and come home
// Pure DOM + Web Animations on a fixed, click-through layer, so nothing here
// touches layout or React state. Brand tokens only.

const MAX_LEVEL = 4;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const layer = () => {
  let el = document.getElementById('cl-fx');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cl-fx';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:60;overflow:hidden';
    document.body.appendChild(el);
  }
  return el;
};

const spawn = (html, x, y, css = '') => {
  const el = document.createElement('div');
  el.style.cssText = `position:absolute;left:${x}px;top:${y}px;will-change:transform,opacity;${css}`;
  el.innerHTML = html;
  layer().appendChild(el);
  return el;
};

const run = (el, frames, opts) => {
  const a = el.animate(frames, { fill: 'forwards', ...opts });
  a.onfinish = () => el.remove();
  return a;
};

// ── Agni: a campfire on the pin ──────────────────────────────────────
// Three layered flames (outer rose, mid marigold, inner pink) that flicker
// upward, two crossed logs, and embers that drift up. Each tap = a bigger fire.
const FLAME = (w, h) => `<svg width="${w}" height="${h}" viewBox="0 0 40 60" preserveAspectRatio="none" style="display:block;overflow:visible">
  <path d="M20 0 C26 14 38 22 38 38 C38 50 30 60 20 60 C10 60 2 50 2 38 C2 26 12 22 14 10 C16 18 20 20 20 0Z" fill="var(--mt-rose)"/>
  <path d="M20 16 C24 26 31 31 31 42 C31 51 26 56 20 56 C14 56 9 51 9 42 C9 34 15 31 16 24 C18 30 20 30 20 16Z" fill="var(--mt-marigold)"/>
  <path d="M20 32 C22 38 25 41 25 47 C25 52 23 54 20 54 C17 54 15 52 15 47 C15 43 18 41 18 37 C19 40 20 40 20 32Z" fill="var(--mt-pink)"/>
</svg>`;
const LOGS = (w) => `<svg width="${w}" height="${w / 3}" viewBox="0 0 60 20" style="display:block">
  <rect x="4" y="6" width="52" height="8" rx="4" fill="var(--mt-maroon-dark)" transform="rotate(-12 30 10)"/>
  <rect x="4" y="6" width="52" height="8" rx="4" fill="var(--mt-maroon)" transform="rotate(12 30 10)"/>
</svg>`;
const fire = (x, y, level) => {
  const w = 26 + level * 14;
  const h = w * 1.5;
  const dur = 1700 + level * 250;
  const logs = spawn(LOGS(w * 1.3), x, y, `margin:${-w * 0.2}px 0 0 ${-w * 0.65}px`);
  run(logs, [{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: dur });
  const flame = spawn(FLAME(w, h), x, y, `margin:${-h - w * 0.05}px 0 0 ${-w / 2}px;transform-origin:50% 100%`);
  const flicker = [];
  for (let k = 0; k <= 10; k += 1) {
    const grow = k === 0 ? 0.1 : k === 10 ? 0.1 : 1;
    flicker.push({
      transform: `scale(${(grow * rand(0.9, 1.08)).toFixed(2)}, ${(grow * rand(0.85, 1.15)).toFixed(2)}) skewX(${rand(-6, 6).toFixed(1)}deg)`,
      opacity: k === 10 ? 0 : 1,
    });
  }
  run(flame, flicker, { duration: dur, easing: 'ease-in-out' });
  // embers drifting up
  const n = 6 * level;
  for (let i = 0; i < n; i += 1) {
    const s2 = rand(3, 6);
    const e = spawn('', x + rand(-w / 3, w / 3), y - h * 0.4, `width:${s2}px;height:${s2}px;border-radius:50%;background:${pick(['var(--mt-marigold)', 'var(--mt-rose)'])}`);
    const rise = rand(h * 0.8, h * 2 + level * 20);
    const sway = rand(-30, 30);
    run(e, [
      { transform: 'translate(0,0)', opacity: 0 },
      { transform: `translate(${sway / 2}px,${-rise / 2}px)`, opacity: 1, offset: 0.4 },
      { transform: `translate(${sway}px,${-rise}px)`, opacity: 0 },
    ], { duration: rand(900, 1500), delay: rand(0, dur * 0.6), easing: 'ease-out' });
  }
};

// ── Brahmastra: arrows that land at random spots ────────────────────────
const ARROW = (len) => `<svg width="${len}" height="6" viewBox="0 0 ${len} 6" style="display:block;overflow:visible">
  <line x1="0" y1="3" x2="${len - 5}" y2="3" stroke="var(--mt-maroon)" stroke-width="1.25" stroke-linecap="round"/>
  <path d="M${len - 6} 0.5 L${len} 3 L${len - 6} 5.5 Z" fill="var(--mt-maroon)"/>
  <path d="M0 3 L-3 0.5 M0 3 L-3 5.5 M3 3 L0 0.5 M3 3 L0 5.5" stroke="var(--mt-rose)" stroke-width="1" stroke-linecap="round"/>
</svg>`;
const ARROW_STAY = 12500; // ms an arrow stays stuck where it landed
const ARROW_COUNTS = [6, 8, 16, 32];
const arrows = (x, y, level) => {
  const n = ARROW_COUNTS[level - 1];
  const len = 18 + level * 2;
  const w = window.innerWidth;
  const h = window.innerHeight;
  for (let i = 0; i < n; i += 1) {
    const tx = rand(w * 0.05, w * 0.95);
    const ty = rand(h * 0.08, h * 0.92);
    const ang = (Math.atan2(ty - y, tx - x) * 180) / Math.PI;
    const a = spawn(ARROW(len), x, y, `margin:-3px 0 0 -${len}px;transform-origin:${len}px 3px`);
    const delay = i * (220 / n) * level;
    // fly ~0.5s, wobble as it sticks, stay ~12s, fade
    const total = 500 + ARROW_STAY + 600;
    const at = (ms) => ms / total;
    const to = `translate(${tx - x}px,${ty - y}px)`;
    run(a, [
      { transform: `translate(0,0) rotate(${ang}deg)`, opacity: 0, offset: 0 },
      { transform: `translate(0,0) rotate(${ang}deg)`, opacity: 1, offset: at(40) },
      { transform: `${to} rotate(${ang}deg)`, opacity: 1, offset: at(500) },
      { transform: `${to} rotate(${ang + 5}deg)`, opacity: 1, offset: at(580) },
      { transform: `${to} rotate(${ang - 3}deg)`, opacity: 1, offset: at(660) },
      { transform: `${to} rotate(${ang}deg)`, opacity: 1, offset: at(740) },
      { transform: `${to} rotate(${ang}deg)`, opacity: 1, offset: at(500 + ARROW_STAY) },
      { transform: `${to} rotate(${ang}deg)`, opacity: 0, offset: 1 },
    ], { duration: total, delay, easing: 'cubic-bezier(0.4,0,0.2,1)' });
  }
};

// ── Chakra: wheels that open, then roam the screen and come home ────────
const WHEEL = (s) => {
  const spokes = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4;
    return `<line x1="${s / 2}" y1="${s / 2}" x2="${s / 2 + Math.cos(a) * (s / 2 - 4)}" y2="${s / 2 + Math.sin(a) * (s / 2 - 4)}" stroke="var(--mt-maroon)" stroke-width="2.5"/>`;
  }).join('');
  return `<svg width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="display:block">
    <circle cx="${s / 2}" cy="${s / 2}" r="${s / 2 - 3}" fill="var(--mt-pink)" stroke="var(--mt-maroon)" stroke-width="3"/>
    ${spokes}<circle cx="${s / 2}" cy="${s / 2}" r="${s / 8}" fill="var(--mt-maroon)"/></svg>`;
};
const chakras = (x, y, level) => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const s = 40 + level * 8;
  if (level === 1) {
    // open at a few places: grow from nothing, spin, close
    for (let i = 0; i < 5; i += 1) {
      const px = rand(w * 0.1, w * 0.9);
      const py = rand(h * 0.15, h * 0.85);
      const c = spawn(WHEEL(s), px, py, `margin:-${s / 2}px`);
      run(c, [
        { transform: 'scale(0) rotate(0deg)', opacity: 0 },
        { transform: 'scale(1.1) rotate(270deg)', opacity: 1, offset: 0.3 },
        { transform: 'scale(1) rotate(540deg)', opacity: 1, offset: 0.75 },
        { transform: 'scale(0) rotate(900deg)', opacity: 0 },
      ], { duration: 1600, delay: i * 90, easing: 'cubic-bezier(0.23,1,0.32,1)' });
    }
    return;
  }
  // 2, 3 or 4 wheels leave the pin, roam the screen, and come back
  for (let i = 0; i < level; i += 1) {
    const stops = Array.from({ length: 3 + level }, () => [rand(w * 0.05, w * 0.95) - x, rand(h * 0.1, h * 0.9) - y]);
    const path = [[0, 0], ...stops, [0, 0]];
    // 3D: each waypoint has a depth (scale), a tilt (rotateX/Y) and spin, so
    // the wheel seems to roll toward and away from you as it roams.
    const frames = path.map(([dx, dy], k) => {
      const home = k === 0 || k === path.length - 1;
      const depth = home ? 0.4 : rand(0.55, 1.5);
      return {
        transform: `translate(${dx}px,${dy}px) perspective(600px) rotateX(${home ? 0 : rand(-65, 65).toFixed(0)}deg) rotateY(${home ? 0 : rand(-70, 70).toFixed(0)}deg) rotateZ(${k * 360}deg) scale(${depth.toFixed(2)})`,
        opacity: home ? 0.9 : 1,
      };
    });
    const c = spawn(WHEEL(s), x, y, `margin:-${s / 2}px`);
    run(c, frames, { duration: 1400 + level * 600, delay: i * 160, easing: 'ease-in-out' });
  }
};

const EFFECTS = { Agni: fire, Brahmastra: arrows, Chakra: chakras };
export const hasTownFx = (name) => Boolean(EFFECTS[name]);

// Tap n on a town (1-based). Returns the level shown, or 0 when it settled
// back to its tick (every 5th tap).
export const playTownFx = (name, pinEl, tap) => {
  const level = tap % (MAX_LEVEL + 1);
  if (!level || !pinEl || !EFFECTS[name]) return 0;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !pinEl.animate) return level;
  const r = pinEl.getBoundingClientRect();
  EFFECTS[name](r.left + r.width / 2, r.top + r.height / 2, level);
  return level;
};
