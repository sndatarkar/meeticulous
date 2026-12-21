// The 1080×1920 story image for an earned badge (Instagram / WhatsApp Status /
// LinkedIn stories). Drawn in the browser: no server, nothing to queue.
// Colours are read from the brand tokens at draw time (no literals here).
import { storyLines } from './badgeModel';

export const STORY_W = 1080;
export const STORY_H = 1920;
const WORDMARK = '/brand/ds/01-logo/wordmark/mt-wordmark-inverse.svg';

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const loadImage = (src, cors) => new Promise((resolve) => {
  if (!src) { resolve(null); return; }
  const img = new Image();
  if (cors) img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

const sparkle = (x, px, py, r) => {
  x.beginPath();
  x.moveTo(px, py - r * 2); x.lineTo(px + r * 0.5, py - r * 0.5); x.lineTo(px + r * 2, py); x.lineTo(px + r * 0.5, py + r * 0.5);
  x.lineTo(px, py + r * 2); x.lineTo(px - r * 0.5, py + r * 0.5); x.lineTo(px - r * 2, py); x.lineTo(px - r * 0.5, py - r * 0.5);
  x.fill();
};

/**
 * Draw the story onto `canvas`.
 * @param {{ badge, hostName, dateText, pageUrl }} o
 */
export async function drawStory(canvas, { badge, hostName, dateText, pageUrl }) {
  canvas.width = STORY_W; canvas.height = STORY_H;
  const x = canvas.getContext('2d');
  const c = {
    maroon: token('--mt-maroon'), dark: token('--mt-maroon-dark'), pink: token('--mt-pink'),
    blush: token('--mt-blush'), white: token('--mt-white'), gold: token('--mt-marigold'),
  };
  const display = token('--font-display') || 'sans-serif';
  const body = token('--font-body') || 'sans-serif';
  if (document.fonts?.load) {
    await Promise.all([document.fonts.load(`800 96px ${display}`), document.fonts.load(`600 44px ${body}`)]).catch(() => {});
  }
  const [icon, mark] = await Promise.all([
    loadImage(badge.image_url, /^https?:\/\//i.test(badge.image_url || '')),
    loadImage(WORDMARK, false),
  ]);

  // Ground: maroon sliding into maroon-dark.
  const bg = x.createLinearGradient(0, 0, STORY_W, STORY_H);
  bg.addColorStop(0, c.maroon); bg.addColorStop(1, c.dark);
  x.fillStyle = bg; x.fillRect(0, 0, STORY_W, STORY_H);

  // Gold glow behind the medal (an earned trophy is the one marigold exception).
  const g = x.createRadialGradient(540, 800, 60, 540, 800, 520);
  g.addColorStop(0, c.gold); g.addColorStop(1, 'transparent');
  x.globalAlpha = 0.55; x.fillStyle = g; x.fillRect(0, 260, STORY_W, 1100); x.globalAlpha = 1;

  // Sparkles (seeded so every share of a badge looks the same).
  let s = 11;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 44; i++) {
    const px = rnd() * STORY_W;
    const py = 240 + rnd() * 1300;
    if (Math.hypot(px - 540, py - 800) < 300) continue; // keep the medal clear
    x.globalAlpha = 0.35 + rnd() * 0.6;
    x.fillStyle = i % 3 ? c.gold : c.white;
    sparkle(x, px, py, 4 + rnd() * 12);
  }
  x.globalAlpha = 1;

  // Medal.
  // Medal (keeps its aspect ratio inside the 500×500 slot).
  if (icon) {
    const iw = icon.naturalWidth || icon.width || 500;
    const ih = icon.naturalHeight || icon.height || 500;
    const scale = Math.min(500 / iw, 500 / ih);
    x.drawImage(icon, 540 - (iw * scale) / 2, 800 - (ih * scale) / 2, iw * scale, ih * scale);
  }
  else { x.fillStyle = c.blush; x.beginPath(); x.arc(540, 800, 240, 0, Math.PI * 2); x.fill(); }

  // Wordmark sign-off at the top.
  if (mark) {
    const w = 380;
    x.drawImage(mark, (STORY_W - w) / 2, 190, w, (mark.height / mark.width) * w || 90);
  }

  x.textAlign = 'center';
  x.fillStyle = c.blush; x.font = `500 46px ${body}`;
  x.fillText('I just earned', 540, 1200);
  x.fillStyle = c.white; x.font = `800 100px ${display}`;
  const lines = storyLines(badge.name);
  lines.forEach((l, i) => x.fillText(l, 540, 1320 + i * 108, 980));
  const y = 1320 + lines.length * 108 + 10;
  x.fillStyle = c.gold; x.font = `600 46px ${body}`;
  x.fillText(hostName || '', 540, y, 980);
  if (dateText) { x.fillStyle = c.blush; x.font = `400 38px ${body}`; x.fillText(dateText, 540, y + 62); }

  if (pageUrl) {
    x.fillStyle = c.white; x.font = `600 42px ${body}`;
    x.fillText(pageUrl.replace(/^https?:\/\//, ''), 540, 1790, 980);
  }
  return canvas;
}

/** Share the PNG through the phone's share sheet, else download it. Returns 'shared' | 'downloaded' | 'cancelled'. */
export async function shareStory(canvas, { fileName, title, url }) {
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not make the image.');
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title, text: url });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
  return 'downloaded';
}
