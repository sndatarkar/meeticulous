// Shared FAQ editor modal — used by Needs Answer (promote a gap), Auto-saved
// (promote a reused answer, evicting the cache row), and Final FAQs (add / edit).
// initial: { pattern, answer, category, editingId?, gapId?, cacheId? }
import { useState } from 'react';
import toast from 'react-hot-toast';
import { adminCreateBotFaq, adminUpdateBotFaq } from '../../../services/api';
import { Btn } from '../../../components/admin/ui';
import { FIELD } from '../pageBits';

const CATEGORIES = ['General', 'Bookings', 'Payments', 'Account', 'Hosts', 'Refunds', 'Onboarding', 'Technical'];

export default function FaqModal({ initial, onClose, onSaved }) {
  const [pattern, setPattern] = useState(initial.pattern || '');
  const [answer, setAnswer] = useState(initial.answer || '');
  const [category, setCategory] = useState(initial.category || 'General');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const p = pattern.trim(); const a = answer.trim();
    if (!p || !a) { toast.error('Question and answer are required'); return; }
    setBusy(true);
    try {
      if (initial.editingId) {
        await adminUpdateBotFaq(initial.editingId, { pattern: p, answer: a, category });
        toast.success('FAQ updated');
      } else {
        await adminCreateBotFaq({ pattern: p, answer: a, category, gapId: initial.gapId, cacheId: initial.cacheId });
        toast.success('Saved to FAQs');
      }
      onSaved();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Save failed');
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 !mt-0 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={initial.editingId ? 'Edit FAQ' : 'New FAQ'} className="adm-card max-h-full w-full max-w-lg overflow-y-auto rounded-md p-5">
        <h2 className="mb-4 text-lg font-bold adm-t1">{initial.editingId ? 'Edit FAQ' : 'New FAQ'}</h2>

        <label className="mb-1 block text-[12px] font-medium adm-t2">Question / trigger phrase (matched as a substring of the visitor's question)</label>
        <input value={pattern} onChange={(e) => setPattern(e.target.value)} autoFocus
          placeholder="e.g. how do i reset my password"
          className={`${FIELD} mb-4`} />

        <label className="mb-1 block text-[12px] font-medium adm-t2">Category</label>
        <input list="faq-cats" value={category} onChange={(e) => setCategory(e.target.value)}
          className={`${FIELD} mb-4`} />
        <datalist id="faq-cats">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>

        <label className="mb-1 block text-[12px] font-medium adm-t2">Answer (markdown; served verbatim, no AI)</label>
        <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} rows={5}
          placeholder="Keep prices/policy OUT — link the docs instead so it can't go stale."
          className={`${FIELD} mb-4 !h-auto py-2`} />

        <div className="flex justify-end gap-2">
          <Btn size="sm" variant="outline" onClick={onClose}>Cancel</Btn>
          <Btn size="sm" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Btn>
        </div>
      </div>
    </div>
  );
}
