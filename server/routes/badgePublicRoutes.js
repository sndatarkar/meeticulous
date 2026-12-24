const express = require('express');
const router = express.Router();
const { getPublicBadges, getPublicBadgeDetail } = require('../controllers/badgePublicController');
const { openHostPage } = require('../services/hostPage');

// Public, unauthenticated showcase endpoints (mounted at /api/vendors)
router.get('/:username/badges', openHostPage, getPublicBadges);
router.get('/:username/badges/:badgeId', openHostPage, getPublicBadgeDetail);

module.exports = router;
