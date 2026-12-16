/**
 * server/services/email/p0/components.js
 *
 * Reusable, composable, email-client-safe HTML component library for the
 * Meeticulous P0 Email System.
 *
 * Engineering guarantees:
 * - Zero raw hex colours (all values come from ./tokens.js -> emailTokens.generated.js)
 * - Strictly Poppins ONLY ('Poppins', sans-serif)
 * - Table-based layouts + inline critical CSS + Outlook VML buttons
 * - Dark-mode resilience via .mt-* utility classes
 * - Strict HTML escaping for all dynamic text and URLs (zero XSS / injection)
 * - Zero JavaScript, zero unsupported animations
 */
'use strict';

const { tokens, createAssetUrl } = require('./tokens');
const { renderMascotSvg, renderPillIcon } = require('./mascots');

const C = tokens.color;
const F = tokens.font.family;
const R = tokens.radius;

const esc = (value) =>
  String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const safeUrl = (url) => {
  const s = String(url == null ? '' : url).trim();
  if (!s) return '#';
  // {{placeholder}} or {{placeholder}}/path: our own template text, filled in (and escaped) at send time.
  if (/^\{\{[a-z0-9_]+\}\}(\/[\w\-./]*)?$/i.test(s)) return s;
  if (/^(https?:|mailto:|\/|#)/i.test(s)) return esc(s);
  return '#';
};

const table = (inner, style = '', attrs = '') =>
  `<table role="presentation" ${/width=/.test(attrs) ? '' : 'width="100%" '}cellpadding="0" cellspacing="0" border="0" ${attrs} style="border-collapse:separate;${style}">${inner}</table>`;

const block = (inner, top = 24) =>
  `<div style="margin:${top}px 0 0;">${inner}</div>`;

const swapImg = (lightSrc, darkSrc, w, h, alt, style = '') =>
  `<img src="${esc(lightSrc)}" width="${w}" height="${h}" alt="${esc(alt)}" class="mt-light" style="display:inline-block;border:0;width:${w}px;height:${h}px;${style}">` +
  `<!--[if !mso]><!--><img src="${esc(darkSrc)}" width="${w}" height="${h}" alt="${esc(alt)}" class="mt-dark" style="display:none;max-height:0;overflow:hidden;border:0;width:${w}px;height:${h}px;${style}"><!--<![endif]-->`;

// ── Status palette mapping (functional accents on existing brand tokens) ────
const STATUS_STYLES = {
  confirmed: {
    bg: C.successBg,
    fg: C.success,
    dot: C.success,
    icon: 'badge-check',
    defaultLabel: 'Confirmed',
  },
  paid: {
    bg: C.successBg,
    fg: C.success,
    dot: C.success,
    icon: 'credit-card',
    defaultLabel: 'Payment received',
  },
  pending: {
    bg: C.warningBg,
    fg: C.warningText,
    dot: C.warningText,
    icon: 'clock',
    defaultLabel: 'Action required',
  },
  reminder: {
    bg: C.warningBg,
    fg: C.warningText,
    dot: C.warningText,
    icon: 'clock',
    defaultLabel: 'Upcoming',
  },
  rescheduled: {
    bg: C.blush,
    fg: C.primary,
    dot: C.pink,
    icon: 'calendar-plus',
    defaultLabel: 'Rescheduled',
  },
  cancelled: {
    bg: C.errorBg,
    fg: C.error,
    dot: C.error,
    icon: 'alert-circle',
    defaultLabel: 'Cancelled',
  },
  failed: {
    bg: C.errorBg,
    fg: C.error,
    dot: C.error,
    icon: 'credit-card',
    defaultLabel: 'Payment failed',
  },
  verification: {
    bg: C.blush,
    fg: C.primary,
    dot: C.rose,
    icon: 'shield-check',
    defaultLabel: 'Verification required',
  },
  security: {
    bg: C.blush,
    fg: C.primary,
    dot: C.rose,
    icon: 'shield-check',
    defaultLabel: 'Security notice',
  },
  critical: {
    bg: C.errorBg,
    fg: C.error,
    dot: C.error,
    icon: 'alert-circle',
    defaultLabel: 'Delivery issue',
  },
};

function getStatusStyle(status = 'confirmed') {
  return STATUS_STYLES[status] || STATUS_STYLES.confirmed;
}

// ── 1. EmailHeader ──────────────────────────────────────────────────────────
/**
 * Brand header supporting both visual systems:
 * - variant 'lifecycle': Rich maroon brand band with official inverse wordmark
 *   (or signature ee thread bleed).
 * - variant 'transactional': Crisp white product-interface header, full-color wordmark
 *   left and status pill right. No coloured line on top (founder, 2026-12-15).
 */
function EmailHeader({
  variant = 'lifecycle',
  lifecycleStyle = 'wordmark', // 'wordmark' | 'ee'
  status = 'confirmed',
  statusLabel = '',
  contextTag = '',
  contextIcon = '',
  assetBase,
} = {}) {
  const assets = createAssetUrl(assetBase);

  if (variant === 'transactional') {
    const st = getStatusStyle(status);
    const pillText = statusLabel || st.defaultLabel;
    const pillIcon = renderPillIcon(st.icon, st.fg, 13);
    return `<tr><td class="mt-px mt-card mt-line" style="background:${C.surface};padding:22px 36px;border-bottom:1px solid ${C.border};">
  ${table(`<tr>
    <td valign="middle" align="left">
      ${swapImg(assets.ds('mt-wordmark-full-color'), assets.ds('mt-wordmark-inverse'), 132, 21, 'Meeticulous')}
    </td>
    <td valign="middle" align="right">
      <span class="mt-pill" style="display:inline-block;padding:6px 13px;border-radius:${R.pill};background:${st.bg};font-family:${F};font-size:12px;font-weight:600;line-height:1.2;color:${st.fg};white-space:nowrap;">${pillIcon}${esc(pillText)}</span>
    </td>
  </tr>`)}
</td></tr>`;
  }

  // System A: Brand / Lifecycle header
  if (lifecycleStyle === 'ee') {
    return `<tr><td bgcolor="${C.primary}" style="background:${C.primary};padding:26px 0 22px 36px;">
  ${table(`<tr>
    <td valign="middle" align="left" style="padding-right:12px;">
      <img src="${esc(assets.ds('mt-wordmark-inverse'))}" width="138" height="22" alt="Meeticulous" style="display:block;border:0;width:138px;height:22px;">
    </td>
    <td valign="middle" align="right" style="font-size:0;line-height:0;">
      <img src="${esc(assets.ds('mt-ee-thread-pink-right'))}" width="180" height="23" alt="" style="display:inline-block;border:0;width:180px;max-width:100%;height:auto;">
    </td>
  </tr>`)}
</td></tr>`;
  }

  const tagIcon = contextIcon ? renderPillIcon(contextIcon, C.textOnBrand, 12) : '';
  return `<tr><td bgcolor="${C.primary}" class="mt-px" style="background:${C.primary};padding:28px 36px;">
  ${table(`<tr>
    <td valign="middle" align="left">
      <img src="${esc(assets.ds('mt-wordmark-inverse'))}" width="144" height="23" alt="Meeticulous" class="mt-logo" style="display:block;border:0;width:144px;height:23px;">
    </td>
    ${contextTag ? `<td valign="middle" align="right"><span class="mt-pill" style="display:inline-block;padding:5px 12px;border-radius:${R.pill};background:${C.primaryDark};font-family:${F};font-size:11px;font-weight:600;letter-spacing:0.05em;text-transform:uppercase;color:${C.textOnBrand};white-space:nowrap;">${tagIcon}${esc(contextTag)}</span></td>` : ''}
  </tr>`)}
</td></tr>`;
}

// ── 2. EmailEyebrow ─────────────────────────────────────────────────────────
function EmailEyebrow({ label, sequence = '' } = {}) {
  if (!label) return '';
  return `<div style="margin:0 0 10px;">
  <span style="display:inline-block;font-family:${F};font-size:12px;font-weight:600;line-height:1.4;letter-spacing:0.08em;text-transform:uppercase;color:${C.textBrand};">${esc(label)}</span>${sequence ? `<span class="mt-fg2" style="display:inline-block;margin-left:8px;font-family:${F};font-size:12px;font-weight:500;line-height:1.4;color:${C.textMuted};">&middot;&nbsp;${esc(sequence)}</span>` : ''}
</div>`;
}

// ── 3. EmailHero ────────────────────────────────────────────────────────────
function EmailHero({ headline, subtext = '', variant = 'lifecycle' } = {}) {
  const isTx = variant === 'transactional';
  const titleSize = isTx ? '24px' : '28px';
  const titleColor = isTx ? C.textPrimary : C.textBrand;
  const titleClass = isTx ? 'mt-fg1 mt-h1' : 'mt-h mt-h1';
  return `<h1 class="${titleClass}" style="margin:0;font-family:${F};font-weight:700;font-size:${titleSize};line-height:1.2;letter-spacing:-0.02em;color:${titleColor};">${esc(headline)}</h1>${
    subtext
      ? `<p class="mt-fg2" style="margin:12px 0 0;font-family:${F};font-weight:400;font-size:15px;line-height:1.65;color:${C.textSecondary};">${esc(subtext)}</p>`
      : ''
  }`;
}

// ── 4. EmailIllustration ────────────────────────────────────────────────────
const LEGACY_MASCOT_MAP = {
  ankur: 'ankur-wave',
  pal: 'pal-happy',
  rupy: 'rupy-proud',
  tara: 'tara-starry',
};

/**
 * Contextual visual using official api.meeticulous.com Server Room SVG mascots
 * with custom poses, expressions, and duo/squad combos.
 */
function EmailIllustration({
  preset = '',
  name = 'ankur-wave',
  alt = 'Meeticulous mascot illustration',
  eyebrow = '',
  caption = '',
  top = 24,
} = {}) {
  const resolvedPreset = preset || LEGACY_MASCOT_MAP[name] || name;
  const visual = renderMascotSvg(resolvedPreset, alt);
  const isWide = resolvedPreset === 'squad-wave';

  if (isWide) {
    return block(
      table(`<tr><td class="mt-soft" align="center" style="background:${C.blush};border-radius:${R.slot};padding:20px 24px;text-align:center;">
        <div style="display:inline-block;margin-bottom:10px;">${visual}</div>
        ${eyebrow ? `<div style="font-family:${F};font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.textBrand};margin-bottom:4px;">${esc(eyebrow)}</div>` : ''}
        ${caption ? `<div class="mt-fg1" style="font-family:${F};font-size:14px;font-weight:500;line-height:1.55;color:${C.textPrimary};">${esc(caption)}</div>` : ''}
      </td></tr>`),
      top
    );
  }

  return block(
    table(`<tr><td class="mt-soft" style="background:${C.blush};border-radius:${R.slot};padding:20px 24px;">
      ${table(`<tr>
        <td class="mt-stack" width="148" valign="middle" align="center" style="width:148px;padding-right:16px;">${visual}</td>
        <td class="mt-stack" valign="middle" align="left">
          ${eyebrow ? `<div style="font-family:${F};font-size:11px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:${C.textBrand};margin-bottom:4px;">${esc(eyebrow)}</div>` : ''}
          ${caption ? `<div class="mt-fg1" style="font-family:${F};font-size:14px;font-weight:500;line-height:1.55;color:${C.textPrimary};">${esc(caption)}</div>` : ''}
        </td>
      </tr>`)}
    </td></tr>`),
    top
  );
}

// ── 5. EmailAction ──────────────────────────────────────────────────────────
/**
 * Bulletproof primary CTA (Outlook VML roundrect + HTML table button) plus
 * optional secondary CTA or text link.
 */
function EmailAction({
  label,
  url,
  secondaryLabel = '',
  secondaryUrl = '',
  hint = '',
  top = 24,
} = {}) {
  if (!label || !url) return '';
  const safePrimary = safeUrl(url);
  const w = Math.max(188, Math.round(String(label).length * 9.5 + 64));

  const primaryHtml = `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${safePrimary}" style="height:48px;v-text-anchor:middle;width:${w}px;" arcsize="50%" strokecolor="${C.primary}" strokeweight="2px" fillcolor="${C.primary}"><center style="color:${C.textOnBrand};font-family:Poppins,sans-serif;font-size:15px;font-weight:600;">${esc(label)}</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><table role="presentation" cellpadding="0" cellspacing="0" border="0" class="mt-btn-wrap" style="display:inline-table;border-collapse:separate;"><tr><td align="center" bgcolor="${C.primary}" style="border-radius:${R.pill};background:${C.primary};border:2px solid ${C.primary};">
  <a href="${safePrimary}" class="mt-btn" style="display:inline-block;padding:12px 28px;font-family:${F};font-size:15px;font-weight:600;line-height:20px;color:${C.textOnBrand};text-decoration:none;border-radius:${R.pill};">${esc(label)}</a>
</td></tr></table><!--<![endif]-->`;

  const secondaryHtml =
    secondaryLabel && secondaryUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="mt-btn-wrap mt-btn-second" style="display:inline-table;border-collapse:separate;margin:8px 0 0 8px;"><tr><td align="center" class="mt-card" style="border-radius:${R.pill};background:${C.surface};border:2px solid ${C.primary};">
  <a href="${safeUrl(secondaryUrl)}" class="mt-btn mt-link" style="display:inline-block;padding:12px 22px;font-family:${F};font-size:14px;font-weight:600;line-height:20px;color:${C.textBrand};text-decoration:none;border-radius:${R.pill};">${esc(secondaryLabel)}</a>
</td></tr></table>`
      : '';

  return block(
    `<div>${primaryHtml}${secondaryHtml}</div>${
      hint
        ? `<p class="mt-fg2" style="margin:10px 0 0;font-family:${F};font-size:12px;font-weight:400;line-height:1.5;color:${C.textMuted};">${esc(hint)}</p>`
        : ''
    }`,
    top
  );
}

// ── 6. EmailStatus ──────────────────────────────────────────────────────────
function EmailStatus({ status = 'confirmed', label = '', note = '', top = 16 } = {}) {
  const st = getStatusStyle(status);
  const text = label || st.defaultLabel;
  return block(
    table(`<tr><td style="background:${st.bg};border-radius:${R.md};padding:12px 16px;">
      <div style="font-family:${F};font-size:13px;font-weight:600;line-height:1.4;color:${st.fg};">&#9679;&nbsp;${esc(text)}</div>
      ${note ? `<div class="mt-fg1" style="margin-top:4px;font-family:${F};font-size:13px;font-weight:400;line-height:1.5;color:${C.textPrimary};">${esc(note)}</div>` : ''}
    </td></tr>`),
    top
  );
}

// ── 7. EmailBookingCard ─────────────────────────────────────────────────────
/**
 * Loop & Slot signature appointment card:
 * Left rounded slot date tile (maroon + pink booked dot for active, marigold for
 * reminder/pending, muted error surface for cancelled) + structured details.
 */
function EmailBookingCard({
  dayOfWeek = 'Thu',
  dayNumber = '18',
  monthLabel = 'Dec',
  serviceName,
  counterpartRole = 'Host',
  counterpartName,
  dateLabel,
  timeLabel,
  timezone = 'IST',
  duration = '',
  location = '',
  meetingUrl = '',
  bookingRef = '',
  live = false, // values are {{placeholders}}: rows for unknown details drop out at send time
  status = 'confirmed', // 'confirmed' | 'reminder' | 'rescheduled' | 'cancelled' | 'pending'
  top = 20,
} = {}) {
  const isCancelled = status === 'cancelled';
  const isPending = status === 'pending';

  const slotBg = isCancelled
    ? C.errorBg
    : isPending
    ? C.openBg
    : C.bookedBg;
  const slotFg = isCancelled
    ? C.error
    : isPending
    ? C.openFg
    : C.textOnBrand;
  const slotSub = isCancelled
    ? C.error
    : isPending
    ? C.openFg
    : C.textOnBrandSoft;
  const showBookedDot = !isCancelled && !isPending;

  const hasActiveMeetLink = Boolean(meetingUrl && !isCancelled);
  const joinLink = `<a href="${safeUrl(meetingUrl)}" class="mt-link" style="font-family:${F};font-size:13px;font-weight:700;color:${C.textBrand};text-decoration:underline;">Join It</a>`;
  const venueRows = live
    ? [
        hasActiveMeetLink ? { label: 'Google Meet', value: joinLink, rawHtml: true, open: '{{#meeting_url}}', close: '{{/meeting_url}}' } : null,
        isCancelled ? null : { label: 'Location', value: esc(location), open: '{{^meeting_url}}{{#venue}}', close: '{{/venue}}{{/meeting_url}}' },
      ]
    : [hasActiveMeetLink ? { label: location || 'Google Meet', value: joinLink, rawHtml: true } : location ? { label: 'Location', value: esc(location) } : null];
  const rows = [
    counterpartName ? { label: counterpartRole, value: esc(counterpartName) } : null,
    dateLabel ? { label: 'Date', value: esc(dateLabel) } : null,
    timeLabel
      ? {
          label: 'Time',
          value: esc(`${timeLabel}${timezone ? ` ${timezone}` : ''}${duration ? ` (${duration})` : ''}`),
        }
      : null,
    ...venueRows,
    bookingRef ? { label: 'Reference', value: esc(`#${bookingRef}`) } : null,
  ].filter(Boolean);

  const detailRowsHtml = rows
    .map(
      (row, idx) => `${row.open || ''}<tr>
        <td class="mt-fg2 mt-line" valign="top" style="padding:9px 12px 9px 0;${idx ? `border-top:1px solid ${C.border};` : ''}font-family:${F};font-size:13px;font-weight:400;line-height:1.45;color:${C.textSecondary};width:110px;">${esc(row.label)}</td>
        <td class="mt-fg1 mt-line" valign="top" align="right" style="padding:9px 0;${idx ? `border-top:1px solid ${C.border};` : ''}font-family:${F};font-size:13px;font-weight:600;line-height:1.45;color:${C.textPrimary};${isCancelled && !row.rawHtml ? 'text-decoration:line-through;' : ''}">${row.value}</td>
      </tr>${row.close || ''}`
    )
    .join('');

  const meetingLinkRow = '';

  return block(
    table(`<tr><td class="mt-soft mt-line" style="background:${C.background};border:1px solid ${C.border};border-radius:${R.slot};padding:20px;">
      ${table(`<tr>
        <td width="84" valign="top" align="center" bgcolor="${slotBg}" style="width:84px;background:${slotBg};border-radius:${R.md};padding:14px 8px;">
          <div style="font-family:${F};font-size:11px;font-weight:600;line-height:1.2;text-transform:uppercase;letter-spacing:0.06em;color:${slotSub};">${esc(dayOfWeek)}</div>
          <div style="font-family:${F};font-size:32px;font-weight:800;line-height:1.05;letter-spacing:-0.03em;color:${slotFg};padding:4px 0 2px;${isCancelled ? 'text-decoration:line-through;' : ''}">${esc(dayNumber)}</div>
          <div style="font-family:${F};font-size:11px;font-weight:600;line-height:1.2;text-transform:uppercase;letter-spacing:0.05em;color:${slotSub};">${esc(monthLabel)}</div>
          ${showBookedDot ? `<div style="margin:8px auto 0;width:9px;height:9px;border-radius:${R.pill};background:${C.bookedDot};font-size:0;line-height:0;">&nbsp;</div>` : ''}
        </td>
        <td valign="middle" style="padding-left:18px;">
          <div class="mt-fg1" style="font-family:${F};font-size:17px;font-weight:700;line-height:1.3;color:${C.textPrimary};${isCancelled ? 'text-decoration:line-through;' : ''}">${esc(serviceName)}</div>
          ${counterpartName ? `<div class="mt-fg2" style="margin-top:4px;font-family:${F};font-size:13px;font-weight:400;line-height:1.45;color:${C.textSecondary};">with ${esc(counterpartName)}</div>` : ''}
          ${timeLabel ? `<div style="margin-top:8px;font-family:${F};font-size:13px;font-weight:600;line-height:1.4;color:${isCancelled ? C.error : C.textBrand};">${esc(timeLabel)}${timezone ? ` ${esc(timezone)}` : ''}${duration ? ` &middot; ${esc(duration)}` : ''}</div>` : ''}
        </td>
      </tr>`)}
      <div style="margin-top:16px;">${table(detailRowsHtml + meetingLinkRow)}</div>
    </td></tr>`),
    top
  );
}

// ── 8. EmailFeatureSteps ────────────────────────────────────────────────────
/**
 * Numbered explanation / setup steps using Loop & Slot cells:
 * - done: maroon filled checkmark
 * - current: marigold open-slot tile (next step to complete)
 * - todo: blush numbered tile
 */
function EmailFeatureSteps({ title = '', steps = [], top = 24 } = {}) {
  if (!steps.length) return '';
  const rows = steps
    .map((s, idx) => {
      const state = s.state || 'todo';
      const bg =
        state === 'done'
          ? C.primary
          : state === 'current'
          ? C.openBg
          : C.blush;
      const fg =
        state === 'done'
          ? C.textOnBrand
          : state === 'current'
          ? C.openFg
          : C.textBrand;
      const badgeText = state === 'done' ? '&#10003;' : esc(s.number || idx + 1);
      return `<tr>
        <td width="42" valign="top" style="padding:0 0 14px;">
          <div style="width:34px;height:34px;border-radius:${R.input};background:${bg};text-align:center;font-family:${F};font-size:14px;font-weight:700;line-height:34px;color:${fg};">${badgeText}</div>
        </td>
        <td valign="top" style="padding:2px 0 14px 12px;">
          <div class="mt-fg1" style="font-family:${F};font-size:14px;font-weight:600;line-height:1.4;color:${C.textPrimary};${state === 'done' ? 'text-decoration:line-through;opacity:0.75;' : ''}">${esc(s.title)}</div>
          ${s.description ? `<div class="mt-fg2" style="margin-top:2px;font-family:${F};font-size:13px;font-weight:400;line-height:1.55;color:${C.textSecondary};">${esc(s.description)}</div>` : ''}
        </td>
      </tr>`;
    })
    .join('');

  return block(
    `${title ? `<div class="mt-fg1" style="margin-bottom:14px;font-family:${F};font-size:14px;font-weight:700;line-height:1.4;color:${C.textPrimary};">${esc(title)}</div>` : ''}${table(rows)}`,
    top
  );
}

// ── 9. EmailOTP ─────────────────────────────────────────────────────────────
/**
 * High-contrast, copyable text OTP block (never an image) with clear expiry
 * and security note.
 */
function EmailOTP({ code, expiresIn = '10 minutes', label = 'Your one-time verification code', top = 20 } = {}) {
  if (!code) return '';
  return block(
    table(`<tr><td align="center" class="mt-soft mt-line" style="background:${C.blush};border-radius:${R.slot};padding:24px 20px;text-align:center;">
      <div class="mt-fg2" style="font-family:${F};font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${C.textSecondary};margin-bottom:8px;">${esc(label)}</div>
      <div class="mt-h" style="font-family:${F};font-size:36px;font-weight:800;line-height:1.15;letter-spacing:0.28em;color:${C.textBrand};padding-left:0.28em;">${esc(code)}</div>
      <div style="margin-top:12px;">
        <span style="display:inline-block;padding:4px 12px;border-radius:${R.pill};background:${C.surface};font-family:${F};font-size:12px;font-weight:600;color:${C.textPrimary};">Expires in ${esc(expiresIn)}</span>
      </div>
    </td></tr>`),
    top
  );
}

// ── 10. EmailRescheduleDiff ─────────────────────────────────────────────────
/**
 * Unmistakable visual comparison between the previous slot (struck through)
 * and the updated slot (maroon + pink booked dot).
 */
function EmailRescheduleDiff({ previousTime, newTime, top = 20 } = {}) {
  return block(
    table(`<tr><td class="mt-soft mt-line" style="background:${C.background};border:1px solid ${C.border};border-radius:${R.md};padding:16px 20px;">
      ${table(`<tr>
        <td width="24" valign="top" align="center" style="padding-top:3px;">
          <div style="width:14px;height:14px;border-radius:${R.pill};border:2px solid ${C.borderStrong};background:${C.surface};box-sizing:border-box;">&nbsp;</div>
          <div style="width:2px;height:28px;margin:4px auto;background:${C.slotLine};font-size:0;line-height:0;">&nbsp;</div>
        </td>
        <td valign="top" style="padding:0 0 12px 10px;">
          <div class="mt-fg2" style="font-family:${F};font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${C.textMuted};">Previous time</div>
          <div class="mt-fg2" style="margin-top:2px;font-family:${F};font-size:14px;font-weight:400;line-height:1.45;color:${C.textSecondary};text-decoration:line-through;">${esc(previousTime)}</div>
        </td>
      </tr>
      <tr>
        <td width="24" valign="top" align="center" style="padding-top:3px;">
          <div style="width:14px;height:14px;border-radius:${R.pill};background:${C.primary};box-sizing:border-box;padding-top:4px;"><div style="width:6px;height:6px;margin:0 auto;border-radius:${R.pill};background:${C.bookedDot};font-size:0;line-height:0;">&nbsp;</div></div>
        </td>
        <td valign="top" style="padding:0 0 0 10px;">
          <div style="font-family:${F};font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${C.textBrand};">New time</div>
          <div class="mt-fg1" style="margin-top:2px;font-family:${F};font-size:15px;font-weight:700;line-height:1.45;color:${C.textPrimary};">${esc(newTime)}</div>
        </td>
      </tr>`)}
    </td></tr>`),
    top
  );
}

// ── 11. EmailPaymentSummary ─────────────────────────────────────────────────
function EmailPaymentSummary({
  amount,
  currency = 'INR',
  status = 'paid',
  statusLabel = 'Paid',
  rows = [],
  top = 20,
} = {}) {
  const st = getStatusStyle(status);
  const lineRows = (rows || [])
    .filter(Boolean)
    .map(
      ([k, v], i) => `<tr>
        <td class="mt-fg2 mt-line" valign="top" style="padding:10px 12px 10px 0;${i ? `border-top:1px solid ${C.border};` : ''}font-family:${F};font-size:13px;font-weight:400;line-height:1.45;color:${C.textSecondary};">${esc(k)}</td>
        <td class="mt-fg1 mt-line" valign="top" align="right" style="padding:10px 0;${i ? `border-top:1px solid ${C.border};` : ''}font-family:${F};font-size:13px;font-weight:600;line-height:1.45;color:${C.textPrimary};">${esc(v)}</td>
      </tr>`
    )
    .join('');

  return block(
    table(`<tr><td class="mt-soft mt-line" style="background:${C.background};border:1px solid ${C.border};border-radius:${R.slot};padding:20px 22px;">
      ${table(`<tr>
        <td valign="middle">
          <div class="mt-fg2" style="font-family:${F};font-size:12px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:${C.textSecondary};">Amount (${esc(currency)})</div>
          <div class="mt-h" style="margin-top:4px;font-family:${F};font-size:28px;font-weight:800;line-height:1.1;letter-spacing:-0.02em;color:${status === 'failed' ? C.error : C.textPrimary};">${esc(amount)}</div>
        </td>
        <td valign="middle" align="right">
          <span style="display:inline-block;padding:5px 12px;border-radius:${R.pill};background:${st.bg};font-family:${F};font-size:12px;font-weight:600;color:${st.fg};">${esc(statusLabel)}</span>
        </td>
      </tr>`)}
      ${lineRows ? `<div style="margin-top:14px;border-top:2px solid ${C.borderInk};padding-top:6px;">${table(lineRows)}</div>` : ''}
    </td></tr>`),
    top
  );
}

// ── 12. EmailNotice & EmailFallbackLink ─────────────────────────────────────
function EmailNotice({ title = '', body, tone = 'neutral', top = 20 } = {}) {
  const bg =
    tone === 'error'
      ? C.errorBg
      : tone === 'warning'
      ? C.warningBg
      : tone === 'success'
      ? C.successBg
      : C.sunken;
  const titleCol =
    tone === 'error'
      ? C.error
      : tone === 'warning'
      ? C.warningText
      : tone === 'success'
      ? C.success
      : C.textPrimary;

  return block(
    table(`<tr><td class="${tone === 'neutral' ? 'mt-soft' : ''}" style="background:${bg};border-radius:${R.md};padding:14px 18px;">
      ${title ? `<div style="font-family:${F};font-size:13px;font-weight:700;line-height:1.45;color:${titleCol};margin-bottom:3px;">${esc(title)}</div>` : ''}
      <div class="${tone === 'neutral' ? 'mt-fg2' : ''}" style="font-family:${F};font-size:13px;font-weight:400;line-height:1.6;color:${tone === 'neutral' ? C.textSecondary : C.textPrimary};">${esc(body)}</div>
    </td></tr>`),
    top
  );
}

function EmailParagraph(text, { muted = false, size = 15, top = 16 } = {}) {
  return `<p class="${muted ? 'mt-fg2' : 'mt-fg1'}" style="margin:${top}px 0 0;font-family:${F};font-size:${size}px;font-weight:400;line-height:1.65;color:${muted ? C.textSecondary : C.textPrimary};">${esc(text)}</p>`;
}

function EmailFallbackLink({ label = 'Button not working? Paste this link into your browser:', url, top = 16 } = {}) {
  if (!url) return '';
  return block(
    `<div class="mt-fg2" style="font-family:${F};font-size:12px;font-weight:400;line-height:1.55;color:${C.textMuted};">${esc(label)}<br><a href="${safeUrl(url)}" class="mt-link" style="color:${C.textBrand};word-break:break-all;text-decoration:underline;">${esc(url)}</a></div>`,
    top
  );
}

// ── 12b. EmailMetricRow ─────────────────────────────────────────────────────
/**
 * 2-3 honest metric tiles (weekly summary, milestones, course progress).
 * Always uses high-contrast maroon (#960D32) figures on cream (#FBF5F3) with
 * warm-ink labels — WCAG 2.2 AA verified (>= 6.6:1).
 */
function EmailMetricRow({ items = [], top = 20 } = {}) {
  const list = (items || []).filter(Boolean);
  if (!list.length) return '';
  const widthPct = `${Math.floor(100 / list.length)}%`;
  const cells = list
    .map(
      (it) => `<td class="mt-stack" width="${widthPct}" valign="top" style="padding:0 5px 10px;">
        ${table(`<tr><td class="mt-soft mt-line" align="left" style="background:${C.background};border:1px solid ${C.border};border-radius:${R.md};padding:14px 16px;">
          <div class="mt-fg2" style="font-family:${F};font-size:12px;font-weight:500;line-height:1.35;color:${C.textSecondary};">${esc(it.label)}</div>
          <div class="mt-h" style="margin-top:4px;font-family:${F};font-size:24px;font-weight:800;line-height:1.15;letter-spacing:-0.02em;color:${C.textBrand};">${esc(it.value)}</div>
          ${it.sub ? `<div class="mt-fg2" style="margin-top:3px;font-family:${F};font-size:11px;font-weight:400;line-height:1.4;color:${C.textMuted};">${esc(it.sub)}</div>` : ''}
        </td></tr>`)}
      </td>`
    )
    .join('');

  return `<div style="margin:${top}px -5px 0;">${table(`<tr>${cells}</tr>`)}</div>`;
}

// ── 12c. EmailDetails ───────────────────────────────────────────────────────
/** Label / value rows on the card ground, for mail that has facts but no booking. */
function EmailDetails(rows = [], { top = 20 } = {}) {
  const html = rows
    .map(([k, v], i) => `<tr>
        <td class="mt-fg2 mt-line" valign="top" style="padding:9px 12px 9px 0;${i ? `border-top:1px solid ${C.border};` : ''}font-family:${F};font-size:13px;font-weight:400;line-height:1.45;color:${C.textSecondary};width:110px;">${esc(k)}</td>
        <td class="mt-fg1 mt-line" valign="top" align="right" style="padding:9px 0;${i ? `border-top:1px solid ${C.border};` : ''}font-family:${F};font-size:13px;font-weight:600;line-height:1.45;color:${C.textPrimary};word-break:break-word;">${esc(v)}</td>
      </tr>`)
    .join('');
  return block(table(`<tr><td class="mt-soft mt-line" style="background:${C.background};border:1px solid ${C.border};border-radius:${R.slot};padding:12px 20px;">${table(html)}</td></tr>`), top);
}

// ── 13. EmailHelp ───────────────────────────────────────────────────────────
function EmailHelp({
  text = 'Questions or stuck somewhere? Just hit reply — a real person reads every email.',
  supportEmail = tokens.legal.supportEmail,
  top = 28,
} = {}) {
  return block(
    table(`<tr><td class="mt-line" style="border-top:1px solid ${C.border};padding-top:20px;">
      <p class="mt-fg2" style="margin:0;font-family:${F};font-size:13px;font-weight:400;line-height:1.6;color:${C.textSecondary};">${esc(text)} You can also reach us at <a href="mailto:${esc(supportEmail)}" class="mt-link" style="color:${C.textBrand};font-weight:600;text-decoration:none;">${esc(supportEmail)}</a>.</p>
    </td></tr>`),
    top
  );
}

// ── 14. EmailFooter ─────────────────────────────────────────────────────────
/**
 * - variant 'lifecycle': Full branded footer (wordmark, legal info, reason,
 *   preferences/unsubscribe when applicable, and signature ee thread bleed).
 * - variant 'transactional': Minimal, quiet product-interface footer (legal
 *   floor + support link, zero promotional clutter, no unsubscribe).
 */
function EmailFooter({
  variant = 'lifecycle',
  reason = '',
  unsubscribeUrl = '',
  preferencesUrl = '',
  supportEmail = tokens.legal.supportEmail,
  websiteUrl = tokens.legal.websiteUrl,
  assetBase,
} = {}) {
  const assets = createAssetUrl(assetBase);
  const { brandName, company, address } = tokens.legal;

  if (variant === 'transactional') {
    return `<tr><td bgcolor="${C.sunken}" class="mt-soft mt-px" style="background:${C.sunken};padding:22px 36px;border-top:1px solid ${C.border};">
  <p class="mt-fg2" style="margin:0 0 6px;font-family:${F};font-size:12px;font-weight:400;line-height:1.6;color:${C.textSecondary};">Need help? Reply to this email or write to <a href="mailto:${esc(supportEmail)}" class="mt-link" style="color:${C.textBrand};font-weight:600;text-decoration:none;">${esc(supportEmail)}</a>.</p>
  ${reason ? `<p class="mt-fg2" style="margin:0 0 6px;font-family:${F};font-size:11px;font-weight:400;line-height:1.6;color:${C.textMuted};">${esc(reason)}</p>` : ''}
  <p class="mt-fg2" style="margin:0;font-family:${F};font-size:11px;font-weight:400;line-height:1.6;color:${C.textMuted};">${esc(brandName)} &middot; ${esc(company)}, ${esc(address)}.</p>
</td></tr>`;
  }

  // System A: Brand / Lifecycle footer
  const links = [
    ['Help', `${websiteUrl}/help`],
    ['Privacy', `${websiteUrl}/privacy`],
    ['Terms', `${websiteUrl}/terms`],
    preferencesUrl ? ['Email preferences', preferencesUrl] : null,
    unsubscribeUrl ? ['Unsubscribe', unsubscribeUrl] : null,
  ].filter(Boolean);

  return `<tr><td bgcolor="${C.sunken}" align="center" class="mt-soft" style="background:${C.sunken};padding:28px 0 0;text-align:center;">
  <div class="mt-px" style="padding:0 36px;">
    <div style="margin:0 0 12px;line-height:0;">
      ${swapImg(assets.ds('mt-wordmark-full-color'), assets.ds('mt-wordmark-inverse'), 120, 19, 'Meeticulous')}
    </div>
    ${reason ? `<p class="mt-fg2" style="margin:0 0 8px;font-family:${F};font-size:12px;font-weight:400;line-height:1.6;color:${C.textSecondary};">${esc(reason)}</p>` : ''}
    <p class="mt-fg2" style="margin:0;font-family:${F};font-size:12px;font-weight:400;line-height:1.6;color:${C.textMuted};">${esc(brandName)} is run by ${esc(company)}, ${esc(address)}.</p>
    <p style="margin:14px 0 0;font-family:${F};font-size:12px;font-weight:600;line-height:1.6;">
      ${links
        .map(([label, href]) => `<a href="${safeUrl(href)}" class="mt-link" style="color:${C.textBrand};text-decoration:none;">${esc(label)}</a>`)
        .join(` <span class="mt-fg2" style="color:${C.textMuted};">&middot;</span> `)}
    </p>
  </div>
  <div style="margin:20px 0 0;line-height:0;font-size:0;">
    <img src="${esc(assets.ds('mt-ee-thread-rose-bleed'))}" width="600" height="76" alt="" style="display:block;border:0;width:100%;max-width:600px;height:auto;">
  </div>
</td></tr>`;
}

module.exports = {
  esc,
  safeUrl,
  getStatusStyle,
  EmailHeader,
  EmailEyebrow,
  EmailHero,
  EmailIllustration,
  EmailAction,
  EmailStatus,
  EmailBookingCard,
  EmailFeatureSteps,
  EmailOTP,
  EmailRescheduleDiff,
  EmailPaymentSummary,
  EmailNotice,
  EmailParagraph,
  EmailFallbackLink,
  EmailMetricRow,
  EmailDetails,
  EmailHelp,
  EmailFooter,
};
