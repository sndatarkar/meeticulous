const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/adminMiddleware');
const karma = require('../controllers/karmaController');

// Admin karma (host + guest standing). Mounted at /api/admin/karma.
router.patch('/support-threads/:id/conduct', requireAdmin('karma.manage'), karma.adminSetConduct);
router.get('/:profileId', requireAdmin('karma.view'), karma.adminGetKarma);
router.post('/:profileId/adjust', requireAdmin('karma.manage'), karma.adminAdjust);

module.exports = router;
