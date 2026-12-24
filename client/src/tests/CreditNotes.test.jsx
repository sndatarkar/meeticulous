/**
 * Credit notes on the invoice lists and the admin GST pages: named as credit notes,
 * shown as money coming off, and taken into the net GST figures.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../services/api', () => ({
  getMyInvoices: vi.fn(),
  getIntelligenceMoney: vi.fn(() => Promise.resolve({ data: {} })),
  invoiceUrl: vi.fn((id, token) => `/invoices/${id}?t=${token}`),
  adminGstInvoices: vi.fn(),
  adminGstInvoice: vi.fn(),
  adminGstInvoiceDownload: vi.fn(),
  adminGstOverview: vi.fn(),
  adminGstReport: vi.fn(),
  adminGstReportCsv: vi.fn(() => Promise.resolve({ data: new Blob([]) })),
  adminGstReconciliation: vi.fn(),
}));
vi.mock('../components/ui/MeetDropdown', () => ({
  default: ({ value, onChange, options, ariaLabel }) => (
    <select aria-label={ariaLabel} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  ),
}));

import * as api from '../services/api';
import Invoices from '../pages/Invoices';
import GuestInvoices from '../pages/GuestInvoices';
import InvoicesTab from '../pages/money/InvoicesTab';
import AdminGstInvoices from '../pages/admin/AdminGstInvoices';
import AdminGstOverview from '../pages/admin/AdminGstOverview';
import AdminGstReports from '../pages/admin/AdminGstReports';
import AdminGstReconciliation from '../pages/admin/AdminGstReconciliation';

const note = { id: 'n1', invoice_number: 'BAS-CRN/26/00001', source_type: 'commission', credit_note: true, issued_at: '2026-12-24T06:00:00Z', total: 45, access_token: 'tok-n' };
const show = (Page) => render(<MemoryRouter><Page /></MemoryRouter>);

describe.each([['host invoices page', Invoices], ['guest invoices page', GuestInvoices], ['money tab', InvoicesTab]])('%s', (_n, Page) => {
  it('names a credit note and shows it as money coming off', async () => {
    api.getMyInvoices.mockResolvedValue({ data: [note] });
    show(Page);
    await waitFor(() => expect(screen.getByText(/BAS-CRN\/26\/00001/)).toBeInTheDocument());
    expect(screen.getByText(/^Credit note/)).toBeInTheDocument();
    expect(screen.getByText(/^−₹45/)).toBeInTheDocument();
  });
});

it('admin: the detail of a credit note names the invoice it corrects', async () => {
  api.adminGstInvoices.mockResolvedValue({ data: { rows: [note], total: 1 } });
  api.adminGstInvoice.mockResolvedValue({ data: { invoice: { ...note, credit_note_number: note.invoice_number, original_invoice_number: 'BAS-COM/26/00007' }, issues: [] } });
  show(AdminGstInvoices);
  fireEvent.click(await screen.findByText('BAS-CRN/26/00001'));
  expect(await screen.findByText(/BAS-COM\/26\/00007/)).toBeInTheDocument();
});

it('admin overview: credit notes sit between output GST and the net', async () => {
  api.adminGstOverview.mockResolvedValue({ data: { kpis: {}, health: {}, liability: { output: { total: 15.26 }, creditNotes: { total: 6.86 }, netLiability: 8.4 } } });
  show(AdminGstOverview);
  expect((await screen.findByText('Less: Credit notes')).closest('tr').textContent).toContain('−₹6.86');
});

it('admin reports: GSTR-1 lists credit notes to registered buyers', async () => {
  const none = { summary: { count: 0, taxable: 0, totalGst: 0 }, byRate: [] };
  api.adminGstReport.mockResolvedValue({ data: { b2b: none, b2c: none, creditNotes: { summary: { count: 1, taxable: 38.14, totalGst: 6.86 }, byRate: [] } } });
  show(AdminGstReports);
  fireEvent.change(screen.getByLabelText('Report'), { target: { value: 'gstr1' } });
  fireEvent.click(screen.getByText('View'));
  expect(await screen.findByText('Credit notes (registered buyers)')).toBeInTheDocument();
  expect(screen.getByText('₹6.86')).toBeInTheDocument();
});

it('admin reports: the credit note CSV is the credit note report', async () => {
  show(AdminGstReports);
  fireEvent.change(screen.getByLabelText('Report'), { target: { value: 'credit-notes' } });
  fireEvent.click(screen.getByText('Download CSV'));
  await waitFor(() => expect(api.adminGstReportCsv).toHaveBeenCalledWith('credit-notes', expect.anything()));
});

it('admin reconciliation: our side says how much credit notes took off', async () => {
  api.adminGstReconciliation.mockResolvedValue({ data: { ours: { gst: 8.4, invoices: 2, creditNotes: 1, creditNoteGst: 6.86 }, ledger: { found: true, gst: 8.4 }, difference: 0, status: 'matched' } });
  show(AdminGstReconciliation);
  expect(await screen.findByText(/2 invoices, less 1 credit note \(₹6\.86\)/)).toBeInTheDocument();
});
