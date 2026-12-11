const express = require('express');
const router = express.Router();
const { getListBySlug, getListsIndex } = require('../controllers/listController');

// Public weekly lists (flag `leaderboard`). Mounted at /api/lists.
router.get('/', getListsIndex);
router.get('/:slug', getListBySlug);

module.exports = router;
