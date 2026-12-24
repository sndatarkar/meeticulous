/**
 * listController.js — public weekly lists: GET /api/lists/:slug.
 * Serves the frozen snapshot (services/lists/listSnapshots.js). Flag `leaderboard`:
 * 404 while off, like an unknown page.
 */
const { safeError } = require('../utils/httpError');
const { isFeatureEnabled } = require('../services/featureFlags');
const { getList, indexableLists } = require('../services/lists/listSnapshots');

const SLUG = /^best-[a-z0-9-]{1,120}$/;

const getListBySlug = async (req, res) => {
  try {
    if (!(await isFeatureEnabled('leaderboard')) || !SLUG.test(req.params.slug || '')) {
      return res.status(404).json({ message: 'Not found' });
    }
    const list = await getList(req.params.slug);
    if (!list) return res.status(404).json({ message: 'Not found' });
    // Frozen for the week, so an hour of edge cache is plenty. Stale for ten minutes at most after
    // that: a host who closed their page has to leave the list.
    res.set('Cache-Control', 'public, max-age=600, s-maxage=3600, stale-while-revalidate=600');
    res.json(list);
  } catch (err) { safeError(res, err); }
};

// GET /api/lists — the published (indexable) lists, for the /lists index page.
const getListsIndex = async (req, res) => {
  try {
    if (!(await isFeatureEnabled('leaderboard'))) return res.status(404).json({ message: 'Not found' });
    res.set('Cache-Control', 'public, max-age=600, s-maxage=3600, stale-while-revalidate=600');
    res.json({ lists: await indexableLists() });
  } catch (err) { safeError(res, err); }
};

module.exports = { getListBySlug, getListsIndex, SLUG };
