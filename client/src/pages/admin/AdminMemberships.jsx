// Every host's membership and passes. View only: no edits, no revenue, no member
// names (founder, 2026-12-23).
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminGetMemberships } from '../../services/api';
import { PageHeader, Card, Btn, Badge } from '../../components/admin/ui';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';
import MemberPass from '../../components/membership/MemberPass';
import { passView } from '../../utils/memberPass';

const STATUS = { live: ['ok', 'Live'], draft: ['warn', 'Draft'], archived: ['neutral', 'Archived'] };
const members = (n) => `${n} ${n === 1 ? 'member' : 'members'}`;

function Status({ status }) {
  const [tone, label] = STATUS[status] || ['neutral', status];
  return <Badge tone={tone}>{label}</Badge>;
}

function Program({ program }) {
  const { host, tiers } = program;
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="!mb-0 min-w-0 break-words text-lg adm-t1">{program.name}</h2>
        <Status status={program.status} />
        <span className="text-sm adm-t2">{members(program.members)}</span>
      </div>
      <p className="mb-0 mt-1 text-sm adm-t2">
        {host
          ? <Link to={`/admin/host360/${host.id}`} className="text-maroon hover:underline">{host.name || host.username || 'Host'}</Link>
          : 'Unknown host'}
      </p>
      {tiers.length === 0 ? <p className="mb-0 mt-4 text-sm adm-t2">No tiers yet.</p> : (
        <ul className="m-0 mt-4 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,300px),1fr))] gap-4 p-0">
          {tiers.map((tier) => (
            <li key={tier.id} className="min-w-0">
              <MemberPass view={passView({ tier, program, host })} />
              <p className="mb-0 mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm adm-t2">
                <Status status={tier.status} />
                <span>{tier.max_members > 0 ? `${tier.members} of ${tier.max_members} seats` : members(tier.members)}</span>
                {tier.past_members > 0 && <span>{`${tier.past_members} past`}</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function AdminMemberships() {
  const [programs, setPrograms] = useState(null); // null until loaded
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    setFailed(false);
    adminGetMemberships()
      .then(({ data }) => setPrograms(data?.programs || []))
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load]);

  const q = query.trim().toLowerCase();
  const shown = (programs || []).filter((p) => !q
    || [p.name, p.host?.name, p.host?.username].some((v) => v?.toLowerCase().includes(q)));

  let body;
  if (failed) {
    body = (
      <Card role="alert" className="flex flex-wrap items-center gap-3">
        <p className="mb-0 text-sm adm-t1">Couldn&apos;t load memberships.</p>
        <Btn variant="outline" size="sm" onClick={load}>Try again</Btn>
      </Card>
    );
  } else if (!programs) body = <SkeletonRows rows={4} />;
  else if (!programs.length) body = <Card><p className="mb-0 text-sm adm-t2">No host has set up a membership yet.</p></Card>;
  else {
    body = (
      <>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
          aria-label="Search by host or membership" placeholder="Search by host or membership"
          className="fb-input mb-4 w-full text-sm sm:max-w-sm" />
        {shown.length
          ? <div className="space-y-4">{shown.map((p) => <Program key={p.id} program={p} />)}</div>
          : <p className="text-sm adm-t2">No membership matches that search.</p>}
      </>
    );
  }

  return (
    <>
      <PageHeader title="Memberships" subtitle="Every host's membership and passes. View only." />
      {body}
    </>
  );
}
