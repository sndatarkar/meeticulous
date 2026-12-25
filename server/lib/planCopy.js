'use strict';
/**
 * Plan numbers for text we write (emails, Tithi, reply drafts). Worked out, never typed.
 */
const { proBreakEven } = require('./proSaving');

const STARTER_PCT = 9;
const PRO_YEARLY = 1199;
const PRO_MONTHLY = 199;

// Rounded up to the next ₹10: always said with "about".
const from = (perMonth) => `₹${(Math.ceil(proBreakEven(perMonth, STARTER_PCT) / 10) * 10).toLocaleString('en-IN')}`;

/** Monthly appointment bookings from which Pro costs a host less than Starter. */
const PRO_PAYS_FROM = { yearly: from(PRO_YEARLY / 12), monthly: from(PRO_MONTHLY) };

module.exports = { PRO_PAYS_FROM };
