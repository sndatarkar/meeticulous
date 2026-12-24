import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { test, expect, vi, beforeEach } from 'vitest';

vi.mock('../services/api', () => Object.fromEntries([
  'crmGetDesk', 'crmGetLead', 'crmSetStatus', 'crmSetDnc', 'crmComeBack', 'crmLogCall', 'crmSendEmail',
  'crmAddLeadNote', 'crmListTemplates', 'crmJobStatus', 'crmRunJob',
].map((k) => [k, vi.fn()])));
vi.mock('../pages/admin/sales/LeadDrawer', () => ({ default: ({ leadId }) => (leadId ? <div role="dialog">{`details ${leadId}`}</div> : null) }));
vi.mock('../pages/admin/sales/LeadPanel', () => ({ ActionModal: ({ onDone }) => (
  <div><button onClick={() => onDone({ status: 'sent' })}>wa sent</button><button onClick={() => onDone({ status: 'skipped' })}>wa skipped</button></div>
) }));
vi.mock('../components/admin/ui/ConfirmDialog', () => ({ confirmDialog: vi.fn(() => Promise.resolve(true)) }));

import * as api from '../services/api';
import SalesDesk from '../pages/admin/sales/SalesDesk';

const none = { count: 0, leads: [] };
const q = (...leads) => ({ count: leads.length, leads });
const lead = (id, name, over = {}) => ({ id, name, status: 'new', has_email: true, has_phone: false, reasons: [], ...over });
const host = (id, name, step) => lead(id, name, { next_action: step, reasons: ['Live — no booking yet'] });
const desk = (over = {}) => ({ data: { needs_attention: none, replies: none, followups: none, high_intent: none, activation: none, sending_on: true, ...over } });
const DUE = { data: { due_at: '2026-12-29T04:30:00Z' } };
const two = () => { const a = host('A', 'Asha Rao', 'Help add a paid service'); const b = host('B', 'Dr. Bina Das', 'Ask them to share their booking link'); return desk({ activation: q(a, b), needs_attention: q(a, b) }); };
const titles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const btn = (name) => screen.getByRole('button', { name });
const show = async (d) => { api.crmGetDesk.mockResolvedValue(d); render(<SalesDesk />); await screen.findAllByRole('heading', { level: 3 }); };

beforeEach(() => {
  vi.resetAllMocks();
  for (const k of Object.keys(api)) api[k].mockResolvedValue({ data: {} });
  api.crmJobStatus.mockResolvedValue({ data: [] });
  api.crmComeBack.mockResolvedValue(DUE);
});

test('each lead shows once, in its group, with one suggested step', async () => {
  const r = lead('R', 'Ravi Iyer', { reasons: ['Replied — question'], last_reply_intent: 'question' });
  const angry = lead('X', 'Xena Roy', { reasons: ['Replied — angry'], last_reply_intent: 'angry' });
  const t = lead('T', 'Tara Sen', { has_phone: true, reasons: ['Follow-up due: Send the price list'] });
  const h = host('A', 'Asha Rao', 'Help add a paid service');
  const c = lead('C', 'Chirag Shah', { has_phone: true, reasons: ['High value — no touch 7d'] });
  await show(desk({ replies: q(r, angry), followups: q(t), activation: q(h), needs_attention: q(t, r, angry, h, c) }));
  expect(titles()).toEqual(['Reply to Ravi', 'Stop all messages to Xena?', 'Send the price list', 'Talk to Chirag', 'Help Asha add a paid service']);
  expect(screen.getByText(/5 to do/)).toBeTruthy();
  expect(btn(/^Call: Tara Sen/)).toBeTruthy();
  expect(btn(/^Stop messages: Xena/)).toBeTruthy();
});

test('sending an email takes the lead off the list until the 3rd working day', async () => {
  await show(two());
  fireEvent.click(btn(/^Write email: Asha/));
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Hello' } });
  fireEvent.change(screen.getByLabelText('Email to Asha'), { target: { value: 'Line 1\n<b>2</b>' } });
  api.crmSendEmail.mockResolvedValue({ data: { status: 'sent' } });
  api.crmGetDesk.mockResolvedValue(desk({ activation: q(two().data.activation.leads[1]) }));
  fireEvent.click(btn('Send email to Asha'));
  await waitFor(() => expect(api.crmComeBack).toHaveBeenCalledWith('A', { workingDays: 3, title: 'Check in with Asha' }));
  expect(api.crmSendEmail).toHaveBeenCalledWith('A', { subject: 'Hello', html: '<p>Line 1<br>&lt;b&gt;2&lt;/b&gt;</p>', text: 'Line 1\n<b>2</b>' });
  await waitFor(() => expect(titles()).toEqual(['Ask Bina to share their booking link']));
  await waitFor(() => expect(document.activeElement.id).toBe('desk-do-B'));
});

test('an email the server blocks keeps the lead and the text, and sets no follow-up', async () => {
  await show(two());
  fireEvent.click(btn(/^Write email: Asha/));
  fireEvent.click(btn('Send email to Asha'));
  expect((await screen.findByRole('alert')).textContent).toMatch('Add a subject');
  expect(api.crmSendEmail).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Hello' } });
  fireEvent.change(screen.getByLabelText('Email to Asha'), { target: { value: 'My words' } });
  api.crmSendEmail.mockResolvedValue({ data: { status: 'skipped', error: 'email_unsubscribed' } });
  fireEvent.click(btn('Send email to Asha'));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch('They unsubscribed'));
  expect(screen.getByLabelText('Email to Asha').value).toBe('My words');
  expect(api.crmComeBack).not.toHaveBeenCalled();
});

