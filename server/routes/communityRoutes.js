/**
 * communityRoutes.js — /api/community. Mounted in server.js.
 * Writes: protect, communityGate, requireWrites, requireTerms, <limiter>, handler.
 * POST /terms skips requireTerms (it is how terms get accepted).
 */
const router = require('express').Router();
const { protect, optionalProtect } = require('../middleware/authMiddleware');
const {
  communityGate, requireWrites, requireTerms, postLimiter, commentLimiter, reactionLimiter, reportLimiter,
} = require('../middleware/communityGate');
const c = require('../controllers/communityController');

const read = [optionalProtect, communityGate];

router.get('/spaces', ...read, c.listSpaces);
router.get('/feed', ...read, c.feed);
router.get('/search', ...read, c.search);
router.get('/spaces/:key/threads', ...read, c.spaceThreads);
router.get('/tags', ...read, c.tags);
router.get('/tags/:tag/threads', ...read, c.tagThreads);
router.get('/items/:slug', ...read, c.itemDetail);
router.get('/items/:slug/comments', ...read, c.itemComments);
router.get('/me', protect, communityGate, c.me);
router.get('/me/card', protect, communityGate, c.myCard);
router.get('/mentions', protect, communityGate, c.listMentions);
router.get('/mention-suggest', protect, communityGate, requireWrites, c.mentionSuggest);
router.patch('/prefs', protect, communityGate, requireWrites, c.updatePrefs);
router.get('/users/:id/activity', ...read, c.authorActivity);
router.get('/tithi/stats', ...read, c.tithiStats);
router.get('/team/:slug', ...read, c.teamMonth);
router.get('/link-preview', ...read, c.linkPreview);

const write = [protect, communityGate, requireWrites, requireTerms];

router.post('/terms', protect, communityGate, requireWrites, c.acceptTerms);

router.post('/items', ...write, postLimiter, c.createItem);
router.patch('/items/:id', ...write, c.updateItem);
router.delete('/items/:id', ...write, c.deleteItem);
router.post('/items/:id/comments', ...write, commentLimiter, c.createComment);
router.post('/items/:id/accept', ...write, c.acceptAnswer);
router.post('/items/:id/vote', ...write, reactionLimiter, c.votePoll);

router.patch('/comments/:id', ...write, c.updateComment);
router.delete('/comments/:id', ...write, c.deleteComment);

router.post('/reactions', ...write, reactionLimiter, c.addReaction);
router.delete('/reactions', ...write, reactionLimiter, c.removeReaction);

router.post('/reports', ...write, reportLimiter, c.createReport);

router.post('/saves', ...write, reactionLimiter, c.createSave);
router.delete('/saves', ...write, reactionLimiter, c.removeSave);
router.post('/blocks', ...write, reactionLimiter, c.createBlock);
router.delete('/blocks', ...write, reactionLimiter, c.removeBlock);

module.exports = router;
