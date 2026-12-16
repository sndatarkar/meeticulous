/**
 * server/services/email/community/components.js
 *
 * SYSTEM C: Authentic Meeticulous Community & Membership Email Components.
 * Built directly from the real product UI:
 * - CommunityLayout.jsx: Wordmark + rotating blush Circle/Gang/Crew/Table/Room tag
 * - AuthorChip.jsx + IdentityBadge.jsx: Single-line identity row + role-colored scalloped seal
 * - ItemCard.jsx: Real .mt-card--feed, pinned .mt-card--blush, space chips, .mt-actionrow bar
 * - CommentList.jsx: Indented live reply thread + 3px green .mt-comment--accepted box
 * - CommunityTopics.jsx: Official .mt-topic--1..8 multicoloured topic pills
 * - designs/member-pass-cards/: Tactile Stamp Club Member Pass (dark ink face + perforated maroon stamp strip)
 */
'use strict';

const { tokens, createAssetUrl } = require('../p0/tokens');
const { esc, safeUrl } = require('../p0/components');
const { renderPillIcon } = require('../p0/mascots');

const C = tokens.color;
const F = tokens.font.family;
const R = tokens.radius;

const table = (inner, style = '', attrs = '') =>
  `<table role="presentation" ${/width=/.test(attrs) ? '' : 'width="100%" '}cellpadding="0" cellspacing="0" border="0" ${attrs} style="border-collapse:separate;${style}">${inner}</table>`;

const block = (inner, top = 20) => `<div style="margin:${top}px 0 0;">${inner}</div>`;

