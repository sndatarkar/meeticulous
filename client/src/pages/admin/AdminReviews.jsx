import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { adminGetReviews, adminModerateReview, adminDeleteReview } from '../../services/api';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import ReviewDrawer, { Stars } from '../../components/admin/ReviewDrawer';
import { PageHeader, Badge, StatRow, Table, TableSkeleton, Tabs, FilterBar, SearchBox, Pager, openDetail } from '../../components/admin/ui';
import { IC } from '../../components/admin/icons';
import { LoadError } from './pageBits';


const STATUS_TABS = [['', 'All'], ['flagged', 'Flagged'], ['visible', 'Visible'], ['hidden', 'Hidden']];
const STATUS_TONE = { visible: 'ok', flagged: 'warn', hidden: 'neutral' };
const DIR_LABEL = { guest_to_host: 'Guest → Host', host_to_guest: 'Host → Guest' };

const fmt = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const count = (params) => adminGetReviews({ ...params, page: 1 }).then(({ data }) => data.total || 0);

// The average needs a count per star, so it is worked out only when the panel is opened.
export const averageRating = (perStar) => {
  const all = perStar.reduce((a, s) => a + s.value, 0);
  return all ? (perStar.reduce((a, s) => a + s.stars * s.value, 0) / all).toFixed(1) : '—';
};
const loadRatings = async () => {
  const items = await Promise.all([5, 4, 3, 2, 1].map(async (n) => ({ stars: n, label: `${n} star${n > 1 ? 's' : ''}`, value: await count({ rating: n }) })));
  return { value: averageRating(items), caption: 'average rating out of 5', share: { title: 'Reviews by rating', items } };
};

const cardsFor = (t, showOnly) => {
  const all = t && t.visible + t.flagged + t.hidden;
  const share = t && { title: 'All reviews', items: [{ label: 'Visible', value: t.visible }, { label: 'Flagged', value: t.flagged }, { label: 'Hidden', value: t.hidden }] };
  const card = (c, detail) => ({
    ...c, value: t ? c.value : '—',
    onClick: t ? () => openDetail({ title: c.label, subtitle: 'Reviews on the platform', icon: c.icon, value: c.value, caption: c.sub, description: c.info, ...detail }) : undefined,
  });
  const show = (status, label) => ({ share, actions: [{ label, onClick: () => showOnly(status) }] });
  return [
    card({ label: 'All Reviews', value: all, sub: 'open for the average rating', icon: 'star', info: 'Every review from guests and hosts, hidden ones included.' }, { load: loadRatings }),
    card({ label: 'Visible', value: t?.visible, sub: 'live on host pages', icon: 'eye', iconColor: 'green', info: 'Reviews anyone can read on host and service pages.' }, show('visible', 'Show visible reviews')),
    card({ label: 'Flagged', value: t?.flagged, sub: 'still public, please check', icon: 'flag', iconColor: t?.flagged ? 'amber' : undefined, info: 'Reviews marked for a second look. They stay public until someone hides them.' }, show('flagged', 'Show flagged reviews')),
    card({ label: 'Hidden', value: t?.hidden, sub: 'not shown to anyone', icon: 'ban', iconColor: 'neutral', info: 'Reviews our team took off the public pages.' }, show('hidden', 'Show hidden reviews')),
  ];
};

const COLUMNS = [
  { key: 'reviewer', label: 'Reviewer', render: (r) => (
    <div className="min-w-[180px] max-w-[260px]">
      <p className="truncate font-semibold adm-t1">{r.reviewer?.name || '—'}</p>
      <p className="truncate text-[12px] adm-t3">{r.reviewer?.username && `@${r.reviewer.username} · `}{DIR_LABEL[r.direction] || r.direction}: {r.subject?.name || '—'}</p>
    </div>
  ) },
  { key: 'rating', label: 'Rating', render: (r) => <Stars n={r.rating} /> },
  { key: 'comment', label: 'Comment', render: (r) => (
    <div className="min-w-[200px] max-w-md">
      <p className="truncate">{r.comment || <span className="adm-t3">No comment</span>}</p>
      {r.admin_note && <p className="truncate text-[12px] text-[color:var(--adm-warn)]">Note: {r.admin_note}</p>}
    </div>
  ) },
  { key: 'status', label: 'Status', render: (r) => <Badge tone={STATUS_TONE[r.status] || 'neutral'}><span className="capitalize">{r.status}</span></Badge> },
  { key: 'created_at', label: 'Date', className: 'whitespace-nowrap', render: (r) => fmt(r.created_at) },
];

