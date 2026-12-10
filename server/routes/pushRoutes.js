const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const rateLimit = require('express-rate-limit');
const { key, subscribe, unsubscribe, getPreferences, updatePreferences, recordEvent } = require('../controllers/pushController');

// Public + signed; the limit only caps abuse volume (a phone sends a handful a day).
const eventLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false });

router.get('/key', key);
router.post('/subscribe', protect, subscribe);
router.delete('/subscribe', protect, unsubscribe);
router.get('/preferences', protect, getPreferences);
router.patch('/preferences', protect, updatePreferences);
router.post('/event', eventLimiter, recordEvent);

module.exports = router;
