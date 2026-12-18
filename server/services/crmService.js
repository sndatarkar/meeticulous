// crmService.js — Studio Client CRM. Clients are DERIVED from bookings in-Node
// (grouped by customerKey); these functions never persist client identity —
// crm_customers only hangs host-authored data (attributes/notes/files) off a key.
// ponytail: naive in-Node groupBy; ceiling ~5k bookings/host. Add an aggregation
// RPC (Phase 8) only if a host crosses that.

const crypto = require('crypto');
const { supabaseAdmin } = require('../config/supabase');
const { customerKey, displayFromKey } = require('../utils/customerKey');

const LAPSE_DAYS = 60; // ponytail: hardcoded lapse window; make a host setting only if asked.
const num = (v) => (v == null ? 0 : Number(v) || 0);
const isPaid = (b) => b.payment_status === 'paid';
const bookedAt = (b) => b.scheduled_at || b.created_at;

// Columns pulled once for the whole host, then aggregated in-Node.
const BOOKING_COLS =
  'id, service_id, guest_name, guest_email, guest_phone, customer_total, status, payment_status, scheduled_at, created_at, source';

// Build the per-client aggregate map from a host's raw bookings.
const aggregate = (bookings, now) => {
  const byKey = new Map();
  for (const b of bookings) {
    const key = customerKey({ phone: b.guest_phone, email: b.guest_email });
    if (!key) continue; // no contact = not a CRM client
    let c = byKey.get(key);
    if (!c) {
      c = {
        customer_key: key,
        name: null, phone: null, email: null,
        bookings_count: 0, total_spent: 0,
        first_booked_at: null, last_booking_at: null, next_upcoming_at: null,
        no_show_count: 0, cancel_count: 0,
        _lastTs: 0,
      };
      byKey.set(key, c);
    }
    const ts = new Date(bookedAt(b)).getTime();
    // Identity fields come from the most-recent booking for this key.
    if (ts >= c._lastTs) {
      c._lastTs = ts;
      c.name = b.guest_name || c.name;
      c.phone = b.guest_phone || c.phone;
      c.email = b.guest_email || c.email;
    }
    if (b.status === 'no_show') c.no_show_count += 1;
    if (b.status === 'cancelled') c.cancel_count += 1;
    if (isPaid(b)) {
      c.bookings_count += 1;
      c.total_spent += num(b.customer_total);
      if (!c.first_booked_at || ts < new Date(c.first_booked_at).getTime()) c.first_booked_at = bookedAt(b);
      if (!c.last_booking_at || ts > new Date(c.last_booking_at).getTime()) c.last_booking_at = bookedAt(b);
    }
    // Next upcoming = earliest future, non-cancelled booking.
    if (b.status !== 'cancelled' && ts > now) {
      if (!c.next_upcoming_at || ts < new Date(c.next_upcoming_at).getTime()) c.next_upcoming_at = bookedAt(b);
    }
  }
  return byKey;
};

const shape = (c, crmRow) => ({
  id: crmRow ? crmRow.id : null,           // UUID handle (present once the client has notes/files/attrs)
  customer_key: c.customer_key,
  name: c.name,
  phone: displayFromKey(c.customer_key)?.type === 'phone' ? displayFromKey(c.customer_key).value : c.phone,
  email: c.email,
  bookings_count: c.bookings_count,
  total_spent: Math.round(c.total_spent * 100) / 100,
  ltv: Math.round(c.total_spent * 100) / 100,
  first_booked_at: c.first_booked_at,
  last_booking_at: c.last_booking_at,
  next_upcoming_at: c.next_upcoming_at,
  no_show_count: c.no_show_count,
  cancel_count: c.cancel_count,
  is_recurring: c.bookings_count > 1,
  tags: crmRow?.attributes?.tags || [],
  attributes: crmRow?.attributes || {},
});

// Free plans see a client's phone only as its last 4 digits in the CRM (pricing
// v2 §4 item 2: the full number in the client list/export is Pro-only; the
// booking itself still shows it from 15 min before the session, on any plan).
const maskPhone = (p) => (p ? `•••••• ${String(p).replace(/\D/g, '').slice(-4)}` : p);
const withMaskedPhone = (c) => ({ ...c, phone: maskPhone(c.phone) });

