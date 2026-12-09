'use strict';

// Support intake categories (audit U3). The client mirrors these ids in
// client/src/utils/supportTeams.js (labels + priority/team routing); the DB CHECK is
// in migrations/v3.238_support_category.sql. Change all three together.
module.exports = ['payout', 'kyc', 'bookings', 'billing', 'bug'];
