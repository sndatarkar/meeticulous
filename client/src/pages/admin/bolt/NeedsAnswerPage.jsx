// Needs Answer — Bolt's open to-do list (couldn't answer / got a thumbs down), shown as
// cards. "Make FAQ" opens the editor modal; saving promotes the gap
// to a FAQ (server marks it resolved) and it drops off this list.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminListBotGaps, adminResolveBotGap } from '../../../services/api';
import { Badge, Btn, Pager, Tabs, FilterBar, SearchBox, usePaged } from '../../../components/admin/ui';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import { IC } from '../../../components/admin/icons';
import { LoadError } from '../pageBits';
import FaqModal from './FaqModal';
import { CardGrid, CardGridSkeleton, fmtDate, hit } from './boltBits';

const REASON_TONE = { escalated: 'warn', thumbs_down: 'danger' };
const kindOf = (g) => (g.reason === 'thumbs_down' ? 'disliked' : g.reason === 'ai_answered' ? 'repeated' : 'gave-up');

export default function NeedsAnswerPage() {
  const [gaps, setGaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [modal, setModal] = useState(null); // FaqModal `initial` or null
  const [kind, setKind] = useState('all');
  const [q, setQ] = useState('');

  const load = async () => {
    setLoading(true); setFailed(false);
    try { const { data } = await adminListBotGaps({ status: 'open' }); setGaps(data.gaps || []); }
    catch { toast.error('Could not load'); setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  // Asked several times and answered by the AI. Approved answers live in the code
  // (server/data/savedAnswers), so this only clears it from the list.
  const markDone = async (g) => {
    try { await adminResolveBotGap(g.id, { resolved: true, ids: g.ids }); load(); }
    catch { toast.error('Could not save'); }
  };

  const makeFaq = (g) => setModal({
    pattern: (g.question || '').toLowerCase().slice(0, 120),
    answer: g.question ? '' : (g.downvoted_answer || ''),
    gapId: g.id,
  });

  const shown = gaps.filter((g) => (kind === 'all' || kindOf(g) === kind) && hit(q, g.question, g.downvoted_answer));
  const { rows, pager } = usePaged(shown, 9, `${kind}|${q}`);

  if (loading) return <CardGridSkeleton />;
  if (failed) return <LoadError onRetry={load}>Could not load the open questions.</LoadError>;
  if (gaps.length === 0) return <AdminEmptyState icon={IC.checkCircle} title="Nothing here" description="Tithi is answering everything." />;

  const count = (k) => gaps.filter((g) => kindOf(g) === k).length;
  return (
    <>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search questions" className="w-full sm:w-72" />
        <Tabs label="Reason" value={kind} onChange={setKind}
          options={[['all', 'All', gaps.length], ['gave-up', 'Tithi gave up', count('gave-up')], ['disliked', 'Disliked', count('disliked')], ['repeated', 'Asked often', count('repeated')]]} />
      </FilterBar>
      <CardGrid rows={rows} pager={<Pager {...pager} noun="questions" />}>
        {(g) => (
          <>
            <div className="mb-2 flex items-center gap-2">
              <Badge tone={REASON_TONE[g.reason] || 'neutral'}>{g.reason === 'ai_answered' ? `Asked ${g.times} times` : g.reason === 'thumbs_down' ? 'Answer Disliked' : 'Tithi Gave Up'}</Badge>
              <span className="ml-auto text-[12px] adm-t3">{fmtDate(g.created_at)}</span>
            </div>
            <p className="flex-1 text-[13px] leading-relaxed adm-t1">
              {g.question || (g.downvoted_answer
                ? <span className="adm-t2">Downvoted answer: “{g.downvoted_answer.slice(0, 180)}{g.downvoted_answer.length > 180 ? '…' : ''}”</span>
                : <span className="adm-t3">—</span>)}
            </p>
            <div className="mt-3 flex justify-end">
              {g.reason === 'ai_answered'
                ? <Btn size="sm" variant="outline" icon="check" onClick={() => markDone(g)}>Done</Btn>
                : <Btn size="sm" icon="plus" onClick={() => makeFaq(g)}>Make FAQ</Btn>}
            </div>
          </>
        )}
      </CardGrid>
      {modal && <FaqModal initial={modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </>
  );
}
