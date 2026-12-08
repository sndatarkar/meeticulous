const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { key, subscribe, unsubscribe } = require('../controllers/pushController');

router.get('/key', key);
router.post('/subscribe', protect, subscribe);
router.delete('/subscribe', protect, unsubscribe);

module.exports = router;
