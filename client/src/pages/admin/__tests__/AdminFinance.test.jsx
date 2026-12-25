import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { adminFinanceSummary } from '../../../services/api';
import AdminFinanceDashboard from '../AdminFinanceDashboard';
import AdminLedger from '../AdminLedger';

vi.mock('../../../services/api', () => ({
  adminFinanceSummary: vi.fn(() => Promise.resolve({ data: { metrics: {
    gross_collections: 1011.8, net_revenue: 60, available_business_cash: -928.2,
    outstanding_vendor_payables: 917.4, gst_liability: 10.8,
    platform_fee_revenue: 10, commission_revenue: 50, subscription_revenue: 0,
    razorpay_charges_orders: 23.6, razorpay_charges_subscriptions: 0,
    razorpay_receivable: 988.2, bank_balance: 0,
  } } })),
  adminFinanceAccounts: vi.fn(() => Promise.resolve({ data: { accounts: [
    { id: 'a1', code: '1000', name: 'Bank', type: 'ASSET', active: true, account_balances: { balance: 5000 } },
  ] } })),
  adminFinanceLedger: vi.fn(() => Promise.resolve({ data: { entries: [], total: 0, page: 1, limit: 25 } })),
}));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

const renderDash = () => render(<MemoryRouter><AdminFinanceDashboard /></MemoryRouter>);
const cash = (m) => adminFinanceSummary.mockResolvedValueOnce({ data: { metrics: m } });

describe('AdminFinanceDashboard', () => {
  it('renders metric cards with en-IN currency', async () => {
    renderDash();
    await waitFor(() => expect(screen.getByText('Host Payables')).toBeTruthy());
    // en-IN INR formatting: ₹917.40 (no trailing thousands separator below 1000)
    expect(screen.getByText('₹917.40')).toBeTruthy();
    expect(screen.getByText('GST Liability')).toBeTruthy();
  });

  it('explains negative cash and says Razorpay money covers it', async () => {
    renderDash();
    expect(await screen.findByText('Why available cash is negative')).toBeTruthy();
    expect(screen.getByText('-₹917.40')).toBeTruthy(); // owed to hosts, as a deduction
    expect(screen.getByText('₹928.20')).toBeTruthy();  // the shortfall
    expect(screen.getByText(/it covers the shortfall/)).toBeTruthy();
    expect(screen.getByText(/TDS and TCS withheld from hosts are not included/)).toBeTruthy();
  });

  it('says how much is still short when Razorpay money is not enough', async () => {
    cash({ bank_balance: 0, outstanding_vendor_payables: 900, gst_liability: 100, available_business_cash: -1000, razorpay_receivable: 400 });
    renderDash();
    expect(await screen.findByText('₹600.00')).toBeTruthy();
    expect(screen.queryByText(/it covers the shortfall/)).toBeNull();
  });

  it('does not claim a shortfall when cash is positive', async () => {
    cash({ bank_balance: 2000, outstanding_vendor_payables: 900, gst_liability: 100, available_business_cash: 1000, razorpay_receivable: 0 });
    renderDash();
    expect(await screen.findByText('How available cash is worked out')).toBeTruthy();
    expect(screen.queryByText(/less than what is owed/)).toBeNull();
    expect(screen.queryByText(/Razorpay has collected/)).toBeNull();
  });

  it('says so when the summary fails, and shows a dash instead of zero', async () => {
    adminFinanceSummary.mockRejectedValueOnce(new Error('down'));
    renderDash();
    expect(await screen.findByText('Could not load the finance figures.')).toBeTruthy();
    expect(screen.getAllByText('—').length).toBe(12); // 4 main cards + 8 small ones
    expect(screen.queryByText('₹0.00')).toBeNull();
  });
});

describe('AdminLedger', () => {
  it('renders the account dropdown and selected balance', async () => {
    render(<AdminLedger />);
    // The <option> label is split across text nodes by the em-dash, so match loosely.
    await waitFor(() => expect(screen.getByText(/Bank/)).toBeTruthy());
    expect(screen.getByText('₹5,000.00')).toBeTruthy();
  });
});
