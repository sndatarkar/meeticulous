// client/src/pages/admin/Guest360List.jsx
// Admin "Guest 360°" directory — every person who has BOOKED, resolved from
// bookings by CRM customer key (phone-last-10, else email). The demand-side
// mirror of Host360List. Read-only: a row opens the side panel, its button the full page.
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminGuest360List, adminGuest360Get } from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Btn, Badge, StatRow, FilterBar, SearchBox, Tabs, Table, Pager, TableSkeleton, openDetail } from '../../components/admin/ui';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { IC } from '../../components/admin/icons';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const PAGE_SIZE = 20;
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fmtPhone = (p) => (p ? `+91 ${p.slice(0, 5)} ${p.slice(5)}` : null);

const Avatar = ({ name }) => (
  <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-[12px] font-bold flex-shrink-0 bg-maroon">
    {(name || '?')[0].toUpperCase()}
  </div>
);

const pageOf = (g) => `/admin/guest360/${encodeURIComponent(g.key)}`;
const guestPanel = (g) => {
  const known = [
    { label: 'Phone', value: fmtPhone(g.phone) || '—' }, { label: 'Email', value: g.email || '—' },
    { label: 'Bookings', value: g.bookings }, { label: 'Cancelled', value: g.cancelled, tone: g.cancelled ? 'warn' : undefined },
    { label: 'No-shows', value: g.no_show, tone: g.no_show ? 'danger' : undefined }, { label: 'Last booking', value: fmtDate(g.last_booking_at) },
  ];
  return {
    title: g.name || 'Guest', subtitle: g.email || fmtPhone(g.phone), icon: 'user', badge: g.has_account ? 'Registered' : 'Guest', badgeTone: g.has_account ? 'ok' : 'neutral',
    value: inr(g.spent), caption: 'Spent so far', fields: known,
    actions: [{ label: 'Open Guest 360', to: pageOf(g) }],
    load: async () => {
      const { data } = await adminGuest360Get(g.key);
      return { fields: [...known,
        { label: 'Completed', value: data.guest?.completed ?? '—' }, { label: 'Refunded', value: data.guest?.refunded ?? '—' },
        { label: 'Hosts booked with', value: data.hosts_booked?.length ?? '—' }, { label: 'Reviews written', value: data.reviews?.length ?? '—' },
        { label: 'Support threads', value: data.support?.length ?? '—' }] };
    },
  };
};

