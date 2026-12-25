import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminGetMembers, adminPatchMember } from '../../../services/communityApi';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import { Badge, Btn, Card, FilterBar, Pager, SearchBox, SkeletonRows, usePaged } from '../../../components/admin/ui';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import { IC } from '../../../components/admin/icons';
import { FIELD, LoadError } from '../pageBits';
import { askNote, banUntil, canModerate, errMsg } from './shared';

const isBanned = (m) => m.banned_until && Date.parse(m.banned_until) > Date.now();

function Row({ m, can, save }) {
  const [days, setDays] = useState('7');
  const ban = () => {
    const n = days === 'permanent' ? days : Math.min(365, Math.max(1, parseInt(days, 10) || 1));
    const note = askNote(`Ban ${m.display_name} ${n === 'permanent' ? 'permanently' : `for ${n} day(s)`}?`);
    if (note === null) return;
    save(m, { banned_until: banUntil(n), ban_reason: note || 'Community guidelines' });
  };
  return (
    <Card className="!p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-bold adm-t1">{m.display_name}</span>
        <Badge>{m.role}</Badge>
        {m.early_access && <Badge tone="ok">Early access on</Badge>}
        {isBanned(m) && <Badge tone="danger">Banned until {m.banned_until.startsWith('9999') ? 'forever' : new Date(m.banned_until).toLocaleDateString('en-IN')}</Badge>}
        <span className="text-[12px] adm-t3 ml-auto">{m.post_count} posts · {m.comment_count} comments</span>
      </div>
      {can && (
        <div className="flex flex-wrap items-center gap-3 mt-2 text-[13px] adm-t2">
          <label className="inline-flex items-center gap-1.5 font-semibold">
            <input type="checkbox" className="h-4 !min-h-0 !w-4" checked={m.early_access} onChange={(e) => save(m, { early_access: e.target.checked })} />
            Early access
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="checkbox" className="h-4 !min-h-0 !w-4" checked={m.links_allowed} onChange={(e) => save(m, { links_allowed: e.target.checked })} />
            Links allowed
          </label>
          <label className="inline-flex items-center gap-1.5">Badge
            <MeetDropdown ariaLabel="Badge" size="sm" value={m.badge || 'none'}
              onChange={(v) => save(m, { badge: v === 'none' ? null : v })}
              options={['none', 'official', 'staff', 'ai'].map((b) => ({ value: b, label: b }))} />
          </label>
          <span className="inline-flex items-center gap-1 ml-auto">
            {isBanned(m) ? (
              <Btn size="sm" variant="outline" onClick={() => save(m, { banned_until: null, ban_reason: null })}>Unban</Btn>
            ) : (
              <>
                <MeetDropdown ariaLabel="Ban length" size="sm" value={days === 'permanent' ? 'permanent' : 'days'}
                  onChange={(v) => setDays(v === 'permanent' ? 'permanent' : '7')}
                  options={[{ value: 'days', label: 'Days' }, { value: 'permanent', label: 'Permanent' }]} />
                {days !== 'permanent' && <input type="number" min="1" max="365" aria-label="Ban days" value={days} onChange={(e) => setDays(e.target.value)} className={`${FIELD} !w-16`} />}
                <Btn size="sm" variant="danger" onClick={ban}>Ban</Btn>
              </>
            )}
          </span>
        </div>
      )}
    </Card>
  );
}

export default function MembersTab() {
  const [q, setQ] = useState('');
  const [members, setMembers] = useState(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => adminGetMembers(q.trim())
    .then((d) => { setFailed(false); setMembers(d.members || []); }).catch((e) => { setMembers([]); setFailed(true); toast.error(errMsg(e)); }), [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const save = async (m, patch) => {
    try { await adminPatchMember(m.user_id, patch); toast.success('Saved'); await load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const can = canModerate();
  const { rows, pager } = usePaged(members || [], 10, q);
  return (
    <div>
      <FilterBar><SearchBox aria-label="Search members" value={q} onChange={setQ} placeholder="Search by name or username" className="w-full sm:w-80" /></FilterBar>
      {!members ? <SkeletonRows rows={5} /> : failed ? <LoadError onRetry={() => { setMembers(null); load(); }}>Could not load the members.</LoadError> : !members.length ? (
        <AdminEmptyState icon={IC.users} title="No members found" description="Search for the person you want to seed or moderate." />
      ) : (
        <div className="space-y-3">
          {rows.map((m) => <Row key={m.user_id} m={m} can={can} save={save} />)}
          <div className="adm-card overflow-hidden rounded-md [&>div]:border-t-0"><Pager {...pager} noun="members" /></div>
        </div>
      )}
    </div>
  );
}
