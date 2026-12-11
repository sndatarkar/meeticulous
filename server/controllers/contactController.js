/**
 * contactController.js — public "Contact us" form → email to support.
 * Mounted at POST /api/contact. No auth; IP rate-limited at the route.
 */
'use strict';

const sendEmail = require('../utils/sendEmail');

const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || 'team@meeticulous.com';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Escape user input before dropping it into the email HTML body.
const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

exports.submitContact = async (req, res) => {
  const name = (req.body?.name || '').trim();
  const email = (req.body?.email || '').trim();
  const phone = (req.body?.phone || '').trim();
  const subject = (req.body?.subject || '').trim();
  const message = (req.body?.message || '').trim();

  if (!name || !email || !subject || !message) {
    return res.status(400).json({ message: 'Name, email, subject and message are required.' });
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  if (message.length > 5000 || subject.length > 200 || name.length > 120) {
    return res.status(400).json({ message: 'One or more fields are too long.' });
  }

  const html = `
    <h2>New contact form message</h2>
    <p><strong>Name:</strong> ${esc(name)}</p>
    <p><strong>Email:</strong> ${esc(email)}</p>
    <p><strong>Phone:</strong> ${esc(phone) || '—'}</p>
    <p><strong>Subject:</strong> ${esc(subject)}</p>
    <p><strong>Message:</strong></p>
    <p style="white-space:pre-wrap">${esc(message)}</p>
  `;

  try {
    await sendEmail({
      to: SUPPORT_EMAIL, internal: true,
      subject: `[Contact] ${subject}`,
      html,
    });
    return res.json({ message: "Thanks — we've received your message and will get back to you soon." });
  } catch (err) {
    console.error('[contact] send failed:', err.message);
    return res.status(500).json({ message: 'Could not send your message. Please try again later.' });
  }
};

// ── Public "Report a bug" form → email to support (POST /api/contact/bug) ──
// Multipart: optional `screenshot` image (≤2 MB, enforced by multer at the
// route). Email is optional so anyone, signed in or not, can report.

// Sniff magic bytes: the browser-supplied mimetype is attacker-controlled.
const IMAGE_SIGS = [
  ['png', (b) => b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG'],
  ['jpg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['gif', (b) => b.toString('latin1', 0, 4) === 'GIF8'],
  ['webp', (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP'],
];
const sniffImage = (buf) =>
  (Buffer.isBuffer(buf) && buf.length >= 12 && IMAGE_SIGS.find(([, ok]) => ok(buf))?.[0]) || null;
exports.sniffImage = sniffImage;

exports.submitBugReport = async (req, res) => {
  // Honeypot: real users never see or fill `website`. Pretend success to bots.
  if (req.body?.website) return res.json({ message: 'Thanks — your report is in.' });

  const description = (req.body?.description || '').trim();
  const pageUrl = (req.body?.page_url || '').trim();
  const email = (req.body?.email || '').trim();

  if (!description) {
    return res.status(400).json({ message: 'Please tell us what went wrong.' });
  }
  if (description.length > 5000 || pageUrl.length > 500 || email.length > 254) {
    return res.status(400).json({ message: 'One or more fields are too long.' });
  }
  if (email && !EMAIL_RE.test(email)) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }

  const attachments = [];
  if (req.file) {
    const ext = sniffImage(req.file.buffer);
    if (!ext) {
      return res.status(400).json({ message: 'Screenshot must be a PNG, JPG, GIF or WebP image.' });
    }
    attachments.push({ filename: `screenshot.${ext}`, content: req.file.buffer.toString('base64') });
  }

  const userAgent = String(req.get('user-agent') || '').slice(0, 300);
  const summary = description.replace(/\s+/g, ' ').slice(0, 60);
  const html = `
    <h2>New bug report</h2>
    <p><strong>Page:</strong> ${esc(pageUrl) || '—'}</p>
    <p><strong>Reporter email:</strong> ${esc(email) || '— (anonymous)'}</p>
    <p><strong>Browser:</strong> ${esc(userAgent) || '—'}</p>
    <p><strong>Screenshot:</strong> ${attachments.length ? 'attached' : 'none'}</p>
    <p><strong>What happened:</strong></p>
    <p style="white-space:pre-wrap">${esc(description)}</p>
  `;

  try {
    await sendEmail({
      to: SUPPORT_EMAIL, internal: true,
      subject: `[Bug] ${summary}`,
      html,
      ...(attachments.length ? { attachments } : {}),
      ...(email ? { replyTo: email } : {}),
    });
    return res.json({ message: 'Thanks — your report is in. We read every one.' });
  } catch (err) {
    console.error('[bug-report] send failed:', err.message);
    return res.status(500).json({ message: 'Could not send your report. Please try again later.' });
  }
};
