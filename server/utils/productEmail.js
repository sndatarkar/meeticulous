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

// WhatsApp twin of the download email, plus the host's sale alert (founder,
// 2026-12-18: "just like service" — booking tells the guest and the host on
// WhatsApp and email). Both go through the Notification Engine, so each channel
// is switched per event in notification_events (v3.266): WhatsApp stays off
// until the AiSensy template is approved. Never throws.
//
//   PRODUCT_DOWNLOAD_READY  buyer, WhatsApp only (the email above stays the email)
//     params [buyer first name, product title, host name, download link]
//   PRODUCT_SOLD_VENDOR     host, WhatsApp + email + bell (new sale or free download)
//     params [host first name, buyer name, product title, amount, dashboard link]
const notifyProductWhatsApp = async ({
  product, buyer = {}, downloadToken, isFree, amount = 0, alertHost = true,
}) => {
  // Lazy: keeps this module light for callers/tests that only send the email.
  const NotificationEngine = require('../services/notificationEngine');
  const firstNameOf = require('./firstName');
  const hostName = product?.profiles?.name || '';
  const base = (process.env.CLIENT_URL || 'https://meeticulous.com').replace(/\/+$/, '');
  try {
    if (buyer.phone && downloadToken) {
      await NotificationEngine.send({
        event: 'PRODUCT_DOWNLOAD_READY',
        data: {
          phone: buyer.phone, name: buyer.name,
          templateParams: [
            firstNameOf(buyer.name, 'there'), product.title || 'your download', hostName || 'your host',
            buildDownloadLink(product.profiles?.username, product.id, downloadToken),
          ],
        },
      });
    }
    if (alertHost && product?.host_id) {
      const { supabaseAdmin } = require('../config/supabase');
      const { data: host } = await supabaseAdmin
        .from('profiles').select('name, email, phone').eq('id', product.host_id).maybeSingle();
      if (host) {
        const amountText = isFree ? 'free' : `₹${Number(amount || 0).toLocaleString('en-IN')}`;
        const link = `${base}/dashboard/products`;
        await NotificationEngine.send({
          event: 'PRODUCT_SOLD_VENDOR',
          data: {
            email: host.email, phone: host.phone, name: host.name,
            templateParams: [firstNameOf(host.name, 'there'), buyer.name || 'Someone', product.title || 'your product', amountText, link],
            emailData: {
              host_first_name: firstNameOf(host.name, 'there'), buyer_name: buyer.name || 'Someone',
              product_title: product.title || 'your product', amount: amountText, dashboard_url: link,
              // A free download is not a sale: the template (config/emailTemplates.js)
              // words it from these.
              first_name: firstNameOf(host.name, 'there'),
              status: isFree ? 'confirmed' : 'paid',
              status_label: isFree ? 'New download' : 'New sale',
              is_paid: isFree ? '' : '1',
              headline: isFree ? 'A new download' : 'A new sale',
              action: isFree ? 'downloaded' : 'bought',
              price_note: isFree ? ' for free' : '', // the paid amount sits in the summary box
              list_noun: isFree ? 'download' : 'sale',
            },
            emailUser: { email: host.email, name: host.name },
            recipientUserId: product.host_id, audience: 'vendor',
            inApp: {
              title: isFree ? `${buyer.name || 'Someone'} downloaded ${product.title}` : `New sale: ${product.title}`,
              body: isFree ? 'Free download' : `${buyer.name || 'Someone'} paid ${amountText}`,
              link: '/dashboard/products',
            },
          },
        });
      }
    }
  } catch (e) {
    securityLog('PRODUCT_WHATSAPP_FAILED', { productId: product?.id, error: e.message });
  }
};

module.exports = { sendProductDownloadEmail, buildDownloadLink, notifyProductWhatsApp };
