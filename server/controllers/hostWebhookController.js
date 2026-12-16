'use strict';
/**
 * hostWebhookController.js — a host's own webhooks. The host id ALWAYS comes from req.user.id and
 * every query filters on it as well as on the webhook id, so one host can never see or change
 * another's. secret_enc is never selected except to send a test, and never returned or logged:
 * the plain secret leaves only in the replies to create and to rotate.
 */
const { supabaseAdmin } = require('../config/supabase');
const { encrypt } = require('../utils/cryptoTokens');
const { runExclusive } = require('../utils/keyedMutex');
const { safeError } = require('../utils/httpError');
const { isUuid } = require('../utils/searchSanitize');
const { parseWebhookUrl } = require('../lib/webhookHttp');
const hw = require('../services/hostWebhooks');

const PUBLIC_COLS = 'id, url, events, status';
// Pick the public fields by name: even a widened select can never put secret_enc in a reply.
const pub = ({ id, url, events, status }) => ({ id, url, events, status });
const notFound = (res) => res.status(404).json({ message: 'Not found' });
const nowIso = () => new Date().toISOString();

/** Wrap a handler: any thrown database error becomes a plain 500, never raw text. */
const h = (fn) => async (req, res) => {
  try { return await fn(req, res); } catch (err) { return safeError(res, err); }
};

/** 403 for a plan with no webhooks, shaped like planMiddleware's blockResponse. Returns true when it answered. */
const planBlock = (req, res, limit) => {
  res.status(403).json({
    message: 'Webhooks are not included in your plan. Upgrade to use them.',
    upgrade_required: true, current_plan: req.vendorPlan, limit,
  });
};
async function blockedByPlan(req, res) {
  const limit = await hw.webhookLimit(req.user.id);
  if (limit !== 0) return false;
  planBlock(req, res, limit);
  return true;
}

/** Validate { url, events } as typed by the host. Returns { error } or the clean values (only those present). */
function readFields(body, { requireAll }) {
  const out = {};
  if (requireAll || body.url !== undefined) {
    const parsed = parseWebhookUrl(body.url);
    if (!parsed.ok) return { error: parsed.message };
    out.url = parsed.url;
  }
  if (requireAll || body.events !== undefined) {
    const ev = body.events;
    if (!Array.isArray(ev) || !ev.length) return { error: 'Choose at least one event' };
    if (!ev.every((e) => hw.EVENTS.includes(e))) return { error: 'Unknown event' };
    out.events = [...new Set(ev)];
  }
  return out;
}

/** The host's webhook by id, or null (another host's id looks exactly like a missing one). */
async function findOwn(req, cols) {
  if (!isUuid(req.params.id)) return null;
  const { data, error } = await supabaseAdmin.from('host_webhooks').select(cols)
    .eq('id', req.params.id).eq('host_id', req.user.id).maybeSingle();
  if (error) throw error;
  return data;
}

exports.list = h(async (req, res) => {
  const hostId = req.user.id;
  const [limit, hooks, deliveries] = await Promise.all([
    hw.webhookLimit(hostId),
    supabaseAdmin.from('host_webhooks').select(PUBLIC_COLS).eq('host_id', hostId).order('created_at', { ascending: true }),
    supabaseAdmin.from('host_webhook_deliveries').select('id, event, status, attempts, created_at, payload')
      .eq('host_id', hostId).order('created_at', { ascending: false }).limit(20),
  ]);
  if (hooks.error) throw hooks.error;
  if (deliveries.error) throw deliveries.error;
  res.json({
    limit,
    webhooks: (hooks.data || []).map(pub),
    // Only the guest's name from the stored payload: no email, no phone.
    deliveries: (deliveries.data || []).map((d) => ({
      id: d.id, event: d.event, guest_name: d.payload?.data?.guest?.name ?? null, status: d.status, attempts: d.attempts, created_at: d.created_at,
    })),
  });
});

