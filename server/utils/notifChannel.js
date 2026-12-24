'use strict';

const crypto = require('crypto');

// Per-user realtime topic for the in-app notification bell.
//
// The topic is an HMAC of the user id, NOT the raw id — so knowing a victim's
// user id is not enough to subscribe to their channel and observe their
// notification pings (the previous `notif:user:<id>` was guessable). The client
// can't derive this itself; it fetches its own topic from an authed endpoint
// (GET /api/notifications/channel), and the server broadcasts to the same value.
//
// Pings carry no content (just {role,type}); the client refetches the feed
// through the authenticated REST endpoint, which is the real access boundary.
// This just removes the guessable-id metadata side-channel.
const SECRET =
  process.env.NOTIF_CHANNEL_SECRET ||
  process.env.SUPABASE_JWT_SECRET ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'bas-notif-fallback-secret';

const sign = (value) => crypto.createHmac('sha256', SECRET).update(String(value)).digest('hex').slice(0, 32);

const notifChannelTopic = (userId) => `notif:${sign(userId)}`;

// Support chat, same rules: a Realtime topic is public, so its name is the only key and
// a ping carries nothing private. The thread topic goes out with the thread (its owner
// and staff), the station topic only to staff who may see support.
const supportThreadTopic = (threadId) => `support:${sign(`support-thread:${threadId}`)}`;
const supportStationTopic = () => `support:${sign('support-station')}`;

module.exports = { notifChannelTopic, supportThreadTopic, supportStationTopic };
