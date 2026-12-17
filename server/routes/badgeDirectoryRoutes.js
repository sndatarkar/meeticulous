const express = require('express');
const router = express.Router();
const badges = require('../controllers/badgeDirectoryController');

// Public badge pages. Mounted at /api/badges.
router.get('/', badges.getIndex);
router.get('/:slug', badges.getPage);

module.exports = router;
