#!/usr/bin/env node
/**
 * server/scripts/buildMascotIconShowcase.js
 *
 * Generates a standalone, self-contained HTML preview board showing:
 * 1. Official api.meeticulous.com Server Room mascots with custom poses,
 *    expressions, and duo/squad combos + which emails use each.
 * 2. Top-right pill badges with small white / dark icons (using real Lucide
 *    email assets from client/public/images/email/ds/).
 * 3. Live before/after preview of the tabular Google Meet link row
 *    (Left: "Google Meet" | Right: "Click here →").
 * 4. Complete 51-email assignment table (P0, P1, P2).
 *
 * Output: meeticulous-email-system/previews/mascot-and-icon-showcase.html
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { ALL_TEMPLATES, tokens, createAssetUrl } = require('../services/email/p0');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT = path.join(ROOT, 'meeticulous-email-system', 'previews', 'mascot-and-icon-showcase.html');
const inlineAssets = createAssetUrl('__INLINE__');

const MASCOTS = {
  pal:   { id: 'pal',   name: 'Pal',   role: 'Bookings',               color: '#3B82F6', shade: '#1D4ED8', face: '#F7E7C6', accent: '#FF6B8B' },
  rupy:  { id: 'rupy',  name: 'Rupy',  role: 'Payments & Products',    color: '#F97316', shade: '#C2410C', face: '#F7E7C6', accent: '#FED7AA' },
  ankur: { id: 'ankur', name: 'Ankur', role: 'Onboarding & Growth',    color: '#84CC16', shade: '#4D7C0F', face: '#ECFCCB', accent: '#22C55E' },
  tara:  { id: 'tara',  name: 'Tara',  role: 'Insights, Courses & Pro',color: '#9333EA', shade: '#6B21A8', face: '#F7E7C6', accent: '#D8B4FE' },
};

const INK = '#2B0A14';

function starPath(cx = 50, cy = 52, outer = 32, inner = 23) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? outer : inner;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    pts.push(`${(cx + Math.cos(ang) * rad).toFixed(1)} ${(cy + Math.sin(ang) * rad).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}
const TARA_STAR = starPath();

/**
 * Render one Server Room mascot SVG group (100x100 local coordinate space)
 * with pose/expression variations:
 *   expression: 'happy' | 'excited' | 'curious' | 'wink' | 'proud'
 *   pose: 'idle' | 'wave' | 'cheer' | 'peek'
 */
