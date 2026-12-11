'use strict';
// Member pass families + colourways. Client twin: client/src/utils/passStyles.js
// (keep identical; colours live in design-system/tokens/pass.css).
const PASS_FAMILIES = {
  groovy: ['bubblegum', 'volt', 'heat', 'ultraviolet'],
  mascot: ['ankur', 'pal', 'rupy', 'tara'],
  stamp: ['emerald', 'mustard', 'cobalt', 'vip'],
};
const isFamily = (f) => Object.prototype.hasOwnProperty.call(PASS_FAMILIES, f);
const isColourway = (c) => Object.values(PASS_FAMILIES).some((list) => list.includes(c));
module.exports = { PASS_FAMILIES, isFamily, isColourway };
