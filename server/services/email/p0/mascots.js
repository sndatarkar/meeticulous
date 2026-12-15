/**
 * server/services/email/p0/mascots.js
 *
 * Official api.meeticulous.com Server Room mascots (Pal, Rupy, Ankur, Tara)
 * rendered as crisp, self-contained inline SVGs with pose/expression presets
 * and duo/squad combos, plus 14px stroke-matched Lucide pill icons.
 *
 * Per design-system/BRAND_RULES.md, the 4 official mascots are the one
 * sanctioned multicoloured exception to the flat maroon/cream palette.
 */
'use strict';

const MASCOTS = {
  pal:   { id: 'pal',   name: 'Pal',   color: '#3B82F6', shade: '#1D4ED8', face: '#F7E7C6', accent: '#FF6B8B' },
  rupy:  { id: 'rupy',  name: 'Rupy',  color: '#F97316', shade: '#C2410C', face: '#F7E7C6', accent: '#FED7AA' },
  ankur: { id: 'ankur', name: 'Ankur', color: '#84CC16', shade: '#4D7C0F', face: '#ECFCCB', accent: '#22C55E' },
  tara:  { id: 'tara',  name: 'Tara',  color: '#9333EA', shade: '#6B21A8', face: '#F7E7C6', accent: '#D8B4FE' },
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

function mascotGroup(agent, { expression = 'happy', pose = 'idle', uid = '1', x = 0, y = 0, scale = 1 } = {}) {
  const m = MASCOTS[agent] || MASCOTS.pal;
  const gid = `mt-g-${m.id}-${uid}`;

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
    back =
      `<ellipse cx="80" cy="64" rx="13.5" ry="7" fill="${m.color}" stroke="${INK}" stroke-width="1.6" transform="rotate(-22 80 64)"/>` +
      `<path d="M 76 59 L 79 70 M 83 56 L 86 67" stroke="#7C2D12" stroke-width="3" stroke-linecap="round"/>` +
      `<circle cx="32" cy="28" r="9.5" fill="${m.face}" stroke="${INK}" stroke-width="1.6"/><circle cx="32" cy="28.5" r="5.5" fill="${m.color}"/>` +
      `<circle cx="68" cy="28" r="9.5" fill="${m.face}" stroke="${INK}" stroke-width="1.6"/><circle cx="68" cy="28.5" r="5.5" fill="${m.color}"/>`;
  } else if (m.id === 'ankur') {
    back =
      `<path d="M 50 27 L 50 23" stroke="#15803D" stroke-width="2.4" stroke-linecap="round"/>` +
      `<ellipse cx="42" cy="20" rx="9.5" ry="4.8" fill="#22C55E" stroke="${INK}" stroke-width="1.3" transform="rotate(34 42 20)"/>` +
      `<ellipse cx="58" cy="20.5" rx="8.5" ry="4.4" fill="#4ADE80" stroke="${INK}" stroke-width="1.3" transform="rotate(-34 58 20.5)"/>`;
  }

  const body =
    m.id === 'tara'
      ? `<path d="${TARA_STAR}" fill="url(#${gid})" stroke="${m.color}" stroke-width="5" stroke-linejoin="round"/>`
      : `<rect x="22" y="26" width="56" height="53" rx="25" fill="url(#${gid})" stroke="${INK}" stroke-width="1.8"/>`;

  let eyes = '';
  if (expression === 'excited') {
    eyes = `<g stroke="#1E1B2E" stroke-width="2.4" stroke-linecap="round" fill="none"><path d="M 38.5 51 A 3.6 3.6 0 0 1 45.5 51"/><path d="M 54.5 51 A 3.6 3.6 0 0 1 61.5 51"/></g>`;
  } else if (expression === 'wink') {
    eyes = `<g fill="#1E1B2E"><ellipse cx="42" cy="50.5" rx="2.6" ry="4.2"/><circle cx="41" cy="49" r="1" fill="#FFFFFF"/></g><path d="M 54.5 51 A 3.6 3.6 0 0 1 61.5 51" stroke="#1E1B2E" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
  } else if (expression === 'curious') {
    eyes = `<g fill="#1E1B2E"><ellipse cx="42" cy="50" rx="2.8" ry="4.5"/><circle cx="41" cy="48.5" r="1.1" fill="#FFFFFF"/><ellipse cx="58" cy="50" rx="2.8" ry="4.5"/><circle cx="57" cy="48.5" r="1.1" fill="#FFFFFF"/></g><path d="M 54 42 Q 58 40 62 42" stroke="#1E1B2E" stroke-width="1.8" stroke-linecap="round" fill="none"/>`;
  } else {
    eyes = `<g fill="#1E1B2E"><ellipse cx="42" cy="50.5" rx="2.6" ry="4.2"/><circle cx="41" cy="49" r="1" fill="#FFFFFF"/><ellipse cx="58" cy="50.5" rx="2.6" ry="4.2"/><circle cx="57" cy="49" r="1" fill="#FFFFFF"/></g>`;
  }

  let mouth = `<path d="M 46.2 56 A 3.8 3.8 0 0 0 53.8 56 Z" fill="#1E1B2E"/><path d="M 48 58.6 A 2.1 2.1 0 0 1 52 58.6 Z" fill="#FB7185"/>`;
  if (expression === 'curious') {
    mouth = `<circle cx="50" cy="58" r="2.2" fill="#1E1B2E"/>`;
  } else if (expression === 'proud') {
    mouth = `<path d="M 45 56 Q 50 61 55 56" stroke="#1E1B2E" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;
  }

  const glasses =
    m.id === 'tara'
      ? `<g stroke="#18181B" stroke-width="2.4" fill="none"><circle cx="42" cy="50.5" r="7"/><circle cx="58" cy="50.5" r="7"/><line x1="49" y1="50.5" x2="51" y2="50.5"/></g>`
      : '';

  let arms =
    `<ellipse cx="23" cy="57" rx="7.2" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-18 23 57)"/>` +
    `<ellipse cx="77" cy="57" rx="7.2" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(18 77 57)"/>`;
  if (pose === 'wave') {
    arms =
      `<ellipse cx="23" cy="57" rx="7.2" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-18 23 57)"/>` +
      `<ellipse cx="81" cy="43" rx="7.5" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-48 81 43)"/>`;
  } else if (pose === 'cheer') {
    arms =
      `<ellipse cx="19" cy="43" rx="7.5" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(46 19 43)"/>` +
      `<ellipse cx="81" cy="43" rx="7.5" ry="4.5" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-46 81 43)"/>`;
  } else if (pose === 'peek') {
    arms =
      `<ellipse cx="28" cy="65" rx="7" ry="4.4" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(12 28 65)"/>` +
      `<ellipse cx="72" cy="65" rx="7" ry="4.4" fill="${m.color}" stroke="${INK}" stroke-width="1.2" transform="rotate(-12 72 65)"/>`;
  }

  return `<g transform="translate(${x} ${y}) scale(${scale})">` +
    `<defs><radialGradient id="${gid}" cx="38%" cy="30%" r="72%"><stop offset="0%" stop-color="${m.color}"/><stop offset="100%" stop-color="${m.shade}"/></radialGradient></defs>` +
    `<ellipse cx="50" cy="90" rx="24" ry="6.5" fill="rgba(43,10,20,0.14)"/>` +
    `${back}` +
    `<g fill="${m.shade}"><rect x="33" y="74" width="12" height="10" rx="5"/><rect x="55" y="74" width="12" height="10" rx="5"/></g>` +
    `${body}` +
    `<rect x="31" y="39" width="38" height="27" rx="13" fill="${m.face}"/>` +
    `<ellipse cx="37" cy="56" rx="3.4" ry="2" fill="#FF9FB0" opacity="0.65"/>` +
    `<ellipse cx="63" cy="56" rx="3.4" ry="2" fill="#FF9FB0" opacity="0.65"/>` +
    `${eyes}${mouth}${glasses}${arms}</g>`;
}

