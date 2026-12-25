import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { test, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../services/api', () => ({
  crmReports: vi.fn(), adminGetHistory: vi.fn(() => Promise.resolve({ data: { rows: [] } })),
  crmListFollowUps: vi.fn(), crmCompleteFollowUp: vi.fn(() => Promise.resolve({ data: {} })),
  crmGetLead: vi.fn(() => Promise.resolve({ data: { lead: { name: 'Asha Rao', status: 'qualified' } } })),
}));

import * as api from '../../../services/api';
import { DetailHost } from '../../../components/admin/ui';
import SalesReports from '../sales/SalesReports';
import SalesFollowUps from '../sales/SalesFollowUps';

const show = (Page) => render(<MemoryRouter><Page /><DetailHost /></MemoryRouter>);
beforeEach(() => vi.clearAllMocks());

test('reports: a failed load shows dashes and an alert, never 0', async () => {
  api.crmReports.mockRejectedValue(new Error('down'));
  show(SalesReports);
  expect((await screen.findByRole('alert')).textContent).toMatch('Could not load reports');
  expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(4);
  expect(screen.queryByText('₹0')).toBeNull();
});

test('reports: the total card opens a panel that accounts for every lead', async () => {
  api.crmReports.mockResolvedValue({ data: { totals: { total: 10, paying: 1, conversion_rate: 10, revenue_paise: 119900 }, funnel: [{ status: 'new', count: 6, step_rate: null }, { status: 'contacted', count: 3, step_rate: 50 }], by_source: [], has_utm: false } });
  show(SalesReports);
  fireEvent.click(await screen.findByRole('button', { name: 'Total leads: open details' }));
  const panel = screen.getByRole('dialog', { hidden: true });
  expect(within(panel).getAllByText('Other stages').length).toBeGreaterThan(0);   // 10 - 6 - 3
});

test('follow-ups: sorted into overdue and upcoming, and Done does not open the panel', async () => {
  const at = (h) => new Date(Date.now() + h * 3600e3).toISOString();
  api.crmListFollowUps.mockResolvedValue({ data: [{ id: 'a', lead_id: 'L1', title: 'Send price list', due_at: at(-50) }, { id: 'b', lead_id: 'L2', title: 'Book a demo', due_at: at(72) }] });
  show(SalesFollowUps);
  await screen.findByText('Send price list');
  expect(screen.getByText('2d late')).toBeTruthy();
  fireEvent.click(screen.getAllByRole('button', { name: 'Done' })[0]);
  await waitFor(() => expect(api.crmCompleteFollowUp).toHaveBeenCalledWith('a'));
  expect(screen.queryByRole('dialog', { hidden: true })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Upcoming/, pressed: false }));
  expect(screen.queryByText('Send price list')).toBeNull();
  fireEvent.click(screen.getByText('Book a demo'));
  await waitFor(() => expect(api.crmGetLead).toHaveBeenCalledWith('L2'));
  expect((await screen.findAllByText('Asha Rao')).length).toBeGreaterThan(0);
});
