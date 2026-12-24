const express = require('express');
const router = express.Router();
const {
  createCourse, getMyCourses, updateCourse, deleteCourse,
  getCoursePublic, getHostCoursesPublic, getCourseContent, getPurchasedCourses,
  createCourseOrder, verifyCoursePayment, enrollFreeCourse, getCourseBuyers, validateCourseCoupon,
} = require('../controllers/courseController');
const { protect, optionalProtect, requireHost } = require('../middleware/authMiddleware');
const { openHostPage, whenHostClosed } = require('../services/hostPage');
const { slotsLimiter } = require('../middleware/security');
const { requireFeature } = require('../middleware/requireFeature');
const { makeReorderHandler } = require('../services/catalogOrder');

// Public course page (lesson titles only — no video_url).
router.get('/p/:username/:slug', whenHostClosed(optionalProtect), getCoursePublic);
// Public list for the profile's Courses tab (lesson count only).
router.get('/host/:username', openHostPage, getHostCoursesPublic);
// Promo-code preview (public, throttled like the booking one to blunt code-guessing).
router.post('/coupon/validate', slotsLimiter, validateCourseCoupon);

// Buyer (logged in): purchase + watch.
router.get('/purchased', protect, getPurchasedCourses);
router.get('/:id/content', protect, getCourseContent);
router.post('/create-order', protect, requireFeature('course_purchase'), createCourseOrder);
router.post('/enroll-free', protect, requireFeature('course_purchase'), enrollFreeCourse);
router.post('/verify', protect, requireFeature('course_purchase'), verifyCoursePayment);

// Host CRUD. Creation is Pro-gated server-side (see courseController).
router.get('/mine/all', protect, requireHost, getMyCourses);
// Kept Catalog order (v3.227), declared before PUT /:id.
router.put('/reorder', protect, requireHost, makeReorderHandler('courses'));
router.post('/', protect, requireHost, createCourse);
router.get('/:id/buyers', protect, requireHost, getCourseBuyers);
router.put('/:id', protect, requireHost, updateCourse);
router.delete('/:id', protect, requireHost, deleteCourse);

module.exports = router;
