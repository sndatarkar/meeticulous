const express = require('express');
const router = express.Router();
const { protect, requireHost } = require('../middleware/authMiddleware');
const {
  getTransactions,
  getPayoutBalance,
  getPayoutRequests,
  requestPayout,
  toggleService,
  getMyWithholding,
  markLinkShared,
  getMyAccountManager,
} = require('../controllers/vendorController');

// All vendor routes require auth
router.use(protect);

// Creator Intelligence (Phase 3). Both read bookings live, so they work the
// day they ship rather than waiting on the event store. Money is ungated by
// design (see services/intel/gate.js); Overview gates six blocks on the
// subscription_plans limits.insights key.
const { getMoney, getOverview, getAudience, getDemand } = require('../controllers/intelligenceController');
// Grow → Badges: the host's own badges + progress (badgeHostController).
const badgeHost = require('../controllers/badgeHostController');
router.get('/badges', requireHost, badgeHost.getMyBadges);
// Grow → Karma (flag `karma`).
router.get('/karma', requireHost, require('../controllers/karmaController').getMyKarma);
router.put('/karma/leaderboard', requireHost, require('../controllers/karmaController').setMyListing);
// Badges v2: verify a business email by 6-character code (never a login).
// otpStore caps 3 sends/hour per address; this caps one host at 5 a day so the
// route can't be used to spray codes at strangers' inboxes.
const businessEmailSendLimit = require('express-rate-limit')({
  store: require('../middleware/rateLimitStore').makeRateLimitStore('badge_business_email'),
  windowMs: 24 * 60 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false,
  keyGenerator: (req) => req.user?.id || req.ip,
  message: { code: 'rate_limited', message: 'Too many codes today. Try again tomorrow.' },
});
router.post('/badges/business-email/send', requireHost, businessEmailSendLimit, badgeHost.sendBusinessEmailCode);
router.post('/badges/business-email/verify', requireHost, badgeHost.verifyBusinessEmailCode);
router.get('/intelligence/money', getMoney);
router.get('/intelligence/overview', getOverview);
router.get('/intelligence/audience', getAudience);
router.get('/intelligence/demand', getDemand);

// Transactions
router.get('/transactions', getTransactions);

// TDS/TCS certificate data (host's own withholding for a period)
router.get('/withholding', getMyWithholding);

// Payouts
router.get('/payout/balance', getPayoutBalance);
router.get('/payout/requests', getPayoutRequests);
router.post('/payout/request', requestPayout);

// Service toggle (soft-disable / enable) — requireHost (P1-1: was protect-only)
router.put('/services/:id/toggle', requireHost, toggleService);

// Activation funnel: stamp first time the host shares their public link
router.post('/share-signal', requireHost, markLinkShared);

// The host's assigned account manager (admin-assigned via Host 360)
router.get('/account-manager', requireHost, getMyAccountManager);

module.exports = router;
