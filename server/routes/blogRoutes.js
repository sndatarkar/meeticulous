/**
 * blogRoutes.js — public blog endpoints. Mounted at /api/blogs in server.js.
 */
const router = require('express').Router();
const blog = require('../controllers/blogController');
const comments = require('../controllers/blogCommentController');
const { blogCommentLimiter, blogReactionLimiter } = require('../middleware/security');

router.get('/',      blog.listBlogs);
router.get('/:slug', blog.getBlogBySlug);
router.get('/:slug/comments',  comments.listComments);
router.post('/:slug/comments', blogCommentLimiter, comments.createComment);
router.post('/:slug/reaction', blogReactionLimiter, comments.setReaction);

module.exports = router;
