/**
 * exploreRoutes.js — Public Explore page endpoints
 * Mounted at /api/explore in server.js
 */
const router = require('express').Router();
const explore = require('../controllers/exploreController');
const { logView } = require('../controllers/searchViewController');
const { searchLimiter, suggestLimiter, clickLimiter, viewLimiter } = require('../middleware/security');

router.get('/',            searchLimiter, explore.listServices);
router.get('/suggest',     suggestLimiter, explore.getSuggestions);
router.post('/click',      clickLimiter, explore.logClick);   // sendBeacon; + per-IP clickLimiter (audit F-04)
router.post('/view',       viewLimiter, logView);             // sendBeacon; seen + opened cards (v3.264)
router.get('/featured',    explore.getFeatured);
router.get('/categories',  explore.getCategories);
router.get('/collections', explore.getCollections);
router.get('/sponsored',   explore.getSponsored);

module.exports = router;
