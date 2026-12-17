'use strict';
// aiExtras.js — may the "extra" Claude calls run?
//
// Founder decision, 2026-12-16: prod spends Anthropic credits on the AI listing writer,
// Tithi's community notes and support-chat answers only. Everything else (community
// replies, weekly gap report, handoff summaries and briefs, suggested pills, roast lines,
// sales-reply labels) takes its existing no-AI fallback. Set AI_EXTRAS_ENABLED=true to
// bring them back. Not covered: abuseGuard.classifyAbuse, the support chat's safety check.
const aiExtrasEnabled = () => process.env.AI_EXTRAS_ENABLED === 'true';

// Tithi's AI replies in the community have their own switch, so they can be on while the
// other extras stay off.
const communityRepliesEnabled = () => process.env.COMMUNITY_AI_REPLIES_ENABLED === 'true' || aiExtrasEnabled();

module.exports = { aiExtrasEnabled, communityRepliesEnabled };
