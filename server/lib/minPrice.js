'use strict';

// Razorpay cannot take a payment under ₹1, so a price between 0 and 1 is a listing nobody can buy.
// Free (0) is always fine. Mirrored for the editors in client/src/utils/minPrice.js.
const priceTooLow = (price) => Number(price) !== 0 && Number(price) < 1;
const tooLowMessage = (what) => `Paid ${what} must be at least ₹1. Set a higher price, or make it free (₹0).`;

module.exports = { priceTooLow, tooLowMessage };
