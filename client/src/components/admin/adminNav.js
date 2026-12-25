// client/src/components/admin/adminNav.js
// Pure nav data + helpers for the admin shell. No JSX, no React — unit-testable.
//
// SINGLE SOURCE OF TRUTH for admin navigation. The primary rail, secondary
// sidebar, breadcrumbs, and command palette ALL read `NAV` — never hardcode a
// link in a component. Each section is one primary-rail icon; its `items` are
// the secondary-sidebar list. Ordered by operator priority (frequency × urgency),
// not alphabetically. See docs/admin-nav-plan.md.

import { DEFAULT_THEME_COLOR } from '../../utils/themeUtils.js';

export { IC } from './icons';

export const PATH_LABELS = {
  'super-dashboard':'Dashboard', revenue:'Revenue', pending:'Pending Actions',
  admin:null, bookings:'Bookings', users:'Users', services:'Services',
  settings:'General Settings', payment:'Payment Settings', plans:'Subscription Plans', addons:'Addons',
  providers:'Hosts', active:'Active', suspended:'Suspended', host360:'Host 360°', guest360:'Guest 360°',
  referrals:'Refer & Earn', 'invite-links':'Invite Links',
  professions:'Professions', search:'Guest Search', listings:'Listings', queries:'Searches', try:'Try a Search', pins:'Pins', hidden:'Hidden', insights:'Marketing Insights', activation:'Host Activation',
  kyc:'KYC', approved:'Approved', rejected:'Rejected',
  finance:'Finance', journal:'Journal', ledger:'Ledger', transactions:'Transactions', payouts:'Payouts', earnings:'Host Earnings', refunds:'Refunds',
  gst:'GST', invoices:'Invoices', issues:'Action Center', reconciliation:'Reconciliation', itc:'ITC', returns:'Returns', exports:'CA Exports',
  seo:'SEO', profiles:'Profiles', products:'Products', courses:'Courses', memberships:'Memberships', network:'Link Network', fixes:'Fixes', 'search-console':'Search Console',
  content:'Content', pages:'Pages', blogs:'Blogs', newsletter:'Newsletter',
  faq:'FAQ', testimonials:'Testimonials',
  support:'Support', tickets:'Tickets', disputes:'Disputes', reviews:'Reviews', community:'Community', feedback:'Host Feedback',
  chat:'Support Inbox', bolt:'Tithi Support',
  platform:'Platform', appearance:'Appearance', menu:'Menu Builder',
  footer:'Footer Builder', communication:'Communication', campaigns:'Campaigns', notifications:'Notification Settings', badges:'Badges',
  confirmed:'Confirmed', completed:'Completed', cancelled:'Cancelled', disputed:'Disputed',
  categories:'Categories', featured:'Featured',
  staff:'Staff & Roles', system:'System', audit:'Audit Logs', reserved:'Reserved Slugs',
  features:'Feature Status',
  sales:'Sales', leads:'Leads', lists:'Lists', pipeline:'Pipeline', 'follow-ups':'Follow-ups', reports:'Reports', templates:'Templates', 'cold-calling':'Cold Calling', today:"Today's Calls", lead:'Call', history:'Call History',
  desk:'Desk', sequences:'Sequences', growth:'Growth',
  security:'Security', 'blocked-ips':'Blocked IPs',
  dept:'Department', cxo:'CXO', marketing:'Marketing', operation:'Operation', engineering:'Engineering', hive:'The Hive',
};