// ── Role-colored scalloped check seal (exact match to IdentityBadge.jsx) ────
function scallopedSeal(role = 'host', size = 15) {
  const fill =
    role === 'staff' || role === 'host_guest'
      ? C.primary
      : role === 'host'
      ? C.rose
      : C.textSecondary;
  return `<svg aria-hidden="true" data-em="seal-${fill.slice(1).toLowerCase()}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="display:inline-block;vertical-align:middle;margin-left:4px;"><path fill="${fill}" d="M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 0 1-1.043 3.296 3.745 3.745 0 0 1-3.296 1.043A3.745 3.745 0 0 1 12 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 0 1-3.296-1.043 3.745 3.745 0 0 1-1.043-3.296A3.745 3.745 0 0 1 3 12c0-1.268.63-3.068 1.593-3.068a3.745 3.745 0 0 1 1.043-3.296 3.746 3.746 0 0 1 3.296-1.043A3.746 3.746 0 0 1 12 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 0 1 3.296 1.043 3.746 3.746 0 0 1 1.043 3.296A3.745 3.745 0 0 1 21 12Z"/><path d="M8.5 12.5l2.25 2.25L15.5 10" stroke="${C.surface}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// ── Inline Lucide micro-icons for real feed chrome ──────────────────────────
const MINI_ICONS = {
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  comment: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
  pin: '<line x1="12" x2="12" y1="17" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  check: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  spark: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/>',
  crown: '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
};

function miniIcon(name, color = C.textSecondary, size = 14) {
  const path = MINI_ICONS[name] || MINI_ICONS.comment;
  return `<svg aria-hidden="true" data-em="mini-${MINI_ICONS[name] ? name : 'comment'}-${color.slice(1).toLowerCase()}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;margin-right:4px;">${path}</svg>`;
}

// ── 1. CommunityHeader (matches CommunityLayout.jsx wordmark + Circle/Gang pill) ─
function CommunityHeader({
  wordmarkTag = 'Circle', // Gang | Circle | Crew | Table | Room
  rightPill = '',
  rightIcon = 'users',
  rightTone = 'blush', // 'blush' | 'success' | 'warning'
  assetBase,
} = {}) {
  const assets = createAssetUrl(assetBase);
  const pillBg =
    rightTone === 'success'
      ? C.successBg
      : rightTone === 'warning'
      ? C.warningBg
      : C.blush;
  const pillFg =
    rightTone === 'success'
      ? C.success
      : rightTone === 'warning'
      ? C.warningText
      : C.primary;

  return `<tr><td class="mt-px" style="background:${C.surface};padding:18px 28px;border-bottom:1px solid ${C.border};">
  ${table(`<tr>
    <td valign="middle" align="left">
      <img src="${esc(assets.ds('mt-wordmark-full-color'))}" width="118" height="19" alt="Meeticulous" style="display:inline-block;vertical-align:middle;border:0;width:118px;height:19px;">
      <span style="display:inline-block;vertical-align:middle;margin-left:8px;padding:3px 10px;border-radius:${R.pill};background:${C.blush};font-family:${F};font-size:11px;font-weight:700;line-height:1.2;color:${C.primary};">${esc(wordmarkTag)}</span>
    </td>
    ${
      rightPill
        ? `<td valign="middle" align="right"><span style="display:inline-block;padding:5px 12px;border-radius:${R.pill};background:${pillBg};font-family:${F};font-size:11px;font-weight:600;line-height:1.2;color:${pillFg};white-space:nowrap;">${renderPillIcon(rightIcon, pillFg, 12)}${esc(rightPill)}</span></td>`
        : ''
    }
  </tr>`)}
</td></tr>`;
}

// ── 2. CommunityAvatar & Single-Line AuthorRow (AuthorChip.jsx + IdentityBadge.jsx) ─
function CommunityAvatar(initials = 'AR', { size = 38, tone = 'blush' } = {}) {
  const bg =
    tone === 'maroon'
      ? C.primary
      : tone === 'ink'
      ? C.inverse
      : tone === 'neutral'
      ? C.border
      : C.blush;
  const fg =
    tone === 'maroon'
      ? C.textOnBrand
      : tone === 'ink'
      ? C.pink
      : tone === 'neutral'
      ? C.textPrimary
      : C.primary;
  return `<div style="width:${size}px;height:${size}px;border-radius:${R.pill};background:${bg};text-align:center;font-family:${F};font-size:${Math.round(size * 0.36)}px;font-weight:700;line-height:${size}px;color:${fg};">${esc(initials)}</div>`;
}

function AuthorRow({ initials = 'AR', name, handle = '', role = 'host', time = '', avatarTone = 'blush', size = 36 } = {}) {
  return table(`<tr>
    <td width="${size + 8}" valign="middle">${CommunityAvatar(initials, { size, tone: avatarTone })}</td>
    <td valign="middle">
      <div style="font-family:${F};line-height:1;color:${C.textPrimary};">
        <span style="display:inline-block;vertical-align:middle;font-size:14px;font-weight:700;line-height:1.2;color:${C.textPrimary};">${esc(name)}</span>${scallopedSeal(role, 15)}${handle ? `<span style="display:inline-block;vertical-align:middle;font-size:12px;font-weight:500;line-height:1.2;color:${C.textSecondary};margin-left:6px;padding-bottom:1px;">@${esc(handle.replace(/^@/, ''))}</span>` : ''}${time ? `<span style="display:inline-block;vertical-align:middle;font-size:12px;font-weight:400;line-height:1.2;color:${C.textSecondary};padding-bottom:1px;">&nbsp;&middot;&nbsp;${esc(time)}</span>` : ''}
      </div>
    </td>
  </tr>`);
}

// ── 3b. ActionBar (Real ItemCard.jsx .mt-actionrow: Like · Comment · Share · Bookmark) ─
function ActionBar({ likes = '', replies = '', url = '#', top = 14 } = {}) {
  const safe = safeUrl(url);
  const cell = (ic, label, accent = false) =>
    `<td align="center" width="25%" style="padding:6px 4px;font-family:${F};font-size:12px;font-weight:600;white-space:nowrap;">
      <a href="${safe}" style="color:${accent ? C.primary : C.textSecondary};text-decoration:none;">${miniIcon(ic, accent ? C.primary : C.textSecondary, 14)}${esc(label)}</a>
    </td>`;

  return `<div style="margin-top:${top}px;padding-top:8px;border-top:1px solid ${C.border};">
    ${table(`<tr>
      ${cell('heart', likes ? String(likes) : 'Like', Boolean(likes))}
      ${cell('comment', replies ? String(replies) : 'Comment')}
      ${cell('share', 'Share')}
      ${cell('bookmark', 'Save')}
    </tr>`)}
  </div>`;
}

// ── 3c. CommunityHeroBand (Mini Landing Page full-bleed maroon hero!) ───────
function CommunityHeroBand({
  eyebrow = '',
  headline,
  accentLine = '',
  subtext = '',
  ctaLabel = '',
  ctaUrl = '#',
  mascotSvg = '',
  top = 0,
} = {}) {
  const safe = safeUrl(ctaUrl);
  return block(
    table(`<tr><td bgcolor="${C.primary}" style="background:${C.primary};border-radius:20px;padding:28px 26px;color:${C.textOnBrand};">
      ${table(`<tr>
        <td class="mt-stack" valign="middle" align="left">
          ${eyebrow ? `<div style="font-family:${F};font-size:11px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:${C.pink};margin-bottom:8px;">${esc(eyebrow)}</div>` : ''}
          <div style="font-family:${F};font-size:26px;font-weight:800;line-height:1.15;letter-spacing:-0.025em;color:${C.textOnBrand};">${esc(headline)}${accentLine ? `<br><span style="color:${C.pink};">${esc(accentLine)}</span>` : ''}</div>
          ${subtext ? `<p style="margin:10px 0 0;font-family:${F};font-size:14px;font-weight:400;line-height:1.6;color:${C.blush};">${esc(subtext)}</p>` : ''}
          ${
            ctaLabel
              ? `<div style="margin-top:18px;">
                  <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;border-collapse:separate;"><tr><td align="center" bgcolor="${C.background}" style="border-radius:${R.pill};background:${C.background};">
                    <a href="${safe}" style="display:inline-block;padding:10px 22px;font-family:${F};font-size:13.5px;font-weight:700;line-height:18px;color:${C.primary};text-decoration:none;border-radius:${R.pill};">${esc(ctaLabel)} &rarr;</a>
                  </td></tr></table>
                </div>`
              : ''
          }
        </td>
        ${mascotSvg ? `<td class="mt-stack" width="146" valign="middle" align="center" style="width:146px;padding-left:14px;">${mascotSvg}</td>` : ''}
      </tr>`)}
    </td></tr>`),
    top
  );
}

// ── 3d. CommunityComposerPreview (Real CommunityFeed.jsx composer box!) ─────
function CommunityComposerPreview({ initials = 'AR', newPostUrl = '#', top = 18 } = {}) {
  const pill = (label, kind) =>
    `<a href="${safeUrl(`${newPostUrl}?kind=${kind}`)}" style="display:inline-block;margin:6px 6px 0 0;padding:6px 12px;border-radius:${R.pill};background:${C.background};border:1px solid ${C.border};font-family:${F};font-size:12px;font-weight:600;color:${C.textPrimary};text-decoration:none;">${esc(label)}</a>`;

  return block(
    table(`<tr><td style="background:${C.surface};border:1.5px solid ${C.border};border-radius:18px;padding:16px 18px;">
      <div style="font-family:${F};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${C.primary};margin-bottom:10px;">Live composer · Pick how you want to post</div>
      ${table(`<tr>
        <td width="42" valign="middle">${CommunityAvatar(initials, { size: 36, tone: 'blush' })}</td>
        <td valign="middle">
          <a href="${safeUrl(newPostUrl)}" style="display:block;padding:9px 14px;border-radius:${R.pill};background:${C.background};border:1px solid ${C.border};font-family:${F};font-size:13px;color:${C.textSecondary};text-decoration:none;">Share something with the community...</a>
        </td>
      </tr>`)}
      <div style="margin-top:8px;padding-left:42px;">
        ${pill('Photo', 'photo')}${pill('Ask a question', 'question')}${pill('Start a thread', 'thread')}
      </div>
    </td></tr>`),
    top
  );
}

// ── 3e. CommunityDarkCtaBand (Mini Landing Page closing conversion band!) ───
function CommunityDarkCtaBand({ headline, subtext, ctaLabel, ctaUrl, top = 22 } = {}) {
  const safe = safeUrl(ctaUrl);
  return block(
    table(`<tr><td bgcolor="${C.inverse}" align="center" style="background:${C.inverse};border-radius:20px;padding:26px 24px;text-align:center;">
      <div style="display:inline-block;width:32px;height:32px;border-radius:${R.pill};background:${C.pink};text-align:center;font-family:${F};font-size:13px;font-weight:800;line-height:32px;color:${C.inverse};margin-bottom:10px;">ee</div>
      <div style="font-family:${F};font-size:20px;font-weight:800;line-height:1.25;color:${C.surface};">${esc(headline)}</div>
      ${subtext ? `<p style="margin:8px 0 0;font-family:${F};font-size:13.5px;font-weight:400;line-height:1.6;color:${C.blush};">${esc(subtext)}</p>` : ''}
      <div style="margin-top:18px;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;border-collapse:separate;"><tr><td align="center" bgcolor="${C.pink}" style="border-radius:${R.pill};background:${C.pink};">
          <a href="${safe}" style="display:inline-block;padding:11px 26px;font-family:${F};font-size:14px;font-weight:700;line-height:18px;color:${C.inverse};text-decoration:none;border-radius:${R.pill};">${esc(ctaLabel)} &rarr;</a>
        </td></tr></table>
      </div>
    </td></tr>`),
    top
  );
}

// ── 3. CommunityFeedCard (Exact match to ItemCard.jsx .mt-card--feed + .mt-actionrow) ─
function CommunityFeedCard({
  pinnedLabel = '',
  spaceName = '',
  title = '',
  body = '',
  authorName,
  authorInitials = 'AR',
  authorHandle = '',
  authorRole = 'host',
  timeAgo = '2h ago',
  likes = '',
  replies = '',
  lockedTier = '',
  url = '#',
  top = 18,
} = {}) {
  const isPinned = Boolean(pinnedLabel);
  const bg = isPinned ? C.blush : C.surface;

  return block(
    table(`<tr><td style="background:${bg};border:1px solid ${C.border};border-radius:18px;padding:18px 20px;">
      ${pinnedLabel ? `<div style="margin-bottom:10px;font-family:${F};font-size:12px;font-weight:600;color:${C.primary};">${miniIcon('pin', C.primary, 13)}${esc(pinnedLabel)}</div>` : ''}
      ${AuthorRow({ initials: authorInitials, name: authorName, handle: authorHandle, role: authorRole, time: timeAgo, avatarTone: isPinned ? 'maroon' : 'blush' })}
      ${
        spaceName || lockedTier
          ? `<div style="margin-top:10px;">
              ${spaceName ? `<span style="display:inline-block;padding:3px 11px;border-radius:${R.pill};background:${C.surface};border:1px solid ${C.border};font-family:${F};font-size:11.5px;font-weight:600;color:${C.textSecondary};">${esc(spaceName)}</span>` : ''}
              ${lockedTier ? `<span style="display:inline-block;margin-left:6px;padding:3px 11px;border-radius:${R.pill};background:${C.blush};font-family:${F};font-size:11.5px;font-weight:700;color:${C.primary};">${miniIcon('lock', C.primary, 12)}${esc(lockedTier)}</span>` : ''}
            </div>`
          : ''
      }
      ${title ? `<div style="margin-top:10px;"><a href="${safeUrl(url)}" style="font-family:${F};font-size:17px;font-weight:800;line-height:1.25;letter-spacing:-0.015em;color:${C.primary};text-decoration:none;">${esc(title)}</a></div>` : ''}
      ${body ? `<p style="margin:8px 0 0;font-family:${F};font-size:14px;font-weight:400;line-height:1.6;color:${C.textPrimary};">${esc(body)}</p>` : ''}
      ${ActionBar({ likes, replies, url, top: 14 })}
    </td></tr>`),
    top
  );
}

// ── 4. CommunityReplyThread (Clean reply card + Like/Comment/Share/Save bar — NO left line!) ─
function CommunityReplyThread({
  parentTitle,
  spaceName,
  replyAuthor,
  replyInitials = 'RS',
  replyHandle = 'riya',
  replyRole = 'host',
  replyTime = 'Just now',
  replyBody,
  highlightHandle = '',
  likes = '',
  replies = '',
  url = '#',
  top = 18,
} = {}) {
  let renderedBody = esc(replyBody);
  if (highlightHandle) {
    const safeH = esc(highlightHandle);
    renderedBody = renderedBody.replace(
      safeH,
      `<strong style="color:${C.primary};background:${C.blush};padding:1px 6px;border-radius:6px;">${safeH}</strong>`
    );
  }

  return block(
    table(`<tr><td style="background:${C.background};border:1px solid ${C.border};border-radius:18px;padding:18px 20px;">
      <div style="font-family:${F};font-size:11.5px;font-weight:600;color:${C.textSecondary};margin-bottom:4px;">${esc(spaceName)} &middot; Thread</div>
      <div style="font-family:${F};font-size:15px;font-weight:700;line-height:1.35;color:${C.primary};margin-bottom:14px;">${esc(parentTitle)}</div>
      ${table(`<tr><td style="background:${C.surface};border:1px solid ${C.border};border-radius:14px;padding:16px 18px;">
        ${AuthorRow({ initials: replyInitials, name: replyAuthor, handle: replyHandle, role: replyRole, time: replyTime, avatarTone: 'maroon', size: 34 })}
        <div style="margin-top:10px;font-family:${F};font-size:14px;font-weight:400;line-height:1.65;color:${C.textPrimary};">${renderedBody}</div>
        ${ActionBar({ likes, replies, url, top: 12 })}
      </td></tr>`)}
    </td></tr>`),
    top
  );
}

// ── 5. CommunityAcceptedAnswer (Exact match to .mt-comment--accepted: 3px green border!) ─
function CommunityAcceptedAnswer({
  threadTitle,
  spaceName,
  authorName,
  authorInitials = 'AR',
  authorHandle = 'aastha',
  excerpt,
  top = 18,
} = {}) {
  return block(
    table(`<tr><td style="background:${C.surface};border:3px solid ${C.success};border-radius:18px;padding:18px 20px;">
      <div style="margin-bottom:10px;">
        <span style="display:inline-block;padding:4px 11px;border-radius:${R.pill};background:${C.successBg};font-family:${F};font-size:11.5px;font-weight:700;color:${C.success};">${miniIcon('check', C.success, 13)}Accepted answer</span>
        <span style="font-family:${F};font-size:12px;font-weight:500;color:${C.textSecondary};margin-left:8px;">Pinned in ${esc(spaceName)}</span>
      </div>
      <div style="font-family:${F};font-size:13px;font-weight:600;color:${C.textSecondary};margin-bottom:10px;">On: <span style="color:${C.textPrimary};">${esc(threadTitle)}</span></div>
      ${AuthorRow({ initials: authorInitials, name: authorName, handle: authorHandle, role: 'host', time: 'Pinned at top', avatarTone: 'maroon', size: 32 })}
      <p style="margin:10px 0 0;font-family:${F};font-size:14px;font-weight:400;line-height:1.65;color:${C.textPrimary};">${esc(excerpt)}</p>
    </td></tr>`),
    top
  );
}

// ── 6. CommunityTopicPills (Exact match to .mt-topic--1..8 in BRAND_RULES.md!) ─
const TOPIC_TONES = [
  { bg: C.primary,    fg: C.background },   // --1 maroon-600
  { bg: C.maroon800,  fg: C.background },   // --2 maroon-800
  { bg: C.pink,       fg: C.textPrimary },  // --4 pink-400
  { bg: C.openBg,     fg: C.openFg },       // --5 marigold-400
  { bg: C.success,    fg: C.surface },      // --6 green-600
  { bg: C.neutral700, fg: C.background },   // --8 neutral-700
];

function CommunityTopicPills({ topics = [], top = 16 } = {}) {
  if (!topics.length) return '';
  const pills = topics
    .map((t, idx) => {
      const tone = TOPIC_TONES[idx % TOPIC_TONES.length];
      return `<a href="${safeUrl(t.url || '#')}" style="display:inline-block;margin:0 6px 8px 0;padding:5px 13px;border-radius:${R.pill};background:${tone.bg};font-family:${F};font-size:12px;font-weight:600;line-height:1.3;color:${tone.fg};text-decoration:none;">#${esc(t.label)}${t.count ? ` <span style="opacity:0.78;">${esc(t.count)}</span>` : ''}</a>`;
    })
    .join('');
  return block(`<div>${pills}</div>`, top);
}

