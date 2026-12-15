'use strict';

/**
 * A local server uses the LIVE database but has its own GOOGLE_TOKEN_KEY, so it
 * can neither read production's Google tokens nor save ones production can read.
 * Letting it write disconnected healthy hosts and left others with an unreadable
 * token, so bookings got no calendar event or Meet link (2026-12-10, 2026-12-15).
 *
 * Only production may save host Google tokens or change the connected flag.
 * ALLOW_LOCAL_GOOGLE_WRITES=true opts a local server in for calendar testing.
 * 'test' is allowed because Jest mocks the database.
 */
const googleWritesAllowed = () =>
  ['production', 'test'].includes(process.env.NODE_ENV) ||
  process.env.ALLOW_LOCAL_GOOGLE_WRITES === 'true';

module.exports = { googleWritesAllowed };
