/**
 * contactRoutes.js — public "Contact us" + "Report a bug" forms. Mounted at /api/contact.
 */
'use strict';

const router = require('express').Router();
const multer = require('multer');
const { submitContact, submitBugReport } = require('../controllers/contactController');
const { newsletterEmailLimiter, newsletterIpLimiter } = require('../middleware/security');

// Stack BOTH limiters (parity with /api/enterprise-lead): the email-keyed cap
// stops bombing one address; the IP-keyed cap stops rotating the email per
// request to spam the support inbox from one IP. IP-only (the prior state) left
// the latter open.
router.post('/', newsletterEmailLimiter, newsletterIpLimiter, submitContact);

// Bug report: email is optional, so only the IP cap applies. It runs BEFORE
// multer so a capped IP is refused without buffering its upload. The screenshot
// is held in memory (2 MB cap), sniffed in the controller and emailed as an
// attachment — never written to Storage.
const screenshotUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1 } });
const handleScreenshot = (req, res, next) => {
  screenshotUpload.single('screenshot')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'Screenshot must be under 2 MB.' });
    return res.status(400).json({ message: 'Upload failed. Attach one image as "screenshot".' });
  });
};
router.post('/bug', newsletterIpLimiter, handleScreenshot, submitBugReport);

module.exports = router;
