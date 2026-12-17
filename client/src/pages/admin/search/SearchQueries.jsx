// /admin/search/queries — every typed search, and the ones we had no answer for.
import { useState } from 'react';
import { PageHeader, Btn, Badge, Table, SkeletonRows } from '../../../components/admin/ui';
import { Empty, LoadError, fmtDate } from './shared';
import { Periods, TYPE_LABEL, percent, useSearchReport } from './report';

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
  const rows = (report?.queries || []).filter((q) => !missing || q.unanswered > 0);
  return (
    <div>
      <PageHeader title="What guests search for" subtitle="A search with no match is a missing word, listing or profession."
        actions={<Periods days={days} onChange={setDays} />} />
      {failed ? <LoadError onRetry={retry} /> : !report ? <SkeletonRows rows={6} />
        : !report.ready ? <Empty title="Tracking is not set up yet">Migration v3.264 has to run on the database first.</Empty> : (
          <>
            <div className="flex gap-2 mb-4">
              <Btn size="sm" variant={missing ? 'outline' : 'primary'} aria-pressed={!missing} onClick={() => setMissing(false)}>All</Btn>
              <Btn size="sm" variant={missing ? 'primary' : 'outline'} aria-pressed={missing} onClick={() => setMissing(true)}>No match</Btn>
            </div>
            <Table columns={COLUMNS} rows={rows} rowKey={(q) => q.query}
              empty={<Empty title={missing ? 'Every search had a match' : 'No typed searches yet'}>Try a longer period.</Empty>} />
          </>
        )}
    </div>
  );
}
