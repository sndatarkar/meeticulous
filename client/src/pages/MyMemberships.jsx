import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { CreditCard } from "lucide-react";
import { getMySubscriptions } from "../services/api";
import { useRegisterRefresh } from "../components/dashboard/ui/refreshContext";
import PassFolder from "../components/membership/PassFolder";
import PassGallery from "../components/membership/PassGallery";
import { isLive, passFolders } from "../utils/passFolders";
import { KeptError } from "./catalog/KeptKit";
import { GuestEmpty, LibraryHead, btnPrimary } from "./guest/GuestKit";
import { fmtDate, useMembershipActions } from "./guest/membershipActions";

// "3 active · next renewal 11 Jan 2027". A failed or cancelled one has no next renewal.
function summary(subs) {
  const live = subs.filter(isLive);
  const next = live.filter((s) => s.status === "active" && s.paid && !s.cancel_at_period_end && s.current_period_end)
    .map((s) => s.current_period_end).sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  return `${live.length} active${next ? ` · next renewal ${fmtDate(next)}` : ""}`;
}

// /user/memberships — Library › Memberships (Kept). The guest's passes in folders. Everything
// routine a member needs is inside: see where they stand, change plan, change how they pay,
// cancel, and change their mind.
export default function MyMemberships() {
  const [subs, setSubs] = useState(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(null); // { id, origin, animate } — the folder that is open
  const pageRef = useRef(null);
  const load = useCallback(() => getMySubscriptions()
    .then(({ data }) => { setSubs(data.subscriptions || []); setError(false); })
    .catch(() => setError(true)), []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);
  const { actions, payNow, dialog } = useMembershipActions(load);

  const folders = useMemo(() => passFolders(subs || []), [subs]);
  const shown = open && folders.find((f) => f.id === open.id && f.subs.length);
  // Its last pass was cancelled: the gallery goes, and so did the folder button that had the focus.
  useEffect(() => {
    if (!open || shown) return;
    setOpen(null);
    pageRef.current.focus({ preventScroll: true });
  }, [open, shown]);

  return (
    <div ref={pageRef} tabIndex={-1} className="flex flex-col gap-6 outline-none">
      <LibraryHead />
      {error && !subs ? <KeptError what="memberships" onRetry={load} />
        : !subs ? <div aria-hidden="true" className="h-40 animate-pulse rounded-[24px] bg-white" />
          : subs.length === 0 ? (
            <GuestEmpty mascot="ankur" title="No memberships yet" sub="Join a host's membership from their page to see it here."
              action={<Link to="/explore" className={btnPrimary}>Browse creators</Link>} />
          ) : (
            <>
              {subs.filter((s) => s.status === "past_due").map((s) => (
                <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 pl-4">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-sm bg-blush text-maroon"><CreditCard className="h-5 w-5" strokeWidth={2} /></span>
                  <p className="mb-0 min-w-0 flex-1 basis-48 text-[14px] text-ink">Your payment to {s.host?.name || "your host"} did not go through.</p>
                  {payNow(s, btnPrimary)}
                </div>
              ))}
              <p className="mb-0 text-[14px] text-muted">{summary(subs)}</p>
              <ul className="pfolders">
                {folders.map((f) => (
                  <PassFolder key={f.id} folder={f} onOpen={(id, origin, byKeyboard) => setOpen({ id, origin, animate: !byKeyboard })} />
                ))}
              </ul>
            </>
          )}
      {shown && <PassGallery key={open.id} folder={shown} origin={open.origin} animate={open.animate} actions={actions} onClose={() => setOpen(null)} />}
      {dialog}
    </div>
  );
}
