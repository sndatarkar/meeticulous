import { STARTER_COMMISSION_PCT, STARTER_COMMISSION_RATE } from '../../../data/plans';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownToLine, Building2, CalendarDays, ChevronLeft, ChevronRight, Clock, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../../../components/dashboard/ui';
import { Drawer, Panel, StatusPill, SubPageHeader, fmtDayFull, inr } from '../labUi';
import { AreaChart } from '../intelUi';
import { DEFAULT_THEME_COLOR } from '../../../utils/themeUtils';
import { SUBPAGES } from '../nav';
import mock from '../mockData';
import './money.mobile.css';

const compact = (value) => inr(value, { compact: true });
const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
const valueOf = (rows) => sum(rows, 'bookings') ? Math.round(sum(rows, 'revenue') / sum(rows, 'bookings')) : 0;
const deltaOf = (current, previous) => previous ? Math.round((current / previous - 1) * 100) : null;
const exportNotice = () => toast('Download files are unavailable in this prototype.');

function Earnings({ periods, windowFor }) {
  const [period, setPeriod] = useState('all');
  const { cur, cmpCur, cmpPrev, label } = windowFor(period);
  const fees = mock.bookings.filter(({ scheduled_at }) => {
    const date = new Date(scheduled_at);
    const now = new Date();
    const monthsAgo = (now.getFullYear() - date.getFullYear()) * 12 + now.getMonth() - date.getMonth();
    return monthsAgo >= 0 && monthsAgo < cur.length;
  });
  const stats = [
    ['Earned', compact(sum(cur, 'revenue')), deltaOf(sum(cmpCur, 'revenue'), sum(cmpPrev, 'revenue'))],
    ['Bookings paid', sum(cur, 'bookings'), deltaOf(sum(cmpCur, 'bookings'), sum(cmpPrev, 'bookings'))],
    ['Average booking', inr(valueOf(cur)), deltaOf(valueOf(cmpCur), valueOf(cmpPrev))],
    ['Platform fees paid', compact(sum(fees, 'platform_fee')), null, mock.COMMISSION_RATE ? `Starter plan · ${mock.COMMISSION_RATE * 100}% commission` : 'Pro plan · 0% commission'],
  ];
  const ranked = [...mock.services, ...mock.products, ...mock.courses]
    .filter((item) => item.revenue_30d > 0).sort((a, b) => b.revenue_30d - a.revenue_30d);
  const commission = Math.round(mock.YEAR_REVENUE * STARTER_COMMISSION_RATE);
  const savings = commission - mock.PRO_YEARLY;
  return (
    <div className="flex flex-col gap-4">
      <header className="earnings-header">
        <div><h1 className="font-display text-3xl font-extrabold text-maroon">Earnings</h1><p className="mt-0.5 text-sm text-ink/75">Track your revenue, bookings and plan performance.</p></div>
        <label className="earnings-period">
          <CalendarDays aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-maroon" />
          <select aria-label="Earnings period" className="earnings-period-select" value={period} onChange={(e) => setPeriod(e.target.value)}>
            {periods.map((option) => <option key={option.value} value={option.value}>{option.value === 'all' ? 'Last 12 months' : option.label}</option>)}
          </select>
        </label>
      </header>
      <dl className="earnings-summary" tabIndex={0} aria-label="Earnings summary">
        {stats.map(([title, value, delta, hint]) => (
          <div key={title} className="earnings-summary-card min-w-0 rounded-lg border border-neutral-200 bg-white p-3 shadow-sm">
            <div className="min-w-0">
              <dt>{title}</dt><dd>{value}</dd>
              <dd className="earnings-comparison">{hint || (delta != null && <><span className="earnings-delta" data-positive={delta >= 0}>{delta >= 0 ? '↗' : '↘'} {delta > 0 ? '+' : ''}{delta}%</span><span>{label}</span></>)}</dd>
            </div>
          </div>
        ))}
      </dl>
      <Panel className="earnings-insight-card earnings-revenue-card" title="Revenue by month" subtitle="Every paid booking, product and course"
        action={<Button size="sm" variant="ghost" onClick={exportNotice}><ArrowDownToLine size={14} /> Export</Button>}>
        <div className="earnings-mobile-chart">
          {cur.length > 0 && <div className="earnings-chart-latest"><span>{cur.at(-1).month} revenue</span><strong>{inr(cur.at(-1).revenue)}</strong></div>}
          <AreaChart key={period} id="earnings-months" data={cur.map(({ month, revenue }) => ({ label: month, value: revenue }))} height={113} color={DEFAULT_THEME_COLOR} showAxes />
        </div>
      </Panel>
      <Panel className="earnings-insight-card earnings-rank-card" title="What earns the most" subtitle="Last 30 days">
        <ol className="earnings-rank-list">
          {ranked.map((item, index) => <li key={item.title}>
            <span className="earnings-rank-position" aria-hidden="true">{index + 1}</span>
            <div className="earnings-rank-data"><span>{item.title}</span><strong>{compact(item.revenue_30d)}</strong><span className="earnings-rank-track" aria-hidden="true"><span style={{ width: `${item.revenue_30d / ranked[0].revenue_30d * 100}%` }} /></span></div>
          </li>)}
        </ol>
      </Panel>
      <Panel className="earnings-insight-card earnings-plan-card" title="How your plan pays off" subtitle="Last 12 months">
        <div className="earnings-plan-summary">
          <div className="earnings-plan-savings"><span>{savings === 0 ? 'Both plans cost the same' : `You save with ${savings > 0 ? 'Pro' : 'Starter'}`}</span><strong>{inr(Math.abs(savings))}</strong></div>
          <dl className="earnings-plan-costs">
            <div><dt><strong>Starter</strong><span>{STARTER_COMMISSION_PCT}% commission</span></dt><dd>{inr(commission)}</dd></div>
            <div><dt><strong>Pro</strong><span>Annual plan price</span></dt><dd>{inr(mock.PRO_YEARLY)}</dd></div>
          </dl>
        </div>
      </Panel>
    </div>
  );
}

