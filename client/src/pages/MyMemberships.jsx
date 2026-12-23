import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { getMySubscriptions } from "../services/api";
import { useRegisterRefresh } from "../components/dashboard/ui/refreshContext";
import { KeptError } from "./catalog/KeptKit";
import { GuestEmpty, LibraryHead, btnPrimary } from "./guest/GuestKit";
import { MembershipPill, nextLine, priceOf, useMembershipActions } from "./guest/membershipActions";

// /user/memberships — Library › Memberships (Kept). Everything routine a member needs: see
// where they stand, change plan, change how they pay, cancel, and change their mind.
export default function MyMemberships() {
  const [subs, setSubs] = useState(null);
  const [error, setError] = useState(false);
  const load = useCallback(() => getMySubscriptions()
    .then(({ data }) => { setSubs(data.subscriptions || []); setError(false); })
    .catch(() => setError(true)), []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);
  const { actions, dialog } = useMembershipActions(load);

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
              {subs.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
                  <div className="min-w-0 flex-1 basis-56">
                    {s.host?.username
                      ? <Link to={`/user/memberships/${s.host.username}`} className="block truncate text-[15px] font-semibold text-ink hover:text-maroon hover:no-underline">{s.host?.name || "Host"}</Link>
                      : <span className="block truncate text-[15px] font-semibold text-ink">{s.host?.name || "Host"}</span>}
                    <p className="mb-0 mt-0.5 text-[13px] text-muted">
                      {[s.tier ? `${s.tier.name} · ${priceOf(s)}` : "Membership", nextLine(s)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <MembershipPill s={s} />
                  {actions(s) && <div className="-ml-4 flex w-full flex-wrap gap-x-1 sm:ml-0 sm:w-auto">{actions(s)}</div>}
                </li>
              ))}
            </ul>
          )}
      {dialog}
    </div>
  );
}