const AdminReviews = () => {
  const [searchParams] = useSearchParams();
  const [status, setStatus] = useState(
    STATUS_TABS.some(([k]) => k === searchParams.get('status')) ? searchParams.get('status') : ''
  );
  const [direction, setDirection] = useState('');
  const [rating, setRating] = useState('');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [totals, setTotals] = useState(undefined); // undefined = loading, null = did not load
  const [busyId, setBusyId] = useState(null);
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const params = { page };
      if (status) params.status = status;
      if (direction) params.direction = direction;
      if (rating) params.rating = rating;
      if (search.trim()) params.search = search.trim();
      const { data } = await adminGetReviews(params);
      setRows(data.reviews || []);
      setTotal(data.total || 0);
      setPageSize(data.pageSize || 25);
    } catch { toast.error('Failed to load reviews'); setFailed(true); }
    finally { setLoading(false); }
  }, [status, direction, rating, search, page]);

  useEffect(() => { load(); }, [load]);
  // Reset to first page whenever a filter changes.
  useEffect(() => { setPage(1); }, [status, direction, rating, search]);

  // Counts for the cards, over every review and not only this page.
  const loadTotals = useCallback(() => {
    Promise.all(['visible', 'flagged', 'hidden'].map((s) => count({ status: s })))
      .then(([visible, flagged, hidden]) => setTotals({ visible, flagged, hidden })).catch(() => setTotals(null));
  }, []);
  useEffect(() => { loadTotals(); }, [loadTotals]);

  const applyModerate = async (r, patch) => {
    setBusyId(r.id);
    try {
      const { data } = await adminModerateReview(r.id, patch);
      toast.success('Saved');
      setSelected(prev => prev && prev.id === r.id ? { ...prev, ...data } : prev);
      loadTotals();
      await load();
    } catch (e) { toast.error(e?.response?.data?.message || 'Action failed'); }
    finally { setBusyId(null); }
  };

  const applyDelete = async (r) => {
    setBusyId(r.id);
    try { await adminDeleteReview(r.id); toast.success('Deleted'); setSelected(null); loadTotals(); await load(); }
    catch (e) { toast.error(e?.response?.data?.message || 'Action failed'); }
    finally { setBusyId(null); }
  };

  const filtered = status || direction || rating || search.trim();

  return (
    <div className="space-y-5">
      <PageHeader title="Reviews Moderation" subtitle="Reviews from guests and hosts. Open one to flag, hide or delete it."
        actions={<Tabs label="Status" options={STATUS_TABS} value={status} onChange={setStatus} />} />

      {totals === null && <LoadError onRetry={() => { setTotals(undefined); loadTotals(); }}>The totals did not load. The list below still works.</LoadError>}
      <StatRow cards={cardsFor(totals, setStatus)} loading={totals === undefined} />

      <FilterBar>
        <SearchBox value={search} onChange={setSearch} placeholder="Search comment" className="w-full sm:w-72" />
        <MeetDropdown size="sm" ariaLabel="Direction" placeholder="All directions" value={direction} onChange={setDirection}
          options={[{ value: '', label: 'All directions' }, { value: 'guest_to_host', label: 'Guest → Host' }, { value: 'host_to_guest', label: 'Host → Guest' }]} />
        <MeetDropdown size="sm" ariaLabel="Rating" placeholder="Any rating" value={rating} onChange={setRating}
          options={[{ value: '', label: 'Any rating' }, ...[5, 4, 3, 2, 1].map(n => ({ value: String(n), label: `${n} star${n > 1 ? 's' : ''}` }))]} />
      </FilterBar>

      {loading ? <TableSkeleton rows={8} cols={5} />
        : failed ? <LoadError onRetry={load}>Could not load the reviews.</LoadError>
          : rows.length === 0 ? (
            <AdminEmptyState icon={IC.star} title={filtered ? 'No reviews found' : 'No reviews yet'}
              description={filtered ? 'No reviews match the current filters.' : 'Flag, hide, or remove reviews from here as they come in.'} />
          ) : (
            <Table columns={COLUMNS} rows={rows} rowKey={(r) => r.id} onRowClick={setSelected}
              footer={<Pager page={page} total={total} pageSize={pageSize} onPage={setPage} noun="reviews" />} />
          )}

      {selected && (
        <ReviewDrawer
          review={selected}
          busy={busyId === selected.id}
          onClose={() => setSelected(null)}
          onModerate={applyModerate}
          onDelete={applyDelete}
        />
      )}
    </div>
  );
};

export default AdminReviews;
