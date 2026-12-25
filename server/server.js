const express = require('express');
const cors = require('cors');
const compression = require('compression');
const dotenv = require('dotenv');

dotenv.config();

// Fail fast on an incomplete environment (prod), or warn loudly (dev/test),
// instead of 500-ing later at request time deep inside a controller.
require('./config/validateEnv').validateEnv();

// Error tracking. No-op unless SENTRY_DSN is set, so local/CI are unaffected.
const { initSentry, captureException, flushSentry } = require('./utils/sentry');
const sentryStatus = initSentry();
if (sentryStatus.enabled) console.log('Sentry error tracking enabled');

const app = express();

// Behind a reverse proxy (Render/Heroku/Nginx) the client IP is in
// X-Forwarded-For. Trust the first proxy hop so express-rate-limit and the
// security middleware key on the real client IP instead of the proxy's (which
// would otherwise lump all users into one bucket or be spoofable). Adjust the
// hop count if more proxies sit in front.
app.set('trust proxy', 1);

// CORS: in production lock to the canonical CLIENT_URL plus its www/apex
// sibling and any CLIENT_URLS extras (see config/corsOrigins). In dev, also
// accept any localhost port so Vite drifting (5173 → 5174 → 5175 when ports are
// busy) doesn't break the API with origin-mismatch failures that surface as
// "Could not start..." toasts.
const isProd = process.env.NODE_ENV === 'production';
const { buildAllowedOrigins, stripSlash } = require('./config/corsOrigins');
const allowedOrigins = buildAllowedOrigins(process.env);
const corsWarned = new Set(); // warn once per blocked origin, not per request
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true); // same-origin / curl / server-to-server
    if (allowedOrigins.has(stripSlash(origin))) return cb(null, true);
    if (!isProd && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return cb(null, true);
    // Clean CORS denial (omit Access-Control-Allow-Origin) rather than throwing,
    // which would 500 every blocked request and spam logs/Sentry. The browser
    // still blocks it; we just don't treat a wrong origin as a server error.
    if (!corsWarned.has(origin)) {
      corsWarned.add(origin);
      console.warn(`[cors] blocked origin: ${origin}`);
    }
    return cb(null, false);
  },
  credentials: true,
}));

// IP blocking — reject banned IPs early (after CORS so the 403 still carries CORS
// headers, before the rate limiters) and feed the general auto-ban counter on
// 429s. No-op when IP_BLOCK_ENABLED=false or under load-test mode; fails open if
// the in-memory blocklist can't load (e.g. before migration v3.51 is applied), so
// it can never take the site down. See middleware/ipGuard.js + lib/ipBlocklist.js.
const { ipGuard, offenseTracker } = require('./middleware/ipGuard');
const ipBlocklist = require('./lib/ipBlocklist');
app.use(ipGuard);
app.use(offenseTracker);

// Raw body for Razorpay webhook (must come before express.json). Explicit limit
// so a malformed/oversized webhook body is rejected early (Razorpay payloads are
// a few KB; 1mb is generous headroom).
app.use('/api/payment/webhook', express.raw({ type: 'application/json', limit: '1mb' }));
// Raw body for the Resend email webhook — Svix signature is verified over the
// exact bytes (see resendWebhookController). Must precede express.json.
app.use('/api/webhooks/resend', express.raw({ type: 'application/json', limit: '1mb' }));
// Raw body for the Meta Lead Ads webhook — X-Hub-Signature-256 is verified over
// the exact bytes (see metaLeadgenController). Must precede express.json.
app.use('/api/webhooks/meta-leadgen', express.raw({ type: 'application/json', limit: '1mb' }));
// Raw body for the GitHub pull_request webhook — X-Hub-Signature-256 verified over
// the exact bytes (see githubWebhookController). Must precede express.json.
app.use('/api/webhooks/github', express.raw({ type: 'application/json', limit: '1mb' }));
// Brevo inbound replies carry the raw text + HTML of the whole quoted thread,
// which routinely exceeds the 100kb default below. Secret-gated route.
app.use('/api/webhooks/brevo/inbound', express.json({ limit: '2mb' }));

// Explicit JSON body cap (defence-in-depth vs large-body DoS). This equals the
// body-parser default but is stated so the bound is intentional and can't drift
// silently if a future route needs a larger payload.
app.use(express.json({ limit: '100kb' }));

// Gzip/deflate JSON + text responses. Only kicks in when the client sends
// Accept-Encoding and the body clears the 1KB default threshold, and it never
// double-encodes an already-compressed response — so this is safe even if a
// proxy in front (Render) also compresses. Biggest win on the large public list
// payloads (host profile, service listings). Honors a `x-no-compression` header
// for debugging raw responses.
app.use(compression({
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  },
}));

// Always-on, O(1) HTTP metrics (request counts, slow-request count, status
// classes) surfaced at /metrics. Distinct from the opt-in PERF_LOG logger below.
app.use(require('./utils/metrics').middleware);

// ── Perf instrumentation ────────────────────────────────────────────────
// Logs real wall-clock per /api request so the actual slow endpoints behind the
// "20s+ vendor page" reports are visible. Disable with PERF_LOG=false.
if (process.env.NODE_ENV !== 'production'
  ? process.env.PERF_LOG !== 'false'
  : process.env.PERF_LOG === 'true') {
  app.use('/api', (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      const tag = ms > 1000 ? 'SLOW' : 'ok';
      console.log(`[perf:${tag}] ${req.method} ${req.originalUrl} → ${res.statusCode} ${ms.toFixed(0)}ms`);
    });
    next();
  });
}

// BUG-03: Apply all security middleware that was defined but never used
const {
  helmetMiddleware,
  apiLimiter,
  adminLimiter,
  speedLimiter,
  hppMiddleware,
  sanitizeBody,
  blockSuspiciousRequests,
  permissionsPolicy,
} = require('./middleware/security');

app.use(require('./lib/requestContext').middleware); // after the body parsers, which can drop it
app.use(helmetMiddleware);
app.use(permissionsPolicy);
app.use(hppMiddleware);
app.use(sanitizeBody);
app.use(blockSuspiciousRequests);

// Analytics beacons mount HERE, ahead of speedLimiter and the global apiLimiter,
// and therefore ahead of maintenanceMiddleware too. Three reasons, all the same
// reason: a telemetry call must never cost a guest a booking.
//   * apiLimiter is 100 req/min PER IP and DB-backed. Guests behind carrier NAT
//     share a bucket, beacons flush every 5 s, and every hit writes a
//     rate_limit_hits row — so the obvious mount would 429 guests mid-booking
//     AND grow the table analytics is trying not to grow. The per-visitor cap
//     inside analyticsIngest is in memory and drops instead of refusing.
//   * speedLimiter would delay a beacon on the booking page.
//   * In maintenance mode a beacon should be dropped, not answered 503.
// It still sits behind helmet, hpp, sanitizeBody and blockSuspiciousRequests.
app.use('/api/analytics', require('./routes/analyticsRoutes'));

