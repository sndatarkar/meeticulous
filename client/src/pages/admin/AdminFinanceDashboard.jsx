import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminFinanceSummary } from '../../services/api';
import toast from 'react-hot-toast';
import { PageHeader, Card, Btn, StatRow, HistoryChart, Skeleton, openDetail, useHistory } from '../../components/admin/ui';

// P1 Ledger dashboard — every figure is read from account_balances (running
// double-entry balances) or indexed snapshot sums. No balance is computed client-side;
// CashBreakdown only lays out the server's own sum and says how far Razorpay money goes.

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(Number(n) || 0);

const MAIN = [
  { key: 'gross_collections',           label: 'Gross Collections',       hint: 'All guest and host payments received', icon: 'card',
    info: 'Everything paid through Meeticulous: bookings paid by guests and plans paid by hosts. Most of it belongs to hosts, not to the platform.' },
  { key: 'net_revenue',                 label: 'Net Revenue',             hint: 'Fee + commission + subscription − charges we paid', icon: 'rupee', iconColor: 'green',
    info: 'What the platform earns after the charges it bears itself. GST and host money are not in it.' },
  { key: 'available_business_cash',     label: 'Available Business Cash', hint: 'Bank − host payables − GST liability', icon: 'wallet',
    info: 'What would be left in the bank after paying every host and setting GST aside.' },
  { key: 'outstanding_vendor_payables', label: 'Host Payables',           hint: 'Owed to hosts, pending settlement', icon: 'users',
    info: 'Money collected for hosts that has not been settled to them yet.' },
];

const GROUPS = [
  { title: 'Revenue and tax', icon: 'rupee', cards: [
    { key: 'platform_fee_revenue', label: 'Platform Fee Revenue', hint: 'Booking fee ex-GST (₹8.47 of each ₹10)' },
    { key: 'commission_revenue',   label: 'Commission Revenue',   hint: 'Appointments and goods, ex-GST' },
    { key: 'subscription_revenue', label: 'Subscription Revenue', hint: 'Host plan fees (excl. GST)' },
    { key: 'gst_liability',        label: 'GST Liability',        hint: 'Collected for the government, not revenue' },
  ] },
  { title: 'Bank and Razorpay', icon: 'card', cards: [
    { key: 'bank_balance',                   label: 'Bank',                      hint: 'Per ledger (bank transfers recorded)' },
    { key: 'razorpay_receivable',            label: 'Razorpay Receivable',       hint: 'Collected by Razorpay, not yet in bank' },
    { key: 'razorpay_charges_orders',        label: 'Razorpay Charges (Orders)', hint: 'All appointment gateway fees, whoever paid them' },
    { key: 'razorpay_charges_orders_platform', label: 'Order Charges We Paid', hint: 'Part of net revenue: goods and all-in appointments' },
    { key: 'razorpay_charges_subscriptions', label: 'Razorpay Charges (Subs)',   hint: 'Platform-borne gateway fees' },
  ] },
];

const SERIES = [
  { key: 'collections', label: 'Collections', unit: 'currency' },
  { key: 'revenue', label: 'Platform revenue (ex-GST)', unit: 'currency' },
  { key: 'hostShare', label: 'Host share', unit: 'currency' },
];
// Which daily line belongs to which card. Available cash is a balance with no daily record.
const TREND = { gross_collections: 'collections', net_revenue: 'revenue', outstanding_vendor_payables: 'hostShare' };
const LEDGER = { label: 'Open Ledger', to: '/admin/finance/ledger' };
const JOURNAL = { label: 'Open Journal', to: '/admin/finance/journal' };

// Every line below is a figure the summary call already returned.
const mainPanel = (c, m, history) => {
  const f = (key, label, minus) => ({ label, value: `${minus ? '−' : ''}${inr(m[key])}` });
  const lines = {
    net_revenue: [f('platform_fee_revenue', 'Platform Fee Revenue'), f('commission_revenue', 'Commission Revenue'), f('subscription_revenue', 'Subscription Revenue'),
      f('razorpay_charges_subscriptions', 'Razorpay Charges (Subs)', true)],
    available_business_cash: [f('bank_balance', 'Bank'), f('outstanding_vendor_payables', 'Host Payables', true), f('gst_liability', 'GST Liability', true),
      f('razorpay_receivable', 'Razorpay Receivable, not counted yet')],
    outstanding_vendor_payables: [f('bank_balance', 'Bank'), f('razorpay_receivable', 'Razorpay Receivable')],
  }[c.key] || [];
  const notes = {
    net_revenue: ['Settlement and refund losses are also taken off, so the lines may not add up exactly.'],
    available_business_cash: ['TDS and TCS withheld from hosts are not included in this sum.'],
  }[c.key];
  const line = SERIES.find((s) => s.key === TREND[c.key]);
  return {
    title: c.label, subtitle: 'Finance', icon: c.icon, value: inr(m[c.key]), caption: 'Current ledger position', description: c.info,
    fields: lines, notes,
    trend: line && history.rows?.length ? { rows: history.rows, series: [line] } : undefined,
    actions: [{ ...JOURNAL, variant: 'outline' }, LEDGER],
  };
};

