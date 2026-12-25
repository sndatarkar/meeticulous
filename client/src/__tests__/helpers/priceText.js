import { PRICES } from '../../data/plans';

/** Source line → the text a visitor reads: ${PRICES.x}, {PRICES.x} and {{x}} become their values. */
export const resolvePrices = (line) => line
  .replace(/\$?\{PRICES\.(\w+)\}/g, (m, k) => PRICES[k] ?? m)
  .replace(/\{\{(\w+)\}\}/g, (m, k) => PRICES[k] ?? m)
  .replace(/\bPRICES\.(\w+)\b/g, (m, k) => (k in PRICES ? `'${PRICES[k]}'` : m));
