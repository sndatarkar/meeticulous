/**
 * emailComponents.js — the Loop & Slot email component catalogue.
 *
 * Every component returns an Outlook-safe HTML string for the BODY cell that emailLayout
 * wraps (the layout owns the 40px side padding, so components never pad sideways).
 * Rules (design-system/BRAND_RULES.md + readme "Email tokens"):
 *   • Colour, font and radius come ONLY from emailTokens.generated.js. No hex here
 *     (guarded by tests/unit/emailBrand.test.js).
 *   • Tables + solid backgrounds. Buttons have a VML twin for Outlook.
 *   • Dark mode: the `mt-*` classes are restyled by the layout's prefers-color-scheme block.
 *   • Values a caller passes are escaped; {{placeholders}} pass through untouched and are
 *     resolved later by placeholderResolver.
 *   • Pink dot = booked (data, never decoration). Marigold = an open slot only.
 *
 * The first block is the catalogue. The second keeps the pre-2026-12 export names
 * (bookingCard, infoCard, otpBox, …) as thin aliases onto it, so template rows an admin
 * edited in the old design still render, on the new tokens.
 */

'use strict';

const { color: C, font: F, radius: R } = require('./emailTokens.generated');

const FONT = F.body;
const ASSETS = 'https://meeticulous.com/images/email/ds';
const asset = (name) => `${ASSETS}/${name}.png`;

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tbl = (inner, style = '', attrs = '') =>
  `<table role="presentation" ${/width=/.test(attrs) ? '' : 'width="100%" '}cellpadding="0" cellspacing="0" border="0" ${attrs} style="border-collapse:separate;${style}">${inner}</table>`;
const block = (inner, top = 24) => `<div style="margin:${top}px 0 0;">${inner}</div>`;
const txt = {
  h3: (s) => `<div class="mt-fg1" style="font:600 16px/1.4 ${F.body};color:${C.fg1};">${s}</div>`,
  p: (s, size = 14) => `<div class="mt-fg2" style="font:400 ${size}px/1.6 ${F.body};color:${C.fg2};">${s}</div>`,
  link: (label, url) => `<a href="${esc(url)}" class="mt-link" style="font:600 14px/1.6 ${F.body};color:${C.fgBrand};text-decoration:none;">${esc(label)}&nbsp;&rarr;</a>`,
};
const icon = (name, size = 24, white = false) =>
  `<img src="${asset('lu-' + name + (white ? '-white' : ''))}" width="${size}" height="${size}" alt="" style="display:block;border:0;width:${size}px;height:${size}px;">`;
const glyph = (name, size = 40) =>
  `<img src="${asset('gl-' + name)}" width="${size}" height="${size}" alt="" style="display:block;border:0;width:${size}px;height:${size}px;">`;
const avatar = (initials, size = 40) =>
  `<div style="width:${size}px;height:${size}px;border-radius:${R.radiusPill};background:${C.bgBrand};text-align:center;font:600 ${Math.round(size * 0.38)}px/${size}px ${F.body};color:${C.fgOnBrand};">${esc(initials)}</div>`;
const tile = (inner, size = 48) =>
  `<div class="mt-soft" style="width:${size}px;height:${size}px;border-radius:${R.radiusMd};background:${C.bgBlush};">${tbl(`<tr><td align="center" valign="middle" height="${size}" style="height:${size}px;">${inner}</td></tr>`)}</div>`;
const soft = (inner, pad = '18px 22px', radius = R.radiusLg) =>
  tbl(`<tr><td class="mt-soft" style="background:${C.bgBlush};border-radius:${radius};padding:${pad};">${inner}</td></tr>`);

// ── Type ─────────────────────────────────────────────────────────────────────

/** Hero: optional eyebrow, Bricolage 800 title, the ONE Instrument Serif phrase, lead. */
function hero({ eyebrow, title, accent, lead } = {}) {
  return `${eyebrow ? `<p class="mt-fg2" style="margin:0 0 10px;font:600 13px/1.4 ${F.body};color:${C.fg2};">${esc(eyebrow)}</p>` : ''}
  <h1 class="mt-h mt-h1" style="margin:0;font-family:${F.display};font-weight:800;font-size:34px;line-height:1.08;letter-spacing:-0.03em;color:${C.fgBrand};">${esc(title)}${accent ? ` <span class="mt-fg1" style="font-family:${F.script};font-style:italic;font-weight:400;font-size:1.08em;letter-spacing:0;color:${C.fg1};">${esc(accent)}</span>` : ''}</h1>
  ${lead ? `<p class="mt-fg1" style="margin:14px 0 0;font:400 16px/1.6 ${F.body};color:${C.fg1};">${lead}</p>` : ''}`;
}
/** Body paragraph. html is trusted template markup (may hold {{tokens}}). */
const text = (html, { muted = false, size = 16, top = 16 } = {}) =>
  `<p class="${muted ? 'mt-fg2' : 'mt-fg1'}" style="margin:${top}px 0 0;font:400 ${size}px/1.6 ${F.body};color:${muted ? C.fg2 : C.fg1};">${html}</p>`;
const subhead = (s, top = 24) => block(`<div class="mt-h" style="font-family:${F.display};font-weight:800;font-size:20px;line-height:1.2;letter-spacing:-0.02em;color:${C.fgBrand};">${esc(s)}</div>`, top);

