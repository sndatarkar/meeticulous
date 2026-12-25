'use strict';
/**
 * adminHistoryController.js — READ-ONLY daily counts behind the superadmin charts.
 * GET /api/admin/history/:area → { area, from, to, rows: [{ date, ...numbers }] }
 *
 * Contract:
 *   • Numbers per IST day only. No ids, names, emails or phones leave this file.
 *   • No writes, no new tables. A day with nothing recorded is a real 0; a failed read
 *     is an error, never a 0.
 *   • Money starts on 30 Jun 2026, like the rest of the Revenue tab, and leaves out
 *     seeded demo rows. Revenue is ex-GST (platformNetFromBooking).
 *   • Each area keeps the permission of the page that shows it (see AREAS).
 */
const { supabaseAdmin } = require('../config/supabase');
const { safeError } = require('../utils/httpError');
const { fetchAll } = require('../lib/fetchAll');
const { realRows } = require('../lib/demoPayment');
const { platformNetFromBooking } = require('../lib/pricingEngine');
const { fetchInvoiceRows, fetchCreditNoteRows, asDeductions } = require('../services/gst/gstEngine');

const DAY = 24 * 60 * 60 * 1000;
const IST = 330 * 60 * 1000;
const DAYS = 180; // 90 days on screen + the 90 before it, for "compare previous"
const MONEY_FROM = '2026-06-30';

const num = (v) => Number(v) || 0;
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const istDay = (ts) => { const ms = new Date(ts).getTime(); return Number.isNaN(ms) ? null : new Date(ms + IST).toISOString().slice(0, 10); };
const startOf = (day) => new Date(Date.parse(`${day}T00:00:00Z`) - IST).toISOString();

const read = async (build) => {
  const { data, error } = await fetchAll(build);
  if (error) throw error;
  return data;
};
const db = (table) => supabaseAdmin.from(table);

const BOOKING_MONEY = 'id, created_at, paid_at, payment_status, customer_total, vendor_amount, platform_fee_amount, platform_fee_gst, commission_applied, commission_gst, guest_email, razorpay_payment_id';
const paidBookings = async (since) => realRows(await read(() => db('bookings').select(BOOKING_MONEY)
  .eq('payment_status', 'paid').gte('paid_at', since).order('id')));
const paidPlans = (since) => read(() => db('subscription_payments')
  .select('id, paid_at, plan_price, gst_amount, razorpay_fee, razorpay_tax, total_charged')
  .eq('status', 'paid').gte('paid_at', since).order('id'));
// Same net as getRevenueTrend: plan price less what the gateway kept.
const planNet = (s) => Math.max(0, num(s.plan_price) - num(s.razorpay_fee) - num(s.razorpay_tax));

