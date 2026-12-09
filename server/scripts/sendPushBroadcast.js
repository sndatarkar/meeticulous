/**
 * One-off push to EVERY device that turned on alerts (push_subscriptions).
 * For founder-run announcements until Phase 2 (Campaigns → Push) exists.
 *
 *   node scripts/sendPushBroadcast.js --title "…" --body "…" [--link /dashboard] [--tag welcome]   # dry run
 *   node scripts/sendPushBroadcast.js … --send                                                   # really send
 *
 * Optional (Android + desktop only; iPhone shows title/body only):
 *   --image https://meeticulous.com/….png    big picture, 2:1 (~1024×512), our hosts only
 *   --action "View bookings|/dashboard/bookings"   button "Label|/path", up to 2 (repeat the flag)
 *   --to <user-id>                            send to ONE user (for testing) instead of everyone
 *
 * Safety:
 *   - Dry run by default: prints how many users/devices WOULD get it.
 *   - Sends through services/push/webPush.sendToUser, so the `web_push` flag
 *     (fail-closed) still gates every send and dead devices are pruned as usual.
 *   - VAPID keys: from env if set, else read from the Render service env at run
 *     time (RENDER_API_KEY in .env). Held in memory only — never printed or saved.
 */
require('dotenv').config();

const RENDER_SERVICE_ID = 'srv-dbhj4n8n74is73e5tahg'; // meeticulous-api

function parseArgs(argv) {
  const out = { send: false, link: '/', tag: 'broadcast', actions: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--send') out.send = true;
    else if (a === '--action') {
      const [title, link] = String(argv[++i] || '').split('|');
      out.actions.push({ title, link });
    } else if (a.startsWith('--')) out[a.slice(2)] = argv[++i];
  }
  return out;
}

async function loadVapidFromRender() {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return 'env';
  if (!process.env.RENDER_API_KEY) throw new Error('No VAPID keys in env and no RENDER_API_KEY to fetch them');
  const res = await fetch(`https://api.render.com/v1/services/${RENDER_SERVICE_ID}/env-vars?limit=100`, {
    headers: { Authorization: `Bearer ${process.env.RENDER_API_KEY}`, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Render env read failed: HTTP ${res.status}`);
  const rows = await res.json();
  for (const r of rows) {
    const { key, value } = r.envVar || r;
    if (['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'VAPID_SUBJECT'].includes(key)) process.env[key] = value;
  }
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) throw new Error('VAPID keys not found on Render');
  return 'render';
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.title || !args.body) {
    console.error('Usage: node scripts/sendPushBroadcast.js --title "…" --body "…" [--link /path] [--tag x] [--send]');
    process.exit(1);
  }
  const { supabaseAdmin } = require('../config/supabase');
  const { isFeatureEnabled } = require('../services/featureFlags');
  const { sendToUser, safeImage, safeActions } = require('../services/push/webPush');

  let q = supabaseAdmin.from('push_subscriptions').select('user_id, platform');
  if (args.to) q = q.eq('user_id', args.to);
  const { data: subs, error } = await q;
  if (error) throw new Error(`push_subscriptions read failed: ${error.message}`);
  const users = [...new Set((subs || []).map((s) => s.user_id))];
  const byPlatform = (subs || []).reduce((m, s) => ({ ...m, [s.platform || 'unknown']: (m[s.platform || 'unknown'] || 0) + 1 }), {});
  const flagOn = await isFeatureEnabled('web_push');

  console.log(`Recipients: ${users.length} users, ${subs.length} devices ${JSON.stringify(byPlatform)}`);
  console.log(`web_push flag: ${flagOn ? 'ON' : 'OFF'}`);
  console.log(`Message: "${args.title}" — ${args.body} → ${args.link}`);
  if (args.image) console.log(`Image: ${safeImage(args.image) || 'REJECTED (https on meeticulous.com / supabase.co only)'}`);
  if (args.actions.length) console.log(`Buttons: ${safeActions(args.actions).map((a) => `[${a.title} → ${a.url}]`).join(' ') || 'none valid'}`);
  if (args.image && !safeImage(args.image)) { console.log('Not sent: fix the image URL.'); process.exitCode = 1; return; }

  if (!args.send) { console.log('Dry run. Add --send to deliver.'); return; }
  if (!flagOn) { console.log('Not sent: web_push is OFF.'); process.exitCode = 2; return; }
  if (users.length === 0) { console.log('Not sent: no devices have alerts on.'); return; }

  const source = await loadVapidFromRender();
  console.log(`VAPID keys loaded from ${source}.`);
  let sent = 0;
  for (const u of users) {
    const r = await sendToUser(u, { title: args.title, body: args.body, link: args.link, tag: args.tag, image: args.image, actions: args.actions });
    sent += r.sent || 0;
  }
  console.log(`Done: delivered to ${sent} of ${subs.length} devices (dead devices pruned).`);
}

if (require.main === module) {
  main().then(() => process.exit(process.exitCode || 0)).catch((e) => { console.error(e.message); process.exit(1); });
}

module.exports = { parseArgs };