app.use(speedLimiter);
app.use('/api', apiLimiter);

// Maintenance mode — 503s public/vendor traffic when enabled; admin stays reachable.
const { maintenanceMiddleware } = require('./middleware/maintenanceMiddleware');
app.use('/api', maintenanceMiddleware);

app.use('/api/auth',        require('./routes/authRoutes'));
app.use('/api/admin-auth',  adminLimiter, require('./routes/adminAuthRoutes'));
app.use('/api/onboarding',  require('./routes/vendorOnboardingRoutes'));
app.use('/api/host',        require('./routes/hostRoutes'));
app.use('/api/bookings',    require('./routes/bookingRoutes'));
app.use('/api/manage-booking', require('./routes/manageBookingRoutes')); // public, token-authed guest self-service (#516)
app.use('/api/payment',     require('./routes/paymentRoutes'));
app.use('/api/invoices',   require('./routes/invoiceRoutes'));
app.use('/api/kyc',         require('./routes/kycRoutes'));
app.use('/api/admin',       adminLimiter, require('./routes/adminRoutes'));
app.use('/api/reviews',     require('./routes/reviewRoutes'));
app.use('/api/platform-reviews', require('./routes/platformReviewRoutes'));
app.use('/api/feedback',    require('./routes/feedbackRoutes'));
app.use('/api/products',    require('./routes/productRoutes'));
app.use('/api/courses',     require('./routes/courseRoutes'));
app.use('/api/memberships', require('./routes/membershipRoutes'));
app.use('/api/crm',         require('./routes/crmRoutes'));
app.use('/api/host-webhooks', require('./routes/hostWebhookRoutes')); // a host's own booking webhooks (not /api/webhooks)
app.use('/api/upload',      require('./routes/uploadRoutes'));
app.use('/api/vendor',      require('./routes/vendorRoutes'));
app.use('/api/referrals',   require('./routes/referralRoutes'));
app.use('/api/gift',        require('./routes/giftRoutes'));
app.use('/api/invite',      require('./routes/inviteRoutes'));
app.use('/api/services',    require('./routes/serviceRoutes'));
app.use('/api/categories',  require('./routes/categoryRoutes'));
const { adminRouter: scAdminRouter, publicRouter: scPublicRouter } = require('./routes/serviceCategoryRoutes');
app.use('/api/admin/service-categories', adminLimiter, scAdminRouter);
app.use('/api/service-categories',       scPublicRouter);
app.use('/api/services-directory', require('./routes/servicesDirectoryRoutes'));
app.use('/api/admin/security', adminLimiter, require('./routes/adminSecurityRoutes')); // IP blocking mgmt (super-only)
app.use('/api/security', require('./routes/securityRoutes')); // Google RISC (Cross-Account Protection) receiver — SET-signed, own text parser
app.use('/api/admin/host360', adminLimiter, require('./routes/host360Routes')); // Host 360 command center (per-permission gated)
app.use('/api/admin/karma', adminLimiter, require('./routes/adminKarmaRoutes')); // host + guest karma (karma.view / karma.manage)
app.use('/api/admin/guest360', adminLimiter, require('./routes/guest360Routes')); // Guest 360 (read-only; demand-side mirror of Host 360)
app.use('/api/admin/crm', adminLimiter, require('./routes/adminCrmRoutes')); // Sales CRM command center (leads.* gated)
app.use('/api/explore',     require('./routes/exploreRoutes'));
app.use('/api/blogs',       require('./routes/blogRoutes'));
app.use('/api/community', require('./routes/communityRoutes')); // community feed + threads (flag-gated, writes need terms)
app.use('/api/vendors',        require('./routes/badgePublicRoutes'));
app.use('/api/badges',         require('./routes/badgeDirectoryRoutes')); // public badge pages (/badges, /badges/<slug>)
app.use('/api/leaderboard',    require('./routes/leaderboardRoutes')); // public leaderboard (flag `leaderboard`)
app.use('/api/lists',          require('./routes/listRoutes')); // weekly "Best X in Y" lists (flag `leaderboard`)
app.use('/api/feature-flags',  require('./routes/featureFlagRoutes'));
app.use('/api/notifications', require('./routes/notificationWebhookRoutes')); // public AiSensy webhook (secret-gated)
app.use('/api/webhooks',      require('./routes/webhookRoutes')); // public provider webhooks (Resend, Svix-signed)
app.use('/api/notifications', require('./routes/notificationRoutes'));         // in-app feed (bell panel, auth-gated)
app.use('/api/push',          require('./routes/pushRoutes'));                 // Web Push device registration (web_push flag)
app.use('/api/email',         require('./routes/emailRoutes')); // public unsubscribe (signed-token gated)
app.use('/api/contact',       require('./routes/contactRoutes')); // public contact form → support email
app.use('/api/bot',           require('./routes/botRoutes')); // public "Tithi" support bot (grounded on docs/)
app.use('/api/support',       require('./routes/supportRoutes')); // host/guest support chat (Bolt → human handoff)
app.use('/api/enterprise-lead', require('./routes/enterpriseLeadRoutes')); // public /enterprise page lead form → support email
app.use('/api/demo-lead', require('./routes/demoLeadRoutes')); // public /become-a-host "Book a Demo" OTP lead form → CRM (source website)
app.use('/api/ingest', require('./routes/ingestRoutes')); // external lead intake (Meta/Zoho/form) → upsertLead, token-gated
app.use('/api/sync', require('./routes/revenueSyncRoutes')); // read-only revenue export for Papertrail cashbook, token-gated (x-sync-token)
app.use('/api/agents/reports', require('./routes/agentReportRoutes')); // READ-ONLY aggregates for SUTRA agents (x-agent-token, fail-closed)
app.use('/api/events',        require('./routes/eventsRoutes')); // public intent-event sink → lead_events
app.use('/api/opening',       require('./routes/openingRoutes')); // public "The Opening" launch event (ribbon cut + Inaugurators Wall)
app.use('/api/whatsapp',      require('./routes/whatsappRoutes'));
app.use('/api/username',      require('./routes/usernameRoutes')); // public resolve (edge 301) + auth check
app.get('/api/appearance',  require('./controllers/appearanceController').getPublic); // public navbar logo
app.get('/api/plans',       require('./controllers/planAdminController').publicPlans);
app.get('/api/plans/founding', require('./controllers/planAdminController').foundingSpots);
// Public platform config — non-secret flags the client (incl. logged-out marketing
// pages) reads to gate interim UI. feeOnlyMode drives the "payments launching soon"
// copy + free-plan hiding; it auto-reverts when the DB flag flips on Route go-live.
app.get('/api/config/public', async (req, res) => {
  try {
    const { getConfig } = require('./services/platformConfig');
    const { feeOnlyMode } = await getConfig();
    res.json({ feeOnlyMode });
  } catch (_) {
    res.json({ feeOnlyMode: true }); // fail-safe: interim until proven otherwise
  }
});