const SPARKLES =
  `<g fill="#F6C35A"><path d="M18 22 L20 16 L22 22 L28 24 L22 26 L20 32 L18 26 L12 24 Z"/>` +
  `<circle cx="146" cy="24" r="3.5" fill="#FF9FB0"/>` +
  `<path d="M132 16 L133.5 11 L135 16 L140 17.5 L135 19 L133.5 24 L132 19 L127 17.5 Z"/></g>`;

const escAttr = (s) => String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function renderMascotSvg(preset = 'ankur-wave', alt = 'Meeticulous mascot') {
  const a = escAttr(alt);
  switch (preset) {
    case 'ankur-wave':
      return `<svg role="img" aria-label="${a}" data-em="mascot-ankur-wave" width="118" height="100" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${mascotGroup('ankur', { expression: 'happy', pose: 'wave', uid: 'aw', x: 15, y: 6, scale: 1 })}<path d="M104 28 Q110 22 106 16" stroke="#960D32" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M111 32 Q117 26 113 20" stroke="#E0506F" stroke-width="2" stroke-linecap="round" fill="none"/></svg>`;
    case 'ankur-pal-celebrate':
      return `<svg role="img" aria-label="${a}" data-em="mascot-ankur-pal-celebrate" width="144" height="96" viewBox="0 0 168 110" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${SPARKLES}${mascotGroup('ankur', { expression: 'excited', pose: 'cheer', uid: 'apc1', x: 4, y: 12, scale: 0.92 })}${mascotGroup('pal', { expression: 'excited', pose: 'cheer', uid: 'apc2', x: 74, y: 12, scale: 0.92 })}</svg>`;
    case 'pal-curious':
      return `<svg role="img" aria-label="${a}" data-em="mascot-pal-curious" width="118" height="100" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${mascotGroup('pal', { expression: 'curious', pose: 'peek', uid: 'pc', x: 15, y: 8, scale: 1 })}<text x="98" y="34" font-family="Poppins,sans-serif" font-weight="800" font-size="20" fill="#960D32">?</text></svg>`;
    case 'pal-happy':
      return `<svg role="img" aria-label="${a}" data-em="mascot-pal-happy" width="118" height="100" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${mascotGroup('pal', { expression: 'wink', pose: 'wave', uid: 'ph', x: 15, y: 6, scale: 1 })}</svg>`;
    case 'pal-ankur-team':
      return `<svg role="img" aria-label="${a}" data-em="mascot-pal-ankur-team" width="144" height="96" viewBox="0 0 168 110" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${mascotGroup('pal', { expression: 'happy', pose: 'wave', uid: 'pat1', x: 4, y: 10, scale: 0.92 })}${mascotGroup('ankur', { expression: 'happy', pose: 'idle', uid: 'pat2', x: 74, y: 10, scale: 0.92 })}</svg>`;
    case 'rupy-proud':
      return `<svg role="img" aria-label="${a}" data-em="mascot-rupy-proud" width="118" height="100" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${mascotGroup('rupy', { expression: 'proud', pose: 'wave', uid: 'rp', x: 12, y: 6, scale: 1 })}<circle cx="106" cy="30" r="9" fill="#F6C35A" stroke="#5A3A00" stroke-width="1.5"/><text x="102" y="34" font-family="Poppins,sans-serif" font-weight="800" font-size="11" fill="#5A3A00">&#8377;</text></svg>`;
    case 'tara-starry':
      return `<svg role="img" aria-label="${a}" data-em="mascot-tara-starry" width="118" height="100" viewBox="0 0 130 110" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${mascotGroup('tara', { expression: 'excited', pose: 'cheer', uid: 'ts', x: 15, y: 8, scale: 1 })}<path d="M104 20 L106 14 L108 20 L114 22 L108 24 L106 30 L104 24 L98 22 Z" fill="#F6C35A"/></svg>`;
    case 'squad-wave':
      return `<svg role="img" aria-label="${a}" data-em="mascot-squad-wave" width="188" height="72" viewBox="0 0 240 92" xmlns="http://www.w3.org/2000/svg" style="display:block;max-width:100%;height:auto;">${mascotGroup('ankur', { expression: 'happy', pose: 'wave', uid: 'sq1', x: 0, y: 12, scale: 0.72 })}${mascotGroup('pal', { expression: 'excited', pose: 'cheer', uid: 'sq2', x: 56, y: 8, scale: 0.74 })}${mascotGroup('rupy', { expression: 'proud', pose: 'idle', uid: 'sq3', x: 112, y: 12, scale: 0.72 })}${mascotGroup('tara', { expression: 'happy', pose: 'wave', uid: 'sq4', x: 168, y: 10, scale: 0.73 })}</svg>`;
    default:
      return renderMascotSvg('ankur-wave', alt);
  }
}

// ── Crisp 14px Lucide-style inline SVG icons for top-right pills ────────────
const PILL_ICON_PATHS = {
  'badge-check':
    '<path d="M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z"/><path d="m9 12 2 2 4-4"/>',
  'credit-card':
    '<rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>',
  clock:
    '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  'calendar-plus':
    '<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M12 14v4"/><path d="M10 16h4"/>',
  'shield-check':
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  'alert-circle':
    '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  users:
    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  'message-circle':
    '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  gift:
    '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
  'share-2':
    '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/>',
};

function renderPillIcon(name = 'badge-check', color = '#2B0A14', size = 13) {
  const inner = PILL_ICON_PATHS[name] || PILL_ICON_PATHS['badge-check'];
  const icon = PILL_ICON_PATHS[name] ? name : 'badge-check';
  return `<svg aria-hidden="true" data-em="ic-${icon}-${color.slice(1).toLowerCase()}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;margin-right:5px;">${inner}</svg>`;
}

module.exports = { renderMascotSvg, renderPillIcon, PILL_ICON_PATHS };
