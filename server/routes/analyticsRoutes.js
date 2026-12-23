/**
 * POST /api/analytics/collect — first-party event beacon.
 * Design: docs/superpowers/specs/2026-11-16-creator-intelligence-design.md §11.5
 *
 * Answers 202 to everything. Not laziness: the caller is navigator.sendBeacon on
 * a guest's booking page, and a 4xx or 5xx there teaches the client to retry,
 * surfaces an error next to a payment button, or both. Whether an event was
 * stored is our problem, never the guest's.
 *
 * Mounted AHEAD of the global apiLimiter (see server.js). The global limiter is
 * 100 req/min per IP and DB-backed: guests behind carrier NAT share one bucket,
 * beacons flush every 5 s, and each hit writes a rate_limit_hits row. Mounting
 * this behind it would 429 guests mid-booking and grow the table we are trying
 * to keep small. The per-visitor cap inside analyticsIngest does the job in
 * memory instead, and drops rather than refusing.
 */
const express = require('express');
const router = express.Router();
const { ingest, originAllowed } = require('../services/analyticsIngest');
const { logger } = require('../utils/logger');

router.post('/collect', async (req, res) => {
  // Answer first. Nothing below can change the status code, so a slow database
  // cannot hold a beacon open on the guest's page.
  res.status(202).end();

  try {
    const body = req.body || {};
    const events = Array.isArray(body) ? body : body.events;
    await ingest({ events: events || [], origin: req.get('origin') || '' });
  } catch {
    // Already answered; there is nobody left to tell. Swallow deliberately
    // rather than letting it reach the error handler as an unhandled rejection.
  }
});

// POST /api/analytics/crash — a page crashed (client services/analytics/crashReport.js).
// One log line with the error and page pattern; anything else in the body is ignored.
// ponytail: one counter per process, so a crash loop on one phone can hide others for a
// minute; count per message if that ever happens.
const CRASHES_PER_MIN = 60;
let crashWindow = { start: 0, n: 0 };
const text = (v, max) => (typeof v === 'string'
  ? v.replace(/\S+@\S+\.\S+/g, '[email]').replace(/\+?\d[\d\s().-]{7,}\d/g, '[number]').slice(0, max) : '');

router.post('/crash', (req, res) => {
  res.status(202).end();
  const b = req.body || {};
  const message = text(b.message, 300);
  if (!message || !originAllowed(req.get('origin') || '')) return;
  if (Date.now() - crashWindow.start > 60 * 1000) crashWindow = { start: Date.now(), n: 0 };
  if (++crashWindow.n > CRASHES_PER_MIN) return;
  logger.error({ type: 'CLIENT_CRASH', message, stack: text(b.stack, 500), path: text(b.path, 120), chunk: b.chunk === true });
});

module.exports = router;
