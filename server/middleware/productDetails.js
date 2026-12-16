const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { createProductRules, productRequiredFields, validate } = require('./validate');

// Validate the resulting product without writing stale values back on partial edits.
async function validateProductDetails(req, res, next) {
  const changes = req.body || {};
  if (changes.is_active === false && Object.keys(changes).length === 1) return next();
  if (productRequiredFields.every(field => changes[field] !== undefined)) return next();
  try {
    const { data, error } = await supabaseAdmin.from('products')
      .select(productRequiredFields.join(','))
      .eq('id', req.params.id).eq('host_id', req.user.id).maybeSingle();
    if (error) return safeError(res, error);
    if (!data) return res.status(404).json({ message: 'Product not found' });
    const merged = { body: { ...data, ...changes } };
    for (const rule of createProductRules) await rule.run(merged);
    return validate(merged, res, next);
  } catch (error) {
    return safeError(res, error);
  }
}

module.exports = validateProductDetails;
