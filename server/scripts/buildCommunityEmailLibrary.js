#!/usr/bin/env node
/**
 * server/scripts/buildCommunityEmailLibrary.js
 *
 * Generates the standalone Meeticulous Community Email System (CM-01..CM-12):
 * - 12 self-contained standalone HTML files (base64 embedded images, light-only)
 * - Branded Community Catalogue & Component Showcase
 * - Machine-readable manifest
 * - Copies into client/public/email-preview/community/ for instant live viewing
 *   at http://localhost:5173/email-preview/community/index.html
 */
'use strict';

const fs = require('fs');
const path = require('path');

const { COMMUNITY_TEMPLATES } = require('../services/email/community/templates');
const { tokens, createAssetUrl } = require('../services/email/p0/tokens');
const { interpolate } = require('../services/email/p0/templates');

const ROOT = path.resolve(__dirname, '..', '..');
const STANDALONE_OUT = path.join(ROOT, 'meeticulous-email-system', 'standalone', 'community');
const PREVIEW_INDEX_OUT = path.join(ROOT, 'meeticulous-email-system', 'previews', 'community-index.html');
const MANIFEST_OUT = path.join(ROOT, 'meeticulous-email-system', 'manifest', 'community-manifest.json');
const VITE_DIR = path.join(ROOT, 'client', 'public', 'email-preview', 'community');
const VITE_EMAILS_DIR = path.join(VITE_DIR, 'emails');

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function injectMetaBar(html, item) {
  const C = tokens.color;
  const F = tokens.font.family;
  const bar = `<div style="max-width:600px;margin:16px auto 0;padding:14px 18px;background:${C.surface};border:1px solid ${C.border};border-radius:16px;font-family:${F};color:${C.textPrimary};">
  <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${C.primary};margin-bottom:4px;">${esc(item.id)} &middot; System C · Community / Social &middot; Inspired by: ${esc(item.inspiration)}</div>
  <div style="font-size:14px;font-weight:700;line-height:1.4;color:${C.textPrimary};">Subject: ${esc(item.subject)}</div>
  <div style="font-size:12px;font-weight:400;line-height:1.5;color:${C.textSecondary};margin-top:2px;">Preheader: ${esc(item.preheader)}</div>
</div>`;
  return html.replace(/(<body[^>]*>)/i, `$1\n${bar}`);
}

function buildCatalogue(items, hrefPrefix) {
  const C = tokens.color;
  const wordmark = createAssetUrl('__INLINE__').ds('mt-wordmark-full-color');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>Meeticulous Community Email System (System C · CM-01 to CM-18)</title>
<link href="${tokens.font.googleUrl}" rel="stylesheet">
<style>
  :root{color-scheme:light only}
  *{box-sizing:border-box}
  body{margin:0;background:${C.background};color:${C.textPrimary};font-family:'Poppins',sans-serif;line-height:1.55}
  header{background:${C.surface};border-bottom:1px solid ${C.border};padding:22px 28px}
  .wrap{max-width:1200px;margin:0 auto}
  .top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px}
  .brand{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .brand img{height:22px;width:auto}
  .pill{display:inline-block;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:600;background:${C.blush};color:${C.primary}}
  .pill-ok{background:${C.successBg};color:${C.success}}
  .pill-warn{background:${C.warningBg};color:${C.warningText}}
  main{padding:28px}
  h2{margin:0 0 6px;font-size:20px;font-weight:700;color:${C.primary}}
  p.sub{margin:0 0 20px;font-size:13px;color:${C.textSecondary}}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(350px,1fr));gap:16px}
  .card{background:${C.surface};border:1px solid ${C.border};border-radius:20px;padding:18px 20px;display:flex;flex-direction:column;justify-content:space-between;gap:12px}
  .row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
  .id{font-size:12px;font-weight:800;color:${C.primary}}
  .title{font-size:15px;font-weight:700;margin:4px 0 2px}
  .subj{font-size:13px;font-weight:500;background:${C.background};padding:8px 10px;border-radius:10px;margin-top:6px}
  .meta{font-size:12px;color:${C.textSecondary};margin-top:6px}
  .foot{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid ${C.sunken};padding-top:12px}
  a.open{display:inline-block;padding:8px 16px;border-radius:999px;background:${C.primary};color:${C.textOnBrand};font-size:12px;font-weight:600;text-decoration:none}
  a.open:hover{background:${C.primaryDark}}