function mascotGroup(agent, { expression = 'happy', pose = 'idle', uid = '1', x = 0, y = 0, scale = 1 } = {}) {
  const m = MASCOTS[agent] || MASCOTS.pal;
  const gid = `g-${m.id}-${uid}`;

  // Back accessories
  let back = '';
  if (m.id === 'pal') {
    const gills = [-1, 1]
      .flatMap((side) =>
        [-0.32, 0, 0.32].map((ang) => {
          const cx = 50 + side * 31;
          const cy = 52 + ang * 22;
          return `<ellipse cx="${cx}" cy="${cy}" rx="8.5" ry="3.6" fill="${m.accent}" stroke="${INK}" stroke-width="1.2" transform="rotate(${side * ang * 46} ${cx} ${cy})"/>`;
        })
      )
      .join('');
    back = `${gills}<ellipse cx="47" cy="21" rx="5.5" ry="8" fill="${m.color}" stroke="${INK}" stroke-width="1.4" transform="rotate(-18 47 21)"/>`;
  } else if (m.id === 'rupy') {
    back = `
      <ellipse cx="80" cy="64" rx="13.5" ry="7" fill="${m.color}" stroke="${INK}" stroke-width="1.6" transform="rotate(-22 80 64)"/>
      <path d="M 76 59 L 79 70 M 83 56 L 86 67" stroke="#7C2D12" stroke-width="3" stroke-linecap="round"/>
      <circle cx="32" cy="28" r="9.5" fill="${m.face}" stroke="${INK}" stroke-width="1.6"/><circle cx="32" cy="28.5" r="5.5" fill="${m.color}"/>
      <circle cx="68" cy="28" r="9.5" fill="${m.face}" stroke="${INK}" stroke-width="1.6"/><circle cx="68" cy="28.5" r="5.5" fill="${m.color}"/>`;
  } else if (m.id === 'ankur') {
    back = `
      <path d="M 50 27 L 50 23" stroke="#15803D" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="42" cy="20" rx="9.5" ry="4.8" fill="#22C55E" stroke="${INK}" stroke-width="1.3" transform="rotate(34 42 20)"/>
      <ellipse cx="58" cy="20.5" rx="8.5" ry="4.4" fill="#4ADE80" stroke="${INK}" stroke-width="1.3" transform="rotate(-34 58 20.5)"/>`;
  }

  // Body
  const body =
    m.id === 'tara'
      ? `<path d="${TARA_STAR}" fill="url(#${gid})" stroke="${m.color}" stroke-width="5" stroke-linejoin="round"/>`
      : `<rect x="22" y="26" width="56" height="53" rx="25" fill="url(#${gid})" stroke="${INK}" stroke-width="1.8"/>`;

  // Eyes by expression
  let eyes = '';
  if (expression === 'excited') {
    eyes = `<g stroke="#1E1B2E" stroke-width="2.4" stroke-linecap="round" fill="none">
      <path d="M 38.5 51 A 3.6 3.6 0 0 1 45.5 51"/>
      <path d="M 54.5 51 A 3.6 3.6 0 0 1 61.5 51"/>
    </g>`;
  } else if (expression === 'wink') {
    eyes = `<g fill="#1E1B2E">
      <ellipse cx="42" cy="50.5" rx="2.6" ry="4.2"/><circle cx="41" cy="49" r="1" fill="#FFFFFF"/>
    </g><path d="M 54.5 51 A 3.6 3.6 0 0 1 61.5 51" stroke="#1E1B2E" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
  } else if (expression === 'curious') {
    eyes = `<g fill="#1E1B2E">
      <ellipse cx="42" cy="50" rx="2.8" ry="4.5"/><circle cx="41" cy="48.5" r="1.1" fill="#FFFFFF"/>
      <ellipse cx="58" cy="50" rx="2.8" ry="4.5"/><circle cx="57" cy="48.5" r="1.1" fill="#FFFFFF"/>
    </g><path d="M 54 42 Q 58 40 62 42" stroke="#1E1B2E" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  } else {
    eyes = `<g fill="#1E1B2E">
      <ellipse cx="42" cy="50.5" rx="2.6" ry="4.2"/><circle cx="41" cy="49" r="1" fill="#FFFFFF"/>
      <ellipse cx="58" cy="50.5" rx="2.6" ry="4.2"/><circle cx="57" cy="49" r="1" fill="#FFFFFF"/>
    </g>`;
  }

  // Mouth by expression
  let mouth = `<path d="M 46.2 56 A 3.8 3.8 0 0 0 53.8 56 Z" fill="#1E1B2E"/><path d="M 48 58.6 A 2.1 2.1 0 0 1 52 58.6 Z" fill="#FB7185"/>`;
  if (expression === 'curious') {
    mouth = `<circle cx="50" cy="58" r="2.2" fill="#1E1B2E"/>`;
  } else if (expression === 'proud') {
    mouth = `<path d="M 45 56 Q 50 61 55 56" stroke="#1E1B2E" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
  }

  // Glasses for Tara
  const glasses =
    m.id === 'tara'
      ? `<g stroke="#18181B" stroke-width="2.4" fill="none"><circle cx="42" cy="50.5" r="7"/><circle cx="58" cy="50.5" r="7"/><line x1="49" y1="50.5" x2="51" y2="50.5"/></g>`
      : '';

  // Arms by pose
  let arms = `
    <ellipse cx="23" cy="57" rx="7.2" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-18 23 57)"/>
    <ellipse cx="77" cy="57" rx="7.2" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(18 77 57)"/>`;
  if (pose === 'wave') {
    arms = `
      <ellipse cx="23" cy="57" rx="7.2" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-18 23 57)"/>
      <ellipse cx="81" cy="43" rx="7.5" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-48 81 43)"/>`;
  } else if (pose === 'cheer') {
    arms = `
      <ellipse cx="19" cy="43" rx="7.5" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(46 19 43)"/>
      <ellipse cx="81" cy="43" rx="7.5" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-46 81 43)"/>`;
  } else if (pose === 'peek') {
    arms = `
      <ellipse cx="28" cy="65" rx="7" ry="4.4" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(12 28 65)"/>
      <ellipse cx="72" cy="65" rx="7" ry="4.4" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-12 72 65)"/>`;
  }

  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <defs><radialGradient id="${gid}" cx="38%" cy="30%" r="72%"><stop offset="0%" stop-color="${m.color}"/><stop offset="100%" stop-color="${m.shade}"/></radialGradient></defs>
    <ellipse cx="50" cy="90" rx="24" ry="6.5" fill="rgba(43,10,20,0.14)"/>
    ${back}
    <g fill="${m.shade}"><rect x="33" y="74" width="12" height="10" rx="5"/><rect x="55" y="74" width="12" height="10" rx="5"/></g>
    ${body}
    <rect x="31" y="39" width="38" height="27" rx="13" fill="${m.face}"/>
    <ellipse cx="37" cy="56" rx="3.4" ry="2" fill="#FF9FB0" opacity="0.65"/>
    <ellipse cx="63" cy="56" rx="3.4" ry="2" fill="#FF9FB0" opacity="0.65"/>
    ${eyes}
    ${mouth}
    ${glasses}
    ${arms}
  </g>`;
}

const SPARKLES = `<g fill="#F6C35A">
  <path d="M18 22 L20 16 L22 22 L28 24 L22 26 L20 32 L18 26 L12 24 Z"/>
  <circle cx="146" cy="24" r="3.5" fill="#FF9FB0"/>
  <path d="M132 16 L133.5 11 L135 16 L140 17.5 L135 19 L133.5 24 L132 19 L127 17.5 Z"/>
</g>`;

const MASCOT_PRESETS = [
  {
    key: 'ankur-wave',
    title: 'Ankur — Waving & Welcoming',
    mood: 'Friendly first-day energy',
    emails: ['P0-01 Welcome', 'P0-05 Host Onboarding'],
    svg: `<svg width="130" height="110" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">
      ${mascotGroup('ankur', { expression: 'happy', pose: 'wave', uid: 'aw', x: 15, y: 6, scale: 1 })}
      <path d="M104 28 Q110 22 106 16" stroke="#960D32" stroke-width="2.2" stroke-linecap="round" fill="none"/>
      <path d="M111 32 Q117 26 113 20" stroke="#E0506F" stroke-width="2" stroke-linecap="round" fill="none"/>
    </svg>`,
  },
  {
    key: 'ankur-pal-celebrate',
    title: 'Ankur + Pal — Cheering Duo',
    mood: 'Milestone celebration (live page / first booking)',
    emails: ['P0-06 Booking Page Ready', 'P1-01 First Appointment Milestone'],
    svg: `<svg width="168" height="110" viewBox="0 0 168 110" xmlns="http://www.w3.org/2000/svg">
      ${SPARKLES}
      ${mascotGroup('ankur', { expression: 'excited', pose: 'cheer', uid: 'apc1', x: 4, y: 12, scale: 0.92 })}
      ${mascotGroup('pal',   { expression: 'excited', pose: 'cheer', uid: 'apc2', x: 74, y: 12, scale: 0.92 })}
    </svg>`,
  },
  {
    key: 'pal-curious',
    title: 'Pal — Curious & Gentle Nudge',
    mood: 'Observant, zero-guilt check-in',
    emails: ['P0-07 Incomplete Setup', 'P1-05 Quiet Booking Page', 'P2-18 It Has Been a While'],
    svg: `<svg width="130" height="110" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">
      ${mascotGroup('pal', { expression: 'curious', pose: 'peek', uid: 'pc', x: 15, y: 8, scale: 1 })}
      <text x="98" y="34" font-family="Poppins,sans-serif" font-weight="800" font-size="20" fill="#960D32">?</text>
    </svg>`,
  },
  {
    key: 'pal-happy',
    title: 'Pal — Happy & Ready to Book',
    mood: 'Smooth repeat scheduling & guest follow-up',
    emails: ['P1-02 Next Appointment Easier', 'P1-03 Booking Page Features', 'P1-08 Thanks', 'P1-09 Rebook', 'P1-10 Feedback', 'P1-12 Schedule Workflow', 'P1-13 Smooth Booking'],
    svg: `<svg width="130" height="110" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">
      ${mascotGroup('pal', { expression: 'wink', pose: 'wave', uid: 'ph', x: 15, y: 6, scale: 1 })}
    </svg>`,
  },
  {
    key: 'pal-ankur-team',
    title: 'Pal + Ankur — Team Duo',
    mood: 'Shared calendar & team collaboration',
    emails: ['P1-06 Bring Your Team', 'P1-07 Team Ready to Collaborate'],
    svg: `<svg width="168" height="110" viewBox="0 0 168 110" xmlns="http://www.w3.org/2000/svg">
      ${mascotGroup('pal',   { expression: 'happy', pose: 'wave', uid: 'pat1', x: 4, y: 10, scale: 0.92 })}
      ${mascotGroup('ankur', { expression: 'happy', pose: 'idle', uid: 'pat2', x: 74, y: 10, scale: 0.92 })}
    </svg>`,
  },
  {
    key: 'rupy-proud',
    title: 'Rupy — Proud & Practical',
    mood: 'Digital products, UPI payouts & honest switching',
    emails: ['P2-01..P2-04 Products Remembering', 'P2-09..P2-12 Competitor Switcher', 'P2-14 Plan Limit'],
    svg: `<svg width="130" height="110" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">
      ${mascotGroup('rupy', { expression: 'proud', pose: 'wave', uid: 'rp', x: 12, y: 6, scale: 1 })}
      <circle cx="106" cy="30" r="9" fill="#F6C35A" stroke="#5A3A00" stroke-width="1.5"/>
      <text x="102" y="34" font-family="Poppins,sans-serif" font-weight="800" font-size="11" fill="#5A3A00">&#8377;</text>
    </svg>`,
  },
  {
    key: 'tara-starry',
    title: 'Tara — Starry & Sharp',
    mood: 'Courses, feature spotlights, Pro insights & milestones',
    emails: ['P1-04 Weekly Summary', 'P1-11 Feature Spotlight', 'P1-14 Progress', 'P2-05..P2-08 Courses', 'P2-13 Discover Pro', 'P2-15 Trial Ending', 'P2-19 Accomplished'],
    svg: `<svg width="130" height="110" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg">
      ${mascotGroup('tara', { expression: 'excited', pose: 'cheer', uid: 'ts', x: 15, y: 8, scale: 1 })}
      <path d="M104 20 L106 14 L108 20 L114 22 L108 24 L106 30 L104 24 L98 22 Z" fill="#F6C35A"/>
    </svg>`,
  },
  {
    key: 'squad-wave',
    title: 'Full Squad — All 4 Mascots',
    mood: 'Ecosystem updates, expansion & warm welcome-back',
    emails: ['P2-20 What Is New', 'P2-21 Make More of Meeticulous', 'P2-22 Welcome Back'],
    svg: `<svg width="240" height="92" viewBox="0 0 240 92" xmlns="http://www.w3.org/2000/svg">
      ${mascotGroup('ankur', { expression: 'happy',   pose: 'wave',  uid: 'sq1', x: 0,   y: 12, scale: 0.72 })}
      ${mascotGroup('pal',   { expression: 'excited', pose: 'cheer', uid: 'sq2', x: 56,  y: 8,  scale: 0.74 })}
      ${mascotGroup('rupy',  { expression: 'proud',   pose: 'idle',  uid: 'sq3', x: 112, y: 12, scale: 0.72 })}
      ${mascotGroup('tara',  { expression: 'happy',   pose: 'wave',  uid: 'sq4', x: 168, y: 10, scale: 0.73 })}
    </svg>`,
  },
];

// Top-right pill icon mappings using existing Lucide PNGs in client/public/images/email/ds/
const PILL_EXAMPLES = [
  // System B (Transactional) — light tinted pills with dark/semantic icons
  { system: 'System B · Transactional', label: 'Confirmed',             icon: 'lu-badge-check',    bg: '#E3F4EA', fg: '#1F7A4D', usedIn: 'P0-08, P0-09' },
  { system: 'System B · Transactional', label: 'Payment received',      icon: 'lu-credit-card',    bg: '#E3F4EA', fg: '#1F7A4D', usedIn: 'P0-13, P2-16' },
  { system: 'System B · Transactional', label: 'Upcoming',              icon: 'lu-clock',          bg: '#FDF0D2', fg: '#5A3A00', usedIn: 'P0-10' },
  { system: 'System B · Transactional', label: 'Rescheduled',           icon: 'lu-calendar-plus',  bg: '#FFE4EA', fg: '#960D32', usedIn: 'P0-11' },
  { system: 'System B · Transactional', label: 'Verification required', icon: 'lu-shield-check',   bg: '#FFE4EA', fg: '#960D32', usedIn: 'P0-02, P0-03' },
  { system: 'System B · Transactional', label: 'Security notice',       icon: 'lu-shield-check',   bg: '#FFE4EA', fg: '#960D32', usedIn: 'P0-04' },
  { system: 'System B · Transactional', label: 'Cancelled / Failed',    icon: 'lu-life-buoy',      bg: '#FDE8E6', fg: '#B42318', usedIn: 'P0-12, P0-14, P0-15, P2-17' },
  // System A (Lifecycle) — dark maroon pills on maroon header with crisp WHITE icons
  { system: 'System A · Lifecycle',     label: 'Setup reminder',        icon: 'lu-clock-white',          bg: '#7A0A28', fg: '#FFFFFF', usedIn: 'P0-07, P1-05, P2-18' },
  { system: 'System A · Lifecycle',     label: 'Weekly recap',          icon: 'lu-calendar-plus-white',  bg: '#7A0A28', fg: '#FFFFFF', usedIn: 'P1-04, P1-12' },
  { system: 'System A · Lifecycle',     label: 'Team active',           icon: 'lu-users-white',          bg: '#7A0A28', fg: '#FFFFFF', usedIn: 'P1-06, P1-07' },
  { system: 'System A · Lifecycle',     label: 'Feedback',              icon: 'lu-message-circle-white', bg: '#7A0A28', fg: '#FFFFFF', usedIn: 'P1-08, P1-10' },
  { system: 'System A · Lifecycle',     label: 'Products / Pricing',    icon: 'lu-credit-card-white',    bg: '#7A0A28', fg: '#FFFFFF', usedIn: 'P2-02, P2-04, P2-12, P2-14' },
  { system: 'System A · Lifecycle',     label: 'Courses / Milestone',   icon: 'lu-gift-white',           bg: '#7A0A28', fg: '#FFFFFF', usedIn: 'P2-06, P2-07, P2-15, P2-20, P2-22' },
];

// Explicit per-email assignment mapping for all 51 emails
const ASSIGNMENTS = {
  'P0-01': { mascot: 'ankur-wave',          pill: 'Getting started (ee header)' },
  'P0-02': { mascot: 'None (Transactional)',pill: 'Verification required + shield-check' },
  'P0-03': { mascot: 'None (Transactional)',pill: 'Verification required + shield-check' },
  'P0-04': { mascot: 'None (Transactional)',pill: 'Security notice + shield-check' },
  'P0-05': { mascot: 'ankur-wave',          pill: 'Host onboarding (ee header)' },
  'P0-06': { mascot: 'ankur-pal-celebrate', pill: 'You are live (ee header)' },
  'P0-07': { mascot: 'pal-curious',         pill: 'Setup reminder + clock-white' },
  'P0-08': { mascot: 'None (Transactional)',pill: 'First booking + badge-check' },
  'P0-09': { mascot: 'None (Transactional)',pill: 'Confirmed + badge-check' },
  'P0-10': { mascot: 'None (Transactional)',pill: 'Upcoming + clock' },
  'P0-11': { mascot: 'None (Transactional)',pill: 'Rescheduled + calendar-plus' },
  'P0-12': { mascot: 'None (Transactional)',pill: 'Cancelled + life-buoy' },
  'P0-13': { mascot: 'None (Transactional)',pill: 'Payment received + credit-card' },
  'P0-14': { mascot: 'None (Transactional)',pill: 'Action required + credit-card' },
  'P0-15': { mascot: 'None (Transactional)',pill: 'Action needed + life-buoy' },
  'P1-01': { mascot: 'ankur-pal-celebrate', pill: 'Milestone (ee header)' },
  'P1-02': { mascot: 'pal-happy',           pill: 'Host tips + calendar-plus-white' },
  'P1-03': { mascot: 'pal-happy',           pill: 'Booking page (ee header)' },
  'P1-04': { mascot: 'tara-starry',         pill: 'Weekly recap + calendar-plus-white' },
  'P1-05': { mascot: 'pal-curious',         pill: 'Check-in + clock-white' },
  'P1-06': { mascot: 'pal-ankur-team',      pill: 'Team (ee header)' },
  'P1-07': { mascot: 'pal-ankur-team',      pill: 'Team active + users-white' },
  'P1-08': { mascot: 'pal-happy',           pill: 'Thank you + message-circle-white' },
  'P1-09': { mascot: 'pal-happy',           pill: 'Follow-up (ee header)' },
  'P1-10': { mascot: 'pal-happy',           pill: 'Feedback + message-circle-white' },
  'P1-11': { mascot: 'tara-starry',         pill: 'Feature spotlight (ee header)' },
  'P1-12': { mascot: 'pal-happy',           pill: 'Workflow + calendar-plus-white' },
  'P1-13': { mascot: 'pal-happy',           pill: 'Page craft (ee header)' },
  'P1-14': { mascot: 'tara-starry',         pill: 'Progress (ee header)' },
  'P2-01': { mascot: 'rupy-proud',          pill: 'Products (ee header)' },
  'P2-02': { mascot: 'rupy-proud',          pill: 'Products + credit-card-white' },
  'P2-03': { mascot: 'rupy-proud',          pill: 'Products (ee header)' },
  'P2-04': { mascot: 'rupy-proud',          pill: 'Products + share-2-white' },
  'P2-05': { mascot: 'tara-starry',         pill: 'Courses (ee header)' },
  'P2-06': { mascot: 'tara-starry',         pill: 'Courses + gift-white' },
  'P2-07': { mascot: 'tara-starry',         pill: 'In progress + clock-white' },
  'P2-08': { mascot: 'tara-starry',         pill: 'Completed (ee header)' },
  'P2-09': { mascot: 'rupy-proud',          pill: 'Compare (ee header)' },
  'P2-10': { mascot: 'rupy-proud',          pill: 'Workflow + credit-card-white' },
  'P2-11': { mascot: 'rupy-proud',          pill: 'Migration (ee header)' },
  'P2-12': { mascot: 'rupy-proud',          pill: 'Pricing + credit-card-white' },
  'P2-13': { mascot: 'tara-starry',         pill: 'Meeticulous Pro (ee header)' },
  'P2-14': { mascot: 'rupy-proud',          pill: 'Usage + clock-white' },
  'P2-15': { mascot: 'tara-starry',         pill: 'Trial ending + clock-white' },
  'P2-16': { mascot: 'None (Transactional)',pill: 'Plan updated + badge-check' },
  'P2-17': { mascot: 'None (Transactional)',pill: 'Action required + credit-card' },
  'P2-18': { mascot: 'pal-curious',         pill: 'Check-in + clock-white' },
  'P2-19': { mascot: 'tara-starry',         pill: 'Recap (ee header)' },
  'P2-20': { mascot: 'squad-wave',          pill: 'Changelog + gift-white' },
  'P2-21': { mascot: 'squad-wave',          pill: 'Grow (ee header)' },
  'P2-22': { mascot: 'squad-wave',          pill: 'Welcome back + gift-white' },
};

const C = tokens.color;
const wordmark = inlineAssets.ds('mt-wordmark-full-color');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>Meeticulous — Mascot Poses, Pill Icons & Tabular Meet Link Preview</title>
<link href="${tokens.font.googleUrl}" rel="stylesheet">
<style>
  :root{color-scheme:light only}
  *{box-sizing:border-box}
  body{margin:0;background:${C.background};color:${C.textPrimary};font-family:'Poppins',sans-serif;line-height:1.55}
  header{background:${C.surface};border-bottom:1px solid ${C.border};padding:22px 28px}
  .wrap{max-width:1180px;margin:0 auto}
  .brand{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .brand img{height:22px;width:auto}
  .tag{display:inline-block;padding:4px 12px;border-radius:999px;font-size:11px;font-weight:600;background:${C.blush};color:${C.primary}}
  main{padding:28px}
  h2{margin:32px 0 6px;font-size:20px;font-weight:700;color:${C.primary}}
  h2:first-child{margin-top:0}
  p.sub{margin:0 0 18px;font-size:13px;color:${C.textSecondary}}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:16px}
  .card{background:${C.surface};border:1px solid ${C.border};border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:10px}
  .stage{background:${C.blush};border-radius:16px;padding:14px;display:flex;align-items:center;justify-content:center;min-height:126px}
  .title{font-size:14px;font-weight:700;color:${C.textPrimary}}
  .mood{font-size:12px;color:${C.textSecondary}}
  .chips{display:flex;flex-wrap:wrap;gap:6px}
  .chip{font-size:11px;font-weight:600;background:${C.background};border:1px solid ${C.border};color:${C.primary};padding:3px 9px;border-radius:999px}
  .pill-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
  .pill-card{background:${C.surface};border:1px solid ${C.border};border-radius:16px;padding:14px 16px}
  .pill-preview{display:inline-flex;align-items:center;gap:6px;padding:6px 13px;border-radius:999px;font-size:12px;font-weight:600}
  .pill-preview img{width:14px;height:14px;display:block}
  .compare-box{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px}
  .booking-demo{background:${C.surface};border:1px solid ${C.border};border-radius:20px;padding:20px}
  .demo-table{width:100%;border-collapse:collapse;margin-top:10px}
  .demo-table td{padding:10px 0;border-top:1px solid ${C.border};font-size:13px}
  .demo-table tr:first-child td{border-top:0}
  .k{color:${C.textSecondary}}
  .v{text-align:right;font-weight:600;color:${C.textPrimary}}
  .v a{color:${C.primary};text-decoration:underline;font-weight:700}
  table.map{width:100%;border-collapse:collapse;background:${C.surface};border:1px solid ${C.border};border-radius:16px;overflow:hidden;font-size:12.5px}
  table.map th,table.map td{text-align:left;padding:10px 14px;border-bottom:1px solid ${C.border}}
  table.map th{background:${C.sunken};font-weight:700;color:${C.textPrimary}}
  code{background:${C.background};padding:2px 6px;border-radius:6px;font-size:11.5px;color:${C.primary}}
</style>
</head>
<body>
<header>
  <div class="wrap">
    <div class="brand">
      <img src="${wordmark}" alt="Meeticulous">
      <span class="tag">Pre-Wiring Review Board</span>
      <span style="font-size:12px;color:${C.textSecondary}">api.meeticulous.com Mascot Poses &middot; Top-Right Pill Icons &middot; Tabular Meet Link</span>
    </div>
  </div>
</header>
<main class="wrap">
  <h2>1. Server Room Mascot Poses &amp; Combos (8 Presets)</h2>
  <p class="sub">Drawn directly from <code>ServerRoomMascot.jsx</code> (api.meeticulous.com style). For final email delivery, each approved pose can be rasterized at @2x PNG so Gmail &amp; Outlook render them identically.</p>
  <div class="grid">
    ${MASCOT_PRESETS.map(
      (p) => `<div class="card">
        <div class="stage">${p.svg}</div>
        <div class="title">${p.title}</div>
        <div class="mood">${p.mood}</div>
        <div class="chips">${p.emails.map((e) => `<span class="chip">${e}</span>`).join('')}</div>
      </div>`
    ).join('')}
  </div>

  <h2>2. Top-Right Pill Icons (White on Maroon · Dark on Light Tints)</h2>
  <p class="sub">Uses official Meeticulous Lucide PNGs already hosted in <code>client/public/images/email/ds/</code> — 100% Gmail/Outlook safe and WCAG 2.2 AA compliant.</p>
  <div class="pill-grid">
    ${PILL_EXAMPLES.map(
      (p) => `<div class="pill-card">
        <div style="font-size:11px;font-weight:600;color:${C.textSecondary};margin-bottom:8px;">${p.system}</div>
        <span class="pill-preview" style="background:${p.bg};color:${p.fg};">
          <img src="${inlineAssets.ds(p.icon)}" alt="">
          ${p.label}
        </span>
        <div style="font-size:11.5px;color:${C.textSecondary};margin-top:8px;">Used in: <strong>${p.usedIn}</strong></div>
      </div>`
    ).join('')}
  </div>

  <h2>3. Tabular Meet Link Pattern inside EmailBookingCard</h2>
  <p class="sub">Replaces exposed raw URLs with a clean, scannable 2-column row matching Date, Time, and Reference.</p>
  <div class="compare-box">
    <div class="booking-demo">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:${C.textSecondary};">Before (raw URL exposed)</div>
      <table class="demo-table">
        <tr><td class="k">Date</td><td class="v">Thu, 18 Dec 2026</td></tr>
        <tr><td class="k">Time</td><td class="v">11:00 AM IST (45 min)</td></tr>
        <tr><td class="k">Location</td><td class="v">Google Meet</td></tr>
        <tr><td colspan="2" style="padding-top:10px;"><a href="#demo" style="color:${C.primary};font-weight:600;text-decoration:none;font-size:12.5px;">Join link: https://meet.google.com/mtc-demo-482 &rarr;</a></td></tr>
      </table>
    </div>
    <div class="booking-demo" style="border-color:${C.primary};border-width:2px;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:${C.primary};">After (Proposed Tabular Pattern)</div>
      <table class="demo-table">
        <tr><td class="k">Date</td><td class="v">Thu, 18 Dec 2026</td></tr>
        <tr><td class="k">Time</td><td class="v">11:00 AM IST (45 min)</td></tr>
        <tr><td class="k">Google Meet</td><td class="v"><a href="https://meet.google.com/mtc-demo-482">Join It</a></td></tr>
        <tr><td class="k">Reference</td><td class="v">#MT-8492A</td></tr>
      </table>
    </div>
  </div>

  <h2>4. Complete 51-Email Assignment Map (P0 · P1 · P2)</h2>
  <p class="sub">System B transactional emails stay clean without mascots; System A lifecycle emails receive the matching Server Room mascot pose/combo.</p>
  <table class="map">
    <thead><tr><th>ID</th><th>Email Name</th><th>System</th><th>Mascot Pose / Combo</th><th>Top-Right Pill + Icon</th></tr></thead>
    <tbody>
      ${ALL_TEMPLATES.map((t) => {
        const a = ASSIGNMENTS[t.id] || { mascot: '—', pill: '—' };
        return `<tr>
          <td><strong>${t.id}</strong></td>
          <td>${t.name}</td>
          <td>${t.system === 'lifecycle' ? 'System A' : 'System B'}</td>
          <td><code>${a.mascot}</code></td>
          <td>${a.pill}</td>
        </tr>`;
      }).join('')}
    </tbody>
  </table>
</main>
</body>
</html>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`Generated showcase -> ${path.relative(ROOT, OUT)}`);