/** area → { perm, keys, from?, load(since, add) }. add(timestamp, { key: amount }). */
const AREAS = {
  overview: {
    perm: 'ops.view', keys: ['collections', 'revenue', 'bookings'], from: MONEY_FROM,
    async load(since, add) {
      const [paid, plans, made] = await Promise.all([paidBookings(since), paidPlans(since),
        read(() => db('bookings').select('id, created_at, guest_email, razorpay_payment_id').gte('created_at', since).order('id'))]);
      paid.forEach((b) => add(b.paid_at, { collections: num(b.customer_total), revenue: platformNetFromBooking(b) }));
      plans.forEach((s) => add(s.paid_at, { collections: num(s.total_charged), revenue: planNet(s) }));
      realRows(made).forEach((b) => add(b.created_at, { bookings: 1 }));
    },
  },
  revenue: {
    perm: 'analytics.view', keys: ['gross', 'bookingFees', 'subscriptions', 'tax'], from: MONEY_FROM,
    async load(since, add) {
      const [paid, plans] = await Promise.all([paidBookings(since), paidPlans(since)]);
      paid.forEach((b) => {
        const net = platformNetFromBooking(b);
        const tax = num(b.platform_fee_gst) + num(b.commission_gst);
        add(b.paid_at, { gross: net + tax, bookingFees: net, tax });
      });
      plans.forEach((s) => add(s.paid_at, { gross: planNet(s) + num(s.gst_amount), subscriptions: planNet(s), tax: num(s.gst_amount) }));
    },
  },
  finance: {
    perm: 'finance.view', keys: ['collections', 'revenue', 'hostShare'], from: MONEY_FROM,
    async load(since, add) {
      const [paid, plans] = await Promise.all([paidBookings(since), paidPlans(since)]);
      paid.forEach((b) => add(b.paid_at, { collections: num(b.customer_total), revenue: platformNetFromBooking(b), hostShare: num(b.vendor_amount) }));
      plans.forEach((s) => add(s.paid_at, { collections: num(s.total_charged), revenue: planNet(s) }));
    },
  },
  bookings: {
    perm: 'bookings.view', keys: ['total', 'paid', 'other'],
    async load(since, add) {
      const rows = realRows(await read(() => db('bookings')
        .select('id, created_at, payment_status, guest_email, razorpay_payment_id').gte('created_at', since).order('id')));
      rows.forEach((b) => add(b.created_at, { total: 1, [b.payment_status === 'paid' ? 'paid' : 'other']: 1 }));
    },
  },
  activation: {
    perm: 'analytics.view', keys: ['signups', 'services', 'firstPaid'],
    async load(since, add) {
      const [hosts, services, paid] = await Promise.all([
        read(() => db('profiles').select('id, created_at').eq('role', 'host').gte('created_at', since).order('id')),
        read(() => db('services').select('id, created_at').gte('created_at', since).order('id')),
        // Every paid booking, not only recent ones: "first" needs the whole history.
        read(() => db('bookings').select('id, host_id, paid_at, guest_email, razorpay_payment_id').eq('payment_status', 'paid').not('paid_at', 'is', null).order('id')),
      ]);
      hosts.forEach((h) => add(h.created_at, { signups: 1 }));
      services.forEach((s) => add(s.created_at, { services: 1 }));
      const first = new Map();
      realRows(paid).forEach((b) => {
        const t = Date.parse(b.paid_at);
        if (b.host_id && !(first.get(b.host_id) <= t)) first.set(b.host_id, t);
      });
      first.forEach((t) => add(new Date(t).toISOString(), { firstPaid: 1 }));
    },
  },
  // What was added to the queues each day. The size of the backlog is not recorded, so it is not here.
  pending: {
    perm: 'ops.view', keys: ['emails', 'notifications', 'reports'],
    async load(since, add) {
      const failed = (table) => read(() => db(table).select('id, created_at').eq('status', 'failed').gte('created_at', since).order('id'));
      const [emails, notifications, reports] = await Promise.all([failed('email_logs'), failed('notification_logs'),
        read(() => db('community_reports').select('id, created_at').gte('created_at', since).order('id'))]);
      emails.forEach((r) => add(r.created_at, { emails: 1 }));
      notifications.forEach((r) => add(r.created_at, { notifications: 1 }));
      reports.forEach((r) => add(r.created_at, { reports: 1 }));
    },
  },
  visits: {
    perm: 'analytics.view', keys: ['visitors', 'serviceViews', 'bookingStarts'],
    async load(since, add) {
      const rows = await read(() => db('analytics_daily').select('host_id, day, unique_visitors, service_views, booking_starts')
        .gte('day', istDay(since)).order('day').order('host_id'));
      rows.forEach((r) => add(startOf(r.day), { visitors: num(r.unique_visitors), serviceViews: num(r.service_views), bookingStarts: num(r.booking_starts) }));
    },
  },
  search: {
    perm: 'search.view', keys: ['searches', 'found', 'empty'],
    // Same rule as search_report() (v3.264): typed searches, first page, a match is exact or partial.
    async load(since, add) {
      const rows = await read(() => db('search_views').select('id, created_at, match').eq('page', 1).neq('query', '').gte('created_at', since).order('id'));
      rows.forEach((r) => add(r.created_at, { searches: 1, [['exact', 'partial'].includes(r.match) ? 'found' : 'empty']: 1 }));
    },
  },
  gst: {
    perm: 'gst.view', keys: ['taxable', 'gst'], from: MONEY_FROM,
    async load(since, add) {
      const [invoices, notes] = await Promise.all([fetchInvoiceRows({ from: since }), fetchCreditNoteRows({ from: since })]);
      [...invoices, ...asDeductions(notes)].forEach((r) => add(r.issued_at, { taxable: num(r.taxable_value), gst: num(r.cgst) + num(r.sgst) + num(r.igst) }));
    },
  },
  sales: {
    perm: 'leads.view', keys: ['leads', 'replies', 'qualified'],
    async load(since, add) {
      const [leads, replies, moves] = await Promise.all([
        read(() => db('leads').select('id, created_at').neq('status', 'list').gte('created_at', since).order('id')),
        read(() => db('crm_message_events').select('id, occurred_at').in('event_type', ['replied', 'email.replied']).gte('occurred_at', since).order('id')),
        read(() => db('lead_activities').select('id, occurred_at').eq('type', 'status_changed').eq('meta->>to', 'qualified').gte('occurred_at', since).order('id')),
      ]);
      leads.forEach((r) => add(r.created_at, { leads: 1 }));
      replies.forEach((r) => add(r.occurred_at, { replies: 1 }));
      moves.forEach((r) => add(r.occurred_at, { qualified: 1 }));
    },
  },
  support: {
    perm: 'support.view', keys: ['opened', 'resolved'],
    async load(since, add) {
      const [opened, resolved] = await Promise.all([
        read(() => db('support_threads').select('id, created_at').gte('created_at', since).order('id')),
        read(() => db('support_threads').select('id, resolved_at').gte('resolved_at', since).order('id')),
      ]);
      opened.forEach((r) => add(r.created_at, { opened: 1 }));
      resolved.forEach((r) => add(r.resolved_at, { resolved: 1 }));
    },
  },
};

const buildHistory = async (area, now = Date.now()) => {
  const { keys, from: floor, load } = AREAS[area];
  const to = istDay(now);
  const start = istDay(now - (DAYS - 1) * DAY);
  const from = floor && floor > start ? floor : start;
  const rows = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += DAY) {
    rows.push({ date: new Date(t).toISOString().slice(0, 10), ...Object.fromEntries(keys.map((k) => [k, 0])) });
  }
  const byDay = new Map(rows.map((r) => [r.date, r]));
  await load(startOf(from), (ts, amounts) => {
    const row = byDay.get(istDay(ts));
    if (row) Object.entries(amounts).forEach(([k, v]) => { row[k] += v; });
  });
  rows.forEach((r) => keys.forEach((k) => { r[k] = round2(r[k]); }));
  return { area, from, to, rows };
};

const getHistory = (area) => async (req, res) => {
  try { res.json(await buildHistory(area)); } catch (error) { safeError(res, error); }
};

module.exports = { AREAS, buildHistory, getHistory };
