// client/src/pages/admin/Host360List.jsx
// Admin "Host 360°" directory — one searchable, filterable list of every host
// with a quick-action menu and a click-through to the per-host 360 detail page.
// Modelled on AdminProviders.jsx (debounced server search, RowActions overflow
// menu, pagination, react-hot-toast). New api helpers (adminHost360*) are added
// separately in services/api.js.
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminHost360List, adminHost360Managers, adminGetProviderOverview, adminGetStats } from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Btn, Badge, Card, StatRow, SearchBox, Table, Pager, TableSkeleton, openDetail } from '../../components/admin/ui';
import { hostPanel } from '../../components/admin/panels';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/adminNav';
import { normalizePlan, getPlanBorderLabel } from '../../utils/themeUtils';
import MeetDropdown from '../../components/ui/MeetDropdown';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const PAGE_SIZE = 20;

const PlanBadge = ({ plan }) => {
  const canon = normalizePlan(plan);
  const label = getPlanBorderLabel(canon);
  const tone = canon === 'supreme' ? 'warn' : canon === 'professional' || canon === 'creator' ? 'info' : 'neutral';
  return <Badge tone={tone}>{label}</Badge>;
};

// Host avatar — real photo when we have one, initial only as the fallback.
const Avatar = ({ host }) => {
  const [broken, setBroken] = useState(false);
  const src = host.profile_image;
  if (src && !broken) {
    return (
      <img src={src} alt="" loading="lazy" onError={() => setBroken(true)}
        className="w-9 h-9 rounded-full object-cover flex-shrink-0 bg-[var(--adm-hover)]" />
    );
  }
  return (
    <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-[12px] font-bold flex-shrink-0 bg-maroon">
      {(host.name || '?')[0].toUpperCase()}
    </div>
  );
};

