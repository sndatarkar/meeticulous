'use strict';
/**
 * membershipPass.js — the rules behind a member pass (founder decisions 2026-12-11).
 *
 *   Member No.  per host, assigned at first join, kept forever with that host
 *               (tier changes and rejoins keep it). Shown "No. 0042".
 *   Pass ID     host code · tier initials · member no.  →  "SNDA-IC-0042".
 *   Seat cap    optional per tier; counts active + past_due; "Full" disables
 *               Join; "N of M left" shows once 20% or fewer remain. Soft cap:
 *               someone who has already paid is never refused.
 *
 * Pure (no I/O) so the rules are unit-tested on their own.
 */
const { isFamily, isColourway } = require('./passStyles');

const formatMemberNo = (n) => (Number(n) > 0 ? String(Math.trunc(n)).padStart(4, '0') : null);

const alnum = (s) => String(s || '').replace(/[^a-z0-9]/gi, '');

function tierInitials(name) {
  const words = String(name || '').trim().split(/\s+/).map(alnum).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return words.map((w) => w[0]).join('').slice(0, 3).toUpperCase() || 'T';
}

function passId({ hostUsername, tierName, memberNo }) {
  const no = formatMemberNo(memberNo);
  if (!no) return null;
  const host = alnum(hostUsername).slice(0, 4).toUpperCase() || 'HOST';
  return `${host}-${tierInitials(tierName)}-${no}`;
}

const SHOW_LEFT_AT = 0.2;

function seatState({ cap, taken }) {
  const c = Number(cap);
  if (!(c > 0)) return { capped: false, left: null, full: false, showLeft: false };
  const left = Math.max(0, c - (Number(taken) || 0));
  return { capped: true, left, full: left === 0, showLeft: left > 0 && left <= Math.max(1, Math.ceil(c * SHOW_LEFT_AT)) };
}

/** Why a host's seat cap is invalid, or null. Empty = no cap. */
function capError(cap, currentMembers = 0) {
  if (cap == null || cap === '') return null;
  const n = Number(cap);
  if (!Number.isInteger(n) || n <= 0) return 'Max members must be a positive whole number.';
  if (n < (Number(currentMembers) || 0)) return `This tier already has ${currentMembers} members. Set at least ${currentMembers}.`;
  return null;
}

const cleanBadge = (b) => {
  const s = b == null ? '' : String(b).trim().slice(0, 24);
  return s || null;
};

// undefined = invalid (reject), null = clear.
const cleanPassFamily = (f) => (f == null || f === '' ? null : (isFamily(f) ? f : undefined));
const cleanColourway = (c) => (c == null || c === '' ? null : (isColourway(c) ? c : undefined));

module.exports = {
  formatMemberNo, passId, tierInitials, seatState, capError, cleanBadge, cleanPassFamily, cleanColourway,
};