function Details({ rows, className }) {
  return <dl className={className}>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

const payoutLabels = { processed: 'Settled', in_transit: 'In Transit', paid: 'Paid' };
const payoutColors = { processed: 'bg-success-bg text-success-fg', in_transit: 'bg-warning-bg text-marigold-800', paid: 'bg-purple-100 text-purple-800' };
const payoutRef = (item) => item.transactionId || item.utr || item.id;

function PayoutHistory({ history, bank }) {
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(5);
  const [selected, setSelected] = useState(null);
  const pages = Math.max(1, Math.ceil(history.length / perPage));
  const offset = (page - 1) * perPage;
  const rows = history.slice(offset, offset + perPage);
  return (
    <section className="mobile-payout-history" aria-label="Payout history">
      <header className="payout-history-heading"><h2>Payout history</h2></header>
      {rows.length ? <ul className="payout-history-list">{rows.map((item) => (
        <li key={item.id}><button type="button" aria-label={`View payout ${payoutRef(item)}`} onClick={() => setSelected(item)}>
          <span className="payout-history-meta"><strong>{fmtDayFull(item.requested_at)}</strong><small>{item.status === 'in_transit' ? 'Processing at bank' : `Payout to ${bank.label}`}</small></span>
          <span className="payout-history-value"><strong>{inr(item.amount)}</strong><span className={`payout-status ${payoutColors[item.status]}`}>{payoutLabels[item.status]}</span></span>
          <ChevronRight size={13} aria-hidden="true" />
        </button></li>
      ))}</ul> : <p className="payout-history-empty">No payouts yet.</p>}
      <div className="payout-history-footer">
        <p aria-live="polite">{rows.length ? `Showing ${offset + 1}–${offset + rows.length} of ${history.length} results` : 'Showing 0 results'}</p>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Previous payout page" disabled={page === 1} onClick={() => setPage(page - 1)}><ChevronLeft size={16} /></button>
          <span aria-label={`Page ${page} of ${pages}`} className="rounded-sm bg-maroon px-2 py-1 text-white">{page}</span>
          <button type="button" aria-label="Next payout page" disabled={page >= pages} onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button>
          <select aria-label="Payouts per page" value={perPage} onChange={(event) => { setPerPage(Number(event.target.value)); setPage(1); }}>
            {[5, 10, 25].map((size) => <option key={size} value={size}>{size} / page</option>)}
          </select>
        </div>
      </div>
      <Drawer open={!!selected} onClose={() => setSelected(null)} title="Payout details" subtitle={selected && payoutRef(selected)}>
        {selected && <Details className="grid grid-cols-2 gap-3 text-xs" rows={[
          ['Amount', inr(selected.amount)], ['Status', payoutLabels[selected.status]],
          ['Requested', fmtDayFull(selected.requested_at)], ['Settled', selected.settled_at ? fmtDayFull(selected.settled_at) : 'Pending'],
          ['Bank', bank.label],
        ]} />}
      </Drawer>
    </section>
  );
}

function Payouts() {
  const [withdrawing, setWithdrawing] = useState(false);
  const { available, clearing, pending_completion: held, bank, history, next_payout_on: next } = mock.payouts;
  return (
    <div className="mobile-payouts">
      <section className="payout-balance">
        <div><h2>Available balance</h2><strong>{inr(available)}</strong><p>Arrives in about 2 working days</p></div>
        <span className="payout-balance-art" aria-hidden="true" />
        <button type="button" disabled={available <= 0} onClick={() => setWithdrawing(true)}>Withdraw now</button>
      </section>
      <dl className="payout-pending">
        {[
          ['Clearing', clearing, 'Available soon', Clock, 'gold'],
          ['Held until session', held, 'Released after the session', CalendarDays, 'rose'],
        ].map(([label, value, hint, Icon, tone]) => <div key={label} data-tone={tone}>
          <span className="payout-state-icon" aria-hidden="true"><Icon size={16} /></span><dt>{label}</dt><dd>{inr(value)}</dd><dd className="payout-state-hint">{hint}</dd>
        </div>)}
      </dl>
      <section className="payout-bank-card" aria-labelledby="payout-bank-title">
        <span className="payout-bank-icon" aria-hidden="true"><Building2 size={19} /></span>
        <div><h2 id="payout-bank-title">Bank account</h2><p>{bank.label}{bank.verified && <span>Verified</span>}</p></div>
        <Button size="sm" variant="outline" onClick={() => toast('Bank details are read-only in this prototype.')}>Change</Button>
        <p className="payout-bank-next">Next automatic payout<strong>{fmtDayFull(next)}</strong></p>
      </section>
      <PayoutHistory history={history} bank={bank} />
      <Drawer open={withdrawing} onClose={() => setWithdrawing(false)} title="Withdraw your balance" subtitle={`${inr(available)} to ${bank.label}`}>
        <Details className="grid grid-cols-2 gap-3 text-xs" rows={[[ 'Available now', inr(available)], ['Goes to', bank.label], ['Payout fee', 'None'], ['Expected to land', 'In about 2 working days']]} />
        <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => { toast('Withdrawal simulated.'); setWithdrawing(false); }}>Withdraw {inr(available)}</Button><Button size="sm" variant="outline" onClick={() => setWithdrawing(false)}>Cancel</Button></div>
      </Drawer>
    </div>
  );
}

