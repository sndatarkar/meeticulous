'use strict';

/**
 * supportNotify — tell the customer when a support agent replies or resolves.
 * Bell (inAppNotify, which also web-pushes) + branded email via NotificationEngine
 * (SUPPORT_REPLY / SUPPORT_RESOLVED; WhatsApp later is a notification_events flip).
 *
 * Guarantees:
 *   • Never throws — callers fire-and-forget from the admin request path.
 *   • At most one per thread per 10 minutes: the bell row's dedupe_key is the
 *     marker, keyed on a 10-minute bucket, so a burst of replies sends once.
 *   • Email carries a ~200-char preview only, never the whole thread.
 */

const { supabaseAdmin } = require('../config/supabase');
const { inAppNotify } = require('../utils/inAppNotify');
const NotificationEngine = require('./notificationEngine');

const BUCKET_MS = 10 * 60 * 1000;
const PREVIEW_MAX = 200;

const bucket = (now) => Math.floor(new Date(now).getTime() / BUCKET_MS);
const replyDedupeKey = (threadId, now) => `support-reply:${threadId}:${bucket(now)}`;
const resolvedDedupeKey = (threadId, now) => `support-resolved:${threadId}:${bucket(now)}`;

const preview = (body) => {
  const s = String(body || '').replace(/\s+/g, ' ').trim();
  return s.length > PREVIEW_MAX ? `${s.slice(0, PREVIEW_MAX)}…` : s;
};

const chatPath = (thread) =>
  `${thread.participant_type === 'host' ? '/dashboard/chat' : '/user/chat'}?thread=${thread.id}`;

async function fanOut({ thread, event, dedupeKey, title, body, emailData }) {
  try {
    if (!thread?.user_id) return { sent: false, reason: 'no_user' };

    const { data: existing } = await supabaseAdmin
      .from('in_app_notifications').select('id')
      .eq('user_id', thread.user_id).eq('dedupe_key', dedupeKey)
      .limit(1).maybeSingle();
    if (existing) return { sent: false, reason: 'deduped' };

    const { data: profile } = await supabaseAdmin
      .from('profiles').select('id, email, name').eq('id', thread.user_id).maybeSingle();

    const link = chatPath(thread);
    inAppNotify({
      userId: thread.user_id,
      role: thread.participant_type === 'host' ? 'host' : 'guest',
      type: event, title, body, link, dedupeKey,
      data: { thread_id: thread.id, reference: thread.reference },
    });

    if (!profile?.email) return { sent: true, reason: 'no_email' };

    const base = process.env.CLIENT_URL || 'https://meeticulous.com';
    await NotificationEngine.send({
      event,
      data: {
        audience: 'all',
        email: profile.email,
        name: profile.name,
        emailUser: { name: profile.name, email: profile.email },
        recipientUserId: thread.user_id,
        emailData: {
          first_name: (profile.name || '').split(' ')[0] || 'there',
          reference: thread.reference,
          chat_url: `${base}${link}`,
          ...emailData,
        },
      },
    });
    return { sent: true };
  } catch (err) {
    console.error(`supportNotify ${event} (non-fatal):`, err.message);
    return { sent: false, reason: 'error' };
  }
}

/** Agent replied on a support thread. Skip assign intros at the call-site. */
function notifyHostOfReply(thread, msg, { now = new Date() } = {}) {
  const agent = msg?.sender_name || thread?.agent_name || 'Support';
  const p = preview(msg?.body);
  return fanOut({
    thread, event: 'SUPPORT_REPLY', dedupeKey: replyDedupeKey(thread?.id, now),
    title: `${agent} replied to ${thread?.reference}`, body: p,
    emailData: { agent_name: agent, preview: p },
  });
}

/** Support thread marked resolved. */
function notifyHostResolved(thread, { now = new Date() } = {}) {
  return fanOut({
    thread, event: 'SUPPORT_RESOLVED', dedupeKey: resolvedDedupeKey(thread?.id, now),
    title: `Your request ${thread?.reference} is resolved`,
    body: 'Reply any time to reopen it.',
    emailData: {},
  });
}

module.exports = { notifyHostOfReply, notifyHostResolved, replyDedupeKey, resolvedDedupeKey };
