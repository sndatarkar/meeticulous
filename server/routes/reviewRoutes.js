const express = require('express');
const router = express.Router();
const {
  createReview, updateReview, getReceivedReviews, getHostReviews, getBookingReview,
  getProductPurchaseReview, updateProductPurchaseReview, updateCoursePurchaseReview, getSubmittedReviews,
} = require('../controllers/reviewController');
const { protect } = require('../middleware/authMiddleware');
const { requireFeature } = require('../middleware/requireFeature');
const { openHostPage } = require('../services/hostPage');

router.post('/', protect, requireFeature('review_submission'), createReview);
router.get('/mine/submitted', protect, getSubmittedReviews);
router.put('/course-purchase/:id', protect, requireFeature('review_submission'), updateCoursePurchaseReview);
router.get('/received', protect, getReceivedReviews);
router.get('/booking/:id', protect, getBookingReview);
router.put('/booking/:id', protect, requireFeature('review_submission'), updateReview);
router.get('/product-purchase/:id', protect, getProductPurchaseReview);
router.put('/product-purchase/:id', protect, requireFeature('review_submission'), updateProductPurchaseReview);
router.get('/:username', openHostPage, getHostReviews); // public — keep last (dynamic param)

module.exports = router;
