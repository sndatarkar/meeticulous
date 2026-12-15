'use strict';
// replyGateFlag.js — is Tithi's community relevance gate on?
//
// ON by default. With the gate off (legacy), Tithi's unprompted first-responder answers
// EVERY recent post; a greeting, intro or test post can't be grounded, so askBot escalates
// and the post lands in the human support queue as CHAT-000000 (plus a public "pulling in
// the team" reply tagging a human). The launch checklist planned to flip the env flag on,
// but an unset flag silently kept the legacy behaviour, so ordinary posts flooded support.
//
// Only an explicit COMMUNITY_REPLY_GATE_ENABLED=false (or 0 / off / no) turns it off —
// that stays the documented off switch. Read per call so a Render env change applies on
// the next sweep after restart, and tests can toggle it.
const OFF = /^(false|0|off|no)$/i;

function replyGateEnabled() {
  return !OFF.test(String(process.env.COMMUNITY_REPLY_GATE_ENABLED ?? '').trim());
}

module.exports = { replyGateEnabled };
