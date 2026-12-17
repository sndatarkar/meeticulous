// The numbers behind /admin/search and /admin/search/queries: one request, shared parts.
import { useCallback, useEffect, useState } from 'react';
import { Btn } from '../../../components/admin/ui';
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

export const Periods = ({ days, onChange }) => PERIODS.map((n) => (
  <Btn key={n} size="sm" variant={days === n ? 'primary' : 'outline'} aria-pressed={days === n} onClick={() => onChange(n)}>{n} days</Btn>
));