</style>
</head>
<body>
<header>
  <div class="wrap">
    <div class="top">
      <div class="brand">
        <img src="${wordmark}" alt="Meeticulous">
        <span class="pill">System C · Community Email Library (${items.length})</span>
      </div>
      <div style="font-size:12px;color:${C.textSecondary}">Inspired by LinkedIn, Instagram, Facebook &amp; Pinterest &middot; Poppins-only &middot; WCAG 2.2 AA</div>
    </div>
  </div>
</header>
<main class="wrap">
  <h2>Meeticulous Community Emails (CM-01 to CM-18)</h2>
  <p class="sub">Distinct System C social design language — clean white social header, author quote cards, thread cards, 2-column discovery grids, and avatar clusters.</p>
  <div class="grid">
    ${items
      .map(
        (m) => `<article class="card">
          <div>
            <div class="row">
              <span class="id">${esc(m.id)}</span>
              <span class="pill">${esc(m.eventKey)}</span>
            </div>
            <div class="title">${esc(m.name)}</div>
            <div class="meta"><strong>Style reference:</strong> ${esc(m.inspiration)}</div>
            <div class="subj">${esc(m.subject)}</div>
            <div class="meta"><strong>Trigger:</strong> ${esc(m.timing.triggerEvent)}</div>
          </div>
          <div class="foot">
            <span class="pill ${m.backendSupport === 'supported' ? 'pill-ok' : 'pill-warn'}">${esc(m.backendSupport)}</span>
            <a class="open" href="${esc(`${hrefPrefix}/${m.fileName}`)}" target="_blank">Open Preview &rarr;</a>
          </div>
        </article>`
      )
      .join('')}
  </div>
</main>
</body>
</html>`;
}

function main() {
  for (const d of [STANDALONE_OUT, path.dirname(PREVIEW_INDEX_OUT), path.dirname(MANIFEST_OUT), VITE_EMAILS_DIR]) {
    fs.mkdirSync(d, { recursive: true });
  }
  for (const dir of [STANDALONE_OUT, VITE_EMAILS_DIR]) {
    for (const f of fs.readdirSync(dir)) {
      if (f.endsWith('.html')) fs.unlinkSync(path.join(dir, f));
    }
  }

  const manifestItems = COMMUNITY_TEMPLATES.map((tpl) => {
    const subject = interpolate(tpl.subjectBank.primary, tpl.sampleData);
    const preheader = interpolate(tpl.subjectBank.preheader, tpl.sampleData);
    const html = tpl.renderHtml(tpl.sampleData, { assetBase: '__INLINE__' });
    const text = tpl.renderText(tpl.sampleData);
    const fileName = `${tpl.id}-${slugify(tpl.name)}.html`;
    const item = {
      id: tpl.id,
      name: tpl.name,
      eventKey: tpl.eventKey,
      system: tpl.system,
      inspiration: tpl.inspiration,
      recipientType: tpl.recipientType,
      backendSupport: tpl.backendSupport,
      backendNotes: tpl.backendNotes,
      subject,
      alternatives: tpl.subjectBank.alternatives.map((a) => interpolate(a, tpl.sampleData)),
      preheader,
      timing: tpl.timing,
      placeholders: tpl.placeholders,
      fileName,
      standalonePath: `standalone/community/${fileName}`,
      byteSize: Buffer.byteLength(html, 'utf8'),
    };
    const standaloneHtml = injectMetaBar(html, item);
    fs.writeFileSync(path.join(STANDALONE_OUT, fileName), standaloneHtml);
    fs.writeFileSync(path.join(VITE_EMAILS_DIR, fileName), standaloneHtml);
    return { ...item, textLength: text.length };
  });

  fs.writeFileSync(PREVIEW_INDEX_OUT, buildCatalogue(manifestItems, '../standalone/community'));
  fs.writeFileSync(path.join(VITE_DIR, 'index.html'), buildCatalogue(manifestItems, 'emails'));
  fs.writeFileSync(
    MANIFEST_OUT,
    JSON.stringify({ generatedAt: new Date().toISOString(), count: manifestItems.length, emails: manifestItems }, null, 2)
  );

  console.log(`Built ${manifestItems.length} standalone Community emails -> meeticulous-email-system/standalone/community/`);
  console.log(`Built live Vite catalogue -> http://localhost:5173/email-preview/community/index.html`);
}

main();
