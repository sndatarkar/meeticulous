import { useState, useEffect, useCallback } from 'react';
import { adminFinanceAccounts, adminFinanceLedger } from '../../services/api';
import toast from 'react-hot-toast';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { PageHeader, StatCard, StatCardSkeleton, Table, TableSkeleton, Pager, openDetail } from '../../components/admin/ui';
import { Empty, LoadError } from './pageBits';

// Per-account ledger with running balance — the auditable account history.

const inr = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n) || 0);
const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');

const AdminLedger = () => {
  const [accounts, setAccounts] = useState([]);
  const [accountId, setAccountId] = useState('');
  const [entries, setEntries] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);   // the chart of accounts has answered
  const [failed, setFailed] = useState(false);
  const limit = 25;

  useEffect(() => {
    adminFinanceAccounts()
      .then((r) => {
        const list = r.data.accounts || [];
        setAccounts(list);
        if (list.length && !accountId) setAccountId(list[0].id);
      })
      .catch((e) => toast.error(e.response?.data?.message || 'Failed to load accounts'))
      .finally(() => setReady(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchEntries = useCallback(async () => {
    if (!accountId) return;
    setLoading(true); setFailed(false);
    try {
      const { data } = await adminFinanceLedger(accountId, { page });
      setEntries(data.entries || []);
      setTotal(data.total || 0);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load ledger');
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [accountId, page]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const selected = accounts.find((a) => a.id === accountId);
  const balance = selected && inr(selected.account_balances?.[0]?.balance ?? selected.account_balances?.balance ?? 0);
  const accountName = selected ? `${selected.code} — ${selected.name}` : '';
  const type = selected && selected.type[0].toUpperCase() + selected.type.slice(1).toLowerCase();

  const entryPanel = (e) => {
    const debit = Number(e.debit) > 0;
    const amount = inr(debit ? e.debit : e.credit);
    return {
      title: e.journal_entries?.journal_number || 'Ledger entry', subtitle: `${accountName} · ${fmt(e.created_at)}`, icon: 'layers',
      badge: debit ? 'Debit' : 'Credit', badgeTone: 'info', value: amount, caption: `Balance after posting ${inr(e.balance_after_account)}`,
      description: e.journal_entries?.description,
      fields: [
        { label: 'Journal entry', value: e.journal_entries?.journal_number || '—' }, { label: 'Posted', value: fmt(e.created_at) },
        { label: 'Account', value: accountName }, { label: 'Side', value: debit ? 'Debit' : 'Credit' },
        { label: 'Amount', value: amount }, { label: 'Balance after posting', value: inr(e.balance_after_account) },
        ...(e.journal_entries?.source_type ? [{ label: 'Source', value: e.journal_entries.source_type }] : []),
      ],
      notes: ['Entries cannot be edited. A mistake is corrected with a reversal or an adjustment in the Journal.'],
      actions: [{ label: 'Open Journal', to: '/admin/finance/journal' }],
    };
  };
  const money = 'text-right tabular-nums whitespace-nowrap';
  const columns = [
    { key: 'created_at', label: 'When', className: 'whitespace-nowrap', render: (e) => fmt(e.created_at) },
    { key: 'journal', label: 'Journal', className: 'whitespace-nowrap', render: (e) => <span className="font-mono font-semibold adm-t1">{e.journal_entries?.journal_number}</span> },
    { key: 'description', label: 'Description', className: 'hidden md:table-cell', render: (e) => <span className="block max-w-[320px] truncate">{e.journal_entries?.description || '—'}</span> },
    { key: 'debit', label: 'Debit', className: money, render: (e) => (Number(e.debit) > 0 ? inr(e.debit) : '') },
    { key: 'credit', label: 'Credit', className: money, render: (e) => (Number(e.credit) > 0 ? inr(e.credit) : '') },
    { key: 'balance', label: 'Balance', className: money, render: (e) => <span className="font-semibold adm-t1">{inr(e.balance_after_account)}</span> },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Ledger" subtitle="Per-account entries with running balance. Written only by the posting engine." />

      {ready && !accounts.length && <LoadError>Could not load the accounts. Reload the page to try again.</LoadError>}

      <div className="grid gap-4 lg:grid-cols-12">
        {!ready ? [6, 3, 3].map((span, i) => <div key={i} className={span === 6 ? 'lg:col-span-6' : 'lg:col-span-3'}><StatCardSkeleton /></div>) : (
          <>
            <div className="adm-card flex flex-col justify-between gap-3 rounded-md p-4 sm:p-5 lg:col-span-6">
              <div>
                <p className="text-[13px] font-medium adm-t2">Account</p>
                <p className="mt-0.5 text-[12px] adm-t3">Pick an account to see its entries and running balance.</p>
              </div>
              <MeetDropdown size="sm" searchable ariaLabel="Account" className="w-full" value={accountId}
                onChange={(v) => { setPage(1); setAccountId(v); }}
                options={accounts.map((a) => ({ value: a.id, label: `${a.code} — ${a.name} (${a.type})` }))} />
            </div>
            <div className="lg:col-span-3"><StatCard label="Account type" icon="layers" value={type || '—'} sub={selected && `Account ${selected.code}`}
              info="Assets are what we hold, liabilities are what we owe, income is what we earn and expenses are what we spend." /></div>
            <div className="lg:col-span-3"><StatCard label="Closing balance" icon="rupee" iconColor="green" value={balance || '—'} sub="After the latest entry"
              info="The account's balance once every posted entry is counted." /></div>
          </>
        )}
      </div>

      {loading || !ready ? <TableSkeleton rows={8} cols={6} />
        : failed ? <LoadError onRetry={fetchEntries}>Could not load the entries for this account.</LoadError>
          : accounts.length > 0 && (
            <Table columns={columns} rows={entries} rowKey={(e) => e.id} onRowClick={(e) => openDetail(entryPanel(e))}
              empty={<Empty>No ledger entries for this account yet.</Empty>}
              footer={<Pager page={page} total={total} pageSize={limit} onPage={setPage} noun="entries" />} />
          )}
    </div>
  );
};

export default AdminLedger;
