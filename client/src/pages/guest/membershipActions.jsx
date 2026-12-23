// What a member can do with one membership, and how it is described. Shared by the list
// (/user/memberships) and the membership's own page, so they never disagree.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { cancelMembership } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ConfirmSheet } from '../../components/dashboard/ui';
import { StatusPill } from '../../components/dashboard/ui/v2';
import { startMandateRenewal } from '../../utils/membershipCheckout';
import { billingView, rupees } from '../../utils/membershipPricing';
import { toastError } from '../../utils/toastError';
import { btnQuiet } from './GuestKit';

export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null);
// What they pay: their own approved amount when known, else the tier's price today.
export const priceOf = (s) => {
  if (s.tier?.type !== 'paid') return 'Free';
  return s.renewal_inr ? `${rupees(s.renewal_inr)}/${s.billing_cadence === 'annual' ? 'yr' : 'mo'}` : billingView(s.tier, s.billing_cadence).short;
};
const isLive = (s) => ['active', 'past_due'].includes(s.status);

// One line for what happens next, in the order it matters.
export function nextLine(s) {
  const date = fmtDate(s.current_period_end);
  if (!isLive(s) || !s.paid || !date) return '';
  if (s.status === 'past_due') return 'Last payment failed';
  if (s.cancel_at_period_end) return `Ends ${date}`;
  if (s.scheduled_change?.tier_name && s.scheduled_change.tier_name !== s.tier?.name) return `Moves to ${s.scheduled_change.tier_name} on ${date}`;
  if (s.scheduled_change && s.scheduled_change.billing_cadence !== s.billing_cadence) {
    return `Moves to ${s.scheduled_change.billing_cadence === 'annual' ? 'yearly' : 'monthly'} billing on ${date}`;
  }
  return `Renews ${date}`;
}

export const MembershipPill = ({ s }) => (
  <StatusPill status={s.status}>{s.status === 'past_due' ? 'Payment due' : isLive(s) && s.cancel_at_period_end ? 'Ending' : undefined}</StatusPill>
);

/** actions(sub) = the buttons; dialog = render once on the page. `reload` runs after any change. */
export function useMembershipActions(reload) {
  const { user } = useAuth();
  const [confirming, setConfirming] = useState(null); // { sub, now }
  const [busy, setBusy] = useState(null);

  const doCancel = async () => {
    const { sub: s, now } = confirming;
    try {
      const { data } = await cancelMembership(s.host_id, now ? { now: true } : undefined);
      toast.success(s.paid && !data?.ended ? `Cancelled. You keep access until ${fmtDate(s.current_period_end)}.` : 'Membership ended.');
      await reload();
    } catch (e) { toastError(e, 'Could not cancel'); }
    finally { setConfirming(null); } // the dialog stays up, locked, until the request is done
  };

  const renew = async (s) => {
    setBusy(s.id);
    try {
      await startMandateRenewal({
        hostId: s.host_id, tierName: s.tier?.name, user,
        onDismiss: () => setBusy(null),
        onPaid: async ({ pending }) => {
          toast.success(pending ? "Approved. We'll update this page once your bank confirms." : 'Done. Your membership continues.');
          setBusy(null);
          await reload();
        },
      });
    } catch (e) { toastError(e, 'Could not open payment'); setBusy(null); }
  };

  const actions = (s) => {
    if (!isLive(s)) return null;
    const b = (label, onClick) => <button key={label} type="button" disabled={busy === s.id} onClick={onClick} className={btnQuiet}>{label}</button>;
    const cancel = b('Cancel', () => setConfirming({ sub: s }));
    if (!s.paid) return cancel;
    if (s.status === 'past_due') return [b('Pay now', () => renew(s)), cancel];
    if (s.cancel_at_period_end) return [b('Keep membership', () => renew(s)), b('End now', () => setConfirming({ sub: s, now: true }))];
    return [
      !s.scheduled_change && s.host?.username && <Link key="change" to={`/${s.host.username}/membership`} className={btnQuiet}>Change plan</Link>,
      !s.scheduled_change && b('Payment method', () => renew(s)),
      cancel,
    ];
  };

  const dialog = (
    <ConfirmSheet open={!!confirming} danger title={confirming?.now ? 'End it today?' : 'Cancel membership?'}
      message={confirming?.now
        ? `You lose access straight away, with paid days left until ${fmtDate(confirming.sub.current_period_end)}. There is no automatic refund.`
        : confirming?.sub.paid && confirming.sub.status !== 'past_due'
          ? `No more charges. You keep access until ${fmtDate(confirming.sub.current_period_end)}.`
          : "You'll lose access to members-only posts right away."}
      confirmLabel={confirming?.now ? 'End membership now' : 'Cancel membership'} cancelLabel="Keep it"
      onConfirm={doCancel} onClose={() => setConfirming(null)} />
  );
  return { actions, dialog };
}
