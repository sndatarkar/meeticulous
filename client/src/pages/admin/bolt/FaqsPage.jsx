// Final FAQs — the deterministic answer layer, shown as a table. Edit changes the
// answer (modal); toggle pauses; delete removes. A row opens the full answer.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminListBotFaqs, adminUpdateBotFaq, adminDeleteBotFaq } from '../../../services/api';
import { Badge, Btn, Card, Table, TableSkeleton, Pager, Tabs, FilterBar, SearchBox, usePaged, openDetail } from '../../../components/admin/ui';
import FaqModal from './FaqModal';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';
import { LoadError, Empty, H2 } from '../pageBits';
import { hit } from './boltBits';

export default function FaqsPage() {
  const [faqs, setFaqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [modal, setModal] = useState(null);
  const [state, setState] = useState('all');
  const [q, setQ] = useState('');

  const load = async () => {
    setLoading(true); setFailed(false);
    try { const { data } = await adminListBotFaqs(); setFaqs(data.faqs || []); }
    catch { toast.error('Could not load FAQs'); setFailed(true); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const toggle = async (f) => {
    try { await adminUpdateBotFaq(f.id, { enabled: !f.enabled }); load(); }
    catch { toast.error('Toggle failed'); }
  };
  const remove = async (f) => {
    if (!await confirmDialog(`Delete FAQ "${f.pattern}"?`)) return;
    try { await adminDeleteBotFaq(f.id); toast.success('Deleted'); load(); }
    catch { toast.error('Delete failed'); }
  };
  const edit = (f) => setModal({ pattern: f.pattern, answer: f.answer, category: f.category || 'General', editingId: f.id });

  const openFaq = (f) => openDetail({
    title: f.pattern, subtitle: 'Tithi FAQ', icon: 'help', badge: f.enabled ? 'Live' : 'Paused', badgeTone: f.enabled ? 'ok' : 'neutral',
    fields: [{ label: 'Category', value: f.category || 'General' }],
    content: <Card><h3 className={H2}>Answer</h3><p className="mt-2 whitespace-pre-wrap break-words text-[13px] leading-relaxed adm-t2">{f.answer}</p></Card>,
    actions: [
      { label: f.enabled ? 'Pause' : 'Make live', variant: 'outline', onClick: () => toggle(f) },
      { label: 'Edit answer', onClick: () => edit(f) },
    ],
  });

  const live = faqs.filter((f) => f.enabled).length;
  const { rows, pager } = usePaged(faqs.filter((f) => (state === 'all' || (state === 'live') === !!f.enabled) && hit(q, f.pattern, f.answer, f.category)), 10, `${state}|${q}`);

  const columns = [
    { key: 'pattern', label: 'Question', render: (f) => (
      <div className="min-w-[200px] max-w-xl">
        <p className="font-semibold adm-t1">{f.pattern}</p>
        <p className="mt-0.5 truncate text-[12px] adm-t3">{f.answer}</p>
      </div>
    ) },
    { key: 'category', label: 'Category', render: (f) => <Badge tone="neutral">{f.category || 'General'}</Badge> },
    { key: 'enabled', label: 'Status', render: (f) => <Badge tone={f.enabled ? 'ok' : 'neutral'}>{f.enabled ? 'Live' : 'Paused'}</Badge> },
    { key: 'actions', label: '', className: 'text-right', render: (f) => (
      <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
        <Btn size="sm" variant="outline" icon="pencil" onClick={() => edit(f)}>Edit</Btn>
        <Btn size="sm" variant="outline" icon={f.enabled ? 'pause' : 'play'} onClick={() => toggle(f)}>{f.enabled ? 'Pause' : 'Make live'}</Btn>
        <Btn size="sm" variant="outline" icon="trash" className="!text-[color:var(--adm-accent)]" onClick={() => remove(f)}>Delete</Btn>
      </div>
    ) },
  ];

  return (
    <>
      <FilterBar>
        <SearchBox value={q} onChange={setQ} placeholder="Search FAQs" className="w-full sm:w-72" />
        <Tabs label="FAQ status" value={state} onChange={setState}
          options={loading || failed ? [['all', 'All'], ['live', 'Live'], ['paused', 'Paused']] : [['all', 'All', faqs.length], ['live', 'Live', live], ['paused', 'Paused', faqs.length - live]]} />
        <Btn size="sm" icon="plus" className="sm:ml-auto" onClick={() => setModal({ pattern: '', answer: '', category: 'General' })}>Add FAQ</Btn>
      </FilterBar>
      {loading ? <TableSkeleton rows={6} cols={4} />
        : failed ? <LoadError onRetry={load}>Could not load the FAQs.</LoadError>
          : <Table columns={columns} rows={rows} rowKey={(f) => f.id} onRowClick={openFaq} footer={<Pager {...pager} noun="FAQs" />}
              empty={<Empty>{faqs.length ? 'No FAQ matches. Try another word or tab.' : 'No FAQs yet. Add one, or promote a gap from Needs Answer.'}</Empty>} />}
      {modal && <FaqModal initial={modal} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
    </>
  );
}