// Dynamic sitemap — root-mounted (NOT /api) so the public URLs are
// meeticulous.com/sitemap*.xml via the Vercel rewrite. DB-driven, cached, busted
// on service/profile mutations. Bypasses the /api rate limiter + maintenance 503.
app.use(require('./routes/sitemapRoutes'));

// Bot-traffic prerender — serves lightweight HTML meta-tag shells for social
// scrapers and non-JS crawlers. Proxied from Vercel edge middleware on bot UA.
app.use('/prerender', require('./routes/prerenderRoutes'));

// Health check — used by Render's health probe and UptimeRobot. Mounted outside
// /api so it bypasses the API rate limiter and maintenance-mode 503s, staying
// reachable even while the app is in maintenance. Intentionally does NOT touch
// the DB so a slow Supabase round-trip can't flap the platform health check.
// `commit` = the git SHA Render built (RENDER_GIT_COMMIT): the Vercel deploy
// workflow polls it so the client prerender never bakes against the OLD API
// (sitemap/prerender deploy race). null off Render.
app.get('/health', (req, res) =>
  res.status(200).json({ status: 'ok', uptime: process.uptime(), ts: Date.now(), commit: process.env.RENDER_GIT_COMMIT || null })
);

// Readiness (DB-checked) + metrics (Prometheus text, token-gated). Mounted
// outside /api so they bypass the rate limiter + maintenance 503, like /health.
const opsController = require('./controllers/opsController');
app.get('/ready', opsController.readiness);
app.get('/metrics', opsController.exposeMetrics);

// Human-facing branded status page. Distinct from /health + /ready (which stay
// pure JSON for probes/monitors) — this one is for a person, always HTML.
app.get('/status', async (req, res) => {
  const { statusPage } = require('./utils/brandPage');
  const { ready } = await opsController.checkDbReady();
  res.type('html').send(statusPage({ db: ready, uptimeSec: process.uptime() }));
});

// Google Search Console site-ownership proof for OAuth verification. Served as a
// route (no static dir on this API-only server). ponytail: onrender.com is a
// shared/free-tier host — move OAuth redirect + this proof to api.meeticulous.com
// once we own that subdomain.
app.get('/google7afa06c4734ff5fc.html', (req, res) =>
  res.type('text/html').send('google-site-verification: google7afa06c4734ff5fc.html')
);

// This origin (meeticulous-api.onrender.com) is an API host, never a site to
// index — sitemap + prerender HTML reach crawlers only via the Vercel proxy on
// meeticulous.com, whose own robots.txt governs them. Blanket-disallow direct
// crawling here so the raw origin can't become a duplicate "site" in an index.
app.get('/robots.txt', (req, res) =>
  res.type('text/plain').send('User-agent: *\nDisallow: /\n')
);

// Browser-facing pages carry the brand; API/JSON clients keep the machine payload.
const { brandPage, apiHomePage, wantsBrandedHtml } = require('./utils/brandPage');
const { SERVER_ROOM_JS } = require('./utils/serverRoomScript');

// Self-hosted JS for the api.meeticulous.com 3D server room landing page.
// Served from 'self' so Helmet CSP scriptSrc stays strict with zero external CDNs.
app.get('/assets/server-room.js', (req, res) => {
  res
    .set('Cache-Control', 'public, max-age=3600')
    .type('application/javascript; charset=utf-8')
    .send(SERVER_ROOM_JS);
});

app.get('/', (req, res) => {
  if (wantsBrandedHtml(req)) {
    return res.type('html').send(apiHomePage());
  }
  res.json({ message: 'Meeticulous API running' });
});

// 404 — branded page for browsers, JSON for API/clients. Must come after every
// route mount and before the error handler.
app.use((req, res) => {
  if (wantsBrandedHtml(req)) {
    return res.status(404).type('html').send(brandPage({
      code: 404,
      title: 'Not found',
      heading: 'This page took a nap',
      body: 'This address doesn’t exist on the Meeticulous API. The app lives next door — head over to book a session or manage your account.',
    }));
  }
  res.status(404).json({ message: 'Not found' });
});

app.use(require('./middleware/errorMiddleware'));

const { processReminders, autoCompleteBookings, expireStalePendingBookings } = require('./controllers/bookingController');
const { cleanup: cleanupOtps } = require('./utils/otpStore');

// Leader-election for the crons below. On one instance every job runs (the lock
// fails open / always wins); on >1 instance only the lease holder runs each job,
// so reminders/emails/campaigns aren't double-sent and the reconcilers don't
// race. Each job leases for 2x its interval so the holder always renews in time
// (the 4 queue workers used a fixed 2 min against a 5 min interval until ASH-35).
// See utils/jobLock.js + migrations/v3.25_job_locks.sql.
const { runLocked } = require('./utils/jobLock');

// Cron safety gate. Crons run automatically in production (NODE_ENV=production on
// Render). Locally they stay OFF unless CRONS_ENABLED=true — so a dev boot against
// the shared live DB never fires reminders / nudges / reconcilers at real users,
// nor races the prod instance. Prod behaviour is unchanged.
const CRONS_ENABLED = isProd || process.env.CRONS_ENABLED === 'true';
const scheduleCron = (fn, ms) => { if (CRONS_ENABLED) setInterval(fn, ms); };
if (!CRONS_ENABLED) console.log('Crons disabled (set CRONS_ENABLED=true to run them locally)');

scheduleCron(async () => {
  try { await runLocked('reminders', () => processReminders(), { leaseMs: 10 * 60 * 1000 }); }
  catch (err) { console.error('Reminder cron error:', err.message); }
}, 5 * 60 * 1000);

// ── Fast workers + short-interval crons (≤10 min) stay on their own setInterval:
// they re-tick within minutes, so the setInterval-first-tick delay after a restart
// is negligible. The LONG jobs (≥15 min) moved to the persisted due-runner below
// (F4) — those are the ones Render's pod churn was silently starving. ──

// Follow-up nudges (rebook) — fires due scheduled_followups.
const { processFollowups } = require('./services/followups/followupService');
const FOLLOWUP_INTERVAL_MIN = Number(process.env.FOLLOWUP_INTERVAL_MIN || 10);
scheduleCron(async () => {
  try { await runLocked('followups', () => processFollowups(), { leaseMs: 10 * 60 * 1000 }); }
  catch (err) { console.error('Follow-up cron error:', err.message); }
}, FOLLOWUP_INTERVAL_MIN * 60 * 1000);

// Host booking webhooks: retry what failed. With the host_webhooks flag off processDue does nothing.
const HOST_WEBHOOK_INTERVAL_MIN = 5;
scheduleCron(async () => {
  try {
    await runLocked('host-webhooks', async () => {
      const r = await require('./services/hostWebhooks').processDue();
      if (r.sent || r.failed) console.log(`Host webhooks: ${r.sent} sent, ${r.failed} failed`);
    }, { leaseMs: 10 * 60 * 1000 });
  } catch (err) { console.error('Host webhook cron error:', err.message); }
}, HOST_WEBHOOK_INTERVAL_MIN * 60 * 1000);

