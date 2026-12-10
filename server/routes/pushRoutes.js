const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { key, subscribe, unsubscribe, getPreferences, updatePreferences } = require('../controllers/pushController');

router.get('/key', key);
router.post('/subscribe', protect, subscribe);
router.delete('/subscribe', protect, unsubscribe);
router.get('/preferences', protect, getPreferences);
router.patch('/preferences', protect, updatePreferences);

module.exports = router;
