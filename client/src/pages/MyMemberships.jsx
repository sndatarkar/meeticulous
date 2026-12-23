import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { getMySubscriptions, cancelMembership } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useRegisterRefresh } from "../components/dashboard/ui/refreshContext";
import { ConfirmSheet } from "../components/dashboard/ui";
import { StatusPill } from "../components/dashboard/ui/v2";
import { KeptError } from "./catalog/KeptKit";
import { GuestEmpty, LibraryHead, btnPrimary, btnQuiet } from "./guest/GuestKit";
import { startMandateRenewal } from "../utils/membershipCheckout";
import { billingView } from "../utils/membershipPricing";
import { toastError } from "../utils/toastError";

// /user/memberships — Library › Memberships (Kept). Everything routine a member needs: see
// where they stand, change plan, change how they pay, cancel, and change their mind.
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : null);

const priceOf = (s) => (s.tier?.type === "paid" ? billingView(s.tier, s.billing_cadence).short : "Free");

// One line for what happens next, in the order it matters.
function nextLine(s) {
  const date = fmtDate(s.current_period_end);
  if (!["active", "past_due"].includes(s.status) || !s.paid || !date) return "";
  if (s.status === "past_due") return "Last payment failed";
  if (s.cancel_at_period_end) return `Ends ${date}`;
  if (s.scheduled_change?.tier_name && s.scheduled_change.tier_name !== s.tier?.name) return `Moves to ${s.scheduled_change.tier_name} on ${date}`;
  if (s.scheduled_change && s.scheduled_change.billing_cadence !== s.billing_cadence) {
    return `Moves to ${s.scheduled_change.billing_cadence === "annual" ? "yearly" : "monthly"} billing on ${date}`;
  }
  return `Renews ${date}`;
}

export default function MyMemberships() {
  const { user } = useAuth();
  const [subs, setSubs] = useState(null);
  const [error, setError] = useState(false);
  const [confirming, setConfirming] = useState(null); // { sub, now }
  const [busy, setBusy] = useState(null);

  const load = useCallback(() => getMySubscriptions()
    .then(({ data }) => { setSubs(data.subscriptions || []); setError(false); })
    .catch(() => setError(true)), []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);

  const doCancel = async () => {
    const { sub: s, now } = confirming;
    try {
      const { data } = await cancelMembership(s.host_id, now ? { now: true } : undefined);
      toast.success(s.paid && !data?.ended ? `Cancelled. You keep access until ${fmtDate(s.current_period_end)}.` : "Membership ended.");
      await load();
    } catch (e) { toastError(e, "Could not cancel"); }
    finally { setConfirming(null); } // the dialog stays up, locked, until the request is done
  };

  const renew = async (s) => {
    setBusy(s.id);
    try {
      await startMandateRenewal({
        hostId: s.host_id, tierName: s.tier?.name, user,
        onDismiss: () => setBusy(null),
        onPaid: async ({ pending }) => {
          toast.success(pending ? "Approved. We'll update this page once your bank confirms." : "Done. Your membership continues.");
          setBusy(null);
          await load();
        },
      });
    } catch (e) { toastError(e, "Could not open payment"); setBusy(null); }
  };

  const actions = (s) => {
    const b = (label, onClick) => <button key={label} type="button" disabled={busy === s.id} onClick={onClick} className={btnQuiet}>{label}</button>;
    const cancel = b("Cancel", () => setConfirming({ sub: s }));
    if (!s.paid) return cancel;
    if (s.status === "past_due") return [b("Pay now", () => renew(s)), cancel];
    if (s.cancel_at_period_end) return [b("Keep membership", () => renew(s)), b("End now", () => setConfirming({ sub: s, now: true }))];
    return [
      !s.scheduled_change && s.host?.username && <Link key="change" to={`/${s.host.username}/membership`} className={btnQuiet}>Change plan</Link>,
      !s.scheduled_change && b("Payment method", () => renew(s)),
      cancel,
    ];
  };

  return (
    <div className="flex flex-col gap-6">
      <LibraryHead />
      {error && !subs ? <KeptError what="memberships" onRetry={load} />
        : !subs ? <div aria-hidden="true" className="h-40 animate-pulse rounded-[24px] bg-white" />
          : subs.length === 0 ? (
            <GuestEmpty mascot="ankur" title="No memberships yet" sub="Join a host's membership from their page to see it here."
              action={<Link to="/explore" className={btnPrimary}>Browse creators</Link>} />
          ) : (
            <ul className="divide-y divide-neutral-200 overflow-hidden rounded-[24px] bg-white">
              {subs.map((s) => {
                const live = ["active", "past_due"].includes(s.status);
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
                    <div className="min-w-0 flex-1 basis-56">
                      {s.host?.username
                        ? <Link to={`/${s.host.username}/membership`} className="block truncate text-[15px] font-semibold text-ink hover:text-maroon hover:no-underline">{s.host?.name || "Host"}</Link>
                        : <span className="block truncate text-[15px] font-semibold text-ink">{s.host?.name || "Host"}</span>}
                      <p className="mb-0 mt-0.5 text-[13px] text-muted">
                        {[s.tier ? `${s.tier.name} · ${priceOf(s)}` : "Membership", nextLine(s)].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <StatusPill status={s.status}>{s.status === "past_due" ? "Payment due" : live && s.cancel_at_period_end ? "Ending" : undefined}</StatusPill>
                    {live && <div className="-ml-4 flex w-full flex-wrap gap-x-1 sm:ml-0 sm:w-auto">{actions(s)}</div>}
                  </li>
                );
              })}
            </ul>
          )}

      <ConfirmSheet open={!!confirming} danger title={confirming?.now ? "End it today?" : "Cancel membership?"}
        message={confirming?.now
          ? `You lose access straight away, with paid days left until ${fmtDate(confirming.sub.current_period_end)}. There is no automatic refund.`
          : confirming?.sub.paid && confirming.sub.status !== "past_due"
            ? `No more charges. You keep access until ${fmtDate(confirming.sub.current_period_end)}.`
            : "You'll lose access to members-only posts right away."}
        confirmLabel={confirming?.now ? "End membership now" : "Cancel membership"} cancelLabel="Keep it"
        onConfirm={doCancel} onClose={() => setConfirming(null)} />
    </div>
  );
}