// Average guest rating. Colour tracks the number so a bad host is visible while
// scanning: 4.5+ green, 4+ lime, 3+ amber, below 3 red. null = never reviewed,
// which is different from a low score and must not read as one.
const RatingPill = ({ rating, count }) => {
  if (rating == null) return <span className="text-[12px] adm-t3">No reviews</span>;
  const tone = rating >= 4.5 ? 'bg-emerald-50 text-emerald-700'
    : rating >= 4 ? 'bg-lime-50 text-lime-700'
    : rating >= 3 ? 'bg-amber-50 text-amber-700'
    : 'bg-red-50 text-red-600';
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-full ${tone}`}
      title={`${count} review${count === 1 ? '' : 's'}`}>
      <Ic d={IC.star} size={11} />
      {rating.toFixed(1)}
    </span>
  );
};

const Host360List = () => {
  const navigate = useNavigate();
  const [hosts, setHosts]       = useState([]);
  const [failed, setFailed]     = useState(false);
  const [totals, setTotals]     = useState(null);   // null = loading
  const [loading, setLoading]   = useState(true);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [search, setSearch]     = useState('');
  const [debounced, setDebounced] = useState('');
  const [plan, setPlan]         = useState('');
  const [statusF, setStatusF]   = useState('');
  const [amId, setAmId]         = useState('');
  const [managers, setManagers] = useState([]);

  // Debounce search so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  // Account-manager filter options (loaded once).
  useEffect(() => {
    (async () => {
      try {
        const { data } = await adminHost360Managers();
        setManagers(data.managers || []);
      } catch { /* non-fatal — filter just stays empty */ }
    })();
  }, []);

  // Whole-platform totals for the cards. Each may fail on its own and then shows "—".
  useEffect(() => {
    Promise.all([
      adminGetProviderOverview().then(({ data }) => data).catch(() => null),
      adminGetStats().then(({ data }) => data).catch(() => null),
    ]).then(([hostTotals, stats]) => setTotals({ ...hostTotals, services: stats?.services }));
  }, []);

  const fetchHosts = async () => {
    setLoading(true);
    try {
      const { data } = await adminHost360List({
        page,
        pageSize: PAGE_SIZE,
        search: debounced || undefined,
        plan: plan || undefined,
        status: statusF || undefined,
        account_manager_id: amId || undefined,
      });
      setHosts(data.hosts || []);
      setTotal(data.total || 0);
      setFailed(false);
    } catch { setFailed(true); toast.error('Failed to load hosts'); }
    finally { setLoading(false); }
  };

  // Reset to page 1 whenever a filter or the search term changes.
  useEffect(() => { setPage(1); }, [debounced, plan, statusF, amId]);
  useEffect(() => { fetchHosts(); }, [page, debounced, plan, statusF, amId]);

  const openPage = (h) => navigate(`/admin/host360/${h.id}`);

  const t = totals || {};
  const int = (n) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
  const verified = t.totalHosts == null ? null : t.totalHosts - t.unverifiedHosts;
  const cards = [
    { label: 'Total hosts', value: int(t.totalHosts), sub: t.newHosts30 == null ? undefined : `${int(t.newHosts30)} joined in the last 30 days`, icon: 'users', info: 'Every host account, whatever its state.',
      onClick: t.totalHosts == null ? undefined : () => openDetail({ title: 'Total hosts', subtitle: 'Every host account', icon: 'users', value: int(t.totalHosts), caption: 'Hosts',
        share: { title: 'Paid and free', items: [{ label: 'Paid for a plan', value: t.premiumHosts }, { label: 'Free', value: t.freeHosts }] },
        fields: [{ label: 'Joined in the last 30 days', value: int(t.newHosts30) }, { label: 'Suspended', value: int(t.suspendedHosts) }] }) },
    { label: 'Paid for a plan', value: int(t.premiumHosts), sub: 'Gifted plans are not counted', icon: 'star', iconColor: 'amber', info: 'Hosts who have paid for a plan at least once. Plans we gave for free are left out.' },
    { label: 'Total services', value: int(t.services), sub: 'Active and inactive', icon: 'layers', to: '/admin/services', info: 'Every service hosts have made.' },
    { label: 'Verified hosts', value: int(verified), sub: t.unverifiedHosts == null ? undefined : `${int(t.unverifiedHosts)} not verified yet`, icon: 'shieldOk', iconColor: 'green', info: 'Hosts whose identity is checked.' },
  ];
  const filtered = debounced || plan || statusF || amId;

  const columns = [
    { key: 'name', label: 'Business', render: (h) => (
      <div className="flex items-center gap-2.5">
        <Avatar host={h} />
        <div>
          <p className="font-semibold adm-t1">{h.name}</p>
          {h.username && <p className="text-[12px] adm-t3">@{h.username}</p>}
        </div>
      </div>) },
    { key: 'contact', label: 'Contact Details', render: (h) => (
      <>
        <p className="tabular-nums">{h.phone || '—'}</p>
        <p className="text-[12px] adm-t3">{h.email || '—'}</p>
      </>) },
    { key: 'plan', label: 'Plan', render: (h) => <PlanBadge plan={h.plan} /> },
    // Status lives in the filter dropdown, so the column earns its width with the rating instead of repeating it.
    { key: 'rating', label: 'Rating', className: 'whitespace-nowrap', render: (h) => <RatingPill rating={h.rating} count={h.reviews_count} /> },
    { key: 'revenue', label: 'Revenue', className: 'text-right tabular-nums', render: (h) => <span className="font-semibold adm-t1">{inr(h.revenue)}</span> },
    { key: 'manager', label: 'Account Manager', render: (h) => h.account_manager?.name || '—' },
    { key: 'actions', label: 'Actions', className: 'text-right', render: (h) => (
      <Btn size="sm" variant="outline" icon="external" className="whitespace-nowrap" onClick={(e) => { e.stopPropagation(); openPage(h); }}>Open 360°</Btn>) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Host 360°" subtitle="Every host in one place: plan, rating, revenue and account manager." />
      <StatRow className="!mb-0" loading={!totals} cards={cards} />
      {totals && (t.totalHosts == null || t.services == null) && <p role="alert" className="text-[13px] font-medium text-[color:var(--adm-danger)]">Some totals did not load. The list below still works.</p>}

      <div>
        {/* Search and all three dropdowns share one line on a wide screen. */}
        <Card className="mb-4 !p-3 grid grid-cols-1 items-center gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div><SearchBox value={search} onChange={setSearch} placeholder="Search by name, handle or email" /></div>
          <MeetDropdown size="sm" ariaLabel="Plan" value={plan} onChange={setPlan}
            options={[
              { value: '', label: 'All plans' }, { value: 'starter', label: 'Starter' },
              { value: 'creator', label: 'Pro (Partner)' }, { value: 'professional', label: 'Pro (Legacy Studio)' },
              { value: 'supreme', label: 'Supreme' },
            ]} />
          <MeetDropdown size="sm" ariaLabel="Status" value={statusF} onChange={setStatusF}
            options={[
              { value: '', label: 'All statuses' }, { value: 'active', label: 'Active' },
              { value: 'banned', label: 'Banned' }, { value: 'unverified', label: 'Unverified' },
            ]} />
          <MeetDropdown size="sm" ariaLabel="Account manager" value={amId} onChange={setAmId}
            options={[{ value: '', label: 'All account managers' }, ...managers.map(m => ({ value: m.id, label: m.name || m.email }))]} />
        </Card>
        {loading ? <TableSkeleton rows={10} cols={7} /> : failed ? (
          <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
            The hosts did not load. <Btn size="sm" variant="outline" onClick={fetchHosts}>Try again</Btn>
          </p>
        ) : (
          <Table columns={columns} rows={hosts} rowKey={(h) => h.id} onRowClick={(h) => openDetail(hostPanel(h))}
            footer={<Pager page={page} total={total} pageSize={PAGE_SIZE} onPage={setPage} noun="hosts" />}
            empty={<AdminEmptyState icon={IC.users} title={filtered ? 'No hosts match' : 'No hosts yet'} description={filtered ? 'Try another word or filter.' : 'Hosts appear here once they sign up.'} />} />
        )}
      </div>
    </div>
  );
};

export default Host360List;
