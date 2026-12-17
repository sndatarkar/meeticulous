// /admin/search — is search working? Searches, answers, clicks, and what gets seen.
import { Link } from 'react-router-dom';
import { PageHeader, Card, StatCard, Table, SkeletonRows } from '../../../components/admin/ui';
import { Empty, LoadError } from './shared';
import { Periods, TYPE_LABEL, percent, useSearchReport } from './report';

const LINK = 'text-[13px] font-semibold text-[var(--fg-brand)] hover:underline';
const heading = 'text-lg font-bold adm-t1';
const day = (s) => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// Searches per day. Days without a search are drawn empty, so gaps stay visible.
function Days({ rows, days }) {
  const byDay = new Map(rows.map((r) => [r.day, r.searches]));
  const all = Array.from({ length: days }, (_, i) => {
    const d = new Date(Date.now() - (days - 1 - i) * 864e5).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    return { d, n: byDay.get(d) || 0 };
  });
  const top = Math.max(1, ...all.map((x) => x.n));
  return (
    <figure className="m-0">
      <div className="flex h-32 items-end gap-[2px]" role="img" aria-label={`Searches per day, at most ${top} in a day`}>
        {all.map(({ d, n }) => (
          <span key={d} title={`${day(d)}: ${n}`} className="flex h-full flex-1 items-end">
            <span className={`block w-full rounded-t-sm ${n ? 'bg-maroon' : 'bg-[var(--adm-hover)]'}`} style={{ height: n ? `${Math.max(4, (n / top) * 100)}%` : '2px' }} />
          </span>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-[12px] adm-t3"><span>{day(all[0].d)}</span><span>Busiest day: {top}</span><span>{day(all.at(-1).d)}</span></figcaption>
    </figure>
  );
}

const QUERY_COLUMNS = [
  { key: 'query', label: 'Search', render: (q) => <span className="font-semibold adm-t1">{q.query}</span> },
  { key: 'searches', label: 'Times', className: 'tabular-nums' },
  { key: 'clicked', label: 'Led to a click', className: 'tabular-nums', render: (q) => percent(q.clicked, q.searches) },
];
const ITEM_COLUMNS = [
  { key: 'name', label: 'Listing', render: (i) => (i.type === 'services'
    ? <Link to={`/admin/search/listings/service/${i.id}`} className="font-semibold adm-t1 hover:underline">{i.name}</Link>
    : <span className="font-semibold adm-t1">{i.name}</span>) },
  { key: 'type', label: 'Type', render: (i) => TYPE_LABEL[i.type] },
  { key: 'seen', label: 'Seen', className: 'tabular-nums' },
  { key: 'clicks', label: 'Clicks', className: 'tabular-nums' },
  { key: 'rate', label: 'Click rate', className: 'tabular-nums', render: (i) => percent(i.clicks, i.seen) },
  { key: 'rank', label: 'Average place', className: 'tabular-nums', render: (i) => Number(i.rank).toFixed(1) },
];

export default function SearchOverview() {
  const { days, setDays, report, failed, retry } = useSearchReport();
  const now = report?.totals;
  const before = report?.before;
  const was = (n) => (before ? `${n} in the ${days} days before` : undefined);

  return (
    <div>
      <PageHeader title="Guest search" subtitle="What guests search for, see and open on the Explore results pages. Your team's own browsing is left out."
        actions={<Periods days={days} onChange={setDays} />} />
      {failed ? <LoadError onRetry={retry} /> : !report ? <SkeletonRows rows={6} />
        : !report.ready ? <Empty title="Tracking is not set up yet">Migration v3.264 has to run on the database first.</Empty>
          : !now ? <Empty title="Nothing recorded yet">Numbers appear here once guests use the Explore results pages.</Empty> : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
                <StatCard compact label="Searches" value={now.searches} sub={was(before?.searches)} />
                <StatCard compact label="Searches with no match" value={percent(now.unanswered, now.searches)} sub={was(percent(before?.unanswered, before?.searches))} />
                <StatCard compact label="Searches that led to a click" value={percent(now.clickedSearches, now.searches)} sub={was(percent(before?.clickedSearches, before?.searches))} />
                <StatCard compact label="Cards seen / opened" value={`${now.impressions} / ${now.clicks}`} sub={was(`${before?.impressions} / ${before?.clicks}`)} />
              </div>
              <Card className="rounded-xl p-5 mb-8"><h2 className={`${heading} mb-4`}>Searches per day</h2><Days rows={report.days} days={days} /></Card>
              <div className="flex items-baseline justify-between mb-3"><h2 className={heading}>Top searches</h2><Link to="/admin/search/queries" className={LINK}>See all searches</Link></div>
              <div className="mb-8"><Table columns={QUERY_COLUMNS} rows={report.queries.slice(0, 8)} rowKey={(q) => q.query} empty={<Empty title="No typed searches">Guests browsed without typing in this period.</Empty>} /></div>
              <h2 className={`${heading} mb-3`}>Most seen listings</h2>
              <Table columns={ITEM_COLUMNS} rows={report.items.slice(0, 20)} rowKey={(i) => `${i.type}:${i.id}`} empty={<Empty title="No cards seen">A card counts once at least half of it was on screen for a second.</Empty>} />
            </>
          )}
    </div>
  );
}
