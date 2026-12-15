// productEmail.js — the secure download-link email for a digital-product purchase.
//
// One sender shared by all three issue points so the link is always delivered
// (and the "a copy has been sent to you" promise on the purchase page is true):
//   - verifyProductPayment   (paid, primary path)
//   - handleWebhook          (paid, reconciliation safety net)
//   - freeDownload           (free)
//
// The email deep-links into the SPA purchase page with the download token in a
// `?dl=` param; the page auto-advances to the download step. The token is the
// capability (single 24h / 3-download grant), so this is a magic-link by design.
const sendEmail = require('./sendEmail');
const { renderDirect } = require('../services/email/directEmails');
const { securityLog } = require('./logger');

// Build the deep link to the purchase page's download step. productId (not slug)
// keeps the link stable regardless of slug renames; the page resolves the id and
// replaces it with the canonical /:username/products/<slug> URL (keeping ?dl).
// A private, emailed link — never a public/crawlable URL.
const buildDownloadLink = (username, productId, token) => {
  const base = (process.env.CLIENT_URL || 'https://meeticulous.com').replace(/\/+$/, '');
  return `${base}/${encodeURIComponent(username || '')}/products/${encodeURIComponent(productId)}?dl=${encodeURIComponent(token)}`;
};

// Fire-and-forget: never throws (callers run it in the background and must not
// fail a payment because SMTP hiccuped). Load-test mode is a no-op inside
// sendEmail. Returns true if a send was attempted and succeeded.
const sendProductDownloadEmail = async ({
  to, username, productId, productTitle, hostName, downloadToken, isFree,
}) => {
  if (!to || !downloadToken || !productId) return false;
  const link = buildDownloadLink(username, productId, downloadToken);
  try {
    const { subject, html } = await renderDirect('PRODUCT_DOWNLOAD', {
      link, product_title: productTitle || 'your digital product', seller_name: hostName || '',
      thanks_line: isFree ? 'Thanks for grabbing this freebie.' : 'Thank you for your purchase.',
    });
    await sendEmail({ to, subject, html });
    return true;
  } catch (e) {
    securityLog('PRODUCT_EMAIL_FAILED', { productId, error: e.message });
    return false;
  }
};

module.exports = { sendProductDownloadEmail, buildDownloadLink };