// ── 7. MemberPassCard (Exact Stamp Club VIP Pass from designs/member-pass-cards/) ─
/**
 * Tactile 2-zone Member Pass straight from designs/member-pass-cards/:
 * - Left face: Deep ink, circular pink 'ee' badge, ACTIVE pill,
 *   bold Tier Name, host avatar + name, price, and renewal/expiry strip.
 * - Right strip: Maroon separated by a 1.5px dashed perforated seam
 *   with circular VIP session stamps (pink filled, marigold open).
 */
// totalStamps: 0 → no stamp strip; no perksLine and renewalLine → that part is left out.
function MemberPassCard({
  tierName = 'Inner Circle',
  hostName = 'Shubham Datarkar',
  hostInitials = 'SD',
  memberSince = 'Member since Dec 2026',
  priceLabel = '₹599/mo',
  perksLine = 'Members-only posts · Priority slots · Q&A',
  statusLabel = 'ACTIVE',
  renewalLine = 'RENEWS 12 JAN 2027',
  filledStamps = 3,
  totalStamps = 6,
  top = 20,
} = {}) {
  const stampRows = [];
  for (let i = 0; i < totalStamps; i += 2) {
    const aFilled = i < filledStamps;
    const bFilled = i + 1 < filledStamps;
    const dot = (filled) =>
      `<div style="width:26px;height:26px;border-radius:${R.pill};background:${filled ? C.pink : C.primaryDark};border:1.5px solid ${filled ? C.pink : C.openBg};text-align:center;font-family:${F};font-size:12px;font-weight:800;line-height:24px;color:${filled ? C.inverse : C.openBg};">${filled ? '&#9733;' : '&#9675;'}</div>`;
    stampRows.push(
      `<tr><td align="center" style="padding:5px 4px;">${dot(aFilled)}</td><td align="center" style="padding:5px 4px;">${dot(bFilled)}</td></tr>`
    );
  }

  return block(
    table(`<tr>
      <td class="mt-stack" width="${totalStamps ? '70%' : '100%'}" valign="top" bgcolor="${C.inverse}" style="background:${C.inverse};border-radius:${totalStamps ? '20px 0 0 20px' : '20px'};padding:20px 22px;color:${C.surface};">
        ${table(`<tr>
          <td valign="middle">
            <span style="display:inline-block;width:30px;height:30px;border-radius:${R.pill};background:${C.pink};text-align:center;font-family:${F};font-size:13px;font-weight:800;line-height:30px;color:${C.inverse};">ee</span>
          </td>
          <td valign="middle" align="right">
            <span style="display:inline-block;padding:4px 10px;border-radius:${R.pill};background:${C.maroon800};font-family:${F};font-size:10px;font-weight:700;letter-spacing:0.1em;color:${C.openBg};">&#9679;&nbsp;${esc(statusLabel)}</span>
          </td>
        </tr>`)}
        <div style="margin-top:14px;font-family:${F};font-size:24px;font-weight:800;line-height:1.1;letter-spacing:-0.03em;color:${C.surface};">${esc(tierName)}</div>
        <div style="margin-top:12px;">
          ${table(`<tr>
            <td width="34" valign="middle">${CommunityAvatar(hostInitials, { size: 30, tone: 'maroon' })}</td>
            <td valign="middle" style="padding-left:8px;">
              <div style="font-family:${F};font-size:13px;font-weight:700;line-height:1.25;color:${C.surface};">${esc(hostName)}</div>
              <div style="font-family:${F};font-size:11px;font-weight:400;line-height:1.3;color:${C.neutral300};">${esc(memberSince)}</div>
            </td>
            <td valign="middle" align="right" style="font-family:${F};font-size:16px;font-weight:800;color:${C.pink};white-space:nowrap;">${esc(priceLabel)}</td>
          </tr>`)}
        </div>
        ${perksLine || renewalLine ? `<div style="margin-top:14px;padding-top:10px;border-top:1px solid ${C.maroon800};">
          <div style="font-family:${F};font-size:11.5px;font-weight:400;line-height:1.4;color:${C.blush};">${esc(perksLine)}</div>
          <div style="margin-top:4px;font-family:${F};font-size:10.5px;font-weight:700;letter-spacing:0.08em;color:${C.pink};">${esc(renewalLine)}</div>
        </div>` : ''}
      </td>
      ${totalStamps ? `<td class="mt-stack" width="30%" valign="middle" align="center" bgcolor="${C.primary}" style="background:${C.primary};border-left:2px dashed ${C.pink};border-radius:0 20px 20px 0;padding:16px 12px;text-align:center;">
        <div style="font-family:${F};font-size:10px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${C.blush};margin-bottom:8px;">VIP PASS</div>
        ${table(stampRows.join(''), 'margin:0 auto;', 'width="auto"')}
        <div style="margin-top:8px;font-family:${F};font-size:10px;font-weight:600;color:${C.pink};">${filledStamps}/${totalStamps} perks</div>
      </td>` : ''}
    </tr>`),
    top
  );
}