// Opaque, host-scoped stand-in for a customer_key on masked (Starter) rows: the
// real key is 'p:<full phone>', so sending it would undo the phone mask. Stable per
// (host, key) so the client can hand it back to /customers/resolve.
// SUPABASE_JWT_SECRET is only "recommended" in validateEnv; the service-role key is
// critical, so it is the fallback (same chain as utils/notifChannel.js).
const KEY_SECRET = () =>
  process.env.SUPABASE_JWT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'crm-public-key-dev';
const publicKey = (hostId, key) =>
  'h:' + crypto.createHmac('sha256', KEY_SECRET()).update(`${hostId}|${key}`).digest('base64url').slice(0, 22);

// A host's paid clients (aggregates), most-recent first, capped to maxClients
// (-1 = everyone). This ORDER + CAP is the Starter gate: every CRM read routes
// through it before any search, filter or lookup, so client N+1 is unreachable.
const rankedClients = async (hostId, maxClients = -1) => {
  const { data: bookings, error } = await supabaseAdmin
    .from('bookings').select(BOOKING_COLS).eq('host_id', hostId);
  if (error) throw error;
  // Only clients with at least one PAID booking are "real" CRM clients.
  const all = [...aggregate(bookings || [], Date.now()).values()]
    .filter((c) => c.bookings_count > 0)
    // Tie-break on the key so the cap cuts at the same client on every call.
    .sort((a, b) => (new Date(b.last_booking_at || 0) - new Date(a.last_booking_at || 0))
      || a.customer_key.localeCompare(b.customer_key));
  const hiddenCount = maxClients >= 0 ? Math.max(0, all.length - maxClients) : 0;
  return { clients: maxClients >= 0 ? all.slice(0, maxClients) : all, hiddenCount };
};

// True when the client is inside the host's plan cap (always true when uncapped).
const isWithinCap = async (hostId, key, maxClients) => {
  if (maxClients == null || maxClients < 0) return true;
  const { clients } = await rankedClients(hostId, maxClients);
  return clients.some((c) => c.customer_key === key);
};

// Resolve an 'h:' key back to the real customer_key among the host's capped clients.
const keyFromPublic = async (hostId, pub, maxClients) => {
  const { clients } = await rankedClients(hostId, maxClients);
  const hit = clients.find((c) => publicKey(hostId, c.customer_key) === pub);
  return hit ? hit.customer_key : null;
};

// List a host's clients. Options: { q, page, pageSize, sort:'ltv'|'recent', filter:'lapsed', maxClients, maskPhones }
// maxClients: -1 = unlimited (paid plans + admin callers). A positive N caps the
// result to the N most-recent clients — the Starter plan's "your N most recent
// clients", N = the live limits.crm value. The cap is applied FIRST, then the
// phone mask (phone + customer_key), then search / filter, so neither search nor
// the lapsed filter can reach client N+1 and a masked row never carries the number.
const listClients = async (hostId, { q = '', page = 1, pageSize = 50, sort = 'recent', filter = null, maxClients = -1, maskPhones = false } = {}) => {
  const nowMs = Date.now();
  // hidden_count lets the list say "you have 23 — see all on Pro" instead of
  // silently hiding clients (docs/host-lifecycle-nurture.md stage 11).
  const { clients, hiddenCount } = await rankedClients(hostId, maxClients);

  // Attach persisted crm_customers rows (host-scoped) so known clients carry their handle.
  const keys = clients.map((c) => c.customer_key);
  let crmByKey = new Map();
  if (keys.length) {
    const { data: rows } = await supabaseAdmin
      .from('crm_customers').select('id, customer_key, attributes').eq('host_id', hostId).in('customer_key', keys);
    crmByKey = new Map((rows || []).map((r) => [r.customer_key, r]));
  }

  let shaped = clients.map((c) => shape(c, crmByKey.get(c.customer_key)));
  if (maskPhones) shaped = shaped.map((c) => ({ ...withMaskedPhone(c), customer_key: publicKey(hostId, c.customer_key) }));

  // Search runs on what the host can see: on Starter that is the masked phone, so
  // the last 4 digits still find a client but the full number does not.
  if (q) {
    const needle = q.toLowerCase();
    shaped = shaped.filter((c) =>
      [c.name, c.phone, c.email].some((v) => v && String(v).toLowerCase().includes(needle)));
  }
  if (filter === 'lapsed') {
    const cutoff = nowMs - LAPSE_DAYS * 86400000;
    shaped = shaped.filter((c) =>
      c.bookings_count >= 2 && !c.next_upcoming_at &&
      c.last_booking_at && new Date(c.last_booking_at).getTime() < cutoff);
  }

  // Display sort — LTV re-orders the (capped) set; recency is already applied above.
  if (sort === 'ltv') shaped.sort((a, b) => b.total_spent - a.total_spent);

  const total = shaped.length;
  const start = (page - 1) * pageSize;
  return { clients: shaped.slice(start, start + pageSize), total, page, pageSize, hidden_count: hiddenCount };
};