// Reap stale unpaid 'pending' bookings (security audit H-2).
const PENDING_REAP_INTERVAL_MIN = Number(process.env.PENDING_REAP_INTERVAL_MIN) || 10;
scheduleCron(async () => {
  try { await runLocked('expire-pending-bookings', () => expireStalePendingBookings(), { leaseMs: PENDING_REAP_INTERVAL_MIN * 2 * 60 * 1000 }); }
  catch (err) { console.error('Pending-hold reaper cron error:', err.message); }
}, PENDING_REAP_INTERVAL_MIN * 60 * 1000);

// Abandoned-payment recovery: email guests who started a paid booking and didn't finish.
scheduleCron(async () => {
  try {
    const { processAbandonedRecovery } = require('./services/abandonedRecovery');
    await runLocked('abandoned-recovery', () => processAbandonedRecovery(), { leaseMs: 10 * 60 * 1000 });
  } catch (err) { console.error('Abandoned-recovery cron error:', err.message); }
}, 5 * 60 * 1000);

// Queue-poll worker cadence (seconds). Default 300s (5 min): these poll near-empty
// queues, so a minute-fast tick just burns Supabase egress (the free-tier bandwidth
// cliff) for no gain — a send lands within one interval either way. Tune per env.
const EMAIL_QUEUE_INTERVAL_SEC = Number(process.env.EMAIL_QUEUE_INTERVAL_SEC) || 300;
const CAMPAIGN_WORKER_INTERVAL_SEC = Number(process.env.CAMPAIGN_WORKER_INTERVAL_SEC) || 300;
const CRM_SEND_INTERVAL_SEC = Number(process.env.CRM_SEND_INTERVAL_SEC) || 300;
const CRM_SEQUENCE_INTERVAL_SEC = Number(process.env.CRM_SEQUENCE_INTERVAL_SEC) || 300;

// Email queue worker.
const communicationEngine = require('./services/email/communicationEngine');
scheduleCron(async () => {
  try {
    await runLocked('email-queue', async () => {
      const r = await communicationEngine.processQueue();
      if (r.sent || r.failed) console.log(`Email queue: ${r.sent} sent, ${r.retried} retried, ${r.failed} failed`);
    }, { leaseMs: EMAIL_QUEUE_INTERVAL_SEC * 2 * 1000 });
  } catch (err) { console.error('Email queue worker error:', err.message); }
}, EMAIL_QUEUE_INTERVAL_SEC * 1000);

// Campaign worker.
const campaignWorker = require('./services/campaignWorker');
scheduleCron(async () => {
  try {
    await runLocked('campaign-worker', async () => {
      const r = await campaignWorker.processDue();
      if (r.enqueued || r.failed) console.log(`Campaign worker: ${r.enqueued} enqueued, ${r.failed} failed`);
    }, { leaseMs: CAMPAIGN_WORKER_INTERVAL_SEC * 2 * 1000 });
  } catch (err) { console.error('Campaign worker error:', err.message); }
}, CAMPAIGN_WORKER_INTERVAL_SEC * 1000);

// Host activation nudges (stage-based, every 30 min). Double-gated: feature flag
// `activation_nudges` (default OFF) + per-event is_active/whatsapp_enabled (OFF,
// v3.163) — fully inert until the founder launches. Quiet-hours + dedupe inside.
const { runActivationNudges } = require('./services/activationNudges');
scheduleCron(async () => {
  try {
    await runLocked('activation-nudges', async () => {
      const r = await runActivationNudges();
      if (r.processed) console.log(`Activation nudges: ${r.processed} processed, ${r.skipped} skipped`);
    }, { leaseMs: 60 * 60 * 1000 });
  } catch (err) { console.error('Activation nudges cron error:', err.message); }
}, 30 * 60 * 1000);

// Host dormant nudges (30 / 60 / 90 days, once per day). Double-gated:
// feature flag `dormant_nudges` (default OFF) + per-event is_active/email_enabled
// (ON from v3.193, so flipping the flag alone turns the track live).
// Quiet-hours + 60-day dedupe inside.
const { runDormancyNudges } = require('./services/dormancyNudges');
scheduleCron(async () => {
  try {
    await runLocked('dormant-nudges', async () => {
      const r = await runDormancyNudges();
      if (r.processed) console.log(`Dormant nudges: ${r.processed} processed, ${r.skipped} skipped`);
    }, { leaseMs: 6 * 60 * 60 * 1000 });
  } catch (err) { console.error('Dormant nudges cron error:', err.message); }
}, 24 * 60 * 60 * 1000);

// Tithi proactive IN-APP nudges (Slice 5) — a host's notification bell gets a Tithi-voiced
// nudge for a resolvable blocker (verification stuck, no live service, earnings waiting,
// plan expiring). Flag `tithi_proactive` (default OFF) gates the whole job; in-app only,
// per-host-per-blocker dedupe, quiet-hours 09–20 IST inside. Complements (does not replace)
// the email/WhatsApp activation nudges above.
const { runProactiveNudges } = require('./services/bot/tithiProactive');
scheduleCron(async () => {
  try {
    await runLocked('tithi-proactive', async () => {
      const r = await runProactiveNudges();
      if (r.nudged) console.log(`Tithi proactive nudges: ${r.nudged} nudged`);
    }, { leaseMs: 6 * 60 * 60 * 1000 });
  } catch (err) { console.error('Tithi proactive cron error:', err.message); }
}, 6 * 60 * 60 * 1000);

// Tithi gap digest (Slice 8) — weekly: cluster the week's unanswered questions into themes,
// draft a help-doc stub for the top one, email the team. Flag `bot_gap_digest` (default OFF)
// gates it. Closes the learning loop: the KB's gaps become the KB's next entries.
const { runGapDigest } = require('./services/bot/gapDigest');
scheduleCron(async () => {
  try {
    await runLocked('tithi-gap-digest', async () => {
      const r = await runGapDigest();
      if (r.themes) console.log(`Tithi gap digest: ${r.themes} themes from ${r.gaps} misses`);
    }, { leaseMs: 60 * 60 * 1000 });
  } catch (err) { console.error('Tithi gap digest cron error:', err.message); }
}, 7 * 24 * 60 * 60 * 1000);

// Guest review nudges (48h after completed paid booking, no review yet).
// Hourly cron so the 48h cut is tight. Double-gated: feature flag `review_nudges`
// (default OFF) + per-event is_active/email_enabled (ON in v3.194). Dedupe per
// booking inside, quiet-hours honoured.
const { runReviewNudges } = require('./services/reviewNudges');
scheduleCron(async () => {
  try {
    await runLocked('review-nudges', async () => {
      const r = await runReviewNudges();
      if (r.processed) console.log(`Review nudges: ${r.processed} processed, ${r.skipped} skipped`);
    }, { leaseMs: 30 * 60 * 1000 });
  } catch (err) { console.error('Review nudges cron error:', err.message); }
}, 60 * 60 * 1000);

