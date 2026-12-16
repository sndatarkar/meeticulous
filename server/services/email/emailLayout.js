/**
 * emailLayout.js — recipient-driven email shells (Loop & Slot, 2026-12).
 *
 * renderLayout({ audience, ... }) dispatches:
 *   'cold'                        → renderColdLayout  (founder 1:1 note: no chrome)
 *   body starting with <!--mt:…-->  → one of the three new families (emailShells.js)
 *   anything else                 → the branded shell
 *
 * Branded shell = cream page, one 24px card, a maroon header band carrying ONE brand sign,
 * the body, then a maroon footer (entity, full postal address, why you got it, and an
 * unsubscribe link on lifecycle + marketing mail).
 *
 * Header sign (founder call 2026-12-08: the wordmark and the ee thread crowd each other):
 *   'wordmark-left'   receipts, money, security: the mail reads like a document
 *   'wordmark-center' guest-facing booking mail: the reader may not know us yet
 *   'ee'              hosts, lifecycle, community, team: the ee thread alone, bleeding off
 *                     the top-right edge; the sender name carries identity
 * Callers may pass `header`; otherwise it is chosen from the category and audience.
 *
 * Email-client notes:
 *   • Tables + solid colours. MSO ghost table holds the 600 column in Outlook.
 *   • Dark: color-scheme light dark + prefers-color-scheme (Apple Mail/iOS) + [data-ogsc]
 *     (Outlook.com). The maroon bands survive Gmail's forced inversion.
 *   • Colours, fonts, radii come only from emailTokens.generated.js (no hex in this file).
 *
 * Placeholders are resolved BEFORE the layout runs, so values the layout needs (unsubscribe
 * token, reason) are read from `data` / options, never from {{tokens}}.
 */

'use strict';

const { color: C, font: F, radius: R } = require('./emailTokens.generated');
const { button, esc: escHtml, asset } = require('./emailComponents');
const { readDesign, renderDesignShell } = require('./emailShells');

