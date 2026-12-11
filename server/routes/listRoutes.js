const express = require('express');
const router = express.Router();
const { getListBySlug } = require('../controllers/listController');

// Public weekly lists (flag `leaderboard`). Mounted at /api/lists.
router.get('/:slug', getListBySlug);

module.exports = router;
