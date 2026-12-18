// Start a membership join for a signed-in viewer: free tiers join at once, paid
// tiers open Razorpay (a recurring subscription, or a one-time prorated order when
// moving up from a cheaper paid tier). Shared by the listing's in-place sheet and
// the /:u/membership/:tier/checkout page so both run the same money path.
//
// Resolves once the step is under way ({ joined } for free, { opened } for paid);
// the outcome of a paid checkout arrives through onPaid / onUnverified / onDismiss.
// The webhook grants entitlement; syncMembershipSubscription is the on-return fallback.
import {
  joinMembership,
  createMembershipSubscription,
  syncMembershipSubscription,
  verifyMembershipUpgrade,
} from '../services/api';
import loadRazorpay from './loadRazorpay';
import { DEFAULT_THEME_COLOR } from './themeUtils';

export async function startMembershipJoin({
  tier, billing = 'monthly', programName, user, onPaid, onUnverified, onDismiss, expectDueInr,
}) {
  if (tier.type === 'free') {
    await joinMembership(tier.id);
    return { joined: true };
  }
  const loaded = await loadRazorpay();
  if (!loaded) throw new Error('Payment gateway failed to load');

  const { data: sub } = await createMembershipSubscription(tier.id, billing);
  const prefill = { name: user?.name, email: user?.email, contact: user?.phone };
  const modal = { ondismiss: () => onDismiss?.() };

  // The page showed a preview of the upgrade amount. If the server's quote differs
  // (a day turned over, the price changed), stop and let the member see it first.
  if (sub.upgrade && expectDueInr != null && Math.abs(Number(sub.due_now_inr) - Number(expectDueInr)) >= 0.01) {
    return { opened: false, review: true, upgrade: true, dueNowInr: Number(sub.due_now_inr) };
  }
  if (sub.upgrade) {
    new window.Razorpay({
      key: sub.key,
      order_id: sub.razorpay_order_id,
      amount: sub.amount,
      currency: sub.currency,
      name: 'Meeticulous',
      description: `${sub.from_tier?.name || 'Current tier'} → ${tier.name}`,
      handler: async (r) => {
        try {
          await verifyMembershipUpgrade({
            razorpay_order_id: r.razorpay_order_id,
            razorpay_payment_id: r.razorpay_payment_id,
            razorpay_signature: r.razorpay_signature,
          });
          await onPaid?.({ upgraded: true });
        } catch (err) {
          await onUnverified?.(err);
        }
      },
      prefill,
      modal,
      theme: { color: DEFAULT_THEME_COLOR },
    }).open();
    return { opened: true, upgrade: true, dueNowInr: sub.due_now_inr };
  }

  new window.Razorpay({
    key: sub.key,
    subscription_id: sub.subscription_id,
    name: 'Meeticulous',
    description: `${programName ? `${programName} — ` : ''}${tier.name} (${sub.cadence === 'annual' ? 'renews yearly' : 'auto-renews'})`,
    handler: async () => {
      try {
        await syncMembershipSubscription(sub.subscription_id);
      } catch {
        /* webhook will catch up */
      }
      await onPaid?.({ subscribed: true });
    },
    prefill,
    modal,
    theme: { color: DEFAULT_THEME_COLOR },
  }).open();
  return { opened: true };
}
