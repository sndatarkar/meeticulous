// Start a membership join or a plan change for a signed-in viewer. Free tiers join at once.
// Everything paid is ONE Razorpay subscription to approve, whatever it is for:
//   join        the first period is charged
//   upgrade     only the difference is charged; the full price starts at the renewal date
//   period_end  nothing is charged; the change happens when the paid period ends
//   restart     the last renewal failed, so the full price is charged
// Shared by the listing, the /:u/membership/:tier/checkout page and /user/memberships.
//
// Resolves once the step is under way ({ joined } for free, { opened } for paid); the outcome
// arrives through onPaid({ change, pending }) / onDismiss. `pending` = approved, but the bank
// has not confirmed the money yet, so nothing is unlocked: the webhook finishes it.
import {
  joinMembership,
  createMembershipSubscription,
  renewMembershipMandate,
  syncMembershipSubscription,
} from '../services/api';
import loadRazorpay from './loadRazorpay';
import { DEFAULT_THEME_COLOR } from './themeUtils';

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });

// Ask the server until it has seen the money: a UPI AutoPay charge can land a few seconds after
// the approval. A failed call counts as "not yet", never as success.
async function confirm(subscriptionId) {
  for (let i = 0; i < 5; i += 1) {
    if (i) await wait(3000);
    try {
      const { data } = await syncMembershipSubscription(subscriptionId);
      if (data?.pending === false) return { pending: false };
    } catch { /* the webhook will catch up */ }
  }
  return { pending: true };
}

function openApproval({ sub, description, user, onPaid, onDismiss }) {
  new window.Razorpay({
    key: sub.key,
    subscription_id: sub.subscription_id,
    name: 'Meeticulous',
    description,
    handler: async () => { await onPaid?.({ change: sub.change || null, ...(await confirm(sub.subscription_id)) }); },
    prefill: { name: user?.name, email: user?.email, contact: user?.phone },
    modal: { ondismiss: () => onDismiss?.() },
    theme: { color: DEFAULT_THEME_COLOR },
  }).open();
  return { opened: true, change: sub.change || null };
}

const ready = async () => { if (!(await loadRazorpay())) throw new Error('Payment gateway failed to load'); };

export async function startMembershipJoin({
  tier, billing = 'monthly', programName, user, onPaid, onDismiss, expectDueInr, termsVersion,
}) {
  if (tier.type === 'free') {
    await (termsVersion ? joinMembership(tier.id, termsVersion) : joinMembership(tier.id));
    return { joined: true };
  }
  await ready();
  const { data: sub } = await (termsVersion ? createMembershipSubscription(tier.id, billing, termsVersion) : createMembershipSubscription(tier.id, billing));

  // The page showed a preview of today's amount. If the server's quote differs (a day turned
  // over, the price changed), stop and let the member see it first.
  if (sub.change && expectDueInr != null && Math.abs(Number(sub.due_now_inr) - Number(expectDueInr)) >= 0.01) {
    return { opened: false, review: true, dueNowInr: Number(sub.due_now_inr) };
  }
  const renews = sub.cadence === 'annual' ? 'renews yearly' : 'auto-renews';
  const description = sub.change
    ? `${sub.from_tier?.name || 'Current tier'} → ${tier.name}`
    : `${programName ? `${programName} — ` : ''}${tier.name} (${renews})`;
  return openApproval({ sub, description, user, onPaid, onDismiss });
}

/** Same tier, new AutoPay: undo a cancel, pay another way, or fix a failed renewal. */
export async function startMandateRenewal({ hostId, tierName, user, onPaid, onDismiss }) {
  await ready();
  const { data: sub } = await renewMembershipMandate(hostId);
  return openApproval({ sub, description: `${tierName || 'Membership'}: new AutoPay`, user, onPaid, onDismiss });
}
