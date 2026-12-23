import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { vi, test, expect, beforeEach } from 'vitest';

let leads;
const setStatus = vi.fn();
vi.mock('../../../services/api', () => ({
  crmListLeads: ({ status }) => { const rows = leads.filter((l) => l.status === status); return Promise.resolve({ data: { rows, total: rows.length } }); },
  crmSetStatus: (...a) => setStatus(...a),
  crmListFollowUps: () => Promise.resolve({ data: [] }),
  adminListStaff: () => Promise.resolve({ data: [] }),
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import SalesPipeline from '../sales/SalesPipeline';

const lead = (id, status) => ({ id, name: `Sample ${id}`, status, created_at: '2026-12-01T00:00:00Z' });
const open = async (board, firstLead) => {
  const view = render(
    <MemoryRouter initialEntries={[`/p?board=${board}`]}>
      <Routes><Route path="/p" element={<SalesPipeline />} /><Route path="/admin/sales/leads/:id" element={<p>Lead page</p>} /></Routes>
    </MemoryRouter>);
  await screen.findByText(firstLead);
  return (key) => within(view.container.querySelector(`[data-stage="${key}"]`));
};
const moveBtn = (id) => screen.getByRole('button', { name: new RegExp(`^Move to .*: Sample ${id}$`) });

beforeEach(() => { setStatus.mockReset(); setStatus.mockResolvedValue({ data: {} }); });

test('Move button sends the next stage, also for a Responded lead in Contacted', async () => {
  leads = [lead('A', 'new'), lead('R', 'replied')];
  const stage = await open('presale', 'Sample A');
  fireEvent.click(screen.getByRole('button', { name: 'Move to Qualified: Sample R' }));
  await waitFor(() => expect(setStatus).toHaveBeenCalledWith('R', 'qualified', undefined));
  expect(stage('qualified').getByText('Sample R')).toBeInTheDocument();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Sample R' })));
  expect(screen.queryByText('Lead page')).toBeNull();
});

test('a double click moves one lead one stage, and not the card that slides up', async () => {
  leads = [lead('A', 'new'), lead('B', 'new')];
  const stage = await open('presale', 'Sample A');
  fireEvent.click(moveBtn('A'));
  fireEvent.click(moveBtn('B'));
  fireEvent.click(moveBtn('A'));
  await waitFor(() => expect(moveBtn('A')).toBeEnabled());
  expect(setStatus).toHaveBeenCalledTimes(1);
  expect(stage('new').getByText('Sample B')).toBeInTheDocument();
});

test('a lead cannot move again while its move is still saving', async () => {
  setStatus.mockReturnValue(new Promise(() => {}));
  leads = [lead('A', 'new')];
  await open('presale', 'Sample A');
  fireEvent.click(moveBtn('A'));
  expect(moveBtn('A')).toBeDisabled();
});

test('a first paid stage asks for a reason and sends nothing until confirmed', async () => {
  leads = [lead('D', 'demo')];
  const stage = await open('presale', 'Sample D');
  fireEvent.click(moveBtn('D'));
  const box = await screen.findByLabelText('Reason');
  expect(setStatus).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(stage('demo').getByText('Sample D')).toBeInTheDocument());
  expect(setStatus).not.toHaveBeenCalled();
  expect(box).not.toBeInTheDocument();

  await new Promise((r) => setTimeout(r, 510));   // past the double-click guard
  fireEvent.click(moveBtn('D'));
  fireEvent.change(await screen.findByLabelText('Reason'), { target: { value: 'Paid by bank transfer' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm move' }));
  await waitFor(() => expect(setStatus).toHaveBeenCalledWith('D', 'paid', 'Paid by bank transfer'));
});

test('a failed move puts the lead back', async () => {
  setStatus.mockRejectedValue(new Error('no'));
  leads = [lead('A', 'new')];
  const stage = await open('presale', 'Sample A');
  fireEvent.click(moveBtn('A'));
  await waitFor(() => expect(stage('new').getByText('Sample A')).toBeInTheDocument());
  expect(setStatus).toHaveBeenCalledTimes(1);
});

test('a drop takes the same path', async () => {
  leads = [lead('A', 'new')];
  const stage = await open('presale', 'Sample A');
  fireEvent.dragStart(screen.getByText('Sample A'));
  fireEvent.drop(stage('demo').getByText('Demo'));
  await waitFor(() => expect(setStatus).toHaveBeenCalledWith('A', 'demo', undefined));
});

test('no Move button on the last column or on the Exit board', async () => {
  leads = [lead('P', 'paid'), lead('X', 'not_reachable')];
  await open('presale', 'Sample P');
  expect(screen.queryByRole('button', { name: /^Move to/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Exit' }));
  await screen.findByText('Sample X');
  expect(screen.queryByRole('button', { name: /^Move to/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Relations' }));
  expect(await screen.findByRole('button', { name: 'Move to Onboarded: Sample P' })).toBeInTheDocument();
});

test('the lead name is a link to the lead', async () => {
  leads = [lead('A', 'new')];
  await open('presale', 'Sample A');
  const link = screen.getByRole('link', { name: 'Sample A' });
  expect(link).toHaveAttribute('href', '/admin/sales/leads/A');
  fireEvent.click(link);
  expect(screen.getByText('Lead page')).toBeInTheDocument();
});