function FilterTabs({ className, label, options, value, onChange }) {
  return <div className={className} role="group" aria-label={label}>{options.map(([key, name]) => <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>{name}</button>)}</div>;
}

const PAYMENT_TABS = [['all', 'All'], ['paid', 'Paid'], ['unpaid', 'Unpaid'], ['refunded', 'Refunded']];
const INVOICE_TABS = [['all', 'All'], ['subscription', 'Plan'], ['booking', 'Booking']];

function Transactions() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [selected, setSelected] = useState(null);
  const query = search.trim().toLowerCase();
  const rows = mock.bookings
    .filter((item) => (item.amount > 0 || item.payment_status === 'refunded') && (status === 'all' || item.payment_status === status) &&
      `${item.guest_name} ${item.ref} ${item.services.title}`.toLowerCase().includes(query))
    .sort((a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at));
  const paid = rows.filter((item) => item.payment_status === 'paid');
  const unpaid = rows.filter((item) => item.payment_status === 'unpaid');
  const gross = sum(paid, 'amount');
  const fees = sum(paid, 'platform_fee');
  const stats = [
    ['Collected', gross, `${paid.length} paid`, 'collected'],
    ['Platform fees', fees, mock.COMMISSION_RATE ? `${mock.COMMISSION_RATE * 100}% commission` : 'No commission on Pro', 'fees'],
    mock.COMMISSION_RATE
      ? ['Net to you', gross - fees, unpaid.length ? `${compact(sum(unpaid, 'amount'))} unpaid` : 'All settled', 'awaiting']
      : ['Awaiting payment', sum(unpaid, 'amount'), unpaid.length ? `${unpaid.length} unpaid` : 'Nothing outstanding', 'awaiting'],
  ];
  return (
    <div className="mobile-transactions">
      <dl className="transaction-summary" aria-label="Transaction summary">{stats.map(([label, value, hint, tone]) => <div key={tone} data-tone={tone}><dt>{label}</dt><dd>{compact(value)}</dd><dd>{hint}</dd></div>)}</dl>
      <section className="transaction-feed" aria-labelledby="transaction-list-title">
        <header><h2 id="transaction-list-title">{rows.length} {rows.length === 1 ? 'transaction' : 'transactions'}</h2><Button size="sm" variant="outline" onClick={exportNotice}><ArrowDownToLine size={13} /> Export</Button></header>
        <label className="transaction-search"><Search size={15} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search by client, service, or reference" placeholder="Search transactions" /></label>
        <FilterTabs className="transaction-status-tabs" label="Filter by payment status" options={PAYMENT_TABS} value={status} onChange={setStatus} />
        {rows.length ? <ul className="transaction-list">{rows.map((item) => <li key={item.id}>
          <button type="button" onClick={() => setSelected(item)}>
            <span className="transaction-avatar" aria-hidden="true">{item.guest_name.trim().split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}</span>
            <span className="transaction-copy"><strong>{item.guest_name}</strong><span>{item.services.title}</span><time dateTime={item.scheduled_at}>{fmtDayFull(item.scheduled_at)}</time></span>
            <span className="transaction-value"><strong>{inr(item.amount)}</strong><StatusPill status={item.payment_status} /></span>
          </button>
        </li>)}</ul> : <p className="transaction-empty" role="status">No transactions match.</p>}
      </section>
      <Drawer open={!!selected} onClose={() => setSelected(null)} title="Transaction details" subtitle={selected?.ref}>
        {selected && <Details className="transaction-details" rows={[
          ['Client', selected.guest_name], ['Service', selected.services.title], ['Date', fmtDayFull(selected.scheduled_at)],
          ['Status', <StatusPill status={selected.payment_status} />], ['Amount', inr(selected.amount)],
          ...(mock.COMMISSION_RATE ? [['Platform fee', inr(selected.platform_fee)], ['Net to you', selected.payment_status === 'paid' ? inr(selected.amount - selected.platform_fee) : '—']] : []),
        ]} />}
      </Drawer>
    </div>
  );
}

