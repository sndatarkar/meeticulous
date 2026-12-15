/**
 * server/services/email/p0/layouts.js
 *
 * Two visually unmistakable email shells:
 *   1. System A — Brand / Lifecycle (renderLifecycleLayout)
 *      Maroon brand header band, generous editorial card (24px radius), full
 *      branded footer with signature ee thread bleed and conditional unsubscribe.
 *
 *   2. System B — Transactional (renderTransactionalLayout)
 *      Crisp product-interface card (16px radius, 1px hairline border), no
 *      coloured line on top, white header with wordmark left + status pill right,
 *      tight scannable spacing, and quiet minimal transactional footer.
 */
'use strict';

const { tokens } = require('./tokens');
const { esc, EmailHeader, EmailFooter } = require('./components');

const C = tokens.color;
const F = tokens.font.family;
const R = tokens.radius;

function renderDocument({
  title = 'Meeticulous',
  preheader = '',
  headerHtml,
  bodyHtml,
  footerHtml,
  cardRadius = R.card,
  cardBorder = '',
  bodyPadding = '34px 36px 36px',
}) {
  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<link href="${tokens.font.googleUrl}" rel="stylesheet">
<style>
  :root{color-scheme:light only;}
  body{margin:0;padding:0;-webkit-text-size-adjust:100%;font-family:${F};background:${C.background};color:${C.textPrimary};}
  a{color:${C.textBrand};}
  @media only screen and (max-width:620px){
    .mt-outer{padding:12px 8px!important;}
    .mt-px{padding-left:20px!important;padding-right:20px!important;}
    .mt-body-cell{padding:24px 20px 28px!important;}
    .mt-btn-wrap{width:100%!important;display:table!important;}
    .mt-btn{display:block!important;text-align:center!important;}
    .mt-btn-second{margin:12px 0 0!important;}
    .mt-h1{font-size:23px!important;line-height:1.22!important;}
    .mt-stack{display:block!important;width:100%!important;padding-right:0!important;padding-bottom:12px!important;text-align:left!important;}
  }
  @media only screen and (max-width:360px){
    .mt-pill{padding:5px 8px!important;font-size:11px!important;letter-spacing:0!important;text-transform:none!important;}
    .mt-logo{width:118px!important;height:19px!important;}
  }
</style>
</head>
<body class="mt-page" style="margin:0;padding:0;background:${C.background};font-family:${F};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.background};">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="mt-page" style="background:${C.background};">
  <tr>
    <td align="center" class="mt-outer mt-page" style="padding:24px 12px;">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="mt-card mt-line" style="max-width:600px;background:${C.surface};border-radius:${cardRadius};overflow:hidden;border-collapse:separate;${cardBorder}">
        ${headerHtml}
        <tr>
          <td class="mt-body-cell mt-card" style="background:${C.surface};padding:${bodyPadding};font-family:${F};font-size:15px;line-height:1.65;color:${C.textPrimary};">
            ${bodyHtml}
          </td>
        </tr>
        ${footerHtml}
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>`;
}

/**
 * SYSTEM A: Brand / Lifecycle Email Layout
 */
function renderLifecycleLayout({
  subject = 'Meeticulous',
  preheader = '',
  lifecycleStyle = 'ee',
  contextTag = '',
  contextIcon = '',
  bodyHtml = '',
  reason = '',
  unsubscribeUrl = '',
  preferencesUrl = '',
  assetBase,
} = {}) {
  return renderDocument({
    title: subject,
    preheader,
    cardRadius: R.card,
    cardBorder: '',
    bodyPadding: '34px 36px 36px',
    headerHtml: EmailHeader({
      variant: 'lifecycle',
      lifecycleStyle,
      contextTag,
      contextIcon,
      assetBase,
    }),
    bodyHtml,
    footerHtml: EmailFooter({
      variant: 'lifecycle',
      reason,
      unsubscribeUrl,
      preferencesUrl,
      assetBase,
    }),
  });
}

/**
 * SYSTEM B: Transactional Email Layout
 */
function renderTransactionalLayout({
  subject = 'Meeticulous',
  preheader = '',
  status = 'confirmed',
  statusLabel = '',
  bodyHtml = '',
  reason = '',
  assetBase,
} = {}) {
  return renderDocument({
    title: subject,
    preheader,
    cardRadius: R.md,
    cardBorder: `border:1px solid ${C.border};`,
    bodyPadding: '28px 36px 32px',
    headerHtml: EmailHeader({
      variant: 'transactional',
      status,
      statusLabel,
      assetBase,
    }),
    bodyHtml,
    footerHtml: EmailFooter({
      variant: 'transactional',
      reason,
      assetBase,
    }),
  });
}

module.exports = {
  renderLifecycleLayout,
  renderTransactionalLayout,
};
