/**
 * What the page paints right under a viewport line `y`, so the public navbar can
 * blend into it: the bar is a rounded shape, and everything beside it belongs to
 * the page or section behind (components/common/Navbar.jsx).
 *
 * Only full-width layers inside <main id="content"> count, so cards, art and
 * floating UI (cookie card, sheets) never tint the bar. Returns null when nothing
 * is painted yet (page still loading).
 */
const OPAQUE = /^(rgb\(|rgba\(.+, 1\)$)/;

export function backdropAt(y) {
  const main = document.getElementById('content');
  if (!main || !document.elementsFromPoint) return null;
  const width = document.documentElement.clientWidth;
  const layers = document.elementsFromPoint(2, y).filter((el) => main.contains(el) && el.getBoundingClientRect().width >= width - 1);
  let image = null;
  for (const el of layers) {
    const s = getComputedStyle(el);
    if (!image && s.backgroundImage !== 'none') {
      // A gradient with no size of its own spans its section: keep that scale here.
      const size = s.backgroundSize.split(', ').map((v) => (v === 'auto' ? `100% ${el.offsetHeight}px` : v)).join(', ');
      image = { image: s.backgroundImage, size };
    }
    if (OPAQUE.test(s.backgroundColor)) return { color: s.backgroundColor, ...image };
  }
  return layers.length ? { color: getComputedStyle(document.body).backgroundColor, ...image } : null;
}

/** True for a backdrop dark enough that a light hairline on it would stand out. */
export const isDarkColor = (rgb) => {
  const [r, g, b] = (rgb.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
  return r * 0.299 + g * 0.587 + b * 0.114 < 128;
};
