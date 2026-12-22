/**
 * contactsService — builds the consented, contactable audience by syncing
 * profiles + bookings + product_purchases into the `contacts` table.
 * Derived data: never hand-edited except suppression toggles (preserved here).
 */
'use strict';
const { randomUUID } = require('crypto');
const { supabaseAdmin } = require('../config/supabase');

const norm = (e) => (e || '').trim().toLowerCase();

// prospect (cold CRM lead) is the LOWEST rank: syncing a lead never demotes a
// real guest/vendor/buyer, and a prospect who later books gets upgraded to guest.
// Lead sources where the person came to us. The source of an imported list is free text
// (adminCrmController.importCommit), so anything not named here counts as cold: a new
// list can never slip into the guest audience because nobody listed its name.
const INBOUND_SOURCES = new Set([
  'website', 'newsletter', 'blog_comment', 'enterprise_page', 'form', 'host_signup', 'guest_booking',
  'meta', 'facebook_lead_ad', 'instagram', 'facebook', 'google', 'linkedin', 'whatsapp', 'referral', 'event', 'manual',
]);
const isColdSource = (source) => !!source && !INBOUND_SOURCES.has(source);

const TYPE_RANK = { vendor: 3, buyer: 2, guest: 1, prospect: 0 };
const rankType = (a, b) => ((TYPE_RANK[b] || 0) > (TYPE_RANK[a] || 0) ? b : (a || b));

// PostgREST caps an unpaged select at 1,000 rows. An unpaged read here silently
// dropped every contact past row 1,000, and the sync then re-wrote those rows with
// default consent: unsubscribed people came back.
// So page every read, and THROW on a read error rather than treating it as "no rows".
const PAGE = 1000;
async function fetchAll(build) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE) return rows;
  }
}

// Upsert in chunks: with paged reads the merged set is no longer capped at 1,000,
// and one giant request risks the PostgREST size limit / statement timeout.
const UPSERT_CHUNK = 500;
async function upsertContacts(rows, cols) {
  const out = [];
  for (let i = 0; i < rows.length; i += UPSERT_CHUNK) {
    const { data, error } = await supabaseAdmin.from('contacts')
      .upsert(rows.slice(i, i + UPSERT_CHUNK), { onConflict: 'email' }).select(cols);
    if (error) return { error };
    out.push(...(data || []));
  }
  return { data: out };
}

// Every column the row builders carry over from an existing contact. Consent lives
// here: a column missing from this list would be re-written with its default.
const EXISTING_COLS = 'id, email, name, phone, user_id, contact_type, attributes, source, '
  + 'email_opt_in, whatsapp_opt_in, email_suppressed, whatsapp_suppressed';

const indexByEmail = (rows) => {
  const map = new Map();
  for (const c of rows) if (c.email) map.set(norm(c.email), c);
  return map;
};

// Rows of `table` for these emails, in chunks so the `in (...)` list fits a URL.
const EMAIL_CHUNK = 100;
async function fetchByEmails(table, cols, emails) {
  const rows = [];
  for (let i = 0; i < emails.length; i += EMAIL_CHUNK) {
    rows.push(...await fetchAll(() => supabaseAdmin.from(table).select(cols)
      .in('email', emails.slice(i, i + EMAIL_CHUNK)).order('id')));
  }
  return rows;
}

async function loadExistingByEmail() {
  const data = await fetchAll(() => supabaseAdmin.from('contacts').select(EXISTING_COLS).order('id'));
  return indexByEmail(data);
}

/** Merge a source record into the working map, newest wins for display fields. */
function upsertInto(map, { email, name, phone, type, attrs = {}, userId = null, source }) {
  const key = norm(email);
  if (!key) return; // Phase 1: email channel only
  const prev = map.get(key) || {};
  map.set(key, {
    ...prev,
    email: key,
    name: name || prev.name || '',
    phone: phone || prev.phone || '',
    user_id: userId || prev.user_id || null,
    // vendor outranks buyer outranks guest when a person appears in several sources
    contact_type: rankType(prev.contact_type, type),
    attributes: { ...(prev.attributes || {}), ...attrs },
    source: prev.source ? `${prev.source},${source}` : source,
  });
}

