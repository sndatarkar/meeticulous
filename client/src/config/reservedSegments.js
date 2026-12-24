// First path-segment of every top-level app route. Two consumers:
//   1. client/middleware.js (Vercel edge) — SKIP list, avoids a resolve() round
//      trip on known non-profile paths.
//   2. CI sync tests — routeManifestSync (client) asserts every <Route> first
//      segment is listed here; reservedSegmentsSync (server) asserts every entry
//      here is also reserved in the server L1 registry. Together they make it
//      impossible to add a route that a user could claim as a username.
//
// When you add a top-level route to App.jsx, add its first segment here.
export const RESERVED_FIRST_SEGMENTS = [
  'login', 'logout', 'signin', 'signup', 'register', 'forgot-password', 'reset-password',
  'help', 'about', 'careers', 'privacy', 'terms', 'refund', 'unsubscribe', 'support', 'explore', 'find',
  'hosts', 'host', 'courses', 'course', 'products', 'product', // short links to the Explore pages
  'changelog', 'blog', 'blogs', 'pricing', 'services', 'features',
  // SEO discovery hubs (pages/Solutions.jsx, pages/Compare.jsx) — link every /for/* + /compare/* landing page.
  'solutions', 'compare',
  // Legal document set — see components/common/LegalLayout.jsx POLICIES.
  'guest-terms', 'host-agreement', 'host-fees',
  'contact', 'get-in-touch', 'report-a-bug', 'enterprise', 'earnings-calculator', 'how-it-works',
  'tools', // free calculators hub (pages/tools/*): /tools, /tools/no-show-cost-calculator, /tools/gst-calculator
  'glossary', // booking & scheduling glossary (pages/Glossary.jsx + /glossary/:slug)
  'templates', // message & policy templates hub (pages/TemplatesIndex.jsx)
  'security', // how we handle money and data (pages/Security.jsx)
  'press', // press / media kit (pages/Press.jsx)
  'newsletter', // newsletter sign-up (pages/Newsletter.jsx), linked from the site footer
  'links', // Meeticulous's own link-in-bio page (pages/links/)
  'stats', // "by the numbers" fast-facts page (pages/Stats.jsx)
  'lists', // weekly "Best <profession> in <city>" lists (pages/lists/) — server HTML for crawlers
  'badges', // every host badge and who earned it first (pages/badges/) — server HTML for crawlers
  'leaderboard', // public karma leaderboards (pages/leaderboard/) — /leaderboard/:profession/:city
  'appointment-booking-software', // SEO landing (pages/AppointmentBookingSoftware.jsx)
  'become-a-host', 'login-as-vendor', 'vendor', 'vendor-register', 'start', 'auth',
  'backstage', 'super-dashboard', 'admin', 'dashboard', 'user', 'review', 'manage-booking', 'lp', 'for', 'invite', 'embed',
  'host-lab', // host-dashboard redesign prototype (pages/hostlab/) — sample data only, but it owns a top-level route
  'preview', // guest-console restyle prototype (/preview/guest) — reuses the guest rail with a base prop
  // /og/blog/:slug — render target for the OG card generator (see pages/OgCard.jsx).
  'og',
  'my-bookings', 'profile', 'reviews', 'loyalty', 'sitemap', 'robots', 'health',
  'search', 'wall-of-love', 'submit-review', 'moments', 'opening', 'inaugurators',
  'community', // /community feed, spaces, threads/posts (pages/community/*); bots get server HTML via middleware.js
  'agent-tithi', // Tithi's public profile (pages/AgentTithi.jsx) — linked from her community author chip
  'agents', // full-screen agents territory page (pages/agents/) — Pal, Rupy, Ankur, Tara
  'presentation', // full-screen product pitch deck (pages/presentation/)
  'pitch-deck', // retired investor deck — kept reserved so old shared links can't be claimed as a host URL
  '_attic', // retired hidden homepage snapshot (page deleted 2026-11-27) — kept reserved so the old URL can't be claimed as a host URL
  // Branded error pages (config/errorCatalog.js) + offline/maintenance. Each has
  // its own /<code> route, so the first segment must be reserved here too.
  '400', '401', '403', '404', '405', '408', '409', '410', '413', '415', '422', '429',
  '500', '502', '503', '504', 'offline', 'maintenance',
];

export default RESERVED_FIRST_SEGMENTS;
