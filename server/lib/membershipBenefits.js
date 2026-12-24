'use strict';
/**
 * membershipBenefits.js — what a membership tier promises, and what that opens.
 *
 * A benefit is { text, status: 'active'|'coming', note?, key? }. `text` is what the page says.
 * `key` ties it to something the product checks. Only an ACTIVE benefit gives anything: the host
 * marks it active when it is really there, so the page and the access rules cannot disagree.
 *
 * Tiers build on each other by rank (community/entitlement.js tierRank), so a benefit is written
 * once, on the lowest tier that has it. Nothing here, or anywhere else, asks a tier its name.
 * Pure: no I/O.
 */
const { tierRank } = require('../services/community/entitlement');

// Add a key here when a feature starts asking for it. Hosts pick from this list.
const ENTITLEMENTS = Object.freeze({
  newsletter_insider: 'Members-only newsletter',
  resource_vault_basic: 'Starter resource library',
  resource_vault_full: 'Full resource vault',
  private_community: 'Private community',
  monthly_workshop: 'Monthly workshop',
  monthly_group_qa: 'Monthly group Q&A',
  monthly_mastermind: 'Monthly mastermind',
  monthly_hot_seat: 'Monthly hot seat',
  early_registration: 'Early event registration',
  priority_booking: 'Priority booking',
  consultation_discount: 'Consultation discount',
  member_directory: 'Member directory',
  challenges: 'Challenges and games',
  beta_access: 'Early beta access',
});
const known = (k) => Object.prototype.hasOwnProperty.call(ENTITLEMENTS, k);

const MAX_BENEFITS = 30;
const list = (tier) => (Array.isArray(tier?.benefits) ? tier.benefits : []);

/** Validate what a host sent. Returns { benefits } or { error } in words for the host. */
function cleanBenefits(input) {
  if (!Array.isArray(input)) return { error: 'Benefits must be a list.' };
  if (input.length > MAX_BENEFITS) return { error: `A tier can have at most ${MAX_BENEFITS} benefits.` };
  const benefits = [];
  for (const raw of input) {
    const text = String(raw?.text ?? '').trim().slice(0, 200);
    if (!text) return { error: 'Every benefit needs some text.' };
    const status = raw.status ?? 'coming';
    if (!['active', 'coming'].includes(status)) return { error: `"${text}" must be active or coming.` };
    if (raw.key && !known(raw.key)) return { error: `"${text}" is linked to something we don't know.` };
    const note = String(raw.note ?? '').trim().slice(0, 200);
    benefits.push({ text, status, ...(note && { note }), ...(raw.key && { key: raw.key }) });
  }
  return { benefits };
}

/** The held tier plus the live tiers below it. A draft or archived tier adds nothing to others. */
function tiersUpTo(tiers, heldTierId) {
  const held = (tiers || []).find((t) => t.id === heldTierId);
  if (!held) return [];
  return tiers.filter((t) => t === held || (t.status === 'live' && tierRank(t) < tierRank(held)));
}

const answer = (open) => Object.fromEntries(Object.keys(ENTITLEMENTS).map((k) => [k, open(k)]));

/** { key: boolean } for every known entitlement, for someone holding `heldTierId` (or null). */
function entitlementsOf(tiers, heldTierId) {
  const active = new Set(tiersUpTo(tiers, heldTierId).flatMap(list).filter((x) => x.status === 'active').map((x) => x.key));
  return answer((k) => active.has(k));
}
const NO_ENTITLEMENTS = Object.freeze(answer(() => false));
const ALL_ENTITLEMENTS = Object.freeze(answer(() => true));

/**
 * May people pay for this tier? Not while everything it adds is still coming. Tiers with no
 * structured benefits (hosts who wrote plain perks) are not gated.
 */
const canSell = (tier) => tier?.type !== 'paid' || !list(tier).length || list(tier).some((x) => x.status === 'active');

/**
 * Should the page say "Opening soon" instead of offering a paid tier? Also while its host cannot
 * take payments yet (`hostCanSell`, payoutEligibility.sellerReadiness). Checkout refuses both.
 */
const openingSoon = (tier, hostCanSell) => tier?.type === 'paid' && (!hostCanSell || !canSell(tier));

/**
 * The short list older surfaces show (pass cards, checkout, search results). What the host wrote
 * as perks, or else the benefits that are really there. Never a promise that is still coming.
 */
const publicPerks = (tier) => (Array.isArray(tier?.perks) && tier.perks.length
  ? tier.perks : list(tier).filter((x) => x.status === 'active').map((x) => x.text));

/** Everything a tier holds, own first, then each tier below: [{ text, status, note?, key?, tier }]. */
const benefitsOf = (tiers, heldTierId) => tiersUpTo(tiers, heldTierId)
  .sort((a, b) => tierRank(b) - tierRank(a)).flatMap((t) => list(t).map((x) => ({ ...x, tier: t.name })));

/** Host-written questions for the programme page. { faqs } or { error }. */
function cleanFaqs(input) {
  if (!Array.isArray(input)) return { error: 'Questions must be a list.' };
  if (input.length > 12) return { error: 'You can add at most 12 questions.' };
  const faqs = input.map((f) => ({ question: String(f?.question ?? '').trim().slice(0, 200), answer: String(f?.answer ?? '').trim().slice(0, 1000) }));
  return faqs.some((f) => !f.question || !f.answer) ? { error: 'Every question needs an answer.' } : { faqs };
}

module.exports = { publicPerks, benefitsOf, cleanFaqs, benefitList: list, ENTITLEMENTS, cleanBenefits, tiersUpTo, entitlementsOf, canSell, openingSoon, NO_ENTITLEMENTS, ALL_ENTITLEMENTS };
