'use strict';
// Turn the /sndatarkar membership into The Collective, in place, so the people already on it
// keep their membership and member number. Needs v3.273.
//   node scripts/setupCollective.js           what would change (changes nothing)
//   node scripts/setupCollective.js --apply   change it
// Benefits start as "coming", so no paid tier can be bought until the host marks one ready in the
// tier editor. Re-running is safe: a tier that already has its new name is left as it is.
require('dotenv').config();
const { cleanBenefits } = require('../lib/membershipBenefits');

const c = (text, key, note) => ({ text, status: 'coming', ...(key && { key }), ...(note && { note }) });
const ready = (text) => ({ text, status: 'active' });
const PROGRAM = { name: 'The Collective', tagline: 'A community for curious minds.', blurb: 'Discover ideas, use good resources, learn from real experience, and meet interesting people.' };

// `was` = today's name of the tier each one replaces.
const TIERS = [
  { was: 'Friends', name: 'Explorer', type: 'free', price_inr: null, price_inr_yearly: null, position: 0, badge: null, max_members: null,
    description: 'Follow along for free: public articles, tools and discussions.',
    // These exist for everyone on the site today, so they are true from the first day.
    benefits: [ready('Public articles'), ready('Free tools'), ready('Public community discussions'), ready('Product and launch announcements'), c('Selected public events')] },
  { was: null, name: 'Insider', type: 'paid', price_inr: 99, price_inr_yearly: 990, position: 1, badge: null, max_members: null,
    description: 'Members-only writing and a weekly round-up of good finds.',
    benefits: [c('Exclusive articles and updates'), c('Weekly curated discoveries'), c('Monthly member discussion'), c('Member polls'), c('Members-only newsletter by email', 'newsletter_insider'), c('Starter resource library', 'resource_vault_basic'), c('Early event registration', 'early_registration'), c('Early access to selected launches'), c('Selected member discounts')] },
  { was: 'Premium', name: 'Pro', type: 'paid', price_inr: 499, price_inr_yearly: 4990, position: 2, badge: null, max_members: null,
    description: 'Templates, playbooks and live sessions for people building something.',
    benefits: [c('Premium templates and playbooks'), c('Monthly live workshop', 'monthly_workshop', 'One group session a month'), c('Monthly group Q&A', 'monthly_group_qa', 'One group session a month'), c('Private community access', 'private_community'), c('Full resource vault', 'resource_vault_full'), c('AI prompts and workflows'), c('Monthly challenges, games and competitions', 'challenges'), c('Member directory and networking', 'member_directory'), c('Priority event registration'), c('Selected premium tool benefits'), c('10% off eligible consultations', 'consultation_discount')] },
  { was: 'Founding', name: 'Inner Circle', type: 'paid', price_inr: 999, price_inr_yearly: 9990, position: 3, badge: null, max_members: null,
    description: 'A small group that works through real problems together.',
    benefits: [c('Monthly mastermind', 'monthly_mastermind', 'One group session a month'), c('Monthly hot-seat session', 'monthly_hot_seat', 'Places are limited and chosen from requests'), c("Private founder's letter"), c('Behind-the-scenes business insights'), c('Priority group feedback', null, 'Given in the group sessions'), c('Private Inner Circle group'), c('Early beta access', 'beta_access'), c('Exclusive networking events and private invitations'), c('Collaboration opportunities'), c('Priority consultation booking', 'priority_booking'), c('20% off eligible consultations', 'consultation_discount'), c('Member spotlight eligibility')] },
];
const TEST_TIER = 'Live payment test';

const must = async (q) => { const { data, error } = await q; if (error) throw new Error(error.message); return data; };

async function main({ username = 'sndatarkar', apply = process.argv.includes('--apply'), log = console.log, db } = {}) {
  const supabaseAdmin = db || require('../config/supabase').supabaseAdmin;
  const from = (t) => supabaseAdmin.from(t);
  const host = await must(from('profiles').select('id, username').eq('username', username).maybeSingle());
  if (!host) throw new Error(`no host ${username}`);
  const program = await must(from('community_membership_programs').select('*').eq('host_id', host.id).maybeSingle());
  if (!program) throw new Error('no membership programme');
  if (!('tagline' in program)) throw new Error('v3.273 is not applied');
  const tiers = await must(from('community_membership_tiers').select('*').eq('program_id', program.id));
  const subs = await must(from('community_membership_subscriptions').select('*').eq('host_id', host.id).in('status', ['active', 'past_due']));
  const on = (t) => subs.filter((s) => s.tier_id === t?.id);

  // Everything is checked before anything is written.
  const plan = TIERS.map((want) => {
    const have = tiers.find((t) => t.name === want.name) || tiers.find((t) => want.was && t.name === want.was);
    if (have?.name === want.name && have.benefits?.length) return { have, done: true }; // set up by an earlier run; the host may have edited it
    if (!have && want.was) throw new Error(`there is no tier called ${want.was} or ${want.name}`);
    if (have && have.type !== want.type) throw new Error(`${have.name} is ${have.type}, expected ${want.type}`);
    const priceMoves = have && have.type === 'paid' && (have.price_inr !== want.price_inr || have.price_inr_yearly !== want.price_inr_yearly);
    if (priceMoves && on(have).some((s) => s.razorpay_subscription_id)) throw new Error(`${have.name} has paying members, so its price cannot be moved by a script`);
    const { error } = cleanBenefits(want.benefits);
    if (error) throw new Error(error);
    const { was, benefits, ...row } = want; // eslint-disable-line no-unused-vars
    return { have, row: { ...row, status: 'live', perks: [], benefits, razorpay_plan_id_monthly: null, razorpay_plan_id_annual: null } };
  });
  const test = tiers.find((t) => t.name === TEST_TIER && t.status !== 'archived');
  const paying = on(test).filter((s) => s.razorpay_subscription_id && !s.cancel_at_period_end);
  if (paying.length) throw new Error(`Cancel the ${TEST_TIER} membership first (${paying.length} still renewing): Your memberships, Cancel.`);

  log(`${apply ? 'Changing' : 'Would change'} "${program.name}" to "${PROGRAM.name}"`);
  if (apply) await must(from('community_membership_programs').update({ ...PROGRAM, updated_at: new Date().toISOString() }).eq('id', program.id));
  // The test tier goes first: four open tiers is the limit.
  if (test) {
    log(`  archive ${test.name}`);
    if (apply) await must(from('community_membership_tiers').update({ status: 'archived' }).eq('id', test.id));
  }
  for (const { have, row, done } of plan) {
    if (done) { log(`  ${have.name}: already set up, left as it is`); continue; }
    log(`  ${have ? `${have.name} -> ` : 'new: '}${row.name} (${row.price_inr ? `₹${row.price_inr} / ₹${row.price_inr_yearly}` : 'free'}), ${on(have).length} member(s) stay`);
    if (!apply) continue;
    if (have) await must(from('community_membership_tiers').update(row).eq('id', have.id));
    else await must(from('community_membership_tiers').insert({ ...row, program_id: program.id }));
  }
  log(apply ? 'Done. Mark benefits ready in the tier editor to open each paid tier.' : 'Dry run: nothing changed.');
  return { changed: apply ? plan.length : 0 };
}

if (require.main === module) main().then(() => process.exit(0), (e) => { console.error(`Stopped, nothing more was changed: ${e.message}`); process.exit(1); });
module.exports = { main, TIERS };
