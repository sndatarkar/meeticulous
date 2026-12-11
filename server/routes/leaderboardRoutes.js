const express = require('express');
const router = express.Router();
const { protect, requireHost } = require('../middleware/authMiddleware');
const karma = require('../controllers/karmaController');

// Public leaderboard (flag `leaderboard`). Mounted at /api/leaderboard.
router.get('/', karma.getLeaderboard);
router.get('/me', protect, requireHost, karma.getMyRank);

module.exports = router;
