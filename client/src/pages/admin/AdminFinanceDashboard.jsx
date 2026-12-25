import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { adminFinanceSummary } from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Card, StatCard, Skeleton } from '../../components/admin/ui';

// P1 Ledger dashboard — every figure is read from account_balances (running
// double-entry balances) or indexed snapshot sums. No balance is computed client-side;
// CashBreakdown only lays out the server's own sum and says how far Razorpay money goes.

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(Number(n) || 0);

const MAIN = [
  { key: 'gross_collections',           label: 'Gross Collections',       hint: 'All customer + host payments received', icon: 'card' },
  { key: 'net_revenue',                 label: 'Net Revenue',             hint: 'Fee + commission + subscription − charges we paid', icon: 'rupee', iconColor: 'bg-green-500' },
  { key: 'available_business_cash',     label: 'Available Business Cash', hint: 'Bank − host payables − GST liability', icon: 'wallet' },
  { key: 'outstanding_vendor_payables', label: 'Host Payables',           hint: 'Owed to hosts, pending settlement', icon: 'users' },
];

const GROUPS = [
  { title: 'Revenue and tax', cards: [
    { key: 'platform_fee_revenue', label: 'Platform Fee Revenue', hint: 'Booking fee ex-GST (₹8.47 of each ₹10)' },
    { key: 'commission_revenue',   label: 'Commission Revenue',   hint: 'Appointments and goods, ex-GST' },
    { key: 'subscription_revenue', label: 'Subscription Revenue', hint: 'Host plan fees (excl. GST)' },
    { key: 'gst_liability',        label: 'GST Liability',        hint: 'Collected for the government, not revenue' },
  ] },
  { title: 'Bank and Razorpay', cards: [
    { key: 'bank_balance',                   label: 'Bank',                      hint: 'Per ledger (bank transfers recorded)' },
    { key: 'razorpay_receivable',            label: 'Razorpay Receivable',       hint: 'Collected by Razorpay, not yet in bank' },
    { key: 'razorpay_charges_orders',        label: 'Razorpay Charges (Orders)', hint: 'All appointment gateway fees, whoever paid them' },
    { key: 'razorpay_charges_orders_platform', label: 'Order Charges We Paid', hint: 'Part of net revenue: goods and all-in appointments' },
    { key: 'razorpay_charges_subscriptions', label: 'Razorpay Charges (Subs)',   hint: 'Platform-borne gateway fees' },
  ] },
];

const Row = ({ label, amount, max, strong, tone = 'bg-[var(--rose-500)]' }) => (
  <div>
    <div className="flex items-baseline justify-between gap-3">
      <span className={`text-[13px] ${strong ? 'font-semibold adm-t1' : 'adm-t2'}`}>{label}</span>
      <span className={`text-sm tabular-nums whitespace-nowrap adm-t1 ${strong ? 'font-bold' : 'font-medium'}`}>{inr(amount)}</span>
    </div>
    <div className="mt-1.5 h-2 rounded-full bg-[var(--adm-hover)] overflow-hidden" aria-hidden="true">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${max ? (Math.abs(amount) / max) * 100 : 0}%` }} />
    </div>
  </div>
);

// The server's sum, line by line: bank − host payables − GST = available.
const CashBreakdown = ({ m }) => {
  const n = (key) => Number(m[key]) || 0;
  const [bank, payables, gst, available, receivable] =
    ['bank_balance', 'outstanding_vendor_payables', 'gst_liability', 'available_business_cash', 'razorpay_receivable'].map(n);
  const max = Math.max(...[bank, payables, gst, available].map(Math.abs));
  const short = available < 0;
  // What is left once Razorpay's money reaches the bank. Rounded: float dust must not read as a shortfall.
  const after = Math.round((available + receivable) * 100) / 100;

  return (
    <Card className="mt-4 grid gap-6 lg:grid-cols-2">
      <div>
        <h2 className="text-lg leading-6 font-semibold adm-t1">
          {short ? 'Why available cash is negative' : 'How available cash is worked out'}
        </h2>
        <div className="mt-4 space-y-4">
          <Row label="Bank balance in the ledger" amount={bank} max={max} tone="bg-[var(--adm-accent)]" />
          <Row label="Less: owed to hosts" amount={-payables} max={max} />
          <Row label="Less: GST collected" amount={-gst} max={max} />
          <div className="border-t adm-border pt-4">
            <Row label="Available cash" amount={available} max={max} strong
              tone={short ? 'bg-[var(--adm-danger)]' : 'bg-[var(--adm-ok)]'} />
          </div>
        </div>
      </div>

      <div className="space-y-3 text-sm leading-relaxed adm-t2 lg:border-l lg:pl-6 adm-border">
        {short && (
          <p>
            The bank balance is <strong className="adm-t1">{inr(-available)}</strong> less than what is owed to hosts and set aside for GST.
          </p>
        )}
        {receivable > 0 && (
          <p>
            Razorpay has collected <strong className="adm-t1">{inr(receivable)}</strong> that is not in the bank balance yet.
            {short && (after >= 0
              ? ' Once it is, it covers the shortfall.'
              : <> Even with it, you would be <strong className="adm-t1">{inr(-after)}</strong> short.</>)}
          </p>
        )}
        <p>
          Razorpay money is added to the bank balance only when someone records a bank transfer in the{' '}
          <Link to="/admin/finance/journal" className="font-medium text-maroon">Journal</Link>.
        </p>
        <p className="text-[13px] adm-t3">TDS and TCS withheld from hosts are not included in this sum.</p>
      </div>
    </Card>
  );
};

const AdminFinanceDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFinanceSummary()
      .then((r) => setMetrics(r.data.metrics))
      .catch((e) => toast.error(e.response?.data?.message || 'Failed to load financial summary'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Finance" subtitle="Double-entry ledger balances. GST and host money are never platform revenue." />

      {loading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">Loading…</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {MAIN.map((c) => <Skeleton key={c.key} className="h-36" />)}
          </div>
          <Skeleton className="mt-4 h-72" />
        </div>
      ) : !metrics ? (
        <Card className="p-0 py-16 text-center adm-t3">No financial data yet.</Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {MAIN.map(({ key, hint, iconColor, ...c }) => (
              <StatCard key={key} {...c} value={inr(metrics[key])} sub={hint}
                iconColor={key === 'available_business_cash' && Number(metrics[key]) < 0 ? 'bg-red-500' : iconColor} />
            ))}
          </div>

          <CashBreakdown m={metrics} />

          <div className="mt-8 grid gap-x-4 gap-y-8 xl:grid-cols-2">
            {GROUPS.map((g) => (
              <section key={g.title}>
                <h2 className="mb-3 text-lg leading-6 font-semibold adm-t1">{g.title}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {g.cards.map((c) => (
                    <Card key={c.key} className="p-4">
                      <p className="text-[12px] adm-t2 font-medium">{c.label}</p>
                      <p className="text-lg font-bold adm-t1 mt-1 tabular-nums">{inr(metrics[c.key])}</p>
                      <p className="text-[12px] adm-t3 mt-1">{c.hint}</p>
                    </Card>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default AdminFinanceDashboard;