const Guest360List = () => {
  const navigate = useNavigate();
  const [guests, setGuests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [account, setAccount] = useState('all'); // filters the loaded page only
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { setPage(1); }, [debounced]);

  useEffect(() => {
    let live = true;
    (async () => {
      setLoading(true);
      try {
        const { data } = await adminGuest360List({ page, pageSize: PAGE_SIZE, search: debounced || undefined });
        if (!live) return;
        setGuests(data.guests || []);
        setTotal(data.total || 0);
        setFailed(false);
      } catch { if (live) { setFailed(true); toast.error('Failed to load guests'); } }
      finally { if (live) setLoading(false); }
    })();
    return () => { live = false; };
  }, [page, debounced, reload]);

  // Only the total covers every guest. The other cards count the page that is loaded, and say so.
  const n = guests.length;
  const where = total > n ? `the ${n} guests on this page` : `all ${n} guests`;
  const registered = guests.filter((g) => g.has_account).length;
  const repeat = guests.filter((g) => g.bookings > 1).length;
  const spent = guests.reduce((sum, g) => sum + (Number(g.spent) || 0), 0);
  const num = (v) => (failed ? '—' : v);
  const pct = (v) => (n ? `${Math.round((v / n) * 100)}%` : '—');
  const cards = [
    { label: debounced ? 'Guests found' : 'Total guests', value: num(total.toLocaleString('en-IN')), sub: debounced ? 'Matching your search' : 'People who have booked', icon: 'users', info: 'Everyone who has made a booking, with or without an account.' },
    { label: 'Registered', value: num(pct(registered)), sub: failed ? undefined : `${registered} of ${where}`, icon: 'userCheck', iconColor: 'green', info: 'Guests who have an account. The others booked without one.',
      onClick: failed || !n ? undefined : () => openDetail({ title: 'Registered', subtitle: `Counted from ${where}`, icon: 'userCheck', value: pct(registered), caption: 'Have an account',
        share: { title: 'Account or no account', items: [{ label: 'Registered', value: registered }, { label: 'Guest', value: n - registered }] } }) },
    { label: 'Spent', value: num(inr(spent)), sub: failed ? undefined : `By ${where}`, icon: 'wallet', iconColor: 'amber', info: 'What these guests have paid for bookings, added together.' },
    { label: 'Repeat guests', value: num(repeat), sub: failed ? undefined : `Of ${where}`, icon: 'refresh', info: 'Guests with two or more bookings.',
      onClick: failed || !n ? undefined : () => openDetail({ title: 'Repeat guests', subtitle: `Counted from ${where}`, icon: 'refresh', value: repeat, caption: 'Two or more bookings',
        share: { title: 'Once or more', items: [{ label: 'Two or more bookings', value: repeat }, { label: 'One booking', value: n - repeat }] } }) },
  ];
  const shown = guests.filter((g) => account === 'all' || !!g.has_account === (account === 'registered'));

  const columns = [
    { key: 'name', label: 'Guest', render: (g) => <div className="flex items-center gap-2.5"><Avatar name={g.name} /><p className="font-semibold adm-t1">{g.name}</p></div> },
    { key: 'contact', label: 'Contact', render: (g) => (
      <>
        <p className="whitespace-nowrap tabular-nums">{fmtPhone(g.phone) || '—'}</p>
        <p className="text-[12px] adm-t3">{g.email || '—'}</p>
      </>) },
    { key: 'bookings', label: 'Bookings', className: 'whitespace-nowrap tabular-nums', render: (g) => <>{g.bookings}{(g.cancelled + g.no_show) > 0 && <span className="text-[12px] adm-t3"> · {g.cancelled + g.no_show} lost</span>}</> },
    { key: 'spent', label: 'Spent', className: 'text-right tabular-nums', render: (g) => <span className="font-semibold adm-t1">{inr(g.spent)}</span> },
    { key: 'last', label: 'Last booking', className: 'whitespace-nowrap', render: (g) => fmtDate(g.last_booking_at) },
    { key: 'account', label: 'Account', render: (g) => <Badge tone={g.has_account ? 'ok' : 'neutral'}>{g.has_account ? 'Registered' : 'Guest'}</Badge> },
    { key: 'actions', label: 'Actions', className: 'text-right', render: (g) => (
      <Btn size="sm" variant="outline" icon="external" className="whitespace-nowrap" onClick={(e) => { e.stopPropagation(); navigate(pageOf(g)); }}>Open 360°</Btn>) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Guest 360°" subtitle={loading || failed ? 'Everyone who has booked.' : `${total.toLocaleString('en-IN')} guest${total !== 1 ? 's' : ''} who have booked`} />
      <StatRow className="!mb-0" loading={loading} cards={cards} />

      <div>
        <FilterBar>
          <SearchBox value={search} onChange={setSearch} placeholder="Search by name, phone, or email…" className="w-full sm:w-80" />
          <Tabs label="Account" className="sm:ml-auto" value={account} onChange={setAccount} options={[['all', 'All'], ['registered', 'Registered'], ['guest', 'Guest']]} />
        </FilterBar>
        {account !== 'all' && total > PAGE_SIZE && <p className="mb-3 text-[12px] adm-t3">This filter looks at one page of {PAGE_SIZE} at a time.</p>}
        {loading ? <TableSkeleton rows={10} cols={7} /> : failed ? (
          <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
            The guests did not load. <Btn size="sm" variant="outline" onClick={() => setReload((x) => x + 1)}>Try again</Btn>
          </p>
        ) : (
          <Table columns={columns} rows={shown} rowKey={(g) => g.key} onRowClick={(g) => openDetail(guestPanel(g))}
            footer={<Pager page={page} total={total} pageSize={PAGE_SIZE} onPage={setPage} noun="guests" />}
            empty={<AdminEmptyState icon={IC.users} title={debounced || n ? 'No guests match' : 'No guests yet'} description={debounced || n ? 'Try another word, tab or page.' : 'People appear here after their first booking.'} />} />
        )}
      </div>
    </div>
  );
};

export default Guest360List;