function Invoices() {
  const [type, setType] = useState('all');
  const rows = mock.invoices.filter((item) => type === 'all' || item.source_type === type);
  return (
    <section className="mobile-invoices" aria-labelledby="invoices-list-title">
      <header className="invoice-list-heading"><div><h2 id="invoices-list-title">Issued to you</h2><p role="status">{rows.length} {rows.length === 1 ? 'invoice' : 'invoices'}</p></div>
        <Button size="sm" disabled={!mock.invoices.length} onClick={exportNotice}><ArrowDownToLine size={14} /> Download all</Button>
      </header>
      <FilterTabs className="invoice-type-tabs" label="Filter invoices by type" options={INVOICE_TABS} value={type} onChange={setType} />
      {rows.length ? <ul className="invoice-card-list">{rows.map((item) => <li key={item.id} className="invoice-card" data-type={item.source_type}>
        <button type="button" className="invoice-card-icon" aria-label={`Download invoice ${item.invoice_number}`} onClick={exportNotice}>
          <ArrowDownToLine size={17} aria-hidden="true" />
        </button>
        <div className="invoice-card-copy">
          <strong>{item.invoice_number}</strong>
          <span className="invoice-card-amount">{inr(item.total, { decimals: true })}</span>
        </div>
        <time dateTime={item.issued_at}>{fmtDayFull(item.issued_at)}</time>
      </li>)}</ul> : <p className="invoice-empty">No invoices in this category.</p>}
    </section>
  );
}

export default function MoneyMobile({ page, periods, windowFor }) {
  return (
    <div className="mobile-money">
      <nav className="money-tabs" aria-label="Money sections">
        {SUBPAGES.money.map(({ slug, label }) => <Link key={slug} to={`/host-lab/money/${slug}`} aria-current={page.slug === slug ? 'page' : undefined}>{label}</Link>)}
      </nav>
      {page.slug === 'earnings' ? <Earnings periods={periods} windowFor={windowFor} /> : <div className="flex flex-col gap-2.5">
        {page.slug === 'payouts' ? <header className="mb-2"><h1 className="font-display text-3xl font-extrabold text-maroon">Payouts</h1><p className="mt-1 text-sm text-muted">Track your earnings and manage payouts</p></header> : <SubPageHeader page={page} />}
        {page.slug === 'payouts' && <Payouts />}
        {page.slug === 'transactions' && <Transactions />}
        {page.slug === 'invoices' && <Invoices />}
      </div>}
    </div>
  );
}