// ── 8. CommunityDigestGrid (Spaces & Icebreaker Prompts) ────────────────────
function CommunityDigestGrid({ items = [], top = 16 } = {}) {
  if (!items.length) return '';
  const pairs = [];
  for (let i = 0; i < items.length; i += 2) pairs.push(items.slice(i, i + 2));

  const rowsHtml = pairs
    .map(
      (pair) =>
        `<tr>${pair
          .map(
            (it) => `<td class="mt-stack" width="50%" valign="top" style="padding:0 6px 12px;">
              ${table(`<tr><td style="background:${C.surface};border:1px solid ${C.border};border-radius:16px;padding:16px;">
                <div style="font-family:${F};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:${C.primary};">${esc(it.tag)}</div>
                <div style="margin-top:5px;font-family:${F};font-size:14px;font-weight:700;line-height:1.35;color:${C.textPrimary};">${esc(it.title)}</div>
                ${it.meta ? `<div style="margin-top:5px;font-family:${F};font-size:12px;font-weight:400;line-height:1.5;color:${C.textSecondary};">${esc(it.meta)}</div>` : ''}
                ${it.url ? `<div style="margin-top:10px;"><a href="${safeUrl(it.url)}" style="font-family:${F};font-size:12px;font-weight:700;color:${C.primary};text-decoration:none;">${esc(it.ctaLabel || 'Open')} &rarr;</a></div>` : ''}
              </td></tr>`)}
            </td>`
          )
          .join('')}${pair.length === 1 ? '<td class="mt-stack" width="50%">&nbsp;</td>' : ''}</tr>`
    )
    .join('');

  return `<div style="margin:${top}px -6px 0;">${table(rowsHtml)}</div>`;
}