async function sync() {
  const [profiles, bookings, purchases] = await Promise.all([
    fetchAll(() => supabaseAdmin.from('profiles').select('id, email, name, phone, role, plan').order('id')),
    fetchAll(() => supabaseAdmin.from('bookings').select('guest_email, guest_name, guest_phone, scheduled_at').order('id')),
    fetchAll(() => supabaseAdmin.from('product_purchases').select('buyer_email, buyer_name, buyer_phone').order('id')),
  ]);

  const work = new Map();
  for (const p of profiles || []) {
    upsertInto(work, {
      email: p.email, name: p.name, phone: p.phone, type: p.role === 'host' ? 'vendor' : 'guest',
      userId: p.id, attrs: { plan: p.plan || null }, source: 'profile',
    });
  }
  for (const b of bookings || []) {
    upsertInto(work, {
      email: b.guest_email, name: b.guest_name, phone: b.guest_phone, type: 'guest',
      attrs: { last_booking_at: b.scheduled_at }, source: 'booking',
    });
  }
  for (const pu of purchases || []) {
    upsertInto(work, {
      email: pu.buyer_email, name: pu.buyer_name, phone: pu.buyer_phone, type: 'buyer', source: 'purchase',
    });
  }

  // Preserve consent/suppression from existing rows. A new contact has no recorded
  // opt-in, so it starts as NOT opted in: having an account or a booking is not
  // permission for marketing (founder, 2026-12-23; privacy page "only if you opt in").
  const existing = await loadExistingByEmail();
  const now = new Date().toISOString();
  const rows = [];
  for (const [key, c] of work) {
    const prev = existing.get(key) || {};
    rows.push({
      // Always set id: a mixed batch (some rows with id, some without) makes
      // PostgREST insert an explicit NULL id for the id-less rows, which beats
      // the gen_random_uuid() default and fails the NOT NULL — so the whole
      // upsert errors and nothing syncs. Generate one for new contacts.
      id: prev.id || randomUUID(),
      email: c.email, name: c.name, phone: c.phone, user_id: c.user_id,
      contact_type: c.contact_type, attributes: c.attributes, source: c.source,
      email_opt_in:        prev.email_opt_in        ?? false,
      whatsapp_opt_in:     prev.whatsapp_opt_in     ?? false,
      email_suppressed:    prev.email_suppressed    ?? false,
      whatsapp_suppressed: prev.whatsapp_suppressed ?? false,
      last_synced_at: now, updated_at: now,
    });
  }

  if (rows.length) {
    const { error } = await upsertContacts(rows, 'id');
    if (error) return { upserted: 0, error: error.message };
  }
  return { upserted: rows.length };
}

// ── Leads → contacts sync ────────────────────────────────────────────────────
// The Sales CRM `leads` table is the source of truth for prospects; the
// marketing engine only sends to `contacts`. This mirrors email-bearing leads
// into contacts (tagged crm_lead, so segments can target them) and back-links
// leads.contact_id, WITHOUT ever clobbering a contact's consent/opt-out. A lead
// marked Do Not Contact is suppressed on both channels so no campaign reaches
// them, matching the CRM send gate.

/** Build the contacts upsert row for one lead, preserving an existing contact's consent. */
function buildLeadContactRow(lead, prev = {}, now) {
  const dnc = !!lead.do_not_contact || lead.status === 'do_not_contact';
  const prevSource = prev.source || '';
  // Cold imported prospects become contact_type='prospect' (firewalled from the
  // generic guest/all-contacts audiences) and carry their lead tags/profession/
  // grade onto the contact so campaign segments can target them.
  const isCold = isColdSource(lead.source);
  const leadAttrs = lead.attributes || {};
  return {
    id: prev.id || randomUUID(), // see sync(): id-less rows in a mixed batch fail NOT NULL
    email: norm(lead.email),
    name: lead.name || prev.name || '',
    phone: lead.phone || prev.phone || '',
    user_id: prev.user_id || null,
    contact_type: rankType(prev.contact_type, isCold ? 'prospect' : 'guest'), // never demote a vendor/buyer
    attributes: {
      ...(prev.attributes || {}),
      crm_lead: true,
      lead_status: lead.status || null,
      ...(isCold ? {
        tags: Array.isArray(lead.tags) ? lead.tags : [],
        profession: lead.profession || '',
        grade: leadAttrs.grade || '',
        source_dataset: leadAttrs.source_dataset || '',
      } : {}),
    },
    source: prevSource ? (prevSource.includes('crm_lead') ? prevSource : `${prevSource},crm_lead`) : 'crm_lead',
    email_opt_in:        prev.email_opt_in        ?? false,
    whatsapp_opt_in:     prev.whatsapp_opt_in     ?? false,
    // DNC lead → suppress marketing on both channels; otherwise preserve prior state.
    email_suppressed:    dnc ? true : (prev.email_suppressed    ?? false),
    whatsapp_suppressed: dnc ? true : (prev.whatsapp_suppressed ?? false),
    last_synced_at: now, updated_at: now,
  };
}