// ── NAV TREE ──────────────────────────────────────────────────────────────
// SINGLE SOURCE OF TRUTH — three levels, one stacked sidebar (StackSidebar.jsx).
//   L1 AREA   { key, label, icon, color, children:[…] }  — the always-visible top list.
//   L2 MODULE { key, label, icon, children:[…] }         — pushes a sub-panel.
//   LEAF      { label, icon?, to, perm, badge?, exact?, group? } — navigates.
// A node is a BRANCH when it has `children`, a LEAF when it has `to`. Never both.
// A module landing page is itself the leaf named "Overview"/"Dashboard".
//
// key    — stable id; unique across the whole tree (drives the panel stack + tests).
// icon   — IC key. Areas + L2 modules always carry one; L3 leaves usually omit it
//          (indentation/header carry depth — see StackSidebar density rules).
// color  — area accent hex (c-* palette). Seasoning only: glyph tint + 2px active
//          bar. Danger (#DC2626) is reserved for badge dots, never an area color.
// badge  — ops-summary key (opsAdminController.js); the live count renders as a
//          pill on the leaf and a dot rolls up to its module + area.
// exact  — highlight only on an exact path match (module index routes that are a
//          prefix of their siblings, e.g. /admin/finance vs /admin/finance/ledger).
// group  — optional uppercase sub-label inside a panel (the Vercel COMPUTE/CDN
//          pattern) — clusters leaves without spending a whole extra level.
//
// Every `to` is an EXISTING route (App.jsx) — this restructure only regroups the
// chrome; URLs, deep links and bookmarks are unchanged.
export const NAV = [
  { key:'home', label:'Home', icon:'grid', color:DEFAULT_THEME_COLOR, children:[
    { label:'Dashboard',          icon:'grid',      to:'/super-dashboard', exact:true, perm:'ops.view' },
    { label:'Revenue',            icon:'trendUp',   to:'/super-dashboard/revenue', perm:'analytics.view' },
    { label:'Hosts',              icon:'users',     to:'/super-dashboard/providers', perm:'professionals.view' },
    { label:'Booking Numbers',    icon:'calendar',  to:'/super-dashboard/bookings', perm:'bookings.view' },
    { label:'Pending Actions',    icon:'clock',     to:'/super-dashboard/pending', perm:'ops.view' },
    { label:'Marketing Insights', icon:'bars',      to:'/super-dashboard/insights', perm:'analytics.view' },
    { label:'Host Activation',    icon:'trendUp',   to:'/admin/activation', perm:'analytics.view' },
    { label:'Feature Status',     icon:'zap',       to:'/admin/features', perm:'settings.manage' },
  ]},
  { key:'operations', label:'Operations', icon:'calCheck', color:'#36D8FF', children:[
    { label:'Bookings',           icon:'calCheck',  to:'/admin/bookings', perm:'bookings.view', badge:'stale_unpaid_bookings' },
    { label:'Services',           icon:'layers',    to:'/admin/services', perm:'services.view' },
    { label:'Memberships',        icon:'card',      to:'/admin/memberships', perm:'professionals.view' },
    { label:'Service Categories', icon:'layers',    to:'/admin/services/categories', perm:'services.view' },
    { label:'Professions',        icon:'layers',    to:'/admin/professions', perm:'settings.manage' },
    { key:'search-console-mod', label:'Guest Search', icon:'search', children:[
      { label:'Overview',         icon:'grid', to:'/admin/search', exact:true, perm:'search.view' },
      { label:'Searches',         icon:'search', to:'/admin/search/queries', perm:'search.view' },
      { label:'Listings',         icon:'layers', to:'/admin/search/listings', perm:'search.view' },
      { label:'Try a Search',     icon:'zap', to:'/admin/search/try', perm:'search.view' },
      { label:'Pins',             icon:'bookmark', to:'/admin/search/pins', perm:'search.view' },
      { label:'Hidden',           icon:'ban', to:'/admin/search/hidden', perm:'search.view' },
    ]},
    // Placeholder pages (no feature behind them yet) are hidden from nav; their
    // routes stay in App.jsx. Startup audit 2026-12-11: Addons, Transactions,
    // Blog posts, Newsletter, Pages, Menu/Footer builder, FAQ, Tickets.
  ]},
  { key:'people', label:'People', icon:'userCheck', color:'#059669', children:[
    { key:'hosts', label:'Hosts', icon:'userCheck', children:[
      { label:'All Hosts',        icon:'users', to:'/admin/providers', exact:true, perm:'professionals.view' },
      { label:'Pending',          icon:'clock', to:'/admin/providers/pending', perm:'professionals.view', badge:'pending_verifications' },
      { label:'Active',           icon:'userCheck', to:'/admin/providers/active', perm:'professionals.view' },
      { label:'Suspended',        icon:'ban', to:'/admin/providers/suspended', perm:'professionals.view' },
    ]},
    { key:'kyc', label:'KYC', icon:'shieldOk', children:[
      { label:'Queue',            icon:'clock', to:'/admin/kyc', exact:true, perm:'kyc.view' },
      { label:'Approved',         icon:'shieldOk', to:'/admin/kyc/approved', perm:'kyc.view' },
      { label:'Rejected',         icon:'x', to:'/admin/kyc/rejected', perm:'kyc.view' },
    ]},
    { label:'Host 360°',          icon:'badgeCheck',to:'/admin/host360', perm:'professionals.view' },
    { label:'Guest 360°',         icon:'userCheck', to:'/admin/guest360', perm:'users.view' },
    { label:'Staff & Roles',      icon:'users2',    to:'/admin/staff', perm:'staff.manage' },
  ]},
  { key:'money', label:'Money', icon:'rupee', color:'#1DA1F2', children:[
    { key:'payments', label:'Payments', icon:'wallet', children:[
      { label:'Finance Dashboard',icon:'grid', to:'/admin/finance', exact:true, perm:'finance.view' },
      { label:'Payouts',          icon:'send', to:'/admin/finance/payouts', perm:'payouts.view', badge:'pending_payouts' },
      { label:'Refunds',          icon:'refresh', to:'/admin/finance/refunds', perm:'finance.refund' },
      { label:'Ledger',           icon:'file', to:'/admin/finance/ledger', perm:'finance.view' },
      { label:'Journal',          icon:'news', to:'/admin/finance/journal', perm:'finance.view' },
    ]},
    { key:'gst', label:'GST', icon:'file', children:[
      { label:'Overview',         icon:'grid', to:'/admin/gst', exact:true, perm:'gst.view', group:'Setup' },
      { label:'Action Center',    icon:'alert', to:'/admin/gst/issues', perm:'gst.view', group:'Setup' },
      { label:'Settings',         icon:'gear', to:'/admin/gst/settings', perm:'gst.view', group:'Setup' },
      { label:'Returns',          icon:'calendar', to:'/admin/gst/returns', perm:'gst.view', group:'Filing' },
      { label:'Reconciliation',   icon:'checkCircle', to:'/admin/gst/reconciliation', perm:'gst.reconcile', group:'Filing' },
      { label:'ITC',              icon:'tag', to:'/admin/gst/itc', perm:'gst.view', group:'Filing' },
      { label:'Invoices',         icon:'file', to:'/admin/gst/invoices', perm:'gst.view', group:'Records' },
      { label:'Transactions',     icon:'card', to:'/admin/gst/transactions', perm:'gst.view', group:'Records' },
      { label:'Reports',          icon:'bars', to:'/admin/gst/reports', perm:'gst.view', group:'Output' },
      { label:'CA Exports',       icon:'external', to:'/admin/gst/exports', perm:'gst.view', group:'Output' },
    ]},
    { key:'monetization', label:'Monetization', icon:'card', children:[
      { label:'Subscription Plans',icon:'package', to:'/admin/plans', perm:'plans.view' },
      { label:'Refer & Earn',     icon:'affiliate', to:'/admin/referrals', perm:'referrals.view' },
      { label:'Invite Links',     icon:'link2', to:'/admin/invite-links', perm:'referrals.view' },
    ]},
  ]},
  { key:'sales', label:'Sales', icon:'affiliate', color:'#f59e0b', children:[
    { label:'Leads',              icon:'users2',    to:'/admin/sales/leads', perm:'leads.view' },
    { label:'Pipeline',           icon:'layout2',   to:'/admin/sales/pipeline', perm:'leads.view' },
    { label:'Follow-ups',         icon:'clock',     to:'/admin/sales/follow-ups', perm:'leads.view' },
    { label:'Desk',               icon:'grid',      to:'/admin/sales/desk', perm:'leads.view' },
    { label:'Lists',              icon:'layers',    to:'/admin/sales/lists', perm:'leads.view' },
    { key:'cold-calling', label:'Cold Calling', icon:'send', children:[
      { label:'Overview',         icon:'grid', to:'/admin/sales/cold-calling', exact:true, perm:'leads.view' },
      { label:"Today's Calls",    icon:'phone', to:'/admin/sales/cold-calling/today', perm:'leads.view' },
      { label:'Follow-ups',       icon:'clock', to:'/admin/sales/cold-calling/follow-ups', perm:'leads.view' },
      { label:'Call History',     icon:'activity', to:'/admin/sales/cold-calling/history', perm:'leads.view' },
      { label:'Lists',            icon:'layers', to:'/admin/sales/cold-calling/lists', perm:'leads.view' },
      { label:'Reports',          icon:'bars', to:'/admin/sales/cold-calling/reports', perm:'leads.view' },
    ]},
    { label:'Reports',            icon:'layout2',   to:'/admin/sales/reports', perm:'leads.view' },
  ]},
  { key:'marketing', label:'Marketing', icon:'mail', color:'#6366f1', children:[
    { key:'campaigns', label:'Campaigns', icon:'mail', children:[
      { label:'Campaigns',        icon:'mail', to:'/admin/campaigns', perm:'campaigns.view' },
      { label:'Cold Sequences',   icon:'send', to:'/admin/marketing/sequences', perm:'leads.view' },      // cold acquisition drips
      { label:'Lifecycle Sequences',icon:'refresh', to:'/admin/growth/sequences', perm:'leads.view' },        // host lifecycle drips
      { label:'Templates',        icon:'file', to:'/admin/sales/templates', perm:'leads.view' },
    ]},
    { key:'messaging', label:'Messaging', icon:'send', children:[
      { label:'Communication',    icon:'mail', to:'/admin/platform/communication', perm:'email.manage', badge:'failed_emails' },
      { label:'Notifications',    icon:'bell', to:'/admin/notifications', perm:'notifications.view', badge:'failed_notifications' },
      { label:'Badges',           icon:'badgeCheck', to:'/admin/badges', perm:'badges.manage' },
    ]},
  ]},
  { key:'seo', label:'SEO & GEO', icon:'search', color:'#16a34a', children:[
    { label:'Dashboard',          icon:'grid',      to:'/admin/seo', exact:true, perm:'seo.manage' },
    { label:'Services',           icon:'layers',    to:'/admin/seo/services', perm:'seo.manage' },
    { label:'Profiles',           icon:'users',     to:'/admin/seo/profiles', perm:'seo.manage' },
    { label:'Products',           icon:'file',      to:'/admin/seo/products', perm:'seo.manage' },
    { label:'Courses',            icon:'layers',    to:'/admin/seo/courses', perm:'seo.manage' },
    { label:'Memberships',        icon:'users',     to:'/admin/seo/memberships', perm:'seo.manage' },
    { label:'Blog',               icon:'news',      to:'/admin/seo/blogs', perm:'seo.manage' },
    { label:'Pages',              icon:'file',      to:'/admin/seo/pages', perm:'seo.manage' },
    { label:'Link Network',       icon:'affiliate', to:'/admin/seo/network', perm:'seo.manage' },
    { label:'Issues',             icon:'alert',     to:'/admin/seo/issues', perm:'seo.manage' },
    { label:'Fixes',              icon:'checkCircle', to:'/admin/seo/fixes', perm:'seo.manage' },
    { label:'Search Console',     icon:'search',    to:'/admin/seo/search-console', perm:'seo.manage' },
  ]},
  { key:'content', label:'Content', icon:'pencil', color:'#0d9488', children:[
    { key:'c-community', label:'Community', icon:'star', children:[
      { label:'Testimonials',     icon:'star', to:'/admin/content/testimonials', perm:'cms.manage' },
      { label:'Blog Comments',    icon:'chat', to:'/admin/content/blogs', perm:'community.view' },
    ]},
  ]},
  { key:'support', label:'Support', icon:'chat', color:'#db2777', children:[
    { label:'Inbox',              icon:'msgSq',     to:'/admin/support/chat', perm:'support.view' },
    { label:'Disputes',           icon:'alert',     to:'/admin/support/disputes', perm:'disputes.view' },
    { label:'Reviews',            icon:'msgSq',     to:'/admin/support/reviews', perm:'reviews.moderate', badge:'pending_reviews' },
    { label:'Community',          icon:'msgSq',     to:'/admin/community', perm:'community.view', badge:'open_community_reports' },
    { label:'Host Feedback',      icon:'msgSq',     to:'/admin/feedback', perm:'feedback.view' },
    { label:'Tithi Support',       icon:'chat',      to:'/admin/support/bolt', perm:'support.view' },
    { label:'Insights',           icon:'bars',      to:'/admin/support/insights', perm:'support.view' },
  ]},
  { key:'system', label:'System', icon:'gear', color:'#6b7280', children:[
    { key:'settings-mod', label:'Settings', icon:'gear', children:[
      { label:'General',          icon:'gear', to:'/admin/settings', exact:true, perm:'settings.manage' },
      { label:'Payment',          icon:'card', to:'/admin/settings/payment', perm:'settings.manage' },
      { label:'Appearance',       icon:'palette', to:'/admin/platform/appearance', perm:'branding.manage' },
    ]},
    { key:'security', label:'Security', icon:'lock', children:[
      { label:'Blocked IPs',      icon:'ban', to:'/admin/security/blocked-ips', perm:'settings.manage' },
      { label:'Reserved Slugs',   icon:'lock', to:'/admin/system/reserved', perm:'settings.manage' },
      { label:'Audit Logs',       icon:'news', to:'/admin/system/audit', perm:'audit.view' },
    ]},
  ]},
];