// Idempotent: resolve or create the crm_customers row for (host, key). Used before
// writing a note/file/attribute so a derived-only client gets a persistent handle.
const ensureCustomer = async (hostId, key) => {
  const { data: existing } = await supabaseAdmin
    .from('crm_customers').select('*').eq('host_id', hostId).eq('customer_key', key).maybeSingle();
  if (existing) return existing;
  const { data: created, error } = await supabaseAdmin
    .from('crm_customers').insert({ host_id: hostId, customer_key: key }).select('*').single();
  if (error) throw error;
  return created;
};

// Resolve a client handle: this host's crm_customers row addressed EITHER by its
// own UUID, OR by a guest PROFILE id. A booking's "view client" link navigates to
// /dashboard/clients/<guest_id>, and guest_id is a profiles.id, not a handle — so
// without this fallback, opening a client from a booking 404s for every account
// guest. Resolving via the guest's most recent booking key + ensureCustomer is
// idempotent. Shared by getClient (detail) and the notes/attributes endpoints.
const resolveClientHandle = async (hostId, id) => {
  const { data: direct } = await supabaseAdmin
    .from('crm_customers').select('*').eq('id', id).eq('host_id', hostId).maybeSingle();
  if (direct) return direct;
  const { data: bk } = await supabaseAdmin
    .from('bookings').select('guest_phone, guest_email')
    .eq('host_id', hostId).eq('guest_id', id)
    .order('created_at', { ascending: false }).limit(1).maybeSingle();
  const key = bk ? customerKey({ phone: bk.guest_phone, email: bk.guest_email }) : null;
  return key ? ensureCustomer(hostId, key) : null;
};

// Full detail for one client (addressed by a crm_customers handle OR a guest
// profile id). Returns null if the id isn't this host's. History/reviews read LIVE.
const getClient = async (hostId, customerId, { maskPhones = false } = {}) => {
  const crmRow = await resolveClientHandle(hostId, customerId);
  if (!crmRow) return null;

  const { data: bookings } = await supabaseAdmin
    .from('bookings').select(BOOKING_COLS).eq('host_id', hostId);
  const byKey = aggregate((bookings || []).filter(
    (b) => customerKey({ phone: b.guest_phone, email: b.guest_email }) === crmRow.customer_key), Date.now());
  const agg = byKey.get(crmRow.customer_key);
  const customer = agg ? shape(agg, crmRow) : shape(
    { customer_key: crmRow.customer_key, name: null, phone: null, email: null, bookings_count: 0,
      total_spent: 0, first_booked_at: null, last_booking_at: null, next_upcoming_at: null,
      no_show_count: 0, cancel_count: 0 }, crmRow);

  const history = (bookings || [])
    .filter((b) => customerKey({ phone: b.guest_phone, email: b.guest_email }) === crmRow.customer_key)
    .sort((a, b) => new Date(bookedAt(b)) - new Date(bookedAt(a)));

  let reviews = [];
  const bookingIds = history.map((b) => b.id);
  if (bookingIds.length) {
    const { data: rv } = await supabaseAdmin
      .from('reviews').select('*').in('booking_id', bookingIds);
    reviews = rv || [];
  }
  if (maskPhones) {
    const masked = { ...withMaskedPhone(customer), customer_key: publicKey(hostId, customer.customer_key) };
    return { customer: masked, history: history.map((b) => ({ ...b, guest_phone: maskPhone(b.guest_phone) })), reviews };
  }
  return { customer, history, reviews };
};

module.exports = {
  listClients, getClient, resolveClientHandle, ensureCustomer, aggregate, LAPSE_DAYS,
  publicKey, isWithinCap, keyFromPublic,
};