test('with sending off, it shows the address and lets you mark it yourself', async () => {
  api.crmGetLead.mockResolvedValue({ data: { lead: { email: 'asha@example.test' } } });
  await show({ data: { ...two().data, sending_on: false } });
  expect(screen.queryByText('asha@example.test')).toBeNull();
  fireEvent.click(btn(/^Write email: Asha/));
  await screen.findByText('asha@example.test');
  expect(screen.queryByLabelText('Subject')).toBeNull();
  fireEvent.click(btn('I’ve emailed Asha'));
  await waitFor(() => expect(api.crmComeBack).toHaveBeenCalledWith('A', expect.objectContaining({ workingDays: 3 })));
  expect(api.crmAddLeadNote).toHaveBeenCalledWith('A', 'Emailed from outside the CRM.');
  expect(api.crmSendEmail).not.toHaveBeenCalled();
});

test('a call is logged with its outcome and note', async () => {
  await show(desk({ high_intent: q(lead('C', 'Chirag Shah', { has_phone: true })) }));
  fireEvent.click(btn(/^Call: Chirag/));
  fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: ' Busy ' } });
  fireEvent.click(btn('No answer'));
  await waitFor(() => expect(api.crmComeBack).toHaveBeenCalledWith('C', { workingDays: 3, title: 'Check in with Chirag' }));
  expect(api.crmLogCall).toHaveBeenCalledWith('C', { outcome: 'No answer', body: 'Busy' });
});

test('snooze takes a working day or a date, and a failure keeps the lead', async () => {
  await show(two());
  const open = () => { fireEvent.click(btn(/^More: Asha/)); fireEvent.click(btn('Snooze')); };
  open();
  api.crmComeBack.mockRejectedValueOnce(new Error('down'));
  fireEvent.click(btn('Next working day'));
  await waitFor(() => expect(btn('Next working day').disabled).toBe(false));
  expect(titles()).toHaveLength(2);
  fireEvent.change(screen.getByLabelText('Or pick a date'), { target: { value: '2027-02-01' } });
  fireEvent.submit(screen.getByLabelText('Or pick a date').closest('form'));
  await waitFor(() => expect(api.crmComeBack).toHaveBeenLastCalledWith('A', { dueAt: '2027-02-01T10:00:00+05:30', title: 'Follow up with Asha', remind: true }));
});

test('Won asks for a reason and sends it', async () => {
  await show(two());
  fireEvent.click(btn(/^More: Asha/));
  fireEvent.click(btn('Mark as won'));
  fireEvent.change(await screen.findByLabelText('Reason'), { target: { value: 'Paid by bank transfer' } });
  fireEvent.click(btn('Confirm move'));
  await waitFor(() => expect(api.crmSetStatus).toHaveBeenCalledWith('A', 'paid', 'Paid by bank transfer'));
  await waitFor(() => expect(screen.queryByLabelText('Reason')).toBeNull());
});

test('stopping messages needs the second press', async () => {
  await show(two());
  fireEvent.click(btn(/^More: Asha/));
  fireEvent.click(btn('Stop messages'));
  expect(api.crmSetDnc).not.toHaveBeenCalled();
  fireEvent.click(btn('Stop all messages'));
  await waitFor(() => expect(api.crmSetDnc).toHaveBeenCalledWith('A', true));
});

test('a wrong suggestion is saved as a note and the lead stays', async () => {
  await show(two());
  fireEvent.click(btn(/^More: Asha/));
  fireEvent.click(btn('This suggestion is wrong'));
  fireEvent.click(btn('Call instead'));
  await screen.findByText('Noted: call instead');
  expect(api.crmAddLeadNote).toHaveBeenCalledWith('A', 'Desk suggestion marked wrong: "Help Asha add a paid service". Better: Call instead.');
  expect(api.crmComeBack).not.toHaveBeenCalled();
});

test('WhatsApp only counts as contacted when it was really sent', async () => {
  await show(desk({ high_intent: q(lead('C', 'Chirag Shah', { has_phone: true })) }));
  const go = async (r) => { fireEvent.click(btn(/^More: Chirag/)); fireEvent.click(btn('Send WhatsApp')); fireEvent.click(await screen.findByText(r)); };
  await go('wa skipped');
  expect(api.crmComeBack).not.toHaveBeenCalled();
  fireEvent.click(btn(/^More: Chirag/));   // still open: close it first
  await go('wa sent');
  await waitFor(() => expect(api.crmComeBack).toHaveBeenCalledTimes(1));
});

test('a long group is short until asked', async () => {
  await show(desk({ activation: q(...Array.from({ length: 9 }, (_, i) => host(`H${i}`, `Host${i}`, 'Help add a paid service'))) }));
  expect(titles()).toHaveLength(5);
  fireEvent.click(btn('Show 4 more'));
  expect(titles()).toHaveLength(9);
});

test('a failed refresh keeps the list; a failed first load offers Retry; an empty desk says so', async () => {
  api.crmGetDesk.mockRejectedValueOnce(new Error('down'));
  render(<SalesDesk />);
  await screen.findByText("Couldn't load the desk");
  api.crmGetDesk.mockResolvedValueOnce(two());
  fireEvent.click(btn('Retry'));
  await screen.findByText('Help Asha add a paid service');
  api.crmGetDesk.mockRejectedValueOnce(new Error('down'));
  fireEvent.click(btn(/^More: Asha/));
  fireEvent.click(btn('I’ve already contacted them'));
  await screen.findByText(/Couldn't refresh the desk/);
  expect(titles()).toHaveLength(2);
  api.crmGetDesk.mockResolvedValueOnce(desk());
  fireEvent.click(btn('Retry'));
  await screen.findByText('That is everyone for today');
  expect(within(document.body).queryByRole('heading', { level: 3 })).toBeNull();
});