// ── Buttons ──────────────────────────────────────────────────────────────────

/** Bulletproof pill: VML roundrect for Outlook, padded cell elsewhere. 52px tall (>=44 tap).
 *  variant: primary (maroon) · secondary (2px outline) · cream (on a maroon band). */
function button({ label, url, variant = 'primary', top = 24 } = {}) {
  if (!label || !url) return '';
  const fill = variant === 'primary' ? C.bgBrand : variant === 'cream' ? C.mtCream : C.bgSurface;
  const fg = variant === 'primary' ? C.fgOnBrand : C.fgBrand;
  const bd = variant === 'cream' ? C.mtCream : C.bgBrand;
  const w = Math.max(180, Math.round(String(label).length * 9.2 + 64));
  return `<div class="mt-btn-row" style="margin:${top}px 0 0;">
  <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="${esc(url)}" style="height:52px;v-text-anchor:middle;width:${w}px;" arcsize="50%" strokecolor="${bd}" strokeweight="2px" fillcolor="${fill}"><center style="color:${fg};font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">${esc(label)}</center></v:roundrect><![endif]-->
  <!--[if !mso]><!--><table role="presentation" cellpadding="0" cellspacing="0" border="0" class="mt-btn-wrap"><tr><td align="center" style="border-radius:${R.radiusPill};background:${fill};border:2px solid ${bd};">
    <a href="${esc(url)}" class="mt-btn" style="display:inline-block;padding:14px 30px;font:600 16px/20px ${F.body};color:${fg};text-decoration:none;border-radius:${R.radiusPill};">${esc(label)}</a>
  </td></tr></table><!--<![endif]-->
  </div>`;
}
/** Inline pill for use inside a panel (no VML; the panel already degrades in Outlook). */
function pill(label, url, variant = 'primary') {
  const fill = variant === 'primary' ? C.bgBrand : variant === 'cream' ? C.mtCream : C.bgSurface;
  const fg = variant === 'primary' ? C.fgOnBrand : C.fgBrand;
  const bd = variant === 'cream' ? C.mtCream : C.bgBrand;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;"><tr><td align="center" style="border-radius:${R.radiusPill};background:${fill};border:2px solid ${bd};">
  <a href="${esc(url)}" style="display:inline-block;padding:12px 24px;font:600 15px/20px ${F.body};color:${fg};text-decoration:none;border-radius:${R.radiusPill};white-space:nowrap;">${esc(label)}</a></td></tr></table>`;
}
const buttonPair = (a, b) => block(`${pill(a.label, a.url)}&nbsp;&nbsp;${pill(b.label, b.url, 'secondary')}`, 18);
const linkRow = (label, url) => block(`<div style="text-align:center;">${txt.link(label, url)}</div>`, 14);

// ── Booking ──────────────────────────────────────────────────────────────────

/** The booking atom, shaped like a booked slot cell: maroon day block + pink dot, then facts.
 *  state: booked (maroon + pink dot) · open (marigold). */
function slotCard({ dow, day, mon, title, withName, facts = [], state = 'booked' } = {}) {
  const booked = state === 'booked';
  const cellBg = booked ? C.statusBookedBg : C.statusOpen;
  const cellFg = booked ? C.fgOnBrand : C.statusOpenFg;
  const small = booked ? C.fgOnBrand2 : cellFg;
  return block(tbl(`<tr>
    <td width="96" valign="middle" align="center" bgcolor="${cellBg}" style="width:96px;background:${cellBg};border-radius:${R.slotRadius} 0 0 ${R.slotRadius};padding:16px 0;">
      <div style="font:600 12px/1.2 ${F.body};color:${small};">${esc(dow)}</div>
      <div style="font-family:${F.display};font-weight:800;font-size:40px;line-height:1;letter-spacing:-0.03em;color:${cellFg};padding:4px 0 2px;">${esc(day)}</div>
      <div style="font:600 12px/1.2 ${F.body};color:${small};">${esc(mon)}</div>
      ${booked ? `<div style="margin:8px auto 0;width:10px;height:10px;border-radius:${R.radiusPill};background:${C.statusBooked};font-size:0;line-height:0;">&nbsp;</div>` : ''}
    </td>
    <td valign="middle" class="mt-soft" style="background:${C.bgBlush};border-radius:0 ${R.slotRadius} ${R.slotRadius} 0;padding:16px 20px;">
      <div class="mt-fg1" style="font:600 17px/1.35 ${F.body};color:${C.fg1};">${esc(title)}</div>
      ${withName ? `<div class="mt-fg2" style="font:400 14px/1.5 ${F.body};color:${C.fg2};">with ${esc(withName)}</div>` : ''}
      ${facts.length ? `<div class="mt-fg1" style="margin-top:8px;font:500 14px/1.5 ${F.body};color:${C.fg1};">${facts.filter(Boolean).map(esc).join(' &middot; ')}</div>` : ''}
    </td></tr>`));
}
/** Status tags under a slot card. list: ['Paid ₹1,500', 'Google Meet'] or [{label}]. */
function tags(list = []) {
  const items = (list || []).map((t) => (t && t.label) || t).filter(Boolean);
  if (!items.length) return '';
  return block(items.map((t) => `<span class="mt-soft mt-fg1" style="display:inline-block;margin:0 6px 6px 0;padding:4px 12px;border-radius:${R.radiusPill};background:${C.bgBlush};font:600 13px/1.5 ${F.body};color:${C.fg1};">${esc(t)}</span>`).join(''), 12);
}
/** Was → now (reschedule). Old = empty slot outline, struck through; new = booked (pink dot). */
function timeline(points = []) {
  return block(tbl(points.map((p, i) => {
    const now = p.state === 'now';
    const dot = now ? `background:${C.statusBookedBg};border:2px solid ${C.statusBookedBg};` : `background:${C.bgSurface};border:2px solid ${C.slotLine};`;
    return `<tr><td width="22" valign="top" align="center">
      <div style="width:16px;height:16px;border-radius:${R.radiusPill};${dot}box-sizing:border-box;margin-top:4px;">${now ? `<div style="width:6px;height:6px;margin:3px auto 0;border-radius:${R.radiusPill};background:${C.statusBooked};font-size:0;line-height:0;">&nbsp;</div>` : ''}</div>
      ${i < points.length - 1 ? `<div style="width:2px;height:44px;margin:4px auto;background:${C.slotLine};font-size:0;line-height:0;">&nbsp;</div>` : ''}</td>
      <td valign="top" style="padding:0 0 12px 12px;"><div class="mt-fg2" style="font:600 12px/1.6 ${F.body};letter-spacing:0.05em;text-transform:uppercase;color:${C.fg2};">${esc(p.label)}</div>
      <div class="mt-fg1" style="font:${now ? 600 : 400} 16px/1.4 ${F.body};color:${now ? C.fg1 : C.fg2};${now ? '' : 'text-decoration:line-through;'}">${esc(p.title)}</div></td></tr>`;
  }).join('')));
}

// ── Facts, money, lists ──────────────────────────────────────────────────────

/** Label/value rows with hairlines between. Values must be honest (never a dash or ₹0 stand-in). */
function kvRows(rows = [], { top = 20 } = {}) {
  const list = (rows || []).filter(Boolean);
  if (!list.length) return '';
  const line = (i) => (i ? `border-top:1px solid ${C.border1};` : '');
  return block(tbl(list.map(([k, v], i) => `<tr>
    <td class="mt-fg2 mt-line" valign="top" style="padding:12px 12px 12px 0;${line(i)}font:400 14px/1.5 ${F.body};color:${C.fg2};">${esc(k)}</td>
    <td align="right" valign="top" class="mt-fg1 mt-line" style="padding:12px 0;${line(i)}font:500 14px/1.5 ${F.body};color:${C.fg1};">${esc(v)}</td></tr>`).join('')), top);
}
/** kvRows on a blush panel with a small eyebrow (ref: payment details). */
function detailsPanel({ eyebrow, rows = [] } = {}) {
  const list = (rows || []).filter(Boolean);
  if (!list.length) return '';
  const line = (i) => (i ? `border-top:1px solid ${C.border1};` : '');
  return block(soft(`${eyebrow ? `<div class="mt-fg2" style="font:600 12px/1.4 ${F.body};letter-spacing:0.06em;text-transform:uppercase;color:${C.fg2};padding-bottom:6px;">${esc(eyebrow)}</div>` : ''}
    ${tbl(list.map(([k, v], i) => `<tr><td class="mt-fg2 mt-line" valign="top" style="padding:10px 12px 10px 0;${line(i)}font:400 14px/1.5 ${F.body};color:${C.fg2};">${esc(k)}</td>
      <td align="right" valign="top" class="mt-fg1 mt-line" style="padding:10px 0;${line(i)}font:600 14px/1.5 ${F.body};color:${C.fg1};">${esc(v)}</td></tr>`).join(''))}`, '18px 22px 8px'));
}
/** Lines, tax, then a 2px ink rule and the total in display type. */
function receipt({ lines = [], tax = [], total, meta = [] } = {}) {
  const row = (k, v, strong) => `<tr>
    <td class="${strong ? 'mt-fg1' : 'mt-fg2'}" style="padding:8px 0;font:${strong ? 600 : 400} 15px/1.5 ${F.body};color:${strong ? C.fg1 : C.fg2};">${esc(k)}</td>
    <td align="right" class="mt-fg1" style="padding:8px 0;white-space:nowrap;font:500 15px/1.5 ${F.body};color:${C.fg1};">${esc(v)}</td></tr>`;
  return block(tbl(`<tr><td class="mt-soft" style="background:${C.bgPage};border-radius:${R.radiusLg};padding:20px 24px;">
      ${tbl(lines.map(([k, v]) => row(k, v, true)).join('') + tax.map(([k, v]) => row(k, v)).join('') + (total ? `
      <tr><td colspan="2" class="mt-rule" style="padding:10px 0 0;border-bottom:2px solid ${C.borderStrong};font-size:0;line-height:0;">&nbsp;</td></tr>
      <tr><td class="mt-fg1" style="padding:14px 0 0;font:600 15px/1.4 ${F.body};color:${C.fg1};">${esc(total[0])}</td>
        <td align="right" class="mt-h" style="padding:14px 0 0;white-space:nowrap;font-family:${F.display};font-weight:800;font-size:28px;line-height:1;letter-spacing:-0.02em;color:${C.fgBrand};">${esc(total[1])}</td></tr>` : ''))}
    </td></tr>`) + (meta.length ? `<p class="mt-fg2" style="margin:12px 0 0;font:400 13px/1.6 ${F.body};color:${C.fg2};">${meta.map(esc).join(' &middot; ')}</p>` : ''));
}
/** Amount in display type with a 2px rule (ref: ride receipt). */
function totalHero({ label, amount, sub } = {}) {
  return block(tbl(`<tr><td class="mt-fg1" style="font:600 18px/1.3 ${F.body};color:${C.fg1};">${esc(label)}</td>
    <td align="right" class="mt-h" style="white-space:nowrap;font-family:${F.display};font-weight:800;font-size:36px;line-height:1;letter-spacing:-0.03em;color:${C.fgBrand};">${esc(amount)}</td></tr>
    ${sub ? `<tr><td colspan="2" class="mt-fg2" style="padding-top:6px;font:400 13px/1.5 ${F.body};color:${C.fg2};">${esc(sub)}</td></tr>` : ''}
    <tr><td colspan="2" class="mt-rule" style="padding-top:16px;border-bottom:2px solid ${C.borderStrong};font-size:0;line-height:0;">&nbsp;</td></tr>`));
}
/** One row per thing bought: title, reference under it, value right. */
function itemList(items = []) {
  const line = (i) => (i ? `border-top:1px solid ${C.border1};` : '');
  return block(soft(tbl(items.map((it, i) => `<tr><td class="mt-line" style="padding:14px 0;${line(i)}">${txt.h3(esc(it.title))}${it.sub ? txt.p(esc(it.sub), 13) : ''}</td>
    <td align="right" valign="top" class="mt-fg1 mt-line" style="padding:14px 0;${line(i)}white-space:nowrap;font:600 15px/1.4 ${F.body};color:${C.fg1};">${esc(it.value || '')}</td></tr>`).join('')), '6px 22px'));
}
/** Two boxes and an operator; the answer box in maroon. Honest figures only. */
function compareBoxes({ left, right, op = '&rarr;', note } = {}) {
  const box = (b, strong) => `<td class="mt-stack" valign="top" width="46%">${tbl(`<tr><td class="${strong ? '' : 'mt-soft'}" style="border-radius:${R.radiusLg};padding:18px;background:${strong ? C.bgBrand : C.bgBlush};">
    <div class="${strong ? '' : 'mt-fg2'}" style="font:500 13px/1.4 ${F.body};color:${strong ? C.fgOnBrand2 : C.fg2};">${esc(b.label)}</div>
    <div class="${strong ? '' : 'mt-h'}" style="font-family:${F.display};font-weight:800;font-size:28px;line-height:1.2;letter-spacing:-0.02em;color:${strong ? C.fgOnBrand : C.fgBrand};padding-top:4px;">${esc(b.value)}</div></td></tr>`)}</td>`;
  return block(tbl(`<tr>${box(left)}<td class="mt-stack mt-fg2" width="8%" align="center" valign="middle" style="padding:8px 0;font:600 22px/1 ${F.body};color:${C.fg2};">${op}</td>${box(right, true)}</tr>`) +
    (note ? `<div class="mt-fg2" style="padding-top:10px;font:400 13px/1.5 ${F.body};color:${C.fg2};">${esc(note)}</div>` : ''));
}
/** Starter vs Pro. The recommended plan is ringed in maroon. Stacks on mobile. */
function planCompare(plans = []) {
  const col = (p) => `<td class="mt-stack" valign="top" width="50%" style="padding:0 6px 12px;">
    ${tbl(`<tr><td class="${p.best ? '' : 'mt-soft'}" style="border-radius:${R.radiusXl};padding:20px;${p.best ? `border:2px solid ${C.bgBrand};background:${C.bgSurface};` : `border:2px solid ${C.bgBlush};background:${C.bgBlush};`}">
      ${p.best ? `<span style="display:inline-block;margin-bottom:10px;padding:3px 10px;border-radius:${R.radiusPill};background:${C.bgBrand};font:600 12px/1.5 ${F.body};color:${C.fgOnBrand};">Best for you</span>` : ''}
      <div class="mt-fg1" style="font:600 17px/1.3 ${F.body};color:${C.fg1};">${esc(p.name)}</div>
      <div class="mt-h" style="font-family:${F.display};font-weight:800;font-size:28px;line-height:1.2;letter-spacing:-0.02em;color:${C.fgBrand};padding:4px 0 2px;">${esc(p.price)}</div>
      <div class="mt-fg2" style="font:400 13px/1.5 ${F.body};color:${C.fg2};padding-bottom:10px;">${esc(p.per)}</div>
      ${(p.points || []).map((x) => `<div class="mt-fg1" style="font:400 14px/1.5 ${F.body};color:${C.fg1};padding:3px 0;">&#10003;&nbsp; ${esc(x)}</div>`).join('')}
    </td></tr>`)}</td>`;
  return `<div style="margin:24px -6px 0;">${tbl(`<tr>${plans.map(col).join('')}</tr>`)}</div>`;
}

// ── Notices and steps ────────────────────────────────────────────────────────

/** One sentence + optional link on blush. Never a full-width coloured banner. */
const notice = (html) => block(soft(`<span class="mt-fg1" style="font:400 14px/1.6 ${F.body};color:${C.fg1};">${html}</span>`, '14px 18px', R.radiusMd));
/** The date is the headline of the notice (failed payment, halted plan, payout on hold). */
function deadlineNotice({ label, date, html } = {}) {
  return block(soft(`<div class="mt-fg2" style="font:600 13px/1.4 ${F.body};color:${C.fg2};">${esc(label)}</div>
    <div class="mt-h" style="font-family:${F.display};font-weight:800;font-size:26px;line-height:1.15;letter-spacing:-0.02em;color:${C.fgBrand};padding:2px 0 6px;">${esc(date)}</div>
    <div class="mt-fg1" style="font:400 14px/1.6 ${F.body};color:${C.fg1};">${html}</div>`));
}
/** Bullets (rose dot) or numbered steps (maroon disc). items are trusted template markup. */
function bulletList(items = [], { numbered = false, top = 12 } = {}) {
  return block(tbl(items.map((it, i) => `<tr><td width="28" valign="top" style="padding:6px 0;">
    ${numbered ? `<div style="width:24px;height:24px;border-radius:${R.radiusPill};background:${C.bgBrand};text-align:center;font:600 13px/24px ${F.body};color:${C.fgOnBrand};">${i + 1}</div>`
      : `<div style="margin-top:9px;width:8px;height:8px;border-radius:${R.radiusPill};background:${C.mtRose};font-size:0;line-height:0;">&nbsp;</div>`}</td>
    <td valign="top" class="mt-fg1" style="padding:6px 0 6px 8px;font:400 15px/1.6 ${F.body};color:${C.fg1};">${it}</td></tr>`).join('')), top);
}
const ps = (html) => text(`<b>P.S.</b> ${html}`, { muted: true, size: 14, top: 20 });
/** Steps as slot cells: done = booked (maroon), next = open (marigold), todo = empty outline. */
function progress(steps = []) {
  return block(tbl(steps.map((s) => {
    const st = s.state;
    const bg = st === 'done' ? C.statusBookedBg : st === 'next' ? C.statusOpen : C.bgSurface;
    const bd = st === 'todo' ? C.slotLine : bg;
    const fg = st === 'done' ? C.fgOnBrand : st === 'next' ? C.statusOpenFg : C.fg2;
    return `<tr><td width="44" valign="top" style="padding:0 0 12px;">
      <div style="width:40px;height:40px;border-radius:${R.radiusMd};background:${bg};border:2px solid ${bd};box-sizing:border-box;text-align:center;font:600 15px/36px ${F.body};color:${fg};">${st === 'done' ? '&#10003;' : esc(s.n)}</div></td>
      <td valign="top" style="padding:2px 0 12px 14px;">${txt.h3(esc(s.title))}${s.sub ? txt.p(esc(s.sub)) : ''}</td></tr>`;
  }).join('')));
}
/** Official dashboard glyph in a blush tile, title, line, link. */
function iconList(rows = []) {
  return block(tbl(rows.map((r) => `<tr><td width="56" valign="top" style="padding:0 0 18px;">${tile(glyph(r.glyph, 32))}</td>
    <td valign="top" style="padding:2px 0 18px 14px;">${txt.h3(esc(r.title))}${txt.p(esc(r.text))}${r.link ? `<div style="padding-top:4px;">${txt.link(r.link, r.url)}</div>` : ''}</td></tr>`).join('')));
}
/** Plain facts, each with a Lucide icon (gifts, trials). rows: [[icon, title, sub]]. */
function factRows(rows = []) {
  return block(tbl(rows.map(([ic, title, sub]) => `<tr><td width="36" valign="top" style="padding:8px 0;">${icon(ic, 24)}</td>
    <td valign="top" style="padding:8px 0 8px 8px;">${txt.h3(esc(title))}${sub ? txt.p(esc(sub)) : ''}</td></tr>`).join('')));
}
/** Official illustration beside each point. Stacks on mobile. */
function featureRows(rows = []) {
  return block(tbl(rows.map((r) => `<tr><td class="mt-stack" width="150" valign="middle" style="padding:0 0 22px;"><img src="${asset(`mt-illo-${r.illo}-light`)}" width="132" alt="" style="display:block;border:0;width:132px;height:auto;"></td>
    <td class="mt-stack" valign="middle" style="padding:0 0 22px 8px;">${txt.h3(esc(r.title))}${txt.p(esc(r.text))}</td></tr>`).join('')));
}
/** Three equal tiles, glyph + label. Stacks on mobile. */
function tileRow(tiles = []) {
  return `<div style="margin:24px -6px 0;">${tbl(`<tr>${tiles.map((t) => `<td class="mt-stack" width="33%" valign="top" style="padding:0 6px 12px;">
    ${tbl(`<tr><td align="center" class="mt-soft" style="background:${C.bgBlush};border-radius:${R.radiusLg};padding:18px 10px;text-align:center;">
      <div style="display:inline-block;">${glyph(t.glyph, 36)}</div><div class="mt-fg1" style="padding-top:8px;font:600 14px/1.4 ${F.body};color:${C.fg1};">${esc(t.label)}</div></td></tr>`)}</td>`).join('')}</tr>`)}</div>`;
}
/** Two help cards side by side. */
function helpCards(cards = []) {
  return `<div style="margin:24px -6px 0;">${tbl(`<tr>${cards.map((c) => `<td class="mt-stack" valign="top" width="50%" style="padding:0 6px 12px;">
    ${tbl(`<tr><td class="mt-soft" style="background:${C.bgBlush};border-radius:${R.radiusLg};padding:18px;">
      ${icon(c.icon, 24)}<div style="height:10px;line-height:10px;font-size:0;">&nbsp;</div>${txt.h3(esc(c.title))}${txt.p(esc(c.text), 13)}
      <div style="padding-top:8px;">${txt.link(c.link, c.url)}</div></td></tr>`)}</td>`).join('')}</tr>`)}</div>`;
}

// ── Single-action and security ───────────────────────────────────────────────

/** One centred action on a blush card (verify email, finish setup). */
function focusPanel({ title, lead, cta } = {}) {
  return block(tbl(`<tr><td align="center" class="mt-soft" style="background:${C.bgBlush};border-radius:${R.radiusXl};padding:36px 28px;text-align:center;">
    <div class="mt-h mt-h1" style="font-family:${F.display};font-weight:800;font-size:30px;line-height:1.1;letter-spacing:-0.03em;color:${C.fgBrand};">${esc(title)}</div>
    ${lead ? `<div class="mt-fg1" style="margin:12px 0 22px;font:400 16px/1.6 ${F.body};color:${C.fg1};">${esc(lead)}</div>` : ''}
    ${cta ? pill(cta.label, cta.url) : ''}
  </td></tr>`), 8);
}
/** What we saw (where, when, device), then "Yes, this was me" + "Not me". */
function securityCheck({ facts = [], yes, no, expires } = {}) {
  return block(soft(tbl(facts.map(([ic, label, value]) => `<tr><td width="32" valign="top" style="padding:6px 0;">${icon(ic, 20)}</td>
      <td style="padding:6px 0;"><span class="mt-fg2" style="font:400 13px/1.5 ${F.body};color:${C.fg2};">${esc(label)}</span><br><span class="mt-fg1" style="font:600 15px/1.5 ${F.body};color:${C.fg1};">${esc(value)}</span></td></tr>`).join('')), '20px 22px')) +
    (yes ? button({ label: yes.label, url: yes.url, top: 20 }) : '') +
    (no ? button({ label: no.label, url: no.url, variant: 'secondary', top: 12 }) : '') +
    (expires ? text(esc(expires), { muted: true, size: 13 }) : '');
}
/** Big spaced code. Text, not an image, so it copies and survives image blocking. */
function otpCode({ code, expiresIn } = {}) {
  if (!code) return '';
  return block(soft(`<div class="mt-h" style="text-align:center;font-family:${F.display};font-weight:800;font-size:36px;line-height:1.1;letter-spacing:0.3em;color:${C.fgBrand};">${esc(code)}</div>
    ${expiresIn ? `<div class="mt-fg2" style="text-align:center;padding-top:8px;font:400 13px/1.5 ${F.body};color:${C.fg2};">${esc(expiresIn)}</div>` : ''}`, '22px'));
}

// ── Community and people ─────────────────────────────────────────────────────

function excerpt({ initials, name, meta, text: body } = {}) {
  return block(soft(tbl(`<tr><td width="40" valign="top">${avatar(initials)}</td>
    <td valign="top" style="padding-left:12px;"><span class="mt-fg1" style="font:600 15px/1.4 ${F.body};color:${C.fg1};">${esc(name)}</span> <span class="mt-fg2" style="font:400 12px/1.4 ${F.body};color:${C.fg2};">${esc(meta)}</span>
    <div class="mt-fg1" style="padding-top:4px;font:400 15px/1.6 ${F.body};color:${C.fg1};">${esc(body)}</div></td></tr>`), '18px 20px'));
}
function accountRow({ initials, name, url, cta } = {}) {
  return block(`<div class="mt-line" style="border-top:1px solid ${C.border1};padding-top:20px;">${tbl(`<tr>
    <td width="40" valign="middle">${avatar(initials)}</td>
    <td valign="middle" style="padding-left:12px;">${txt.h3(esc(name))}<div class="mt-fg2" style="font:400 13px/1.5 ${F.body};color:${C.fg2};word-break:break-all;">${esc(url)}</div></td>
    ${cta ? `<td align="right" valign="middle" style="padding-left:8px;white-space:nowrap;">${txt.link(cta.label, cta.url)}</td>` : ''}</tr>`)}</div>`, 28);
}
/** Real reviews only: an approved platform_reviews row with consent_public. */
function testimonial({ quote, name, role, initials } = {}) {
  return block(soft(`<div class="mt-fg1" style="font-family:${F.script};font-style:italic;font-size:22px;line-height:1.35;color:${C.fg1};">&ldquo;${esc(quote)}&rdquo;</div>
    <div style="padding-top:16px;">${tbl(`<tr><td width="40">${avatar(initials)}</td><td style="padding-left:12px;">${txt.h3(esc(name))}${role ? txt.p(esc(role), 13) : ''}</td></tr>`, '', 'width="auto"')}</div>`, '24px', R.radiusXl));
}
/** Team sign-off: photo (or maroon initial disc) + name and role. */
const TEAM_PHOTOS = {
  Tithi: 'https://meeticulous.com/images/team/tithi.jpg',
  Shubham: 'https://meeticulous.com/images/team/shubham.jpg',
};
function signOff(name, role) {
  const n = String(name || '');
  const photo = TEAM_PHOTOS[n];
  const pic = photo
    ? `<img src="${photo}" width="48" height="48" alt="${esc(n)}" style="display:block;border:0;width:48px;height:48px;border-radius:${R.radiusPill};">`
    : avatar(n.charAt(0), 48);
  return block(tbl(`<tr><td width="48" valign="middle">${pic}</td>
    <td valign="middle" style="padding-left:14px;"><div class="mt-fg1" style="font:600 15px/1.3 ${F.body};color:${C.fg1};">${esc(n)}</div><div class="mt-fg2" style="font:400 13px/1.4 ${F.body};color:${C.fg2};">${esc(role)}</div></td></tr>`, '', 'width="auto"'), 28);
}

// ── Media ────────────────────────────────────────────────────────────────────

/** Official camera+calendar illustration, light with a dark twin for dark clients. */
function illustration(name, alt, { align = 'left' } = {}) {
  const img = (n, cls, extra = '') => `<img src="${asset(n)}" width="160" alt="${esc(alt)}" class="${cls}" style="display:inline-block;border:0;width:160px;height:auto;${extra}">`;
  return `<div style="margin:0 0 8px;text-align:${align};">${img(`mt-illo-${name}-light`, 'mt-light')}<!--[if !mso]><!-->${img(`mt-illo-${name}-dark`, 'mt-dark', 'display:none;max-height:0;overflow:hidden;')}<!--<![endif]--></div>`;
}
/** Video link as a maroon card (no raster thumbnail to host or go stale). */
function videoCard({ title, length, url, illo = 'live' } = {}) {
  return block(`<a href="${esc(url)}" style="text-decoration:none;display:block;">${tbl(`<tr><td bgcolor="${C.bgBrand}" style="background:${C.bgBrand};border-radius:${R.radiusXl};padding:24px;">${tbl(`<tr>
    <td class="mt-stack" valign="middle"><div style="font:600 12px/1.4 ${F.body};letter-spacing:0.06em;text-transform:uppercase;color:${C.mtPink};">Watch${length ? ` &middot; ${esc(length)}` : ''}</div>
      <div style="padding:6px 0 16px;font-family:${F.display};font-weight:800;font-size:22px;line-height:1.15;letter-spacing:-0.02em;color:${C.fgOnBrand};">${esc(title)}</div>
      ${tbl(`<tr><td style="border-radius:${R.radiusPill};background:${C.mtCream};padding:8px 16px 8px 12px;">${tbl(`<tr><td width="20">${icon('play', 18)}</td><td style="padding-left:6px;font:600 14px/18px ${F.body};color:${C.fgBrand};">Play</td></tr>`, '', 'width="auto"')}</td></tr>`, '', 'width="auto"')}</td>
    <td class="mt-stack" width="150" align="right" valign="middle"><img src="${asset(`mt-illo-${illo}-dark`)}" width="140" alt="" style="display:inline-block;border:0;width:140px;height:auto;"></td></tr>`)}</td></tr>`)}</a>`);
}
/** Closing pitch in a 2px outlined card. */
function outlineCallout({ title, text: body, cta } = {}) {
  return block(tbl(`<tr><td align="center" style="border:2px solid ${C.bgBrand};border-radius:${R.radiusXl};padding:26px 24px;text-align:center;">
    <div class="mt-h" style="font-family:${F.display};font-weight:800;font-size:24px;line-height:1.15;letter-spacing:-0.02em;color:${C.fgBrand};">${esc(title)}</div>
    ${body ? `<div class="mt-fg1" style="margin:8px 0 18px;font:400 15px/1.6 ${F.body};color:${C.fg1};">${esc(body)}</div>` : ''}${cta ? pill(cta.label, cta.url) : ''}
  </td></tr>`), 28);
}
const divider = ({ top = 28 } = {}) => block(`<div class="mt-line" style="border-top:1px solid ${C.border1};font-size:0;line-height:0;">&nbsp;</div>`, top);

// ── Pre-2026-12 names, kept so stored rows still render (on the new tokens) ──────

/** Old (theme, code) signature. */
const otpBox = (_theme, code) => otpCode({ code });
/** Old date square → slot card. */
function heroDate(_theme, { day, mon, year, title, time, sub } = {}) {
  return slotCard({ dow: year, day, mon, title, facts: [time, sub] });
}
const amountRow = (_theme, label, value) => kvRows([[label, value]], { top: 14 });
const infoCard = (_theme, rows = []) => detailsPanel({ rows });
function countdown(_theme, { lead, big } = {}) {
  return block(soft(`<div class="mt-fg2" style="font:600 13px/1.4 ${F.body};color:${C.fg2};">${esc(lead)}</div>
    <div class="mt-h" style="font-family:${F.display};font-weight:800;font-size:26px;line-height:1.15;letter-spacing:-0.02em;color:${C.fgBrand};padding-top:2px;">${esc(big)}</div>`));
}
function banner(_theme, { title, sub } = {}) {
  return block(soft(`<div class="mt-fg1" style="font:600 15px/1.4 ${F.body};color:${C.fg1};">${esc(title)}</div>${sub ? txt.p(esc(sub), 13) : ''}`));
}
/** Celebration: the medallion becomes an official illustration + title. */
const celebration = (_theme, { title } = {}) => illustration('availability', title || '') + subhead(title || '', 8);
// The 38 raster event banners are retired (founder decision 2026-12-08): each name maps to
// the official illustration that carries the same meaning.
const BANNER_ILLO = [[/^kyc|payout|earn|payment/, 'payment'], [/remind/, 'reminder'], [/resched/, 'reschedule'], [/^live|webinar/, 'live'], [/greet|festival|diwali|holi|eid|christmas|new-?year|pongal|onam|independence|republic|teacher|yoga|women|mental|birthday|anniversary|community|welcome/, 'group']];
function heroImage(name, alt) {
  const n = String(name || '').toLowerCase();
  const hit = BANNER_ILLO.find(([re]) => re.test(n));
  return illustration(hit ? hit[1] : 'availability', alt);
}
/** Old maroon stat band → body-level band on brand (cream text). */
function heroBand(_theme, { kick, big, sub, h2 } = {}) {
  return block(tbl(`<tr><td bgcolor="${C.bgBrand}" align="center" style="background:${C.bgBrand};border-radius:${R.radiusXl};padding:28px 24px;text-align:center;">
    ${kick ? `<div style="font:600 12px/1.4 ${F.body};letter-spacing:0.06em;text-transform:uppercase;color:${C.mtPink};padding-bottom:8px;">${esc(kick)}</div>` : ''}
    ${big ? `<div style="font-family:${F.display};font-weight:800;font-size:44px;line-height:1;letter-spacing:-0.03em;color:${C.fgOnBrand};">${esc(big)}</div>` : ''}
    ${h2 ? `<div style="font-family:${F.display};font-weight:800;font-size:28px;line-height:1.12;letter-spacing:-0.02em;color:${C.fgOnBrand};">${esc(h2)}</div>` : ''}
    ${sub ? `<div style="padding-top:12px;font:500 15px/1.5 ${F.body};color:${C.fgOnBrand2};">${esc(sub)}</div>` : ''}
  </td></tr>`), 8);
}
function compareRow(_theme, { leftLabel, leftPct, leftCap, rightLabel, rightPct, rightCap } = {}) {
  return compareBoxes({ left: { label: `${leftLabel} · ${leftCap}`, value: leftPct }, right: { label: `${rightLabel} · ${rightCap}`, value: rightPct }, op: '&nbsp;' });
}
// Old benefit icons were ad-hoc PNGs; map them onto official dashboard glyphs.
const ICON_GLYPH = { link: 'nav-refer', calendar: 'nav-availability', card: 'nav-earnings', money: 'nav-earnings', chat: 'nav-chat', star: 'nav-testimonials', user: 'nav-profile', bell: 'nav-bookings' };
function benefitGrid(items = []) {
  return tileRow((items || []).slice(0, 3).map((it) => {
    const key = String(it.icon || '').replace(/\.png$/, '').split(/[-_]/)[0];
    return { glyph: ICON_GLYPH[key] || 'nav-services', label: it.label };
  }));
}
/** Star rows are retired: a rating may only show on a real review. Text survives as a note. */
const stars = ({ text: note } = {}) => (note ? text(esc(note), { muted: true, size: 13 }) : '');
function statusTags(list = []) { return tags(list); }
/** Old booking card → details panel with the service as its eyebrow line. */
function bookingCard({ title, sub, rows = [] } = {}) {
  return block(soft(`${txt.h3(esc(title))}${sub ? txt.p(esc(sub)) : ''}${tbl((rows || []).filter(Boolean).map(([k, v], i) => `<tr><td class="mt-fg2 mt-line" valign="top" style="padding:10px 12px 10px 0;${i ? `border-top:1px solid ${C.border1};` : 'padding-top:14px;'}width:96px;font:400 13px/1.5 ${F.body};color:${C.fg2};">${esc(k)}</td>
      <td class="mt-fg1 mt-line" valign="top" style="padding:10px 0;${i ? `border-top:1px solid ${C.border1};` : 'padding-top:14px;'}font:500 14px/1.5 ${F.body};color:${C.fg1};">${esc(v)}</td></tr>`).join(''))}`));
}
const TONES = {}; // kept for importers; tone colours are retired with the old status pills

module.exports = {
  // catalogue
  hero, text, subhead, button, pill, buttonPair, linkRow, slotCard, tags, timeline, kvRows, detailsPanel, receipt,
  totalHero, itemList, compareBoxes, planCompare, notice, deadlineNotice, bulletList, ps, progress, iconList, factRows,
  featureRows, tileRow, helpCards, focusPanel, securityCheck, otpCode, excerpt, accountRow, testimonial, signOff,
  illustration, videoCard, outlineCallout, divider,
  // pre-2026-12 aliases
  statusTags, otpBox, heroDate, amountRow, infoCard, countdown, banner, celebration, heroImage, heroBand, compareRow,
  benefitGrid, stars, bookingCard, TONES,
  // shared
  esc, asset, FONT, ASSETS, MKT_ICONS: ASSETS,
};