// Festival / calendar greetings (Humanity track, PR-6). Once per hour;
// festivalGreetings dedupes 365d per (event, email) so running every hour
// just means we catch the 09:00 IST open as soon as quiet hours allow.
// Double-gated: feature flag `festival_nudges` (default OFF) + per-event
// is_active/email_enabled (ON in v3.195).
const { runFestivalGreetings } = require('./services/festivalGreetings');
scheduleCron(async () => {
  try {
    await runLocked('festival-greetings', async () => {
      const r = await runFestivalGreetings();
      if (r.processed) console.log(`Festival greetings: ${r.processed} processed, ${r.skipped} skipped (${r.date})`);
    }, { leaseMs: 2 * 60 * 60 * 1000 });
  } catch (err) { console.error('Festival greetings cron error:', err.message); }
}, 60 * 60 * 1000);

// Human moments (Humanity track, PR-7). Daily scan over reviews + bookings;
// fires first-review, first-5-star, perfect-month and more. Double-gated:
// feature flag `human_moments` (default OFF) + per-event is_active/email_enabled
// (ON in v3.196). Dedupe inside, quiet-hours 09-20 IST.
const { runHumanMoments } = require('./services/humanMoments');
scheduleCron(async () => {
  try {
    await runLocked('human-moments', async () => {
      const r = await runHumanMoments();
      if (r.processed) console.log(`Human moments: ${r.processed} processed, ${r.skipped} skipped`);
    }, { leaseMs: 3 * 60 * 60 * 1000 });
  } catch (err) { console.error('Human moments cron error:', err.message); }
}, 24 * 60 * 60 * 1000);

// Empathy scans (Humanity track, PR-8). Daily low-ratings-run detection.
// Double-gated: feature flag `empathy_track` (default OFF) + per-event
// is_active/email_enabled (ON in v3.197). Private notes, forever dedupe.
const { runEmpathyScans } = require('./services/empathyScans');
scheduleCron(async () => {
  try {
    await runLocked('empathy-scans', async () => {
      const r = await runEmpathyScans();
      if (r.processed) console.log(`Empathy scans: ${r.processed} processed, ${r.skipped} skipped`);
    }, { leaseMs: 3 * 60 * 60 * 1000 });
  } catch (err) { console.error('Empathy scans cron error:', err.message); }
}, 24 * 60 * 60 * 1000);

// ── Sales CRM fast workers (60s / 5min). Sends gated by crm_admin_sends (default OFF). ──
// Every CRM background job (these workers + the crm-* / cold-call jobs in
// SCHEDULED_JOBS) is wrapped in crmOnly: it no-ops unless the `crm_automation` flag
// is ON (ships OFF, fail-closed). Founder decision 2026-11-26: CRM automation stays
// off until 2027-01-01 — turn it back on from Admin → Feature flags.
const { isFeatureEnabled: crmFlagOn } = require('./services/featureFlags');
const crmOnly = (fn) => async () => { if (await crmFlagOn('crm_automation')) return fn(); };
const crmMessageService = require('./services/crm/messageService');
const crmSequenceService = require('./services/crm/sequenceService');
const crmFollowUpService = require('./services/crm/followUpService');
scheduleCron(async () => {
  try {
    await runLocked('crm-send-worker', crmOnly(async () => {
      const r = await crmMessageService.processQueue();
      if (r.sent || r.failed) console.log(`CRM send worker: ${r.sent} sent, ${r.failed} failed, ${r.skipped} skipped`);
    }), { leaseMs: CRM_SEND_INTERVAL_SEC * 2 * 1000 });
  } catch (err) { console.error('CRM send worker error:', err.message); }
}, CRM_SEND_INTERVAL_SEC * 1000);
scheduleCron(async () => {
  try {
    await runLocked('crm-sequence-worker', crmOnly(async () => {
      const r = await crmSequenceService.processDue();
      if (r.sent || r.stopped || r.completed) console.log(`CRM sequences: ${r.sent} stepped, ${r.stopped} stopped, ${r.completed} completed`);
    }), { leaseMs: CRM_SEQUENCE_INTERVAL_SEC * 2 * 1000 });
  } catch (err) { console.error('CRM sequence worker error:', err.message); }
}, CRM_SEQUENCE_INTERVAL_SEC * 1000);
const CRM_FOLLOWUP_INTERVAL_MIN = Number(process.env.CRM_FOLLOWUP_INTERVAL_MIN) || 5;
scheduleCron(async () => {
  try {
    await runLocked('crm-followup-reminder', crmOnly(async () => {
      const r = await crmFollowUpService.processReminders();
      if (r.reminded) console.log(`CRM follow-up reminders: ${r.reminded} sent`);
    }), { leaseMs: CRM_FOLLOWUP_INTERVAL_MIN * 2 * 60 * 1000 });
  } catch (err) { console.error('CRM follow-up reminder error:', err.message); }
}, CRM_FOLLOWUP_INTERVAL_MIN * 60 * 1000);

// Cold calling: WhatsApp the lead ~15 min before a promised callback (no-op until
// the AiSensy template is approved).
scheduleCron(async () => {
  try { await runLocked('cold-call-reminders', crmOnly(() => require('./services/crm/coldCallService').callbackReminders()), { leaseMs: 10 * 60 * 1000 }); }
  catch (err) { console.error('Cold-call reminder cron error:', err.message); }
}, 5 * 60 * 1000);

// ── Community: Tithi poll workers. Fully inert until the community_tithi flag is ON
// AND the identity/repo env is set (COMMUNITY_TITHI_USER_ID, COMMUNITY_GH_REPO) — the
// flag + config gates live inside tithi.*, so these ticks are safe to run always.
// Release notes: approve-first (draft+email) until COMMUNITY_TITHI_AUTOPOST=true.
const tithiWorker = require('./services/community/tithiWorker');
scheduleCron(async () => {
  try {
    await runLocked('tithi-release-notes', async () => {
      const r = await tithiWorker.runReleaseNotePoll();
      if (r.held || r.drafted) console.log(`Tithi release notes: ${r.held} saved, ${r.drafted} drafted, ${r.skipped} skipped`);
      const s = await tithiWorker.runShipCheck();
      if (s.published) console.log(`Tithi release notes: ${s.published} public, their ship is live`);
    }, { leaseMs: 10 * 60 * 1000 });
  } catch (err) { console.error('Tithi release-note poll error:', err.message); }
}, 5 * 60 * 1000);
// Her own two posts a day (switch `tithi_posts`). Every tick outside a slot returns at once.
const tithiPosts = require('./services/community/tithiPosts');
scheduleCron(async () => {
  try {
    await runLocked('tithi-posts', async () => {
      const r = await tithiPosts.runPostSlot();
      if (r.posted) console.log(`Tithi posted: ${r.posted}`);
    }, { leaseMs: 10 * 60 * 1000 });
  } catch (err) { console.error('Tithi daily post error:', err.message); }
}, 5 * 60 * 1000);
scheduleCron(async () => {
  try {
    await runLocked('tithi-reply-sweep', async () => {
      const r = await tithiWorker.runReplySweep();
      if (r.replied) console.log(`Tithi reply sweep: ${r.replied} replied, ${r.skipped} skipped`);
    }, { leaseMs: 6 * 60 * 1000 });
  } catch (err) { console.error('Tithi reply-sweep error:', err.message); }
}, 3 * 60 * 1000);
scheduleCron(async () => {
  try {
    await runLocked('tithi-daily-digest', async () => {
      const r = await tithiWorker.runDailyDigest();
      if (r.newPosts !== undefined) console.log(`Tithi digest: ${r.newPosts} new, ${r.unanswered} unanswered`);
    }, { leaseMs: 60 * 60 * 1000 });
  } catch (err) { console.error('Tithi daily digest error:', err.message); }
}, 24 * 60 * 60 * 1000);

