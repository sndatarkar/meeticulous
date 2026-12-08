#!/usr/bin/env node
/**
 * Offline email gallery: renders every template in config/emailTemplates.js through the
 * real communicationEngine.renderEmail with sample data, and writes one HTML file per
 * template plus an index. No DB, no network, no sends: the Supabase client is replaced
 * with an inert stub BEFORE the engine loads, so nothing can reach a live system.
 *
 *   cd server && node scripts/emailGallery.js [outDir]     (default: ../email-gallery)
 */
'use strict';

const fs = require('fs');
const path = require('path');

// Inert stub in place of config/supabase (which also refuses to load without a service key).
const supaPath = require.resolve('../config/supabase');
const refuse = () => { throw new Error('emailGallery is offline: no database access'); };
require.cache[supaPath] = { id: supaPath, filename: supaPath, loaded: true, exports: { supabaseAdmin: { from: refuse, rpc: refuse }, supabase: { from: refuse } } };

const TEMPLATES = require('../config/emailTemplates');
const { renderEmail } = require('../services/email/communicationEngine');
const { settings, user, data } = require('../services/email/emailFixtures');

const out = path.resolve(process.argv[2] || path.join(__dirname, '..', '..', 'email-gallery'));
fs.mkdirSync(out, { recursive: true });

const recipient = (t) => (t.audience === 'vendor' ? 'vendor' : 'customer');
const rows = TEMPLATES.map((t) => {
  const file = `${t.event_key}--${t.audience}.html`.replace(/[^A-Za-z0-9_.-]/g, '_');
  const { subject, html } = renderEmail(t, { data, user, settings, audience: recipient(t) });
  fs.writeFileSync(path.join(out, file), html);
  return { file, subject, key: t.event_key, audience: t.audience, kb: (Buffer.byteLength(html) / 1024).toFixed(1) };
});

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Email gallery</title>
<style>body{font-family:system-ui,sans-serif;margin:24px}ul{columns:2}li{margin:4px 0}small{color:#888}</style>
<h1>Email gallery (${rows.length})</h1><ul>${rows.map((r) => `<li><a href="${r.file}" target="_blank">${esc(r.key)}</a> <small>${r.audience} · ${r.kb} KB · ${esc(r.subject)}</small></li>`).join('')}</ul>`);
console.log(`wrote ${rows.length} emails to ${out}`);
