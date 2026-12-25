// Auto-saved — answers Bolt cached and reuses automatically. Each is editable:
// the pencil opens the FAQ editor pre-filled; saving promotes it to a Final FAQ
// and evicts the cache row (it "moves" out of here). No delete/clear — the cache
// self-manages from traffic.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminListBotCache } from '../../../services/api';
import { Badge, Btn, Pager, FilterBar, SearchBox, usePaged } from '../../../components/admin/ui';
import AdminEmptyState from '../../../components/admin/AdminEmptyState';
import { IC } from '../../../components/admin/icons';
import { LoadError } from '../pageBits';
import FaqModal from './FaqModal';
import { CardGrid, CardGridSkeleton, hit } from './boltBits';

export default function AutoSavedPage() {
  const [cache, setCache] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [modal, setModal] = useState(null);
  const [q, setQ] = useState('');

  const load = async () => {
    setLoading(true); setFailed(false);
    try { const { data } = await adminListBotCache(); setCache(data.cache || []); }
    catch { toast.error('Could not load'); setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const { rows, pager } = usePaged(cache.filter((c) => hit(q, c.question, c.answer)), 9, q);

  if (loading) return <CardGridSkeleton />;
  if (failed) return <LoadError onRetry={load}>Could not load the saved answers.</LoadError>;
  if (cache.length === 0) return <AdminEmptyState icon={IC.refresh} title="No reused answers yet" description="Fills as questions get answered (needs the Voyage key live)." />;

  return (
    <>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search saved answers" className="w-full sm:w-72" />
        <p className="text-[12px] adm-t3 sm:ml-auto">{cache.length} reused answers · edit one to promote it into a Final FAQ.</p>
      </FilterBar>
      <CardGrid rows={rows} pager={<Pager {...pager} noun="answers" />}>
        {(c) => (
          <>
            <div className="mb-2"><Badge tone={c.hits > 0 ? 'ok' : 'neutral'}>used {c.hits} time{c.hits === 1 ? '' : 's'}</Badge></div>
            <p className="text-[13px] font-semibold adm-t1" title={c.question}>{c.question}</p>
            <p className="mt-1 flex-1 text-[12px] leading-relaxed adm-t3">{c.answer.slice(0, 160)}{c.answer.length > 160 ? '…' : ''}</p>
            <div className="mt-3 flex justify-end">
              <Btn size="sm" variant="outline" icon="pencil" title="Edit and save as a Final FAQ"
                onClick={() => setModal({ pattern: (c.question || '').toLowerCase().slice(0, 120), answer: c.answer, category: 'General', cacheId: c.id })}>Edit &amp; save to FAQ</Btn>
            </div>
          </>
        )}
      </CardGrid>
      {modal && <FaqModal initial={modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </>
  );
}