// Community: onboarding sequence sweep. Fires day-2/5/9/14 mails per
// community_members.created_at window. Welcome is fired inline from the
// controller — this cron handles only the scheduled follow-ups. Gated by
// community_email_onboarding (OFF) inside the service, so safe to tick always.
const onboardingSequence = require('./services/community/onboardingSequence');
scheduleCron(async () => {
  try {
    await runLocked('community-onboarding-sweep', async () => {
      const r = await onboardingSequence.runSweep();
      if (r.processed) console.log(`Community onboarding sweep: ${r.processed} sent, ${r.skipped || 0} skipped`);
    }, { leaseMs: 15 * 60 * 1000 });
  } catch (err) { console.error('Community onboarding sweep error:', err.message); }
}, 60 * 60 * 1000);

// ══ F4: LONG-interval crons (≥15 min) driven off a PERSISTED schedule (job_runs),
// checked on a short SCHEDULER_TICK so pod churn can't starve them. Before this, a
// setInterval whose first tick lands after a FULL interval was reset on every Render
// restart — so ledger-reconcile, otp-cleanup, referral-release, the daily digests etc.
// effectively never ran (their job_locks leases sat expired under dead pods). runIfDue
// does the durable due-check + lease + run-stamp; each service self-gates/dedupes, so an
// occasional extra run right after a restart is safe. ══
const { runIfDue } = require('./utils/jobRunner');
const AUTO_COMPLETE_INTERVAL_MIN = Number(process.env.AUTO_COMPLETE_INTERVAL_MIN) || 15;
const badgeEngine = require('./services/badgeEngine');
const ledgerReconciler = require('./services/ledger/ledgerReconciler');
const subscriptionReconciler = require('./services/subscriptionReconciler');
const bookingPaymentReconciler = require('./services/bookingPaymentReconciler');
const confirmationReconciler = require('./services/confirmationReconciler');
const payoutReconciler = require('./services/payoutReconciler');
const payoutHolidayNotice = require('./services/payoutHolidayNotice');
const referralService = require('./services/referralService');
const crmAttribution = require('./services/crm/attribution');
const crmLifecycleEngine = require('./services/crm/lifecycleEngine');
const crmGuestEngine = require('./services/crm/guestRelationshipEngine');
const { cleanupExpired: cleanupRateLimitHits } = require('./middleware/rateLimitStore');

