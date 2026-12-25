// The numbers behind /admin/search and /admin/search/queries: one request, shared parts.
import { useCallback, useEffect, useState } from 'react';
import { Tabs } from '../../../components/admin/ui';
import { adminGetSearchReport } from '../../../services/api';

const PERIODS = [7, 30, 90];

export const percent = (part, all) => (all ? `${Math.round((part / all) * 100)}%` : '–');
export const TYPE_LABEL = { services: 'Service', hosts: 'Host', courses: 'Course', products: 'Product' };

export function useSearchReport() {
  const [days, setDays] = useState(30);
  const [report, setReport] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true; // a slow answer for an earlier period must not replace this one
    setFailed(false);
    setReport(null);
    adminGetSearchReport(days).then((r) => { if (current) setReport(r.data); }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [days, attempt]);
  return { days, setDays, report, failed, retry: useCallback(() => setAttempt((n) => n + 1), []) };
}

export const Periods = ({ days, onChange }) => (
  <Tabs label="Period" value={days} onChange={onChange} options={PERIODS.map((n) => [n, `${n} days`])} />
);

export const queryPanel = (q, days) => ({
  title: q.query, subtitle: `Guest search, last ${days} days`, icon: 'search',
  badge: q.unanswered > 0 ? 'No match' : 'Answered', badgeTone: q.unanswered > 0 ? 'warn' : 'ok',
  value: q.searches, caption: q.searches === 1 ? 'Time searched' : 'Times searched',
  fields: [
    { label: 'Led to a click', value: `${q.clicked} (${percent(q.clicked, q.searches)})` },
    { label: 'Had no match', value: q.unanswered, tone: q.unanswered ? 'warn' : 'ok' },
    { label: 'Results last time', value: `${q.total} ${TYPE_LABEL[q.type].toLowerCase()}${q.total === 1 ? '' : 's'}` },
    { label: 'Last searched', value: new Date(q.last_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) },
  ],
  share: { title: 'What guests did next', items: [{ label: 'Opened a card', value: q.clicked }, { label: 'Did not open one', value: q.searches - q.clicked }] },
  notes: q.unanswered > 0 ? ['A search with no match is a missing word, listing or profession.'] : undefined,
  actions: [{ label: 'Try a search', to: '/admin/search/try' }],
});
