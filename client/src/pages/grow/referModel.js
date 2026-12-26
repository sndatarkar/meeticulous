// Grow → Refer & earn: the sentences, built from the host's real figures and the live
// reward rules (GET /referrals/mine). Pure, so tests/referModel.test.js can read them all.
import { PRICES } from '../../data/plans';
import { planLabel } from '../../utils/themeUtils';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const people = (n) => (n === 1 ? 'One person' : `${n} people`);
const CADENCE = { annual: 'yearly', monthly: 'monthly' };
const date = (iso, opts) => new Date(iso).toLocaleDateString('en-IN', opts);

/** Yearly first. `rules` is null when they could not be read, [] when none is set. */
const byYearly = (rules) => [...(rules || [])].sort((a) => (a.cadence === 'annual' ? -1 : 1));

export const rewardTags = (rules) => byYearly(rules).map((r) => `${inr(r.value)} ${CADENCE[r.cadence] || r.cadence}`);

/** What one invite earns, in a sentence. Never names an amount the rules do not hold. */
export const rewardSentence = (rules) => {
  if (rules && !rules.length) return "Send them your link. Reward amounts aren't set yet. They'll show here when they are.";
  const [a, b] = byYearly(rules);
  if (!a) return 'Send them your link. When they pay for Pro, you earn a cash reward.';
  const first = `Send them your link. You get ${inr(a.value)} when they pay for ${CADENCE[a.cadence] || ''} Pro`;
  return b ? `${first}, or ${inr(b.value)} on ${CADENCE[b.cadence] || b.cadence}.` : `${first}.`;
};

export const headline = (stats = {}) => {
  const earned = Number(stats.earned) || 0;
  const waiting = Number(stats.pendingValue) || 0;
  const total = Number(stats.total) || 0;
  if (earned && waiting) return `${inr(earned)} earned. ${inr(waiting)} more in review.`;
  if (earned) return `${inr(earned)} earned from your invites.`;
  if (waiting) return `${inr(waiting)} is in review.`;
  if (total) return `${people(total)} joined with your link.`;
  return 'Know someone who should be paid before the session?';
};

export const subline = (stats = {}, rules) => {
  const total = Number(stats.total) || 0;
  const pending = Number(stats.pending) || 0;
  if (!total || !(Number(stats.earned) || Number(stats.pendingValue))) return rewardSentence(rules);
  const joined = `${people(total)} joined with your link.`;
  return pending ? `${joined} ${pending === total ? 'None' : pending} of them ${pending === 1 && total > 1 ? "isn't" : "aren't"} on Pro yet.` : joined;
};

const COUNTS = { 1: 'counts straight away', 2: 'counts from the second payment', 3: 'counts from the third payment' };
const counts = (rules, cadence, fallback) => {
  const n = rules?.find((r) => r.cadence === cadence)?.minCharges || fallback;
  return COUNTS[n] || `counts after ${n} payments`;
};
export const steps = (rules) => {
  const hold = Math.max(0, ...(rules || []).map((r) => r.holdDays));
  return [
    { art: '10-pal-booked-slot', title: 'They join with your link', text: `They sign up as a host. Starting is free, with ${PRICES.starterCut} commission when they're paid.` },
    { art: '28-tara-framework-idea', title: 'They pay for Pro', text: `A yearly plan ${counts(rules, 'annual', 1)}. A monthly plan ${counts(rules, 'monthly', 2)}.` },
    { art: '19-rupy-upi-paid-coin', title: 'You earn cash', text: `We review it${hold ? ` for ${hold} days` : ''}, then pay it to your bank.`, tags: rewardTags(rules) },
  ];
};

export const capSentence = (rules) => {
  const caps = (rules || []).map((r) => r.monthlyCap).filter(Boolean);
  return caps.length ? `Up to ${Math.min(...caps)} rewards a month.` : '';
};

/** One invite as a row: a title, how many of the three stages are done, and a status in words. */
export const inviteRow = (r) => {
  const joined = `Joined ${date(r.created_at, { day: 'numeric', month: 'short' })}`;
  const title = r.referred_plan
    ? `${planLabel(r.referred_plan)}${r.cadence ? `, ${CADENCE[r.cadence] || r.cadence}` : ''}` : joined;
  const value = Number(r.reward_value) > 0 ? inr(r.reward_value) : '';
  const row = (done, status) => ({ id: r.id, title, value, done, status });
  if (r.status === 'rewarded') return row(3, 'Reward added to your balance.');
  if (r.status === 'qualified') {
    return row(2, r.release_at && new Date(r.release_at) > new Date()
      ? `In review until ${date(r.release_at, { day: 'numeric', month: 'long' })}.` : 'In review.');
  }
  if (r.status === 'rejected') return { ...row(null, 'No reward for this invite.'), value: '' };
  return row(1, r.referred_plan ? 'Waiting for the next payment.' : 'Joined. Not on Pro yet.');
};

// Ready-made WhatsApp messages. The last one says the sender earns something.
export const MESSAGES = [
  { key: 'short', label: 'Short', text: 'I take my bookings and payments on Meeticulous. Have a look:' },
  { key: 'chasing', label: 'Chasing payments', text: 'You know how you chase people for payment after a session? On Meeticulous they pay before it. This is my invite link:' },
  { key: 'fee', label: 'With the fee', text: `I use Meeticulous for paid appointments. It is free to start and takes ${PRICES.starterCut} when you are paid. If you go Pro, I get a small reward. My link:` },
];
