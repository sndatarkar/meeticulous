import { useState, useEffect, useCallback, useRef } from 'react';
import {
  adminFinanceJournals, adminFinanceJournal, adminFinanceAccounts,
  adminFinanceAdjustment, adminFinanceReversal, adminFinanceBankTransfer, adminFinanceRefund,
} from '../../services/api';
import toast from 'react-hot-toast';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { PageHeader, Btn, FilterBar, SearchBox, Table, TableSkeleton, Pager, openDetail } from '../../components/admin/ui';
import { Empty, FIELD, Field, LoadError, matches } from './pageBits';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';

// Journal browser — append-only double-entry record. Corrections happen ONLY
// through adjustment/reversal entries (the modal); nothing is ever edited.

const inr = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n) || 0);
const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '—');
const SOURCES = ['ORDER_PAYMENT', 'SUBSCRIPTION_PAYMENT', 'PRODUCT_PAYMENT', 'REFUND', 'SETTLEMENT', 'BANK_TRANSFER', 'ADJUSTMENT', 'REVERSAL', 'BACKFILL', 'BACKFILL_SETTLEMENT'];

// Whose money each ledger account holds — mirrors the legend in
// server/services/ledger/journalTemplates.js and docs/ledger.md. Lets a reader
// see, per line, who receives it (Host / Meeticulous / Government / Razorpay)
// without knowing the chart of accounts.
const OWNER_BY_CODE = {
  '1000': 'Meeticulous', '1100': 'Meeticulous',
  '2000': 'Host', '2100': 'Government', '2200': 'Meeticulous',
  '2300': 'Government', '2400': 'Government',
  '4000': 'Meeticulous', '4100': 'Meeticulous', '4200': 'Meeticulous',
  '5000': 'Razorpay', '5100': 'Razorpay', '5200': 'Razorpay',
  '5300': 'Meeticulous', '5400': 'Meeticulous',
};
const ownerOf = (code) => OWNER_BY_CODE[code] || '—';

// The lines of one entry, inside its side panel.
const EntryLines = ({ lines, total }) => (
  <section className="adm-card overflow-x-auto rounded-md p-4">
    <h3 className="!mb-3 text-[14px] leading-5 font-bold adm-t1">Debits and credits</h3>
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-left text-[12px] adm-t3">
          <th className="py-1.5 pr-3 font-semibold">Account</th>
          <th className="py-1.5 pr-3 font-semibold">Who gets it</th>
          <th className="py-1.5 pr-3 text-right font-semibold">Debit</th>
          <th className="py-1.5 text-right font-semibold">Credit</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.id} className="border-t adm-border">
            <td className="py-2 pr-3 adm-t1"><span className="mr-2 font-mono adm-t3">{l.chart_of_accounts?.code}</span>{l.chart_of_accounts?.name}</td>
            <td className="py-2 pr-3 adm-t2">{ownerOf(l.chart_of_accounts?.code)}</td>
            <td className="py-2 pr-3 text-right tabular-nums adm-t1">{Number(l.debit) > 0 ? inr(l.debit) : ''}</td>
            <td className="py-2 text-right tabular-nums adm-t2">{Number(l.credit) > 0 ? inr(l.credit) : ''}</td>
          </tr>
        ))}
        <tr className="border-t adm-border font-semibold adm-t1">
          <td colSpan={2} className="py-2 pr-3">Entry total</td>
          <td className="py-2 pr-3 text-right tabular-nums">{inr(total)}</td>
          <td className="py-2 text-right tabular-nums">{inr(total)}</td>
        </tr>
      </tbody>
    </table>
  </section>
);

const emptyLine = () => ({ account_code: '', debit: '', credit: '' });