const SCHEDULED_JOBS = [
  { name: 'auto-complete', min: AUTO_COMPLETE_INTERVAL_MIN, run: () => autoCompleteBookings() },
  // retryOnError: idempotent jobs only (re-running repeats no side effect) — a failed
  // run retries in 15 min instead of a full interval. NEVER on a job that sends.
  { name: 'otp-cleanup', min: 60, retryOnError: true, run: () => cleanupOtps() },
  // Creator Intelligence. Both are idempotent, hence retryOnError: the rollup
  // recomputes whole days by upsert, and the prune archives before it deletes
  // and declines to delete if that archive failed.
  { name: 'intel-rollup', min: 60, retryOnError: true, run: () => require('./services/intelRollup').runIntelRollup() },
  // A safety device on a 500 MB tier shared with the booking tables, not
  // housekeeping: it is what stops analytics growing until a booking write fails.
  { name: 'intel-prune', min: 24 * 60, retryOnError: true, run: () => require('./services/intelPrune').runIntelPrune() },
  // Delivery rows hold guest details, so this runs with the host_webhooks flag off too. Idempotent.
  { name: 'host-webhooks-prune', min: 24 * 60, retryOnError: true, run: () => require('./services/hostWebhooks').pruneDeliveries() },
  { name: 'subscription-expiry', min: 6 * 60, run: () => require('./services/subscriptionExpiry').processSubscriptionExpiry() },
  // Gifted Pro: T-7/T-1 "ends soon" + close/downgrade/"expired" (access itself ends via resolveVendorPlan).
  { name: 'plan-gift-expiry', min: 60, run: () => require('./services/planGiftService').processGiftExpiry() },
  { name: 'guest-host-invite', min: 24 * 60, run: () => require('./services/guestHostInvite').processGuestHostInvites() },
  { name: 'profile-completion', min: 12 * 60, run: () => require('./services/profileCompletion').processProfileCompletion() },
  { name: 'birthday', min: 12 * 60, run: () => require('./services/birthdayGreetings').processBirthdays() },
  // 60-day Pro taste countdown (stages 4–7 of docs/host-lifecycle-nurture.md). Daytime IST only.
  { name: 'pro-taste-nudges', min: 6 * 60, when: () => { const h = require('./services/crm/coldCallRules').istHour(); return h >= 10 && h < 19; }, run: () => require('./services/proTasteNudges').processProTasteNudges() },
  // Founding-100: founder alert at 90/100 paying Pro + one "spots low" email to earning free hosts at <=20 left.
  { name: 'founding-spots', min: 24 * 60, when: () => { const h = require('./services/crm/coldCallRules').istHour(); return h >= 10 && h < 19; }, run: async () => { await require('./services/foundingSpots').checkFoundingMilestones(); const r = await require('./services/upgradeNudge').sendFoundingSpotsLow(); if (r.sent) console.log(`Founding spots low: ${r.sent} sent`); } },
  // Starter → Pro emails 2 + 4 (+3 / +12 days after the commission nudge). Flag `pro_upgrade_followups`, ships OFF.
  { name: 'pro-upgrade-followups', min: 24 * 60, when: () => { const h = require('./services/crm/coldCallRules').istHour(); return h >= 10 && h < 19; }, run: async () => { const r = await require('./services/upgradeNudge').sendUpgradeFollowUps(); if (r.sent) console.log(`Pro upgrade follow-ups: ${r.sent} sent`); } },
  { name: 'weekly-recap', min: 24 * 60, run: async () => { const r = await require('./services/weeklyHostRecap').sendWeeklyRecaps(); if (r.sent) console.log(`Weekly recap: ${r.sent} sent, ${r.skipped} skipped`); } },
  { name: 'support-insights-digest', min: 24 * 60, run: async () => { const r = await require('./services/supportInsightsDigest').sendWeeklyInsightsDigest(); if (r.sent) console.log(`Support digest: sent to ${r.recipients} recipient(s)`); } },
  // Support hours only: a breach crossed after the last run of the day is alerted at the next open.
  { name: 'support-sla-nudge', min: 15, when: () => require('./utils/supportHours').isOpen(), run: async () => { const r = await require('./services/supportSlaNudge').run(); if (r.alerted) console.log(`Support SLA nudge: ${r.alerted} breach alert(s)`); } },
  // Silent assigned chats: nudge at 2 business days, auto-close at 5 (audit M6). A { skipped } result is recorded as skipped.
  { name: 'support-auto-close', min: 60, when: () => require('./utils/supportHours').isOpen(), run: async () => { const r = await require('./services/supportAutoClose').run(); if (r.skipped) return r; if (r.nudged || r.closed) console.log(`Support auto-close: ${r.nudged} nudged, ${r.closed} closed`); } },
  // Off-hours support queue: emails still-waiting threads when a support window opens (`when` gates to open hours; 12h interval = once per window).
  { name: 'support-waiting-digest', min: 12 * 60, when: () => require('./utils/supportHours').isOpen(), run: async () => { const r = await require('./services/supportChatService').sendWaitingDigest(); if (r.sent) console.log(`Support waiting digest: ${r.count} thread(s)`); } },
  { name: 'crm-attribution', min: Number(process.env.CRM_ATTRIBUTION_INTERVAL_MIN) || 60, run: crmOnly(async () => { const r = await crmAttribution.run(); if (r.linked || r.updated) console.log(`CRM attribution: ${r.linked} linked, ${r.updated} refreshed`); }) },
  { name: 'crm-lifecycle-engine', min: Number(process.env.CRM_LIFECYCLE_INTERVAL_MIN) || 15, run: crmOnly(async () => { const r = await crmLifecycleEngine.run(); if (r.moved || r.enrolled || r.tasks || r.churned) console.log(`CRM lifecycle: ${r.moved} moved, ${r.enrolled} enrolled, ${r.tasks} tasks, ${r.churned || 0} churned (scanned ${r.scanned}${r.dryRun ? ', dryrun' : ''})`); }) },
  { name: 'crm-guest-engine', min: Number(process.env.CRM_GUEST_ENGINE_INTERVAL_MIN) || 60, run: crmOnly(async () => { const r = await crmGuestEngine.run(); if (r.recs) console.log(`CRM guest engine: ${r.recs} recs from ${r.customers} customers (scanned ${r.scanned})`); }) },
  // B2: cold-pool engagement. DRY-RUN by default; go-live = CRM_LIST_ENGAGEMENT_DRY_RUN=false
  // + enable crm_list_engagement flag + seed openers/clickers/new-marketing sequences.
  { name: 'crm-list-engagement', min: Number(process.env.CRM_LIST_ENGAGEMENT_INTERVAL_MIN) || 30, run: crmOnly(async () => { const r = await require('./services/crm/listEngagementService').run({ dryRun: process.env.CRM_LIST_ENGAGEMENT_DRY_RUN !== 'false' }); if (r.promoted || r.enrolled) console.log(`CRM list engagement: ${r.promoted} promoted, ${r.enrolled} enrolled (scanned ${r.scanned}${r.dryRun ? ', dryrun' : ''})`); }) },
  // Phase 3: warm second-touch to campaign clickers. DRY-RUN by default (only
  // logs would-sends); go-live = CRM_SECOND_TOUCH_DRY_RUN=false + enable the
  // crm_second_touch flag (+ crm_admin_sends already on). Enqueues only — sendGate
  // still governs the actual send (quiet-hours, 1/48h, suppression).
  { name: 'crm-second-touch', min: Number(process.env.CRM_SECOND_TOUCH_INTERVAL_MIN) || 30, run: crmOnly(async () => { const r = await require('./services/crm/secondTouchService').run({ dryRun: process.env.CRM_SECOND_TOUCH_DRY_RUN !== 'false' }); if (r.enqueued) console.log(`CRM second-touch: ${r.enqueued} ${r.dryRun ? 'would-send (dryrun)' : 'enqueued'}, ${r.skipped} skipped (scanned ${r.scanned})`); }) },
  { name: 'badge-eval', min: parseInt(process.env.BADGE_EVAL_INTERVAL_MIN) || 60, run: async () => { const r = await badgeEngine.evaluate(); if (r.awarded || r.revoked) console.log(`Badge engine: +${r.awarded} awarded, -${r.revoked} revoked`); } },
  // Saturday-night weekly maintenance (founder 2026-12-11): badges → karma → /lists snapshots →
  // sitemap. Checked hourly, runs once per week after Sat 23:50 IST (due-based, so a sleeping
  // free instance catches up on its next request). By hand: node --env-file=.env scripts/weeklyMaintenance.js
  { name: 'weekly-maintenance', min: 60, run: async () => { const r = await require('./services/weeklyMaintenance').run(); if (r.skipped) return r; console.log('Weekly maintenance:', JSON.stringify(r)); } },
  { name: 'ledger-reconcile', min: Number(process.env.LEDGER_RECONCILE_INTERVAL_MIN || 60), retryOnError: true, run: async () => { const r = await ledgerReconciler.reconcile(); if (r.reposted > 0) console.log(`Ledger reconciler: reposted ${r.reposted} missed entries`); } },
  { name: 'subscription-reconcile', min: Number(process.env.SUBSCRIPTION_RECONCILE_INTERVAL_MIN || 15), run: async () => { const r = await subscriptionReconciler.reconcile(); if (r.healed > 0) console.log(`Subscription reconciler: activated ${r.healed} pending subscriptions`); if (r.released > 0) console.log(`Subscription reconciler: released ${r.released} orphaned pending mandates`); if (r.recorded > 0) console.log(`Subscription reconciler: booked ${r.recorded} missing subscription charges`); } },
  { name: 'membership-reconcile', min: Number(process.env.MEMBERSHIP_RECONCILE_INTERVAL_MIN || 60), run: async () => { const r = await require('./services/membershipReconciler').reconcile(); if (r.healed || r.dropped) console.log(`Membership reconciler: fixed ${r.healed}, dropped ${r.dropped} abandoned changes`); } },
  // A suspended host's paying members: "please cancel your payment", 7, 3 and 1 days before it, and a missed first one.
  { name: 'suspended-host-emails', min: 60, when: () => { const h = require('./services/crm/coldCallRules').istHour(); return h >= 9 && h < 21; }, run: async () => { const r = await require('./services/community/suspendedHostEmails').run(); if (r.told) console.log(`Suspended host emails: ${r.told} member(s) told`); } },
  { name: 'booking-reconcile', min: Number(process.env.BOOKING_RECONCILE_INTERVAL_MIN || 15), run: async () => { const r = await bookingPaymentReconciler.reconcile(); if (r.healed > 0) console.log(`Booking reconciler: confirmed ${r.healed} paid bookings (of ${r.checked} checked)`); } },
  { name: 'confirmation-reconcile', min: Number(process.env.CONFIRMATION_RECONCILE_INTERVAL_MIN || 15), run: async () => { const r = await confirmationReconciler.reconcile(); if (r.healed > 0) console.log(`Confirmation reconciler: re-drove ${r.healed} unconfirmed bookings (of ${r.checked} checked)`); } },
  { name: 'payout-reconcile', min: Number(process.env.PAYOUT_RECONCILE_INTERVAL_MIN || 15), run: async () => { const r = await payoutReconciler.reconcile(); if (r.created || r.finalized) console.log(`Payout reconciler (${r.mode}): created ${r.created || 0}, finalized ${r.finalized || 0}`); } },
  // Every "calendar connected" host must hold a refresh token Google accepts — flags
  // dead ones (in-app reconnect nudge + one admin alert) before a guest books them.
  // Idempotent: a host is only flipped/nudged once. 2026-12-10 incident fix.
  { name: 'google-token-health', min: 24 * 60, retryOnError: true, run: async () => { const r = await require('./services/googleCalendarHealth').checkHostTokens(); if (r.broken) console.log(`Google token health: ${r.broken}/${r.checked} host(s) disconnected`); } },
  { name: 'payout-holiday-notice', min: 24 * 60, run: async () => { const r = await payoutHolidayNotice.run(); if (r.notified) console.log(`Payout holiday notice: ${r.notified} host(s) for ${r.holiday}`); } },
  { name: 'referral-release', min: 60, run: async () => { const r = await referralService.releaseDue(); if (r.released || r.clawed) console.log(`Referral release: +${r.released} rewarded, ${r.clawed} clawed back`); const q = await referralService.queueRewardPayouts(); if (q.queued) console.log(`Referral payouts: ${q.queued} queued for an admin`); } },
  { name: 'rate-limit-cleanup', min: 60, retryOnError: true, run: async () => { const n = await cleanupRateLimitHits(); if (n > 0) console.log(`Rate-limit store: pruned ${n} expired rows`); } },
  { name: 'ip-block-prune', min: 60, retryOnError: true, run: async () => { const n = await ipBlocklist.pruneExpired(); if (n > 0) console.log(`IP blocklist: pruned ${n} expired bans`); } },
  { name: 'seo-crawl', min: Number(process.env.SEO_CRAWL_INTERVAL_MIN) || 24 * 60, run: () => require('./services/seo/seoCrawler').run({ trigger: 'nightly' }) },
  // 6 pm IST cold-calling recap to the founder (`when` gates the hour; 20h interval = once a day).
  { name: 'cold-call-recap', min: 20 * 60, when: () => require('./services/crm/coldCallRules').istHour() === 18, run: crmOnly(() => require('./services/crm/coldCallService').dailyRecap()) },
  { name: 'gsc-sync', min: Number(process.env.GSC_SYNC_INTERVAL_MIN) || 24 * 60, run: () => require('./services/seo/gscSync').run() },
];
// Support holidays: one cheap select at boot + every 10 min (admin edits also refresh
// the instance that served them). Not a job — it would write job_runs every tick.
{ const { refreshHolidays } = require('./utils/supportHours'); refreshHolidays(); setInterval(refreshHolidays, 10 * 60000).unref(); }
const SCHEDULER_TICK_MIN = Number(process.env.SCHEDULER_TICK_MIN) || 5;
scheduleCron(async () => {
  for (const job of SCHEDULED_JOBS) {
    if (job.when && !job.when()) continue;
    try { await runIfDue(job.name, job.min * 60 * 1000, job.run, { retryOnError: !!job.retryOnError }); }
    catch (err) { console.error(`Scheduled job ${job.name} error:`, err.message); }
  }
}, SCHEDULER_TICK_MIN * 60 * 1000);

