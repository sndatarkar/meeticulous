import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

const base = { window_days: 30, total_resolved: 0, tagged: 0, coverage_rate: 0, product_caused_rate: 0,
  csat: null, csat_responses: 0, by_reason: [], by_category: [] };
let payload;
vi.mock('../services/api', () => ({ adminSupportInsights: () => Promise.resolve({ data: payload }), adminGetHistory: () => Promise.resolve({ data: { rows: [] } }) }));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn() } }));
import SupportInsights from '../pages/admin/SupportInsights';

describe('SupportInsights KPIs', () => {
  it('renders values', async () => {
    payload = { ...base, kpis: { available: true, fhrt: { median_min: 42, p90_min: 90, n: 5 },
      sla_attainment: { pct: 0.8, n: 5 }, backlog: { lt1: 3, d1to3: 2, gt3: 1 }, reopen_rate: { pct: 0.25, n: 4 } } };
    render(<SupportInsights />);
    expect(await screen.findByText('First reply (median)')).toBeTruthy();
    expect(screen.getByText('42m')).toBeTruthy();
    expect(screen.getByText('80%')).toBeTruthy();
    expect(screen.getByText('25%')).toBeTruthy();
    expect(screen.getByText(/<1d 3/)).toBeTruthy();
    expect(screen.queryByText(/needs v3.240/)).toBeNull();
  });
  it('shows dash + needs v3.240 when unavailable', async () => {
    payload = { ...base, kpis: { available: false, fhrt: null, sla_attainment: null, backlog: null, reopen_rate: null } };
    render(<SupportInsights />);
    await screen.findByText('First reply (median)');
    expect(screen.getAllByText(/needs v3.240/)).toHaveLength(4);
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(4);
  });
});
