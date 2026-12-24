// Member pass families + colourways (names only; colours live in
// design-system/tokens/pass.css → client/src/styles/pass-tokens.css).
// Server twin: server/lib/passStyles.js — keep the two lists identical.
// A host picks ONE family; each tier picks a colourway in it.
export const PASS_FAMILIES = [
  { id: 'groovy', name: 'Groovy Pop', colourways: ['bubblegum', 'volt', 'heat', 'ultraviolet'] },
  { id: 'mascot', name: 'Mascot Squad', colourways: ['ankur', 'pal', 'rupy', 'tara'] },
  { id: 'stamp', name: 'Stamp Club', colourways: ['emerald', 'mustard', 'cobalt', 'vip'] },
];
export const DEFAULT_FAMILY = 'groovy';

/** `vip` reads as VIP; every other colourway id is its own name. */
export const colourwayName = (id) => (id === 'vip' ? 'VIP' : id.charAt(0).toUpperCase() + id.slice(1));

export const passKey = (family, colourway) => `${family}-${colourway}`;

/** The data-pass key for a tier: its colourway in the host's family, else by tier order. */
export function passStyleFor(family, colourway, index = 0) {
  const fam = PASS_FAMILIES.find((f) => f.id === family) || PASS_FAMILIES.find((f) => f.id === DEFAULT_FAMILY);
  const cw = fam.colourways.includes(colourway) ? colourway : fam.colourways[index % fam.colourways.length];
  return passKey(fam.id, cw);
}