exports.create = h(async (req, res) => {
  if (await blockedByPlan(req, res)) return;
  const fields = readFields(req.body || {}, { requireAll: true });
  if (fields.error) return res.status(400).json({ message: fields.error });
  const hostId = req.user.id;
  const secret = hw.newSecret();
  // Count and insert under one lock, as booking quotas do, so two requests cannot both take the last slot.
  const result = await runExclusive(`host-webhooks:${hostId}`, async () => {
    const limit = await hw.webhookLimit(hostId);
    const { data: mine, error: countErr } = await supabaseAdmin.from('host_webhooks').select('id').eq('host_id', hostId);
    if (countErr) throw countErr;
    if (limit !== -1 && (mine || []).length >= limit) return { full: true, limit }; // limit 0 (dropped meanwhile) refuses too
    const { data, error } = await supabaseAdmin.from('host_webhooks')
      .insert({ host_id: hostId, url: fields.url, events: fields.events, status: 'active', secret_enc: encrypt(secret) }).select(PUBLIC_COLS).single();
    if (error) throw error;
    return { webhook: data };
  });
  // At the limit on a plan that has webhooks: upgrading would not help, so no upgrade_required.
  if (result.full) {
    if (result.limit === 0) return planBlock(req, res, 0);
    return res.status(403).json({ message: `You can have up to ${result.limit} webhooks on your plan.`, limit: result.limit });
  }
  res.status(201).json({ webhook: pub(result.webhook), secret });
});

exports.update = h(async (req, res) => {
  if (await blockedByPlan(req, res)) return;
  const current = await findOwn(req, 'id, url');
  if (!current) return notFound(res);
  const body = req.body || {};
  if (body.status !== undefined && body.status !== 'active') return res.status(400).json({ message: "Status can only be set to 'active'" });
  const fields = readFields(body, { requireAll: false });
  if (fields.error) return res.status(400).json({ message: fields.error });
  if (body.status === undefined && fields.url === undefined && fields.events === undefined) {
    return res.status(400).json({ message: 'Nothing to change' });
  }
  const patch = { ...fields, updated_at: nowIso() };
  // The old address's failures say nothing about a new one; a resume starts clean too.
  if ((fields.url !== undefined && fields.url !== current.url) || body.status === 'active') patch.failing_since = null;
  if (body.status === 'active') patch.status = 'active';
  const { data, error } = await supabaseAdmin.from('host_webhooks').update(patch)
    .eq('id', current.id).eq('host_id', req.user.id).select(PUBLIC_COLS).maybeSingle();
  if (error) throw error;
  if (!data) return notFound(res);
  res.json({ webhook: pub(data) });
});

exports.remove = h(async (req, res) => {
  if (!isUuid(req.params.id)) return notFound(res);
  const { data, error } = await supabaseAdmin.from('host_webhooks').delete()
    .eq('id', req.params.id).eq('host_id', req.user.id).select('id');
  if (error) throw error;
  if (!data || !data.length) return notFound(res);
  res.status(204).end();
});

exports.rotateSecret = h(async (req, res) => {
  if (await blockedByPlan(req, res)) return;
  const current = await findOwn(req, 'id');
  if (!current) return notFound(res);
  const secret = hw.newSecret();
  const { data, error } = await supabaseAdmin.from('host_webhooks').update({ secret_enc: encrypt(secret), updated_at: nowIso() })
    .eq('id', current.id).eq('host_id', req.user.id).select('id');
  if (error) throw error;
  if (!data || !data.length) return notFound(res);
  res.json({ secret });
});

exports.test = h(async (req, res) => {
  if (await blockedByPlan(req, res)) return;
  const hook = await findOwn(req, 'id, host_id, url, secret_enc');
  if (!hook) return notFound(res);
  // The receiver failing is a normal answer, not our error: always 200.
  res.json(await hw.sendTest(hook));
});
