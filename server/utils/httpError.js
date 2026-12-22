/**
 * httpError.js — uniform, non-leaky error responses.
 *
 * Returns a generic message to the client while logging the real cause
 * server-side. Prevents leaking DB/driver details (table/column/constraint
 * names, schema-cache messages) in API responses, which aid enumeration and
 * injection crafting.
 */

const safeError = (
  res,
  err,
  status = 500,
  clientMessage = 'Something went wrong. Please try again.',
) => {
  // A broken database reply can carry the whole body as its message (1 MB, 2026-12-17).
  const cause = err?.message || err;
  if (err) console.error('[api error]', typeof cause === 'string' ? cause.slice(0, 2000) : cause);
  return res.status(status).json({ message: clientMessage });
};

module.exports = { safeError };