// Feature flags — seed any registry keys missing from the DB on boot (all ON,
// never overwrites an admin's existing on/off choice). Best-effort; the admin
// GET also re-syncs, so a transient boot failure self-heals.
require('./controllers/featureFlagController').syncRegistry()
  .then(() => console.log('Feature flags synced'))
  .catch((err) => console.error('Feature flag sync error:', err.message));

// Email templates — push the copy in config/emailTemplates.js into the DB rows
// emails are sent from, keeping anything edited in the admin editor
// (services/email/templateSync). PRODUCTION ONLY: a local boot points at the same
// live DB and must never publish unmerged copy. Best-effort, never blocks boot.
if (isProd && process.env.EMAIL_TEMPLATE_SYNC !== 'off') {
  require('./services/email/templateSync').syncTemplates()
    .then((r) => console.log(r.skipped
      ? `Email template sync skipped: ${r.skipped}`
      : `Email templates synced: ${r.inserted} inserted, ${r.updated} updated, ${r.unchanged} unchanged`
        + (r.kept.length ? `, kept admin edits: ${r.kept.join(', ')}` : '')))
    .catch((err) => console.error('Email template sync error:', err.message));
}

// IP blocklist — load active bans + allowlist into memory and start the periodic
// re-sync. Best-effort: if the tables don't exist yet (pre-migration) it logs and
// runs with an empty cache (fail-open), so boot never breaks.
ipBlocklist.init()
  .then(() => console.log('IP blocklist loaded'))
  .catch((err) => console.error('IP blocklist init error:', err.message));

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => console.log('Server running on port ' + PORT));

// Graceful shutdown: flush buffered PostHog events before exit (Render sends
// SIGTERM on deploy/restart). Best-effort, then close the HTTP server.
const { shutdown: posthogShutdown } = require('./utils/posthog');
const gracefulShutdown = async (signal) => {
  console.log(`${signal} received — flushing analytics and shutting down`);
  await Promise.allSettled([posthogShutdown(), flushSentry()]);
  server.close(() => process.exit(0));
  // Hard cap so a stuck connection can't hang the deploy.
  setTimeout(() => process.exit(0), 5000).unref();
};
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Last-resort safety nets. Without these, an unhandled promise rejection or a
// stray synchronous throw outside Express's try/catch (e.g. inside a setInterval
// cron callback) crashes the process silently with no captured context.
//
// uncaughtException: state is unknown/corrupt after one — log it, then exit so
// Render restarts a clean process rather than serving from a poisoned one.
// unhandledRejection: log at error level but do NOT exit — exiting on every
// rejected promise (an awaited fetch that 500s, etc.) would crash-loop the
// service. Surface it so it gets fixed; keep serving.
const { logger } = require('./utils/logger');
process.on('uncaughtException', (err) => {
  logger.error({ event: 'uncaughtException', message: err.message, stack: err.stack });
  captureException(err, { event: 'uncaughtException' });
  // Flush analytics + Sentry best-effort, then exit non-zero so Render restarts
  // a clean process. Hard cap so a stuck flush can't hang the restart.
  Promise.allSettled([posthogShutdown(), flushSentry()]).finally(() => process.exit(1));
  setTimeout(() => process.exit(1), 5000).unref();
});
process.on('unhandledRejection', (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  logger.error({ event: 'unhandledRejection', message: err.message, stack: err.stack });
  captureException(err, { event: 'unhandledRejection' });
});