const LEAD_SYNC_COLS = 'id, email, name, phone, status, do_not_contact, contact_id, source, tags, profession, attributes';

/** Mirror email-bearing leads into contacts: all of them, or only those with `emails`. */
async function syncLeads({ emails } = {}) {
  const leads = emails
    ? await fetchByEmails('leads', LEAD_SYNC_COLS, emails)
    : await fetchAll(() => supabaseAdmin.from('leads')
      .select(LEAD_SYNC_COLS).not('email', 'is', null).order('id'));
  const withEmail = leads.filter((l) => norm(l.email));
  if (!withEmail.length) return { upserted: 0, linked: 0 };

  const existing = emails
    ? indexByEmail(await fetchByEmails('contacts', EXISTING_COLS, [...new Set(withEmail.map((l) => norm(l.email)))]))
    : await loadExistingByEmail();
  const now = new Date().toISOString();

  // Dedup leads by email (one contact per address); first lead wins.
  const byEmail = new Map();
  for (const l of withEmail) { const k = norm(l.email); if (!byEmail.has(k)) byEmail.set(k, l); }

  const rows = [...byEmail.values()].map((l) => buildLeadContactRow(l, existing.get(norm(l.email)) || {}, now));
  const { data: upserted, error } = await upsertContacts(rows, 'id, email');
  if (error) return { upserted: 0, linked: 0, error: error.message };

  // Back-link leads.contact_id for leads that don't have one yet.
  const idByEmail = new Map((upserted || []).map((c) => [norm(c.email), c.id]));
  let linked = 0;
  for (const l of withEmail) {
    if (l.contact_id) continue;
    const cid = idByEmail.get(norm(l.email));
    if (!cid) continue;
    await supabaseAdmin.from('leads').update({ contact_id: cid, updated_at: now }).eq('id', l.id).is('contact_id', null);
    linked++;
  }
  return { upserted: rows.length, linked };
}

// ── Recurring (hourly) variant ───────────────────────────────────────────────
// Reads only leads whose updated_at moved since the last good run. A full pass every
// 24h (and on the first run after a restart) catches anything written without bumping
// updated_at. Anything that changes a lead's contact details, tags or Do Not Contact
// state MUST bump updated_at, or its contact is only corrected by that daily pass.
const FULL_EVERY_MS = 24 * 3600e3;
const OVERLAP_MS = 5 * 60e3;   // clock skew between app servers
const FULL_ABOVE = 1000;       // a bulk import: one full pass is cheaper than many lookups
let lastFullAt = null;
let syncedThrough = null;

async function syncChangedLeads(now = Date.now()) {
  let emails = null; // null = full pass
  if (lastFullAt != null && now - lastFullAt < FULL_EVERY_MS) {
    const since = new Date(syncedThrough - OVERLAP_MS).toISOString();
    const changed = await fetchAll(() => supabaseAdmin.from('leads')
      .select('id, email').not('email', 'is', null).gte('updated_at', since).order('id'));
    emails = [...new Set(changed.map((l) => l.email).filter((e) => norm(e)))];
    if (emails.length > FULL_ABOVE) emails = null;
  }
  const result = emails && !emails.length ? { upserted: 0, linked: 0 } : await syncLeads(emails ? { emails } : {});
  if (result.error) return result; // marker stays put, so the next run retries
  syncedThrough = now;
  if (!emails) lastFullAt = now;
  return result;
}

module.exports = { sync, syncLeads, syncChangedLeads, buildLeadContactRow, norm };
