import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock } from 'lucide-react';
import { getMyMembershipWith } from '../services/api';
import { useRegisterRefresh } from '../components/dashboard/ui/refreshContext';
import { PageHeading } from '../components/dashboard/ui/v2';
import { KeptCard, KeptError } from './catalog/KeptKit';
import { GuestEmpty, btnPrimary } from './guest/GuestKit';
import { MembershipPill, fmtDate, nextLine, priceOf, useMembershipActions } from './guest/membershipActions';
import { rupees } from '../utils/membershipPricing';
import { subPass } from '../utils/passFolders';
import MemberPass from '../components/membership/MemberPass';
import '../styles/passFolders.css'; // .pass-own: the 12px floor and the mascot fit

// /user/memberships/:username — one membership, for its member: where they stand, what is open
// to them, what is on its way, the latest posts, and every payment.
const Benefits = ({ title, items, icon: Icon, tone }) => (items.length ? (
  <div>
    <p className="mb-3 text-[14px] font-semibold text-ink">{title}</p>
    <ul aria-label={title} className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2">
      {items.map((b) => (
        <li key={`${b.tier}-${b.text}`} className="flex items-start gap-3 text-[14px] leading-relaxed text-ink">
          <Icon size={18} strokeWidth={2} aria-hidden="true" className={`mt-0.5 shrink-0 ${tone}`} />
          <span>{b.text}{b.note && <span className="block text-[13px] text-muted">{b.note}</span>}</span>
        </li>
      ))}
    </ul>
  </div>
) : null);

const Row = ({ label, children }) => (
  <div className="flex items-baseline justify-between gap-4 py-3">
    <dt className="text-[14px] text-muted">{label}</dt>
    <dd className="m-0 text-right text-[14px] font-semibold text-ink">{children}</dd>
  </div>
);

export default function MyMembership() {
  const { username } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null); // 'missing' | 'failed'
  const load = useCallback(() => getMyMembershipWith(username)
    .then(({ data: d }) => { setData(d); setError(null); })
    .catch((e) => setError(e?.response?.status === 404 ? 'missing' : 'failed')), [username]);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);
  const { actions, dialog } = useMembershipActions(load);

  const back = (
    <Link to="/user/memberships" className="inline-flex items-center gap-2 text-[14px] font-semibold text-muted hover:text-maroon hover:no-underline">
      <ArrowLeft size={16} aria-hidden="true" /> Your memberships
    </Link>
  );
  if (error === 'missing') return (
    <div className="flex flex-col gap-6">{back}
      <GuestEmpty mascot="ankur" title="You are not a member here" sub="See what this host offers and join from their page."
        action={<Link to={`/${username}/membership`} className={btnPrimary}>See the membership</Link>} />
    </div>
  );
  if (error && !data) return <div className="flex flex-col gap-6">{back}<KeptError what="this membership" onRetry={load} /></div>;
  if (!data) return (
    <div className="flex flex-col gap-6">{back}
      <div aria-hidden="true" className="h-44 animate-pulse rounded-xl bg-white" />
      <div aria-hidden="true" className="h-64 animate-pulse rounded-xl bg-white" />
    </div>
  );

  const { subscription: s, open, benefits = [], posts = [], receipts = [] } = data;
  const ready = benefits.filter((b) => b.status === 'active');
  const coming = benefits.filter((b) => b.status === 'coming');
  const page = `/${s.host?.username || username}/membership`;
  const pass = subPass(s);

  return (
    <div className="flex flex-col gap-6">
      {back}
      <PageHeading title={s.program?.name || 'Membership'} sub={`With ${s.host?.name || 'your host'}`} />

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <div className="pass-own mx-auto w-full max-w-[420px] lg:mx-0 lg:w-[45%] lg:shrink-0">
          <MemberPass view={pass} />
        </div>
        <div className="min-w-0 lg:flex-1">
          <KeptCard title={s.tier?.name || 'Membership'} action={<MembershipPill s={s} />}>
            <dl className="m-0 divide-y divide-neutral-200">
              <Row label="Price">{priceOf(s)}</Row>
              {nextLine(s) && <Row label="Next">{nextLine(s)}</Row>}
              <Row label="Member since">{fmtDate(s.started_at) || 'Not recorded'}</Row>
              {s.member_no && <Row label="Member no.">{s.member_no}</Row>}
              {pass.passId && <Row label="Pass ID">{pass.passId}</Row>}
              {pass.seat && <Row label="Seat">{pass.seat}</Row>}
            </dl>
            {open
              ? <div className="-ml-4 mt-3 flex flex-wrap gap-x-1">{actions(s)}</div>
              : !s.host?.page_closed && <div className="mt-4"><Link to={page} className={btnPrimary}>Join again</Link></div>}
          </KeptCard>
        </div>
      </div>

      {open && (ready.length > 0 || coming.length > 0) && (
        <KeptCard title="What you have">
          <div className="flex flex-col gap-6">
            <Benefits title="Open to you now" items={ready} icon={Check} tone="text-maroon" />
            <Benefits title="Coming" items={coming} icon={Clock} tone="text-muted" />
          </div>
        </KeptCard>
      )}

      {open && (
        <KeptCard title="Latest members-only posts">
          {posts.length ? (
            <ul className="m-0 list-none divide-y divide-neutral-200 p-0">
              {posts.map((p) => (
                <li key={p.id} className="py-3">
                  <Link to={p.url} className="block text-[15px] font-semibold text-ink hover:text-maroon hover:no-underline">{p.title || p.body || 'Post'}</Link>
                  <p className="mb-0 mt-0.5 text-[13px] text-muted">{fmtDate(p.created_at)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mb-0 text-[14px] text-muted">Nothing yet. We will tell you when {s.host?.name || 'your host'} posts.</p>}
        </KeptCard>
      )}

      {(receipts.length > 0 || s.paid) && (
        <KeptCard title="Payments">
          {receipts.length ? (
            <ul className="m-0 list-none divide-y divide-neutral-200 p-0">
              {receipts.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <Link to={`/user/memberships/receipts/${r.id}`} className="text-[14px] font-semibold text-maroon hover:underline">{r.number}</Link>
                    <p className="mb-0 mt-0.5 text-[13px] text-muted">{[fmtDate(r.paid_at), r.tier_name, r.kind === 'upgrade' && 'upgrade', r.status === 'refunded' && 'refunded'].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className="shrink-0 text-[14px] font-semibold text-ink">{rupees(r.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mb-0 text-[14px] text-muted">Your first receipt appears here once the payment is confirmed.</p>}
        </KeptCard>
      )}
      {dialog}
    </div>
  );
}
