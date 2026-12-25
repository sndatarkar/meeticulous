import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../../../services/api', () => ({ adminGetSearchReport: vi.fn(), adminGetHistory: vi.fn(async () => ({ data: { rows: [] } })), adminHideFromSearch: vi.fn(), adminCreateSearchPin: vi.fn() }));
import { adminGetSearchReport } from '../../../services/api';
import SearchOverview from '../search/SearchOverview';
import SearchQueries from '../search/SearchQueries';

const totals = { views: 40, searches: 20, unanswered: 5, clickedSearches: 8, impressions: 120, clicks: 12 };
const REPORT = {
  period: 30, ready: true, totals, before: { ...totals, searches: 10 }, days: [{ day: '2026-12-16', searches: 20, clicks: 12 }],
  queries: [
    { query: 'resume', searches: 12, clicked: 6, unanswered: 0, total: 1, type: 'services', last_at: '2026-12-16T10:00:00Z' },
    { query: 'doctor', searches: 5, clicked: 0, unanswered: 5, total: 0, type: 'services', last_at: '2026-12-15T10:00:00Z' },
  ],
  items: [{ type: 'services', id: 'a', name: 'Resume review', seen: 50, clicks: 5, rank: '1.4' }],
};
const show = (el) => render(<MemoryRouter>{el}</MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); adminGetSearchReport.mockResolvedValue({ data: REPORT }); });

test('overview turns counts into shares and compares with the period before', async () => {
  show(<SearchOverview />);
  expect(await screen.findByText('25%')).toBeInTheDocument(); // 5 of 20 with no match
  expect(screen.getByText('40%')).toBeInTheDocument(); // 8 of 20 led to a click
  expect(screen.getByText('10 in the 30 days before')).toBeInTheDocument();
  expect(screen.getByText('Resume review')).toBeInTheDocument();
  expect(screen.getByText('10%')).toBeInTheDocument(); // 5 clicks of 50 seen
});

test('changing the period asks again', async () => {
  show(<SearchOverview />);
  await screen.findByText('Resume review');
  fireEvent.click(screen.getByRole('button', { name: '7 days' }));
  await waitFor(() => expect(adminGetSearchReport).toHaveBeenLastCalledWith(7));
});

test('queries can be narrowed to the ones without a match', async () => {
  show(<SearchQueries />);
  expect(await screen.findByText('resume')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'No match' }));
  expect(screen.queryByText('resume')).toBeNull();
  expect(screen.getByText('doctor')).toBeInTheDocument();
});

test('says what is missing before the migration, and when nothing is recorded', async () => {
  adminGetSearchReport.mockResolvedValueOnce({ data: { period: 30, ready: false } });
  const first = show(<SearchOverview />);
  expect(await screen.findByText('Tracking is not set up yet')).toBeInTheDocument();
  first.unmount();
  adminGetSearchReport.mockResolvedValueOnce({ data: { ...REPORT, totals: null, before: null, days: [], queries: [], items: [] } });
  show(<SearchOverview />);
  expect(await screen.findByText('Nothing recorded yet')).toBeInTheDocument();
});
