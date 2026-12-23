// The benefit rows of the tier editor. A benefit is ready or coming; only a ready one is
// charged for and gives access, so the choice sits next to the words.
import { Plus, X } from 'lucide-react';
import { Input, Select } from '../../components/dashboard/ui';
import { IconAction, quietBtn } from './KeptKit';

const MAX = 30; // server lib/membershipBenefits.js
export const emptyBenefit = () => ({ text: '', status: 'coming', note: '', key: '' });

export default function BenefitRows({ rows, onChange, entitlements = {}, paid }) {
  const set = (i, patch) => onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const ready = rows.some((r) => r.text.trim() && r.status === 'active');
  return (
    <>
      {paid && !ready && <p className="mb-0 rounded-md bg-pink-50 px-4 py-3 text-sm text-ink">People can&apos;t join this tier until one benefit is ready. The page says &ldquo;Opening soon&rdquo;.</p>}
      <ul className="flex flex-col divide-y divide-neutral-200">
        {rows.map((r, i) => (
          <li key={i} className="flex flex-col gap-2 py-4 first:pt-0">
            <div className="flex items-center gap-1">
              <Input aria-label={`Benefit ${i + 1}`} maxLength={200} placeholder="e.g. Monthly workshop" value={r.text} onChange={(e) => set(i, { text: e.target.value })} />
              <IconAction icon={X} label={`Remove benefit ${i + 1}`} onClick={() => onChange(rows.length > 1 ? rows.filter((_, n) => n !== i) : [emptyBenefit()])} />
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-2">
              <Select aria-label={`Benefit ${i + 1} status`} value={r.status} onChange={(e) => set(i, { status: e.target.value })}>
                <option value="coming">Coming</option>
                <option value="active">Ready now</option>
              </Select>
              <Select aria-label={`Benefit ${i + 1} opens`} value={r.key || ''} onChange={(e) => set(i, { key: e.target.value })}>
                <option value="">Not linked to a feature</option>
                {Object.entries(entitlements).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </Select>
            </div>
            <Input aria-label={`Benefit ${i + 1} limits`} maxLength={200} placeholder="Limits, if any. e.g. One group session a month" value={r.note || ''} onChange={(e) => set(i, { note: e.target.value })} />
          </li>
        ))}
      </ul>
      {rows.length < MAX && (
        <button type="button" onClick={() => onChange([...rows, emptyBenefit()])} className={quietBtn}><Plus className="h-4 w-4" strokeWidth={2.4} /> Add benefit</button>
      )}
    </>
  );
}