const AdminJournal = () => {
  const [journals, setJournals] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ source_type: '', from: '', to: '' });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const lineCache = useRef({});                     // journal id → lines, kept once an entry was opened
  const [modal, setModal] = useState(null);          // 'adjustment' | 'transfer' | null
  const [accounts, setAccounts] = useState([]);
  const [adjLines, setAdjLines] = useState([emptyLine(), emptyLine()]);
  const [adjDesc, setAdjDesc] = useState('');
  const [transfer, setTransfer] = useState({ amount: '', reference: '' });
  const [refund, setRefund] = useState({ booking_id: '', amount: '', reference: '', reverse_payout: true });
  const [saving, setSaving] = useState(false);
  const limit = 25;

  const fetchJournals = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const params = { page };
      if (filters.source_type) params.source_type = filters.source_type;
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      const { data } = await adminFinanceJournals(params);
      setJournals(data.journals || []);
      setTotal(data.total || 0);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to load journal');
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => { fetchJournals(); }, [fetchJournals]);
  useEffect(() => { adminFinanceAccounts().then((r) => setAccounts(r.data.accounts || [])).catch(() => {}); }, []);

  const openEntry = (j) => openDetail({
    title: j.journal_number, subtitle: `Journal entry · ${fmt(j.journal_date)}`, icon: 'receipt', badge: j.source_type, badgeTone: 'info', description: j.description,
    notes: ['Posted entries are permanent. Use Reverse in the list to post a mirror entry.'],
    actions: [{ label: 'Open Ledger', to: '/admin/finance/ledger' }],
    load: async () => {
      const lines = lineCache.current[j.id] || (lineCache.current[j.id] = (await adminFinanceJournal(j.id)).data.lines || []);
      const amount = lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
      return { value: inr(amount), caption: 'Entry total', content: <EntryLines lines={lines} total={amount} /> };
    },
  });

  const reverse = async (id) => {
    if (!await confirmDialog('Post a reversal entry mirroring this journal entry?')) return;
    try {
      await adminFinanceReversal({ journal_entry_id: id });
      toast.success('Reversal posted');
      fetchJournals();
    } catch (e) { toast.error(e.response?.data?.message || 'Reversal failed'); }
  };

  const submitAdjustment = async () => {
    setSaving(true);
    try {
      const lines = adjLines
        .filter((l) => l.account_code)
        .map((l) => ({ account_code: l.account_code, debit: Number(l.debit) || 0, credit: Number(l.credit) || 0 }));
      await adminFinanceAdjustment({ description: adjDesc, lines });
      toast.success('Adjustment posted');
      setModal(null); setAdjLines([emptyLine(), emptyLine()]); setAdjDesc('');
      fetchJournals();
    } catch (e) { toast.error(e.response?.data?.message || 'Adjustment failed'); }
    finally { setSaving(false); }
  };

  const submitTransfer = async () => {
    setSaving(true);
    try {
      await adminFinanceBankTransfer({ amount: Number(transfer.amount), reference: transfer.reference });
      toast.success('Bank transfer recorded');
      setModal(null); setTransfer({ amount: '', reference: '' });
      fetchJournals();
    } catch (e) { toast.error(e.response?.data?.message || 'Transfer failed'); }
    finally { setSaving(false); }
  };

  const submitRefund = async () => {
    setSaving(true);
    try {
      const r = await adminFinanceRefund({
        booking_id: refund.booking_id.trim(),
        amount: Number(refund.amount),
        reference: refund.reference.trim(),
        reverse_payout: refund.reverse_payout,
      });
      toast.success(r.data?.transfer_reversed ? 'Refund recorded · host payout reversed' : 'Refund recorded');
      setModal(null); setRefund({ booking_id: '', amount: '', reference: '', reverse_payout: true });
      fetchJournals();
    } catch (e) { toast.error(e.response?.data?.message || 'Refund failed'); }
    finally { setSaving(false); }
  };

  const shown = journals.filter((j) => matches(j, search, ['journal_number', 'description', 'source_type']));
  const setFilter = (patch) => { setPage(1); setFilters((f) => ({ ...f, ...patch })); };
  const filtered = filters.source_type || filters.from || filters.to;
  const columns = [
    { key: 'journal_number', label: 'Entry', className: 'whitespace-nowrap', render: (j) => <span className="font-mono font-semibold adm-t1">{j.journal_number}</span> },
    { key: 'journal_date', label: 'Date', className: 'whitespace-nowrap', render: (j) => fmt(j.journal_date) },
    { key: 'source_type', label: 'Source', render: (j) => <span className="rounded-sm px-2 py-1 font-mono text-[12px] adm-chip adm-t2">{j.source_type}</span> },
    { key: 'description', label: 'Description', className: 'hidden md:table-cell', render: (j) => <span className="block max-w-[360px] truncate">{j.description || '—'}</span> },
    { key: 'actions', label: 'Actions', className: 'text-right', render: (j) => (
      <button type="button" className="rounded-sm px-2 text-[13px] font-semibold text-maroon hover:underline adm-focus sm:!min-h-0" onClick={(e) => { e.stopPropagation(); reverse(j.id); }}>Reverse</button>
    ) },
  ];

  // Client-side balance gate for the adjustment modal — catch an unbalanced or
  // single-sided entry before the server 400 round-trip.
  const adjFilled = adjLines.filter((l) => l.account_code);
  const adjDebit = Math.round(adjFilled.reduce((s, l) => s + (Number(l.debit) || 0), 0) * 100) / 100;
  const adjCredit = Math.round(adjFilled.reduce((s, l) => s + (Number(l.credit) || 0), 0) * 100) / 100;
  const adjBalanced = adjFilled.length >= 2 && adjDebit > 0 && adjDebit === adjCredit;

  return (
    <div className="space-y-5">
      <PageHeader title="Journal" subtitle={loading || failed ? 'Append-only double-entry record.' : `Append-only double-entry record. ${total} entr${total === 1 ? 'y' : 'ies'}.`}
        actions={<>
          <Btn variant="outline" size="sm" icon="refresh" onClick={() => setModal('refund')}>Record refund</Btn>
          <Btn variant="outline" size="sm" icon="swap" onClick={() => setModal('transfer')}>Record bank transfer</Btn>
          <Btn size="sm" icon="plus" onClick={() => setModal('adjustment')}>New adjustment</Btn>
        </>} />

      <FilterBar className="!mb-0 !items-end">
        <Field label="Search this page" className="w-full sm:w-auto sm:flex-1">
          <SearchBox value={search} onChange={setSearch} placeholder="Entry, description or source" />
        </Field>
        <Field label="Source">
          <MeetDropdown size="sm" ariaLabel="Source" value={filters.source_type} onChange={(v) => setFilter({ source_type: v })}
            options={[{ value: '', label: 'All sources' }, ...SOURCES.map((s) => ({ value: s, label: s }))]} />
        </Field>
        <Field label="From"><input type="date" className={FIELD} value={filters.from} onChange={(e) => setFilter({ from: e.target.value })} /></Field>
        <Field label="To"><input type="date" className={FIELD} value={filters.to} onChange={(e) => setFilter({ to: e.target.value })} /></Field>
        {(search || filtered) && <Btn variant="outline" size="sm" onClick={() => { setSearch(''); setFilter({ source_type: '', from: '', to: '' }); }}>Clear</Btn>}
      </FilterBar>

      {loading ? <TableSkeleton rows={8} cols={5} />
        : failed ? <LoadError onRetry={fetchJournals}>Could not load the journal.</LoadError>
          : (
            <Table columns={columns} rows={shown} rowKey={(j) => j.id} onRowClick={openEntry}
              empty={!total && <Empty>{filtered ? 'No journal entries match these filters.' : 'No journal entries yet.'}</Empty>}
              footer={<>
                {total > 0 && !shown.length && <Empty>Nothing on this page matches that search. Other pages may.</Empty>}
                <Pager page={page} total={total} pageSize={limit} onPage={setPage} noun="entries" />
              </>} />
          )}

      {/* Manual-entry modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
          <div className="adm-card rounded-md p-6 w-full max-w-lg max-h-[90vh] overflow-auto">
            {modal === 'refund' ? (
              <>
                <h2 className="!mb-1 text-base leading-6 font-bold adm-t1">Record refund</h2>
                <p className="text-[12px] adm-t3 mb-4">
                  For a refund issued in the Razorpay dashboard. Posts the balanced REFUND entry
                  from the booking snapshot (host price → Vendor Payables/TDS/TCS/commission,
                  fee only on a full refund, non-recoverable gateway → Refund Losses).
                </p>
                <label className="block text-[12px] font-medium adm-t3 mb-1">Booking ID</label>
                <input type="text" className={`${FIELD} mb-3 font-mono`} value={refund.booking_id} placeholder="booking uuid"
                  onChange={(e) => setRefund((r) => ({ ...r, booking_id: e.target.value }))} />
                <label className="block text-[12px] font-medium adm-t3 mb-1">Refund amount (₹)</label>
                <input type="number" min="0.01" step="0.01" className={`${FIELD} mb-3 tabular-nums`} value={refund.amount}
                  onChange={(e) => setRefund((r) => ({ ...r, amount: e.target.value }))} />
                <label className="block text-[12px] font-medium adm-t3 mb-1">Razorpay refund id / reference <span className="adm-t3">(optional, dedupes)</span></label>
                <input type="text" className={`${FIELD} mb-3`} value={refund.reference} placeholder="rfnd_..."
                  onChange={(e) => setRefund((r) => ({ ...r, reference: e.target.value }))} />
                <label className="flex items-center gap-2 text-[12px] adm-t2 mb-5 cursor-pointer">
                  <input type="checkbox" className="h-4 !min-h-0 !w-4 accent-[var(--mt-maroon)]" checked={refund.reverse_payout}
                    onChange={(e) => setRefund((r) => ({ ...r, reverse_payout: e.target.checked }))} />
                  Also reverse the held host payout (recommended)
                </label>
                <div className="flex justify-end gap-2">
                  <Btn variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Btn>
                  <Btn size="sm" disabled={saving || !refund.booking_id.trim() || !(Number(refund.amount) > 0)} onClick={submitRefund}>
                    {saving ? 'Recording…' : 'Record refund'}
                  </Btn>
                </div>
              </>
            ) : modal === 'transfer' ? (
              <>
                <h2 className="!mb-1 text-base leading-6 font-bold adm-t1">Record bank transfer</h2>
                <p className="text-[12px] adm-t3 mb-4">Razorpay settlement received in the bank account. DR Bank / CR Razorpay Receivable.</p>
                <label className="block text-[12px] font-medium adm-t3 mb-1">Amount (₹)</label>
                <input type="number" min="0.01" step="0.01" className={`${FIELD} mb-3`} value={transfer.amount}
                  onChange={(e) => setTransfer((t) => ({ ...t, amount: e.target.value }))} />
                <label className="block text-[12px] font-medium adm-t3 mb-1">Settlement reference</label>
                <input type="text" className={`${FIELD} mb-5`} value={transfer.reference} placeholder="setl_..."
                  onChange={(e) => setTransfer((t) => ({ ...t, reference: e.target.value }))} />
                <div className="flex justify-end gap-2">
                  <Btn variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Btn>
                  <Btn size="sm" disabled={saving || !(Number(transfer.amount) > 0)} onClick={submitTransfer}>
                    {saving ? 'Posting…' : 'Post entry'}
                  </Btn>
                </div>
              </>
            ) : (
              <>
                <h2 className="!mb-1 text-base leading-6 font-bold adm-t1">New adjustment entry</h2>
                <p className="text-[12px] adm-t3 mb-4">Debits must equal credits. Posted entries are permanent.</p>
                <label className="block text-[12px] font-medium adm-t3 mb-1">Description</label>
                <input type="text" className={`${FIELD} mb-3`} value={adjDesc} onChange={(e) => setAdjDesc(e.target.value)} />
                {adjLines.map((l, i) => (
                  <div key={i} className="flex flex-wrap gap-2 mb-2">
                    <div className="flex-1 min-w-full sm:min-w-0">
                      <MeetDropdown size="sm" searchable ariaLabel="Account" placeholder="Account…" value={l.account_code}
                        onChange={(v) => setAdjLines((ls) => ls.map((x, j) => (j === i ? { ...x, account_code: v } : x)))}
                        options={accounts.map((a) => ({ value: a.code, label: `${a.code} — ${a.name}` }))} />
                    </div>
                    <input type="number" min="0" step="0.01" placeholder="Debit" className={`${FIELD} !w-24 tabular-nums`} value={l.debit}
                      onChange={(e) => setAdjLines((ls) => ls.map((x, j) => (j === i ? { ...x, debit: e.target.value, credit: '' } : x)))} />
                    <input type="number" min="0" step="0.01" placeholder="Credit" className={`${FIELD} !w-24 tabular-nums`} value={l.credit}
                      onChange={(e) => setAdjLines((ls) => ls.map((x, j) => (j === i ? { ...x, credit: e.target.value, debit: '' } : x)))} />
                  </div>
                ))}
                <button className="text-[12px] adm-t3 underline mb-4" onClick={() => setAdjLines((ls) => [...ls, emptyLine()])}>+ Add line</button>
                <div className={`text-[12px] mb-4 tabular-nums ${adjBalanced ? 'text-[var(--adm-ok)]' : 'adm-t3'}`}>
                  Debits {inr(adjDebit)} · Credits {inr(adjCredit)}
                  {!adjBalanced && <span className="ml-1 adm-t3">— must balance (≥2 lines, debits = credits)</span>}
                </div>
                <div className="flex justify-end gap-2">
                  <Btn variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Btn>
                  <Btn size="sm" disabled={saving || !adjBalanced} onClick={submitAdjustment}>
                    {saving ? 'Posting…' : 'Post entry'}
                  </Btn>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminJournal;