// ── 8b. Live-data cards ─────────────────────────────────────────────────────
// Used by the real templates: only what the senders know. No like counts, role seals or
// times, which the previews above fill with sample values.

/** What someone wrote, under their name. `context` (the thread title) drops out when empty. */
function CommunityQuote({ name, initials, body, context = '', contextKey = '', top = 20 } = {}) {
  const ctx = `<div style="margin-bottom:12px;font-family:${F};font-size:13px;font-weight:600;line-height:1.4;color:${C.textSecondary};">On: <span style="color:${C.textPrimary};">${esc(context)}</span></div>`;
  return block(
    table(`<tr><td style="background:${C.background};border:1px solid ${C.border};border-radius:${R.slot};padding:18px 20px;">
      ${context ? (contextKey ? `{{#${contextKey}}}${ctx}{{/${contextKey}}}` : ctx) : ''}
      ${table(`<tr>
        <td width="44" valign="middle">${CommunityAvatar(initials, { size: 36, tone: 'maroon' })}</td>
        <td valign="middle" style="font-family:${F};font-size:14px;font-weight:700;line-height:1.3;color:${C.textPrimary};">${esc(name)}</td>
      </tr>`)}
      <p style="margin:12px 0 0;font-family:${F};font-size:14px;font-weight:400;line-height:1.65;color:${C.textPrimary};word-break:break-word;">${esc(body)}</p>
    </td></tr>`),
    top
  );
}

/** A question and the accepted answer, with the green accepted frame of the live page. */
function CommunityAnswer({ question, answer, top = 20 } = {}) {
  return block(
    table(`<tr><td style="background:${C.surface};border:3px solid ${C.success};border-radius:${R.slot};padding:18px 20px;">
      <span style="display:inline-block;padding:4px 11px;border-radius:${R.pill};background:${C.successBg};font-family:${F};font-size:12px;font-weight:700;color:${C.success};">${miniIcon('check', C.success, 13)}Accepted answer</span>
      <div style="margin-top:12px;font-family:${F};font-size:13px;font-weight:600;line-height:1.5;color:${C.textSecondary};">On: <span style="color:${C.textPrimary};">${esc(question)}</span></div>
      <p style="margin:10px 0 0;font-family:${F};font-size:14px;font-weight:400;line-height:1.65;color:${C.textPrimary};word-break:break-word;">${esc(answer)}</p>
    </td></tr>`),
    top
  );
}

/** One real thread: title, author, likes and replies. */
function CommunityThread({ title, author, likes, replies, url, top = 12 } = {}) {
  const stat = (icon, value, label) => `<span style="display:inline-block;margin-right:14px;font-family:${F};font-size:12px;font-weight:600;color:${C.textSecondary};">${miniIcon(icon, C.textSecondary, 14)}${label} ${esc(value)}</span>`;
  return block(
    table(`<tr><td style="background:${C.surface};border:1px solid ${C.border};border-radius:${R.slot};padding:18px 20px;">
      <a href="${safeUrl(url)}" style="font-family:${F};font-size:16px;font-weight:700;line-height:1.35;color:${C.primary};text-decoration:none;word-break:break-word;">${esc(title)}</a>
      <div style="margin:6px 0 12px;font-family:${F};font-size:13px;font-weight:400;line-height:1.4;color:${C.textSecondary};">by ${esc(author)}</div>
      ${stat('heart', likes, 'Likes')}${stat('comment', replies, 'Replies')}
    </td></tr>`),
    top
  );
}

// ── 9. CommunityAction ──────────────────────────────────────────────────────
function CommunityAction({ label, url, secondaryLabel = '', secondaryUrl = '', top = 22 } = {}) {
  if (!label || !url) return '';
  const safePrimary = safeUrl(url);
  const w = Math.max(176, Math.round(String(label).length * 9.2 + 56));
  const primary = `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${safePrimary}" style="height:44px;v-text-anchor:middle;width:${w}px;" arcsize="50%" strokecolor="${C.primary}" strokeweight="2px" fillcolor="${C.primary}"><center style="color:${C.textOnBrand};font-family:Poppins,sans-serif;font-size:14px;font-weight:600;">${esc(label)}</center></v:roundrect><![endif]-->
<!--[if !mso]><!--><table role="presentation" cellpadding="0" cellspacing="0" border="0" class="mt-btn-wrap" style="display:inline-table;border-collapse:separate;"><tr><td align="center" bgcolor="${C.primary}" style="border-radius:${R.pill};background:${C.primary};border:2px solid ${C.primary};">
  <a href="${safePrimary}" class="mt-btn" style="display:inline-block;padding:10px 24px;font-family:${F};font-size:14px;font-weight:600;line-height:20px;color:${C.textOnBrand};text-decoration:none;border-radius:${R.pill};">${esc(label)}</a>
</td></tr></table><!--<![endif]-->`;

  const secondary =
    secondaryLabel && secondaryUrl
      ? `&nbsp;&nbsp;<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="mt-btn-wrap" style="display:inline-table;border-collapse:separate;margin-top:8px;"><tr><td align="center" style="border-radius:${R.pill};background:${C.surface};border:1.5px solid ${C.borderStrong};">
  <a href="${safeUrl(secondaryUrl)}" class="mt-btn" style="display:inline-block;padding:10px 20px;font-family:${F};font-size:13px;font-weight:600;line-height:20px;color:${C.textPrimary};text-decoration:none;border-radius:${R.pill};">${esc(secondaryLabel)}</a>
</td></tr></table>`
      : '';

  return block(`<div>${primary}${secondary}</div>`, top);
}

// ── 10. CommunityFooter ─────────────────────────────────────────────────────
function CommunityFooter({
  reason = '',
  preferencesUrl = `${tokens.legal.websiteUrl}/community/alerts`,
  unsubscribeUrl = '',
  isModeration = false,
} = {}) {
  const { brandName, company, address, supportEmail, websiteUrl } = tokens.legal;
  const links = isModeration
    ? [
        ['Community Guidelines', `${websiteUrl}/community/guidelines`],
        ['Contact Support', `mailto:${supportEmail}`],
      ]
    : [
        ['Community Alerts', preferencesUrl],
        ['Guidelines', `${websiteUrl}/community/guidelines`],
        unsubscribeUrl ? ['Unsubscribe', unsubscribeUrl] : null,
      ].filter(Boolean);

  return `<tr><td bgcolor="${C.sunken}" class="mt-px" style="background:${C.sunken};padding:20px 28px;border-top:1px solid ${C.border};">
  ${reason ? `<p style="margin:0 0 8px;font-family:${F};font-size:12px;font-weight:400;line-height:1.55;color:${C.textSecondary};">${esc(reason)}</p>` : ''}
  <p style="margin:0 0 8px;font-family:${F};font-size:12px;font-weight:600;line-height:1.6;">
    ${links
      .map(([lbl, href]) => `<a href="${safeUrl(href)}" style="color:${C.primary};text-decoration:none;">${esc(lbl)}</a>`)
      .join(` <span style="color:${C.textSecondary};">&middot;</span> `)}
  </p>
  <p style="margin:0;font-family:${F};font-size:11px;font-weight:400;line-height:1.55;color:${C.textSecondary};">${esc(brandName)} Community &middot; ${esc(company)}, ${esc(address)}.</p>
</td></tr>`;
}

// ── System C Shell (Warm Cream Canvas + Authentic Feed Card Shell) ──────────
function renderCommunityLayout({
  subject = 'Meeticulous Community',
  preheader = '',
  wordmarkTag = 'Circle',
  rightPill = '',
  rightIcon = 'users',
  rightTone = 'blush',
  bodyHtml = '',
  reason = '',
  preferencesUrl,
  unsubscribeUrl = '',
  isModeration = false,
  assetBase,
} = {}) {
  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${esc(subject)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<link href="${tokens.font.googleUrl}" rel="stylesheet">
<style>
  :root{color-scheme:light only;}
  body{margin:0;padding:0;-webkit-text-size-adjust:100%;font-family:${F};background:${C.background};color:${C.textPrimary};}
  a{color:${C.primary};}
  @media only screen and (max-width:620px){
    .mt-outer{padding:12px 8px!important;}
    .mt-px{padding-left:18px!important;padding-right:18px!important;}
    .mt-body-cell{padding:22px 18px 26px!important;}
    .mt-btn-wrap{width:100%!important;display:table!important;}
    .mt-btn{display:block!important;text-align:center!important;}
    .mt-stack{display:block!important;width:100%!important;border-radius:16px!important;border-left:none!important;margin-bottom:8px!important;}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.background};font-family:${F};">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${C.background};">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.background};">
  <tr>
    <td align="center" class="mt-outer" style="padding:24px 12px;">
      <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background:${C.surface};border:1px solid ${C.border};border-radius:${R.card};overflow:hidden;border-collapse:separate;">
        ${CommunityHeader({ wordmarkTag, rightPill, rightIcon, rightTone, assetBase })}
        <tr>
          <td class="mt-body-cell" style="background:${C.surface};padding:26px 28px 30px;font-family:${F};font-size:15px;line-height:1.6;color:${C.textPrimary};">
            ${bodyHtml}
          </td>
        </tr>
        ${CommunityFooter({ reason, preferencesUrl, unsubscribeUrl, isModeration })}
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>`;
}

module.exports = {
  CommunityHeader,
  CommunityAvatar,
  AuthorRow,
  ActionBar,
  CommunityHeroBand,
  CommunityComposerPreview,
  CommunityDarkCtaBand,
  CommunityFeedCard,
  CommunityReplyThread,
  CommunityAcceptedAnswer,
  CommunityTopicPills,
  MemberPassCard,
  CommunityDigestGrid,
  CommunityQuote,
  CommunityAnswer,
  CommunityThread,
  CommunityAction,
  CommunityFooter,
  renderCommunityLayout,
};