const Row = ({ label, amount, max, strong, tone = 'bg-[var(--rose-500)]' }) => (
  <div>
    <div className="flex items-baseline justify-between gap-3">
      <span className={`text-[13px] ${strong ? 'font-semibold adm-t1' : 'adm-t2'}`}>{label}</span>
      <span className={`text-[13px] tabular-nums whitespace-nowrap adm-t1 ${strong ? 'font-bold' : 'font-medium'}`}>{inr(amount)}</span>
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
    <Card className="h-full space-y-5">
      <div>
        <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">
          {short ? 'Why available cash is negative' : 'How available cash is worked out'}
        </h2>
        <p className="text-[12px] adm-t3">Bank − host payables − GST liability</p>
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

      <div className="space-y-3 border-t adm-border pt-4 text-[13px] leading-relaxed adm-t2">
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
        <p className="text-[12px] adm-t3">TDS and TCS withheld from hosts are not included in this sum.</p>
      </div>
    </Card>
  );
};

const AdminFinanceDashboard = () => {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const history = useHistory('finance');
  const navigate = useNavigate();

  const load = () => {
    setLoading(true);
    adminFinanceSummary()
      .then((r) => setMetrics(r.data.metrics))
      .catch((e) => toast.error(e.response?.data?.message || 'Failed to load financial summary'))
      .finally(() => setLoading(false));
  };
  useEffect(load, []);

  const money = (key) => (metrics ? inr(metrics[key]) : '—');

  return (
    <div className="space-y-5">
      <PageHeader title="Finance" subtitle="Double-entry ledger balances. GST and host money are never platform revenue."
        actions={<>
          <Btn size="sm" variant="outline" icon="payout" onClick={() => navigate('/admin/finance/payouts')}>Payouts</Btn>
          <Btn size="sm" variant="outline" icon="layers" onClick={() => navigate(LEDGER.to)}>Ledger</Btn>
          <Btn size="sm" icon="file" onClick={() => navigate(JOURNAL.to)}>Journal</Btn>
        </>} />

      {!loading && !metrics && (
        <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-md px-4 py-3 text-[13px]">
          Could not load the finance figures.
          <Btn size="sm" variant="outline" onClick={load}>Try again</Btn>
        </div>
      )}

      <section>
        <h2 className="!mb-3 text-base leading-6 font-bold adm-t1">Cash position</h2>
        <StatRow loading={loading} className="!mb-0" cards={MAIN.map((c) => ({
          label: c.label, icon: c.icon, info: c.info, sub: c.hint, value: money(c.key),
          iconColor: c.key === 'available_business_cash' && Number(metrics?.[c.key]) < 0 ? 'red' : c.iconColor,
          onClick: metrics ? () => openDetail(mainPanel(c, metrics, history)) : undefined,
        }))} />
      </section>

      <div className="grid gap-5 xl:grid-cols-12">
        <div className={`min-w-0 ${loading || metrics ? 'xl:col-span-8' : 'xl:col-span-12'}`}>
          <HistoryChart history={history} title="Collections, revenue and host share" subtitle="What came in each day, in ₹" series={SERIES} />
        </div>
        {(loading || metrics) && (
          <div className="min-w-0 xl:col-span-4">
            {loading ? <Skeleton className="h-full min-h-[360px] !rounded-md" /> : <CashBreakdown m={metrics} />}
          </div>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        {GROUPS.map((g) => (
          <section key={g.title}>
            <h2 className="!mb-3 text-base leading-6 font-bold adm-t1">{g.title}</h2>
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              {g.cards.map((c) => (loading ? <Skeleton key={c.key} className="h-[106px] !rounded-md" /> : (
                <button key={c.key} type="button" disabled={!metrics}
                  onClick={() => openDetail({ title: c.label, subtitle: g.title, icon: g.icon, value: money(c.key), description: c.hint, actions: [{ ...JOURNAL, variant: 'outline' }, LEDGER] })}
                  className="adm-card rounded-md p-4 text-left transition-colors adm-focus enabled:hover:bg-[var(--adm-card-hover)]">
                  <span className="block text-[13px] font-medium adm-t2">{c.label}</span>
                  <span className="mt-1 block text-lg font-bold adm-t1 tabular-nums">{money(c.key)}</span>
                  <span className="mt-1 block text-[12px] adm-t3">{c.hint}</span>
                </button>
              )))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default AdminFinanceDashboard;
