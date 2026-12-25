// client/src/components/admin/ui/HistoryChart.jsx
// AnalyticsChart fed by GET /admin/history/:area (real daily records, read only).
// useHistory(area) gives the same rows to a page, for a detail panel's `trend`.
import { useCallback, useEffect, useState } from 'react';
import { adminGetHistory } from '../../../services/api';
import AnalyticsChart from './AnalyticsChart';

export const useHistory = (area) => {
  const [state, setState] = useState({ rows: null, loading: true, error: false });
  const load = useCallback(() => {
    let live = true;
    setState({ rows: null, loading: true, error: false });
    Promise.resolve().then(() => adminGetHistory(area))
      .then(({ data }) => { if (live) setState({ rows: data?.rows || [], loading: false, error: false }); })
      .catch(() => { if (live) setState({ rows: null, loading: false, error: true }); });
    return () => { live = false; };
  }, [area]);
  useEffect(() => load(), [load]);
  return { ...state, reload: load };
};

// Pass `history` when the page already called useHistory, so it is fetched once.
const Chart = ({ history, ...rest }) => (
  <AnalyticsChart rows={history.rows} loading={history.loading} error={history.error} onRetry={history.reload} {...rest} />
);
const Fetching = ({ area, ...rest }) => <Chart history={useHistory(area)} {...rest} />;
const HistoryChart = ({ area, history, ...rest }) => (history ? <Chart history={history} {...rest} /> : <Fetching area={area} {...rest} />);
export default HistoryChart;
