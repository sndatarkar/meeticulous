/**
 * emailImages.js — inline SVG → hosted PNG for delivered mail.
 *
 * Gmail and Outlook strip <svg>, so the mascots, seals and icons the design components
 * draw (each tagged data-em="<name>") are swapped for client/public/images/email/ds/em-<name>.png
 * when an email is rendered for sending. The PNGs are exported from these exact SVGs by
 * client/scripts/genEmailImages.mjs; tests/unit/emailShells.test.js fails if one is missing.
 */
'use strict';

const { createAssetUrl } = require('./p0/tokens');

const SVG_RE = /<svg\b([^>]*\bdata-em="([a-z0-9-]+)"[^>]*)>[\s\S]*?<\/svg>/g;
const attr = (attrs, name) => (attrs.match(new RegExp(`\\b${name}="([^"]*)"`)) || [])[1] || '';

/** Every tagged SVG in the html: [{ name, svg, width, height }]. */
const findSvgs = (html) => [...String(html).matchAll(SVG_RE)].map(([svg, attrs, name]) => ({
  name, svg, width: Number(attr(attrs, 'width')), height: Number(attr(attrs, 'height')),
}));

const svgToImg = (html, { assetBase } = {}) => {
  const assets = createAssetUrl(assetBase);
  return String(html).replace(SVG_RE, (_svg, attrs, name) => {
    const w = attr(attrs, 'width');
    const h = attr(attrs, 'height');
    // Icons sit beside words that say the same thing, so their alt is empty.
    return `<img src="${assets.ds(`em-${name}`)}" width="${w}" height="${h}" alt="${attr(attrs, 'aria-label')}" style="border:0;${attr(attrs, 'style')}">`;
  });
};

module.exports = { svgToImg, findSvgs };