const esc = (s) => String(s == null ? '' : s).replace(/"/g, '&quot;');

// Legal floor (owner decisions 2026-11-03 and 2026-12-08). The © line carries the brand.
const COMPANY = 'Rajmudra Media LLP';
const ADDRESS = 'Eureka Coworking, 2nd Floor, Mate Square, Nagpur, Maharashtra 440022, India';
const SOCIALS = [
  ['instagram', 'https://www.instagram.com/meeticulousapp', 'Instagram'],
  ['linkedin', 'https://www.linkedin.com/company/meeticulous', 'LinkedIn'],
  ['twitter', 'https://x.com/meeticulous', 'X'],
];

// Footer link row (client routes in App.jsx), sits just above the ee thread.
const FOOTER_LINKS = [['Help', '/help'], ['Privacy', '/privacy'], ['Terms', '/terms'], ['Refunds', '/refund']];

const DOCUMENT_CATEGORIES = new Set(['Payment Receipt', 'Security Check', 'Security Alert', 'Account Update']);
const GUEST_CATEGORIES = new Set(['Booking Confirmed', 'Reminder', 'Booking Cancelled', 'Rescheduled', 'Session Complete']);

function pickHeader({ header, emailCategory, audience, marketing }) {
  if (header) return header;
  if (DOCUMENT_CATEGORIES.has(emailCategory)) return 'wordmark-left';
  if (!marketing && audience !== 'vendor' && GUEST_CATEGORIES.has(emailCategory)) return 'wordmark-center';
  return 'ee';
}

function headerRow(kind) {
  if (kind === 'ee') {
    return `<tr><td bgcolor="${C.bgBrand}" align="right" style="background:${C.bgBrand};padding:34px 0 30px;font-size:0;line-height:0;text-align:right;">
      <img src="${asset('mt-ee-thread-pink-right')}" width="400" height="50" alt="" style="display:inline-block;border:0;width:400px;max-width:72%;height:auto;">
    </td></tr>`;
  }
  const align = kind === 'wordmark-center' ? 'center' : 'left';
  return `<tr><td bgcolor="${C.bgBrand}" align="${align}" class="mt-px" style="background:${C.bgBrand};padding:30px 40px;text-align:${align};">
      <img src="${asset('mt-wordmark-inverse')}" width="150" height="24" alt="Meeticulous" style="display:${align === 'center' ? 'inline-block' : 'block'};border:0;width:150px;height:24px;">
    </td></tr>`;
}

// Light/dark image pair: the dark twin hides in Outlook (mso) and shows via the dark CSS.
const swap = (light, dark, w, h, alt, style = '') =>
  `<img src="${asset(light)}" width="${w}" height="${h}" alt="${alt}" class="mt-light" style="display:inline-block;border:0;width:${w}px;height:${h}px;${style}">` +
  `<!--[if !mso]><!--><img src="${asset(dark)}" width="${w}" height="${h}" alt="${alt}" class="mt-dark" style="display:none;max-height:0;overflow:hidden;border:0;width:${w}px;height:${h}px;${style}"><!--<![endif]-->`;

// Footer (founder pick 2026-12-08, "B+F"): a quiet cream band inside the card, centred:
// colour wordmark, socials, help line, why-you-got-this, legal floor. The original ee
// thread closes the email, running edge to edge, left to right, as the header opens it.
function footerRow({ support, website, fromName, reason, unsubscribeUrl, ids = [] }) {
  const s = (size = 13, col = C.fg2) => `margin:0 0 6px;font:400 ${size}px/1.7 ${F.body};color:${col};`;
  const a = `color:${C.fgBrand};font-weight:600;text-decoration:none;`;
  return `<tr><td bgcolor="${C.bgSunken}" align="center" class="mt-soft" style="background:${C.bgSunken};padding:30px 0 0;text-align:center;">
    <div class="mt-px" style="padding:0 40px;">
      <div style="margin:0 0 14px;line-height:0;">${swap('mt-wordmark-full-color', 'mt-wordmark-inverse', 130, 21, 'Meeticulous')}</div>
      <div style="margin:0 0 14px;line-height:0;">${SOCIALS.map(([n, url, label]) => `<a href="${esc(url)}" style="display:inline-block;margin:0 8px;">${swap('lu-' + n, 'lu-' + n + '-white', 20, 20, label)}</a>`).join('')}</div>
      <p class="mt-fg2" style="${s()}">Questions? Just reply, or write to <a href="mailto:${esc(support)}" class="mt-link" style="${a}">${escHtml(support)}</a></p>
      ${ids.length ? `<p class="mt-fg2" style="${s(12)}">${ids.map(escHtml).join(' &middot; ')}</p>` : ''}
      ${reason || unsubscribeUrl ? `<p class="mt-fg2" style="${s(12, C.fg3)}">${escHtml(reason || '')}${unsubscribeUrl ? ` <a href="${esc(unsubscribeUrl)}" class="mt-link" style="color:${C.fg2};text-decoration:underline;">Unsubscribe</a>` : ''}</p>` : ''}
      <p class="mt-fg2" style="${s(12, C.fg3)}margin:0;">${escHtml(fromName)} is run by ${escHtml(COMPANY)}, ${escHtml(ADDRESS)}.</p>
      <p style="margin:16px 0 0;font:600 13px/1.7 ${F.body};">${FOOTER_LINKS.map(([label, p]) => `<a href="${esc(website)}${p}" class="mt-link" style="${a}">${label}</a>`).join(` <span class="mt-fg2" style="color:${C.fg3};">&nbsp;&middot;&nbsp;</span> `)}</p>
    </div>
    <div style="margin:22px 0 0;line-height:0;font-size:0;"><img src="${asset('mt-ee-thread-rose-bleed')}" width="600" height="76" alt="" style="display:block;border:0;width:100%;max-width:600px;height:auto;"></div>
  </td></tr>`;
}

// Dark rules, written once and emitted twice: under prefers-color-scheme (Apple Mail, iOS)
// and prefixed with [data-ogsc] (Outlook.com). Links in prose only: buttons keep their fill.
const DARK_RULES = [
  ['.mt-page', `background:${C.mtInk}`],
  ['.mt-card', `background:${C.maroon900}`],
  ['.mt-fg1', `color:${C.mtCream}`],
  ['.mt-fg2', `color:${C.neutral300}`],
  ['.mt-h', `color:${C.mtPink}`],
  ['.mt-soft', `background:${C.maroon800}`],
  ['.mt-line', `border-color:${C.neutral700}`],
  ['.mt-rule', `border-color:${C.mtCream}`],
  ['.mt-link', `color:${C.mtPink}`],
  ['.mt-body p a', `color:${C.mtPink}`],
  ['.mt-light', 'display:none'],
  ['.mt-dark', 'display:inline-block!important;max-height:none!important;overflow:visible'],
];
const darkCss = (prefix = '') => DARK_RULES.map(([sel, decl]) => `${prefix}${sel}{${decl}!important}`).join('\n  ');

function shell({ title, previewText, header, bodyHtml, footer }) {
  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${escHtml(title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Instrument+Serif:ital@1&family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  body{margin:0;padding:0;-webkit-text-size-adjust:100%}
  .mt-body a{color:${C.fgBrand}}
  @media (max-width:620px){
    .mt-px{padding-left:20px!important;padding-right:20px!important}
    .mt-btn-wrap{width:100%!important}
    .mt-btn{display:block!important;text-align:center!important}
    .mt-h1{font-size:28px!important}
    .mt-stack{display:block!important;width:100%!important;text-align:left!important}
  }
  @media (prefers-color-scheme:dark){
  ${darkCss()}
  }
  ${darkCss('[data-ogsc] ')}
</style>
</head>
<body class="mt-page" style="margin:0;padding:0;background:${C.bgPage};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.bgPage};">${escHtml(previewText)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="mt-page" style="background:${C.bgPage};"><tr><td align="center" style="padding:24px 12px;" class="mt-page">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="mt-card" style="max-width:600px;background:${C.bgSurface};border-radius:${R.radiusXl};overflow:hidden;border-collapse:separate;">
${header}
<tr><td class="mt-px mt-card mt-body" style="background:${C.bgSurface};padding:36px 40px 40px;font:400 16px/1.6 ${F.body};color:${C.fg1};">
${bodyHtml}
</td></tr>
${footer}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
}

function renderBranded({ bodyHtml, previewText, ctaLabel, ctaUrl, emailCategory, header, reason, settings, data, marketing, audience }) {
  const website = settings.website_url || 'https://meeticulous.com';
  const support = settings.support_email || 'team@meeticulous.com';
  const fromName = settings.from_name || 'Meeticulous';
  const cta = button({ label: ctaLabel, url: ctaUrl, top: 28 });
  const body = bodyHtml.includes('<!--cta-->') ? bodyHtml.replace('<!--cta-->', cta) : bodyHtml + cta;
  const unsubscribeUrl = marketing ? `${website}/unsubscribe?u=${data.unsubscribe_token || ''}` : '';
  return shell({
    title: fromName,
    previewText,
    header: headerRow(pickHeader({ header, emailCategory, audience, marketing })),
    bodyHtml: body,
    footer: footerRow({ support, website, fromName, reason, unsubscribeUrl, ids: data.footer_ids || [] }),
  });
}

// ── Cold layout ──────────────────────────────────────────────────────────────
// Founder cold outreach: a hand-typed 1:1 note. NO card, NO page colour, NO header, NO
// buttons; a faint legal-floor footer (sender + address + unsubscribe; DPDP / CAN-SPAM).
// Plainer lands better in a cold inbox and protects sender reputation. bodyHtml is
// pre-styled plain by crm/emailService (links stay inline, not promoted to buttons).
function renderColdLayout({ bodyHtml, previewText, settings, data }) {
  const website = settings.website_url || 'https://meeticulous.com';
  const fromName = settings.from_name || 'Meeticulous';
  const unsubToken = data.unsubscribe_token || '';
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>${escHtml(fromName)}</title></head>
<body style="margin:0;padding:0;background:${C.bgSurface};font-family:${F.system};">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;">${escHtml(previewText)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bgSurface};">
    <tr><td align="left" style="padding:22px 20px;">
      <div style="max-width:560px;text-align:left;">
        ${bodyHtml}
        <div style="margin-top:22px;font-size:12px;line-height:1.6;color:${C.fg2};font-family:${F.system};">
          ${escHtml(fromName)} · ${escHtml(COMPANY)}, ${escHtml(ADDRESS)}<br>
          <a href="${esc(website)}/unsubscribe?u=${esc(unsubToken)}" style="color:${C.fg2};text-decoration:underline;">Unsubscribe</a>
        </div>
      </div>
    </td></tr>
  </table>
</body></html>`;
}

/**
 * Render a complete email HTML document.
 *
 * @param {object}  opts
 * @param {string}  [opts.audience]      'cold' → cold note; 'vendor' | 'customer' | 'all' → branded
 * @param {string}  opts.bodyHtml        resolved template body (no layout chrome)
 * @param {string}  [opts.previewText]   inbox preheader
 * @param {string}  [opts.ctaLabel]      button text (omitted if blank)
 * @param {string}  [opts.ctaUrl]        button URL
 * @param {string}  [opts.emailCategory] picks the header sign when `header` is not given
 * @param {string}  [opts.header]        'wordmark-left' | 'wordmark-center' | 'ee'
 * @param {string}  [opts.reason]        footer "why you got this" line (template email_reason)
 * @param {object}  opts.settings        email_settings row
 * @param {object}  [opts.data]          per-send data (unsubscribe_token, footer_ids)
 * @param {boolean} [opts.marketing]     lifecycle/marketing → unsubscribe link in the footer
 * @returns {string} full HTML document
 */
function renderLayout({
  audience = 'all', bodyHtml = '', previewText = '', ctaLabel = '', ctaUrl = '',
  emailCategory = '', header = '', reason = '', settings = {}, data = {}, marketing = false,
} = {}) {
  const args = { audience, bodyHtml, previewText, ctaLabel, ctaUrl, emailCategory, header, reason, settings: settings || {}, data: data || {}, marketing };
  if (audience === 'cold') return renderColdLayout(args);
  const marked = readDesign(bodyHtml);
  if (marked) return renderDesignShell(marked, args);
  return renderBranded(args);
}

module.exports = { renderLayout, pickHeader, COMPANY, ADDRESS };