export const QUICK_ACTIONS = [
  { label:'Add Host',        icon:'userCheck', to:'/admin/providers/pending' },
  { label:'Send Campaign',   icon:'mail',      to:'/admin/campaigns' },
  { label:'View Bookings',   icon:'calCheck',  to:'/admin/bookings' },
];

// Permission check against the session's embedded permission array.
export const sessionCan = (session, perm) => {
  const perms = session?.permissions || [];
  if (perms.includes('*')) return true;
  if (!perm) return true;
  return perms.includes(perm);
};

// Flatten the NAV tree into a list of navigable destinations for the command
// palette. Walks every leaf at any depth, honours permissions, dedupes by path.
// `section` is the top-level AREA label (what the palette groups by). NAV is the
// single source of truth for every admin page, so this covers the whole console.
export const flattenDestinations = (nav, session) => {
  const byPath = new Map();
  const walk = (node, areaLabel) => {
    (node.children || []).forEach(child => {
      if (child.children) { walk(child, areaLabel); return; }  // module — recurse
      if (!child.to) return;                                    // leaf without a route
      if (!sessionCan(session, child.perm)) return;
      if (!byPath.has(child.to)) byPath.set(child.to, { label: child.label, to: child.to, section: areaLabel });
    });
  };
  nav.forEach(area => walk(area, area.label));
  return Array.from(byPath.values());
};

// Back-compat alias: NAV holds every page now, so "all destinations" == the
// permission-filtered flatten. Kept so CommandPalette's import is stable.
export const flattenAllDestinations = flattenDestinations;
