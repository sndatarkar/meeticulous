// /admin/search/queries — every typed search, and the ones we had no answer for.
import { useState } from 'react';
import { PageHeader, Badge, Card, FilterBar, SearchBox, Tabs, Table, Pager, usePaged, openDetail, TableSkeleton } from '../../../components/admin/ui';
import { Empty, LoadError, SearchTabs, fmtDate } from './shared';
import { Periods, TYPE_LABEL, percent, queryPanel, useSearchReport } from './report';

const COLUMNS = [
  { key: 'query', label: 'Search', render: (q) => <span className="font-semibold adm-t1">{q.query}</span> },
  { key: 'searches', label: 'Times', className: 'tabular-nums' },
  { key: 'answer', label: 'Last answer', render: (q) => (q.unanswered > 0
    ? <Badge tone="warn" title={`${q.unanswered} of ${q.searches} had no match`}>No match</Badge>
    : `${q.total} ${TYPE_LABEL[q.type].toLowerCase()}${q.total === 1 ? '' : 's'}`) },
  { key: 'clicked', label: 'Led to a click', className: 'tabular-nums', render: (q) => percent(q.clicked, q.searches) },
  { key: 'last_at', label: 'Last searched', className: 'whitespace-nowrap', render: (q) => fmtDate(q.last_at) },
];

export default function SearchQueries() {
  const { days, setDays, report, failed, retry } = useSearchReport();
  const [missing, setMissing] = useState(false);
  const [text, setText] = useState('');
  const all = report?.queries || [];
  const word = text.trim().toLowerCase();
  const { rows, pager } = usePaged(all.filter((q) => (!missing || q.unanswered > 0) && q.query.toLowerCase().includes(word)), 10, `${missing}|${word}`);
  return (
    <div className="space-y-5">
      <PageHeader title="What guests search for" subtitle="A search with no match is a missing word, listing or profession."
        actions={<Periods days={days} onChange={setDays} />} />
      <SearchTabs page="/queries" />
      {failed ? <LoadError onRetry={retry} /> : !report ? <TableSkeleton rows={10} cols={5} />
        : !report.ready ? <Card><Empty title="Tracking is not set up yet">Migration v3.264 has to run on the database first.</Empty></Card> : (
          <div>
            <FilterBar>
              <SearchBox value={text} onChange={setText} placeholder="Find a search" className="w-full sm:w-64" />
              <Tabs label="Answer" className="lg:ml-auto" value={missing} onChange={setMissing} options={[[false, 'All'], [true, 'No match']]} />
            </FilterBar>
            <Table columns={COLUMNS} rows={rows} rowKey={(q) => q.query} onRowClick={(q) => openDetail(queryPanel(q, days))} footer={<Pager {...pager} noun="searches" />}
              empty={word ? <Empty title="No search matches that">Try another word.</Empty>
                : <Empty title={missing ? 'Every search had a match' : 'No typed searches yet'}>Try a longer period.</Empty>} />
          </div>
        )}
    </div>
  );
}
