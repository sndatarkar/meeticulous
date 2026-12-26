import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { PageHeader, Btn, Badge, FilterBar, Pager, SearchBox, Table, TableSkeleton, usePaged } from '../../components/admin/ui';
import { adminGetReferralRules, adminUpdateReferralRule, adminGetReferrals } from '../../services/api';
import { planLabel as displayPlan } from '../../utils/themeUtils';
import { LoadError, Empty, FIELD, H2 } from './pageBits';

const planLabel = (s) => displayPlan(s) || '—';
const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return '—'; }
};
const STATUS_TONE = { pending: 'neutral', qualified: 'warn', rewarded: 'ok', rejected: 'danger' };
const nameOf = (p) => p?.username || p?.name || '—';
const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// Editable fields on a reward rule (what the admin can change per plan+cadence).
const EDITABLE = ['reward_type', 'reward_value', 'min_qualifying_charges', 'hold_days', 'monthly_cap', 'active'];

const RuleRow = ({ rule, onSaved }) => {
  const [form, setForm] = useState(rule);
  const [saving, setSaving] = useState(false);
  const dirty = EDITABLE.some((k) => String(form[k]) !== String(rule[k]));

  const set = (k, v) => setForm({ ...form, [k]: v });

  const save = async () => {
    setSaving(true);
    try {
      const patch = {};
      for (const k of EDITABLE) patch[k] = form[k];
      const { data } = await adminUpdateReferralRule(rule.id, patch);
      toast.success(`${planLabel(rule.referred_plan)} ${rule.cadence} updated`);
      onSaved(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <tr className="adm-hoverable">
      <td className="px-4 py-2.5 text-[13px] adm-t1 whitespace-nowrap">
        <span className="font-semibold">{planLabel(rule.referred_plan)}</span>
        <span className="adm-t3"> · {rule.cadence}</span>
      </td>
      <td className="px-4 py-2.5">
        <MeetDropdown size="sm" ariaLabel="Reward type" value={form.reward_type} onChange={(v) => set('reward_type', v)}
          options={[{ value: 'cash_inr', label: 'Cash (₹)' }, { value: 'account_credit', label: 'Account credit' }]} />
      </td>
      <td className="px-4 py-2.5">
        <input type="number" min="0" step="1" className={`${FIELD} !w-24`}
          aria-label="Reward in rupees" value={form.reward_value} onChange={(e) => set('reward_value', e.target.value)} />
      </td>
      <td className="px-4 py-2.5">
        <input type="number" min="1" step="1" className={`${FIELD} !w-20`}
          aria-label="Minimum charges" value={form.min_qualifying_charges} onChange={(e) => set('min_qualifying_charges', e.target.value)} />
      </td>
      <td className="px-4 py-2.5">
        <input type="number" min="0" step="1" className={`${FIELD} !w-20`}
          aria-label="Hold days" value={form.hold_days} onChange={(e) => set('hold_days', e.target.value)} />
      </td>
      <td className="px-4 py-2.5">
        <input type="number" min="0" step="1" className={`${FIELD} !w-20`}
          aria-label="Monthly cap" value={form.monthly_cap} onChange={(e) => set('monthly_cap', e.target.value)} />
      </td>
      <td className="px-4 py-2.5 text-center">
        <input type="checkbox" aria-label="Active" className="h-4 !min-h-0 !w-4" checked={!!form.active} onChange={(e) => set('active', e.target.checked)} />
      </td>
      <td className="px-4 py-2.5 text-right">
        <Btn size="sm" disabled={!dirty || saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</Btn>
      </td>
    </tr>
  );
};

const COLUMNS = [
  { key: 'referrer', label: 'Referrer', render: (r) => <span className="font-semibold adm-t1">{nameOf(r.referrer)}</span> },
  { key: 'referred', label: 'Referred', render: (r) => nameOf(r.referred) },
  { key: 'plan', label: 'Plan', className: 'whitespace-nowrap', render: (r) => (r.referred_plan ? `${planLabel(r.referred_plan)} · ${r.cadence}` : '—') },
  { key: 'reward', label: 'Reward', className: 'tabular-nums', render: (r) => (Number(r.reward_value) > 0 ? money(r.reward_value) : '—') },
  { key: 'status', label: 'Status', render: (r) => <Badge tone={STATUS_TONE[r.status] || 'neutral'}><span className="capitalize">{r.status}</span></Badge> },
  { key: 'created_at', label: 'Created', className: 'whitespace-nowrap', render: (r) => fmtDate(r.created_at) },
];

const AdminReferrals = () => {
  const [rules, setRules] = useState([]);
  const [referrals, setReferrals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [q, setQ] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    Promise.all([adminGetReferralRules(), adminGetReferrals()])
      .then(([r, ref]) => {
        setRules(Array.isArray(r.data) ? r.data : []);
        setReferrals(Array.isArray(ref.data) ? ref.data : []);
      })
      .catch(() => { setError(true); toast.error('Failed to load referral config'); })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const onRuleSaved = (updated) =>
    setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

  const word = q.trim().toLowerCase();
  const found = referrals.filter((r) => !word || [r.referrer?.username, r.referrer?.name, r.referred?.username, r.referred?.name].some((t) => String(t || '').toLowerCase().includes(word)));
  const { rows: shown, pager } = usePaged(found, 10, q);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Refer & Earn"
        subtitle="Set what a host earns when someone they refer subscribes, per plan and billing cadence. Changes apply at once to new qualifying referrals."
      />

      {loading ? (
        <><TableSkeleton rows={4} cols={7} /><TableSkeleton rows={5} cols={6} /></>
      ) : error ? (
        <LoadError onRetry={load}>Could not load referral config.</LoadError>
      ) : (
        <>
          {/* ── Reward rules ─────────────────────────────────────── */}
          <section className="space-y-3">
            <h2 className={H2}>Reward rules</h2>
            <div className="adm-card overflow-hidden rounded-md">
              {rules.length === 0 ? (
                <Empty>No rules found. Apply migration <code>v3.77_referral_program.sql</code>.</Empty>
              ) : (
                <div className="overflow-x-auto">
                  <table className="adm-table w-full text-left text-[13px]">
                    <thead>
                      <tr>
                        {['Plan · Cadence', 'Reward type', 'Reward (₹)', 'Min charges', 'Hold (days)', 'Monthly cap', 'Active', ''].map((h) => (
                          <th key={h} className="whitespace-nowrap px-4 py-3 text-[12px] font-semibold adm-t2">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>{rules.map((rule) => <RuleRow key={rule.id} rule={rule} onSaved={onRuleSaved} />)}</tbody>
                  </table>
                </div>
              )}
            </div>
            <p className="text-[12px] leading-relaxed adm-t3">
              <strong>Min charges</strong> gates the reward until the referred host has paid that many times
              (monthly = 2 guards churn; yearly = 1 pays on first). <strong>Hold</strong> is the refund window
              before the reward is released. <strong>Monthly cap</strong> limits rewards per referrer per month
              (0 = unlimited). Cash rewards land in the referrer’s payout balance.
            </p>
          </section>

          {/* ── Recent referrals ─────────────────────────────────── */}
          <section className="space-y-3">
            <h2 className={H2}>Recent referrals</h2>
            <FilterBar><SearchBox value={q} onChange={setQ} placeholder="Search referrer or referred host" className="w-full sm:w-80" /></FilterBar>
            <Table columns={COLUMNS} rows={shown} rowKey={(r) => r.id} footer={<Pager {...pager} noun="referrals" />}
              empty={<Empty>{referrals.length ? 'No referral matches that search.' : 'No referrals yet.'}</Empty>} />
          </section>
        </>
      )}
    </div>
  );
};

export default AdminReferrals;
