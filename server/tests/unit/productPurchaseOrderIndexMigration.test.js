/**
 * Static guard for v3.275. materializeProductPurchase relies on error 23505 from
 * this index to stop a second row for one paid order.
 */
const fs = require('fs');
const path = require('path');

const statements = () => fs.readFileSync(
  path.join(__dirname, '../../migrations/v3.275_product_purchase_order_unique.sql'), 'utf8').replace(/^\s*--.*$/gm, '');

test('one purchase row per Razorpay order', () => {
  expect(statements()).toMatch(
    /CREATE UNIQUE INDEX IF NOT EXISTS idx_product_purchases_rzp_order\s+ON public\.product_purchases \(razorpay_order_id\)\s+WHERE razorpay_order_id IS NOT NULL;/);
});

test('does not add the free-download index: a repeat download after 24 hours inserts a new row', () => {
  expect(statements()).not.toMatch(/buyer_email/);
});
