/**
 * prerenderRoutes.js — Lightweight HTML meta-tag shells for bot/scraper traffic.
 *
 * Serves minimal HTML pages with correct <title>, OG tags, canonical, and JSON-LD
 * for dynamic routes (host profiles and service pages). The Vercel edge middleware
 * detects bot User-Agents and proxies them here instead of serving the SPA shell.
 *
 * These pages are NOT rendered by React — they're a simple HTML template filled
 * from the same DB data the SPA uses. Admin SEO overrides (SeoDrawer) take effect
 * immediately since we read from DB on every request (with response-cache).
 */
const express = require('express');
const router = express.Router();
const {
  renderProfileMeta, renderServiceMeta, renderProfileTabMeta, renderCatalogMeta, renderLegacyCatalogRedirect,
} = require('../controllers/prerenderController');

// /prerender/community/... — MUST stay above /:username, or /community would resolve as a
// host profile. Anything else under /community (search, saved, unknown) is a bot 404.
const community = require('../controllers/prerenderCommunity');
router.get('/community', community.renderHome);
router.get('/community/guidelines', community.renderGuidelines);
router.get('/community/s/:key', community.renderSpace);
router.get('/community/t/:slug', community.renderThread);
router.get('/community/p/:slug', community.renderPost);
router.use('/community', community.renderNotFound);

// GET /prerender/:username — host profile meta shell
// /prerender/lists/<slug> — weekly "Best X in Y" lists. MUST stay above /:username.
router.get('/lists', require('../controllers/prerenderLists').renderIndex);
router.get('/lists/:slug', require('../controllers/prerenderLists').renderList);
router.use('/lists', (req, res) => res.status(404).send('Not found'));

// /prerender/badges/<slug>: who earned each badge first. MUST stay above /:username.
router.get('/badges', require('../controllers/badgeDirectoryController').renderIndex);
router.get('/badges/:slug', require('../controllers/badgeDirectoryController').renderPage);
router.use('/badges', (req, res) => res.status(404).send('Not found'));

router.get('/:username', renderProfileMeta);

// GET /prerender/:username/products|courses|membership — profile tab meta shell.
// MUST stay above /:username/:serviceSlug (those words are reserved service slugs).
router.get('/:username/:tab(products|courses|membership)', renderProfileTabMeta);

// GET /prerender/:username/products|courses/:key — product / course page shell
// (a non-canonical key — old id, legacy slug — answers a 301 to the slug URL).
router.get('/:username/:kind(products|courses)/:key', renderCatalogMeta);

// GET /prerender/:username/product|course/:key — the OLD singular URLs: always
// a 301 to the canonical /:username/products|courses/<slug>.
router.get('/:username/:kind(product|course)/:key', renderLegacyCatalogRedirect);

// GET /prerender/:username/:serviceSlug — service page meta shell
router.get('/:username/:serviceSlug', renderServiceMeta);

module.exports = router;
