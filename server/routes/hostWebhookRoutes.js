// hostWebhookRoutes.js — a Pro host's own booking webhooks (/api/host-webhooks).
// NOT /api/webhooks, which is incoming provider webhooks. attachPlan runs first so a
// plan block can name the plan; every handler scopes by req.user.id.
const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { protect, requireHost } = require('../middleware/authMiddleware');
const { attachPlan } = require('../middleware/planMiddleware');
const { requireFeature } = require('../middleware/requireFeature');
const { makeRateLimitStore } = require('../middleware/rateLimitStore');
const { skipWhenLoadTest } = require('../middleware/security');
const c = require('../controllers/hostWebhookController');

// 10 test sends an hour per host (shaped like the community hourly caps, but kept on during an open-access window).
const testLimiter = rateLimit({
  store: makeRateLimitStore('host_webhook_test'),
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  message: { message: 'Too many test sends. Please try again later.' },
  skip: skipWhenLoadTest, // not skipWhenOpen: this cap also protects other people's servers from us
});

router.use(protect, requireHost, requireFeature('host_webhooks'), attachPlan);

router.get('/', c.list);
router.post('/', c.create);
router.patch('/:id', c.update);
router.delete('/:id', c.remove);
router.post('/:id/secret', c.rotateSecret);
router.post('/:id/test', testLimiter, c.test);

module.exports = router;
