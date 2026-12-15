/**
 * emailShells.js — the three approved email families as layouts for the live engine.
 *
 * A template opts in by starting its html_content with a marker (see `design`):
 *   <!--mt:{"family":"transactional","status":"cancelled","label":"Reversed"}-->
 * No marker → emailLayout's current shell, unchanged. The marker travels with the copy in
 * the DB row, so no schema change is needed and a template reverts by reverting its copy.
 *
 * family: 'transactional' status (STATUS_STYLES key), label,
 *                         second { label, key }: outlined button, url = data[key]
 *         'lifecycle'     style ('ee' | 'wordmark'), tag, icon
 *         'community'     word, pill, icon, tone, moderation
 * meeticulous-email-system/MIGRATION_PLAN.md says which template uses which.
 */
'use strict';

const { EmailAction } = require('./p0/components');
const { renderLifecycleLayout, renderTransactionalLayout } = require('./p0/layouts');
const { renderCommunityLayout } = require('./community/components');
const { svgToImg } = require('./emailImages');

const FAMILIES = ['transactional', 'lifecycle', 'community'];
const MARKER_RE = /^\s*<!--mt:(\{[^\n]*?\})-->/;

/** Marker for a template's html_content. Throws on a typo, at load time, in tests. */
const design = (opts) => {
  if (!FAMILIES.includes(opts.family)) throw new Error(`unknown email family "${opts.family}"`);
  return `<!--mt:${JSON.stringify(opts)}-->`;
};

/** { opts, body } when html carries a valid marker, else null (→ current shell). */
const readDesign = (html) => {
  const m = String(html || '').match(MARKER_RE);
  if (!m) return null;
  try {
    const opts = JSON.parse(m[1]);
    return FAMILIES.includes(opts.family) ? { opts, body: html.slice(m[0].length) } : null;
  } catch (_) {
    return null;
  }
};

// The resolver has already HTML-escaped these; EmailAction escapes again.
const unescape = (s) => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

function renderDesignShell({ opts, body }, { subject, previewText, ctaLabel, ctaUrl, reason, settings, data, marketing, assetBase }) {
  const website = settings.website_url || 'https://meeticulous.com';
  const second = opts.second || {};
  const cta = EmailAction({
    label: unescape(ctaLabel), url: unescape(ctaUrl), top: 28,
    secondaryLabel: second.label, secondaryUrl: data[second.key] || (second.key === 'dashboard_url' ? `${website}/dashboard` : ''),
  });
  const common = {
    subject: subject || settings.from_name || 'Meeticulous',
    preheader: previewText,
    bodyHtml: body.includes('<!--cta-->') ? body.replace('<!--cta-->', () => cta) : body + cta,
    reason,
    unsubscribeUrl: marketing ? `${website}/unsubscribe?u=${data.unsubscribe_token || ''}` : '',
    assetBase,
  };
  let html;
  if (opts.family === 'community') {
    html = renderCommunityLayout({
      ...common, wordmarkTag: opts.word || 'Circle', rightPill: opts.pill || '', rightIcon: opts.icon || 'users',
      rightTone: opts.tone || 'blush', isModeration: !!opts.moderation,
    });
  } else if (opts.family === 'lifecycle') {
    html = renderLifecycleLayout({ ...common, lifecycleStyle: opts.style || 'ee', contextTag: opts.tag || '', contextIcon: opts.icon || '' });
  } else {
    html = renderTransactionalLayout({ ...common, status: opts.status || 'confirmed', statusLabel: opts.label || '' });
  }
  return svgToImg(html, { assetBase });
}

module.exports = { design, readDesign, renderDesignShell, FAMILIES };
