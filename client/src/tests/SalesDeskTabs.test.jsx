import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { test, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/api', () => ({
  crmGetDesk: vi.fn(),
  crmJobStatus: vi.fn(() => Promise.resolve({ data: [] })),
  crmRunJob: vi.fn(),
  crmSetStatus: vi.fn(() => Promise.resolve({ data: {} })),
  crmCreateFollowUp: vi.fn(() => Promise.resolve({ data: {} })),
}));
const panel = vi.hoisted(() => ({ mounts: 0, loads: 0 }));
vi.mock('../pages/admin/sales/LeadPanel', async () => {
  const { useEffect } = await import('react');
  return {
    default: ({ leadId, onChanged }) => {
      useEffect(() => { panel.mounts += 1; }, []);
      useEffect(() => { panel.loads += 1; }, [leadId]);
      return <div data-testid="panel">{`lead ${leadId}`}<button onClick={onChanged}>panel change</button></div>;
    },
  };
});

import SalesDesk from '../pages/admin/sales/SalesDesk';
import { crmGetDesk, crmSetStatus } from '../services/api';

const lead = (id, name, status = 'replied') => ({ id, name, status, score: 50, intent: 'medium', reasons: ['Replied — question'] });
const none = { count: 0, leads: [] };
const desk = (over = {}) => ({ data: {
  needs_attention: none, followups: none, activation: none,
  replies: { count: 30, leads: [lead('R1', 'Reply One'), lead('R2', 'Reply Two')] },
  high_intent: { count: 1, leads: [lead('H1', 'High One')] }, ...over,
} });
const setWide = (matches) => { window.matchMedia = vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() })); };
const tab = (name) => screen.getByRole('tab', { name });

beforeEach(() => {
  vi.clearAllMocks();
  panel.mounts = 0; panel.loads = 0;
  setWide(true);
  crmGetDesk.mockResolvedValue(desk());
});

test('starts on the first queue with leads, shows counts, and tabs switch the list', async () => {
  render(<SalesDesk />);
  await screen.findByText('Reply One');
  expect(tab(/Replies\s*30/).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByText('+28 more')).toBeTruthy();
  expect(screen.queryByText('High One')).toBeNull();

  fireEvent.click(tab(/High Intent\s*1/));
  expect(screen.getByText('High One')).toBeTruthy();
  expect(screen.queryByText('Reply One')).toBeNull();

  fireEvent.keyDown(tab(/High Intent/), { key: 'ArrowRight' });
  expect(document.activeElement).toBe(tab(/Activation\s*0/));
  expect(screen.getByText(/Nothing here/)).toBeTruthy();
});

test('wide: a lead opens beside the list and survives a refresh that drops it', async () => {
  render(<SalesDesk />);
  fireEvent.click(await screen.findByText('Reply One'));
  expect(within(screen.getByRole('region', { name: 'Lead details' })).getByText(/lead R1/)).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();

  crmGetDesk.mockResolvedValue(desk({ replies: none }));
  fireEvent.click(screen.getByText('panel change'));
  await screen.findByText(/Nothing here/);
  expect(tab(/Replies/).getAttribute('aria-selected')).toBe('true');
  expect(screen.getByTestId('panel').textContent).toMatch('lead R1');
  expect(panel.mounts).toBe(1);
});

test('narrow: a lead opens in the drawer only', async () => {
  setWide(false);
  render(<SalesDesk />);
  fireEvent.click(await screen.findByText('Reply One'));
  expect(within(screen.getByRole('dialog')).getByText(/lead R1/)).toBeTruthy();
  expect(screen.getAllByTestId('panel')).toHaveLength(1);
});

// The server rejects these moves without a reason (lifecycleRules.manualTransition).
test('Won asks for a reason and sends it, then refetches the open lead without remounting it', async () => {
  render(<SalesDesk />);
  fireEvent.click(await screen.findByText('Reply One'));
  fireEvent.click(screen.getAllByText('Won')[0]);
  const dialog = await screen.findByRole('textbox');
  expect(crmSetStatus).not.toHaveBeenCalled();
  expect(screen.getByText('Confirm move').disabled).toBe(true);

  fireEvent.change(dialog, { target: { value: 'Paid by bank transfer' } });
  fireEvent.click(screen.getByText('Confirm move'));
  await waitFor(() => expect(crmSetStatus).toHaveBeenCalledWith('R1', 'paid', 'Paid by bank transfer'));
  await waitFor(() => expect(panel.loads).toBe(2));
  expect(panel.mounts).toBe(1);
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('Lost and a backward To nurture ask too, and Cancel moves nothing', async () => {
  render(<SalesDesk />);
  await screen.findByText('Reply One');
  for (const label of ['Lost', 'To nurture']) {
    fireEvent.click(screen.getAllByText(label)[0]);
    await screen.findByRole('textbox');
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.queryByRole('textbox')).toBeNull();
  }
  expect(crmSetStatus).not.toHaveBeenCalled();
});

test('a forward move to nurture goes straight through', async () => {
  crmGetDesk.mockResolvedValue(desk({ replies: { count: 1, leads: [lead('N1', 'New One', 'new')] } }));
  render(<SalesDesk />);
  await screen.findByText('New One');
  fireEvent.click(screen.getByText('To nurture'));
  await waitFor(() => expect(crmSetStatus).toHaveBeenCalledWith('N1', 'contacted', undefined));
  expect(screen.queryByRole('textbox')).toBeNull();
});

test('a failed move keeps the reason so it can be sent again', async () => {
  crmSetStatus.mockRejectedValueOnce(new Error('down'));
  render(<SalesDesk />);
  await screen.findByText('Reply One');
  fireEvent.click(screen.getAllByText('Lost')[0]);
  fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Chose another tool' } });
  fireEvent.click(screen.getByText('Confirm move'));
  await waitFor(() => expect(screen.getByText('Confirm move').disabled).toBe(false));
  expect(crmSetStatus).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('textbox').value).toBe('Chose another tool');
});

test('a failed refresh keeps the list and offers Retry', async () => {
  render(<SalesDesk />);
  fireEvent.click(await screen.findByText('Reply One'));
  crmGetDesk.mockRejectedValueOnce(new Error('down'));
  fireEvent.click(screen.getByText('panel change'));
  expect(await screen.findByText(/Couldn't refresh the desk/)).toBeTruthy();
  expect(screen.getByText('Reply Two')).toBeTruthy();
  fireEvent.click(screen.getByText('Retry'));
  await waitFor(() => expect(screen.queryByText(/Couldn't refresh/)).toBeNull());
});
