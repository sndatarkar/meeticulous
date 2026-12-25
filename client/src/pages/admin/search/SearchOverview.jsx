// /admin/search — is search working? Searches, answers, clicks, and what gets seen.
import { Link } from 'react-router-dom';
import { PageHeader, Card, StatRow, HistoryChart, Table, Pager, usePaged, openDetail, ChartSkeleton, TableSkeleton } from '../../../components/admin/ui';
import { Empty, H2, LoadError, SearchTabs } from './shared';
import { Periods, TYPE_LABEL, percent, queryPanel, useSearchReport } from './report';

const LINK = 'text-[13px] font-semibold text-maroon hover:underline';
const day = (s) => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const SERIES = [
  { key: 'searches', label: 'Searches' },
  { key: 'found', label: 'With a match' },
  { key: 'empty', label: 'With no match' },
];

const QUERY_COLUMNS = [
  { key: 'query', label: 'Search', render: (q) => <span className="font-semibold adm-t1">{q.query}</span> },
  { key: 'searches', label: 'Times', className: 'tabular-nums' },
  { key: 'clicked', label: 'Led to a click', className: 'tabular-nums', render: (q) => percent(q.clicked, q.searches) },
];
const ITEM_COLUMNS = [
  { key: 'name', label: 'Listing', render: (i) => (i.type === 'services'
    ? <Link to={`/admin/search/listings/service/${i.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold adm-t1 hover:underline">{i.name}</Link>
    : <span className="font-semibold adm-t1">{i.name}</span>) },
  { key: 'type', label: 'Type', render: (i) => TYPE_LABEL[i.type] },
  { key: 'seen', label: 'Seen', className: 'tabular-nums' },
  { key: 'clicks', label: 'Clicks', className: 'tabular-nums' },
  { key: 'rate', label: 'Click rate', className: 'tabular-nums', render: (i) => percent(i.clicks, i.seen) },
  { key: 'rank', label: 'Average place', className: 'tabular-nums', render: (i) => Number(i.rank).toFixed(1) },
];

const itemPanel = (i, days) => ({
  title: i.name, subtitle: `${TYPE_LABEL[i.type]}, last ${days} days`, icon: 'layers', value: i.seen, caption: 'Times seen',
  fields: [
    { label: 'Clicks', value: i.clicks }, { label: 'Click rate', value: percent(i.clicks, i.seen) },
    { label: 'Average place', value: Number(i.rank).toFixed(1) },
  ],
  actions: i.type === 'services' ? [{ label: 'See why it ranks there', to: `/admin/search/listings/service/${i.id}` }] : [],
});

export default function SearchOverview() {
  const { days, setDays, report, failed, retry } = useSearchReport();
  const now = report?.totals;
  const before = report?.before;
  const was = (n) => (before ? `${n} in the ${days} days before` : undefined);
  const busiest = (report?.days || []).reduce((top, d) => (d.searches > (top?.searches || 0) ? d : top), null);
  const panel = (title, icon, value, caption, fields, share) => () => openDetail({ title, subtitle: `Last ${days} days`, icon, value, caption, fields, share });
  // A failed or first load still draws the four cards, as skeletons.
  const t = now || {};
  const cards = [
    { label: 'Searches', value: t.searches, sub: was(before?.searches), icon: 'search', info: 'Searches where a guest typed something. Opening page 2 is the same search.',
      onClick: panel('Searches', 'search', t.searches, 'Typed by guests',
        [...(before ? [{ label: `The ${days} days before`, value: before.searches }] : []),
          ...(busiest ? [{ label: 'Busiest day', value: `${day(busiest.day)} (${busiest.searches})` }] : []),
          { label: 'Results pages opened', value: t.views }],
        { title: 'Match or no match', items: [{ label: 'With a match', value: t.searches - t.unanswered }, { label: 'With no match', value: t.unanswered }] }) },
    { label: 'Searches with no match', value: percent(t.unanswered, t.searches), sub: was(percent(before?.unanswered, before?.searches)), icon: 'alert', iconColor: 'amber', info: 'No listing matched the words the guest typed.',
      onClick: panel('Searches with no match', 'alert', percent(t.unanswered, t.searches), `${t.unanswered} of ${t.searches} searches`, null,
        { title: 'Match or no match', items: [{ label: 'With a match', value: t.searches - t.unanswered }, { label: 'With no match', value: t.unanswered }] }) },
    { label: 'Searches that led to a click', value: percent(t.clickedSearches, t.searches), sub: was(percent(before?.clickedSearches, before?.searches)), icon: 'checkCircle', iconColor: 'green', info: 'The guest opened at least one card from the results.',
      onClick: panel('Searches that led to a click', 'checkCircle', percent(t.clickedSearches, t.searches), `${t.clickedSearches} of ${t.searches} searches`, null,
        { title: 'Click or no click', items: [{ label: 'Led to a click', value: t.clickedSearches }, { label: 'No click', value: t.searches - t.clickedSearches }] }) },
    { label: 'Cards seen / opened', value: `${t.impressions} / ${t.clicks}`, sub: was(`${before?.impressions} / ${before?.clicks}`), icon: 'eye', info: 'A card counts as seen once at least half of it was on screen for a second.',
      onClick: panel('Cards seen and opened', 'eye', `${t.impressions} / ${t.clicks}`, 'Seen / opened',
        [{ label: 'Open rate', value: percent(t.clicks, t.impressions) }, ...(before ? [{ label: `Open rate, ${days} days before`, value: percent(before.clicks, before.impressions) }] : [])]) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Guest search" subtitle="What guests search for, see and open on the Explore results pages. Your team's own browsing is left out."
        actions={<Periods days={days} onChange={setDays} />} />
      <SearchTabs />
      {failed ? <LoadError onRetry={retry} /> : !report ? (
        <>
          <StatRow className="!mb-0" loading cards={cards} />
          <Card><ChartSkeleton /></Card>
          <TableSkeleton rows={8} cols={3} />
        </>
      ) : !report.ready ? <Card><Empty title="Tracking is not set up yet">Migration v3.264 has to run on the database first.</Empty></Card>
        : !now ? <Card><Empty title="Nothing recorded yet">Numbers appear here once guests use the Explore results pages.</Empty></Card> : (
          <>
            <StatRow className="!mb-0" cards={cards} />
            <HistoryChart area="search" title="Searches per day" subtitle="Typed searches, and whether we had a match" series={SERIES} parts={['found', 'empty']} />
            <section>
              <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className={H2}>Top searches</h2><Link to="/admin/search/queries" className={LINK}>See all searches</Link></div>
              <Table columns={QUERY_COLUMNS} rows={report.queries.slice(0, 8)} rowKey={(q) => q.query} onRowClick={(q) => openDetail(queryPanel(q, days))} empty={<Empty title="No typed searches">Guests browsed without typing in this period.</Empty>} />
            </section>
            <MostSeen items={report.items} days={days} />
          </>
        )}
    </div>
  );
}

function MostSeen({ items, days }) {
  const { rows, pager } = usePaged(items);
  return (
    <section>
      <h2 className={`${H2} pb-3`}>Most seen listings</h2>
      <Table columns={ITEM_COLUMNS} rows={rows} rowKey={(i) => `${i.type}:${i.id}`} onRowClick={(i) => openDetail(itemPanel(i, days))} footer={<Pager {...pager} noun="listings" />}
        empty={<Empty title="No cards seen">A card counts once at least half of it was on screen for a second.</Empty>} />
    </section>
  );
}
