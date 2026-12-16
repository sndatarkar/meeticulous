/**
 * reschedulePage.js — the small guest-facing page behind "Confirm new time" in the
 * rescheduled email. Self-contained (no script, inline CSS) because the API host has no
 * view engine and a strict CSP. Colours and radii come from the generated design tokens.
 */
'use strict';

const { color: C, radius: R } = require('../services/email/emailTokens.generated');

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const site = () => (process.env.CLIENT_URL || 'https://meeticulous.com').replace(/\/$/, '');

/**
 * @param {object} p
 * @param {string} p.heading
 * @param {string} p.body
 * @param {Array}  [p.rows]          [label, value] pairs
 * @param {string} [p.confirmAction] form action; shows the confirm button (POST)
 * @param {{url,label}} [p.link]     secondary link
 */
function reschedulePage({ heading, body, rows = [], confirmAction = '', link = null }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(heading)} · Meeticulous</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px 16px;background:${C.bgPage};color:${C.fg1};font:400 16px/1.6 Poppins,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
  main{width:100%;max-width:460px;background:${C.bgSurface};border:1px solid ${C.border1};border-radius:${R.radiusXl};padding:32px 28px}
  img{display:block;width:132px;height:21px;margin:0 0 28px}
  h1{margin:0;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-.02em}
  p{margin:12px 0 0;color:${C.fg2}}
  dl{margin:24px 0 0;padding:6px 18px;background:${C.bgPage};border:1px solid ${C.border1};border-radius:${R.radiusLg}}
  dl div{display:flex;justify-content:space-between;gap:16px;padding:10px 0}
  dl div+div{border-top:1px solid ${C.border1}}
  dt{color:${C.fg2};font-size:14px;white-space:nowrap}
  dd{margin:0;text-align:right;font-size:14px;font-weight:600;overflow-wrap:anywhere}
  button,a{display:block;width:100%;min-height:48px;padding:12px 24px;border:2px solid ${C.bgBrand};border-radius:${R.radiusPill};font:inherit;font-weight:600;line-height:20px;text-align:center;text-decoration:none;cursor:pointer}
  button{margin:24px 0 0;background:${C.bgBrand};color:${C.fgOnBrand}}
  form+a{margin-top:12px}
  button:hover{background:${C.bgBrandStrong};border-color:${C.bgBrandStrong}}
  a{margin:24px 0 0;background:${C.bgSurface};color:${C.fgBrand}}
  button:focus-visible,a:focus-visible{outline:3px solid ${C.mtRose};outline-offset:2px}
</style>
</head>
<body>
<main>
  <img src="${esc(site())}/images/email/ds/mt-wordmark-full-color.png" width="132" height="21" alt="Meeticulous">
  <h1>${esc(heading)}</h1>
  <p>${esc(body)}</p>
  ${rows.length ? `<dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
  ${confirmAction ? `<form method="post" action="${esc(confirmAction)}"><button type="submit">Yes, this time works</button></form>` : ''}
  ${link ? `<a href="${esc(link.url)}">${esc(link.label)}</a>` : ''}
</main>
</body>
</html>`;
}

module.exports = { reschedulePage };
