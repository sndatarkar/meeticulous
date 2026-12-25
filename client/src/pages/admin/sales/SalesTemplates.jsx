import { useEffect, useState } from 'react';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { PageHeader, Card, Btn, Badge, StatRow, Tabs, FilterBar, SearchBox, Table, TableSkeleton, Pager, usePaged, openDetail } from '../../../components/admin/ui';
import { crmListTemplates, crmCreateTemplate, crmDeleteTemplate } from '../../../services/api';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';
import { count } from './salesConstants';
import { Empty } from './EmptyState';
import { toastError } from '../../../utils/toastError';

const CATEGORIES = ['first_outreach', 'follow_up', 'demo', 'trial', 'activation', 'payment', 'winback', 'announcement', 'custom'];
const human = (k) => (k || 'other').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const slots = (t) => (t.variables || []).map((v, i) => `${i + 1}. ${v.label || v.key}`);
const CHANNEL = { whatsapp: 'WhatsApp', email: 'Email' };

export default function SalesTemplates() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [channel, setChannel] = useState('all');

  const load = () => crmListTemplates()
    .then(({ data }) => { setTemplates(Array.isArray(data) ? data : []); setFailed(false); })
    .catch(() => { setTemplates([]); setFailed(true); })
    .finally(() => setLoading(false));

  useEffect(() => { load(); }, []);

  const del = async (id) => {
    if (!await confirmDialog('Remove this template from the picker?')) return;
    try { await crmDeleteTemplate(id); load(); } catch (err) { toastError(err, 'That didn’t go through. Please try again.'); }
  };

  const wa = templates.filter((t) => t.channel === 'whatsapp');
  const email = templates.filter((t) => t.channel === 'email');

  // The message as it is saved, with its slots still showing. Shown as text, never run as HTML.
  const preview = (t) => openDetail({
    title: t.label, subtitle: `${CHANNEL[t.channel] || t.channel} template`, icon: t.channel === 'email' ? 'mail' : 'chat', badge: human(t.category),
    fields: [
      { label: t.channel === 'whatsapp' ? 'Approved AiSensy name' : 'Name', value: t.name },
      ...(t.channel === 'email' ? [{ label: 'Subject', value: t.subject || '—' }] : [{ label: 'Slots', value: slots(t).join(', ') || 'None' }]),
    ],
    content: (
      <Card>
        <h3 className="!mb-3 text-sm font-bold adm-t1">Message</h3>
        {t.body
          ? <pre className="whitespace-pre-wrap break-words rounded-sm border adm-border bg-[var(--adm-hover)] p-3 font-sans text-[13px] adm-t2">{t.body}</pre>
          : <p className="text-[13px] adm-t3">{t.channel === 'whatsapp' ? 'The wording is kept in AiSensy, under the approved name above.' : 'No message saved.'}</p>}
      </Card>
    ),
  });

  const num = (n) => count(failed ? null : n);
  const byCategory = (list) => Object.entries(list.reduce((m, t) => ({ ...m, [human(t.category)]: (m[human(t.category)] || 0) + 1 }), {})).map(([label, value]) => ({ label, value }));
  const card = (label, icon, iconColor, list, sub, info) => ({ label, icon, iconColor, value: num(list.length), sub, info,
    onClick: failed ? undefined : () => openDetail({ title: label, subtitle: 'Message templates', icon, value: num(list.length), caption: 'In the picker', share: { title: 'By category', unit: 'count', items: byCategory(list) } }) });
  const cards = [
    card('Total templates', 'layers', undefined, templates, 'Shown in the send picker', 'Every template your team can pick when they message a lead.'),
    card('WhatsApp', 'chat', 'green', wa, 'Must be approved in AiSensy', 'The name must be the exact approved AiSensy campaign name, or the message will not go out.'),
    card('Email', 'mail', 'amber', email, 'Reusable subject and body', 'Saved emails with a subject and HTML body.'),
  ];

  const term = q.trim().toLowerCase();
  const shown = templates.filter((t) => (channel === 'all' || t.channel === channel)
    && (!term || [t.label, t.name, human(t.category), t.subject].some((x) => (x || '').toLowerCase().includes(term))));
  const { rows, pager } = usePaged(shown, 10, `${channel}|${q}`);
  const columns = [
    { key: 'label', label: 'Template', render: (t) => <div className="min-w-0"><p className="font-semibold adm-t1">{t.label}</p><p className="text-[12px] adm-t3">{t.name}</p></div> },
    { key: 'channel', label: 'Channel', render: (t) => <Badge tone={t.channel === 'whatsapp' ? 'ok' : 'info'}>{CHANNEL[t.channel] || t.channel}</Badge> },
    { key: 'category', label: 'Category', render: (t) => <span className="whitespace-nowrap">{human(t.category)}</span> },
    { key: 'detail', label: 'Subject or slots', render: (t) => <p className="max-w-[320px] truncate">{(t.channel === 'email' ? t.subject : slots(t).join('  ')) || '—'}</p> },
    { key: 'actions', label: <span className="sr-only">Actions</span>, className: 'text-right', render: (t) => (
      <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
        <Btn size="sm" variant="outline" icon="eye" aria-label={`Preview ${t.label}`} onClick={() => preview(t)}>Preview</Btn>
        <Btn size="sm" variant="ghost" icon="trash" className="!text-[color:var(--adm-accent)]" aria-label={`Remove ${t.label}`} onClick={() => del(t.id)}>Remove</Btn>
      </div>) },
  ];
  const add = <Btn size="sm" icon="plus" onClick={() => setShowNew(true)}>New template</Btn>;

  return (
    <>
      <div className="space-y-5">
        <PageHeader title="Message templates" subtitle="Approved WhatsApp templates and saved emails your team sends from."
          actions={<><a href="/admin/sales/sequences" className="inline-flex items-center gap-1 text-[13px] font-semibold text-maroon hover:underline">Sequences<Ic d={IC.arrow} size={14} /></a>{add}</>} />
        {failed && (
          <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[13px]">
            <span>Could not load the templates. Check your connection and try again.</span>
            <Btn size="sm" variant="outline" icon="refresh" onClick={() => { setLoading(true); load(); }}>Try again</Btn>
          </div>
        )}
        <StatRow loading={loading} cards={cards} />
        <FilterBar className="!mb-0">
          <SearchBox className="min-w-[220px] flex-1" placeholder="Search name, category or subject…" value={q} onChange={setQ} />
          <Tabs label="Channel" value={channel} onChange={setChannel} options={[['all', 'All', loading || failed ? null : templates.length], ['whatsapp', 'WhatsApp', loading || failed ? null : wa.length], ['email', 'Email', loading || failed ? null : email.length]]} />
        </FilterBar>
        {loading ? <TableSkeleton rows={5} cols={5} /> : failed ? null : (
          <Table columns={columns} rows={rows} rowKey={(t) => t.id} onRowClick={preview} footer={<Pager {...pager} noun="templates" />}
            empty={templates.length === 0
              ? <Empty title="No templates yet" hint="Save a message once and your team can send it from any lead.">{add}</Empty>
              : <Empty title="No templates match" hint="Try another word or channel."><Btn size="sm" variant="outline" onClick={() => { setQ(''); setChannel('all'); }}>Clear filters</Btn></Empty>} />
        )}
      </div>

      {showNew && <NewTemplateModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} />}
    </>
  );
}

function NewTemplateModal({ onClose, onCreated }) {
  const [channel, setChannel] = useState('whatsapp');
  const [form, setForm] = useState({ name: '', label: '', category: 'first_outreach', subject: '', body: '' });
  const [vars, setVars] = useState([{ key: '', label: '', example: '' }]);
  const [busy, setBusy] = useState(false);

  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  const setVar = (i, k, val) => setVars(vars.map((v, j) => (j === i ? { ...v, [k]: val } : v)));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.label.trim()) return toast.error('Name and label required');
    setBusy(true);
    try {
      const variables = channel === 'whatsapp'
        ? vars.filter((v) => v.key.trim()).map((v) => ({ key: v.key.trim(), label: v.label.trim() || v.key.trim(), example: v.example.trim() }))
        : [];
      await crmCreateTemplate({ channel, name: form.name, label: form.label, category: form.category, variables, subject: form.subject, body: form.body });
      toast.success('Template saved');
      onCreated();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not save'); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <Card className="w-full max-w-lg max-h-[90vh] overflow-auto">
        <div onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">New template</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.x} size={16} /></button>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <Tabs label="Channel" value={channel} onChange={setChannel} options={[['whatsapp', 'WhatsApp'], ['email', 'Email']]} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[12px] font-medium adm-t2 mb-1">{channel === 'whatsapp' ? 'Approved AiSensy name' : 'Internal key/name'}</label>
                <input className="fb-input text-sm" placeholder={channel === 'whatsapp' ? 'e.g. sales_first_outreach' : 'e.g. cold_intro'} {...f('name')} />
              </div>
              <div>
                <label className="block text-[12px] font-medium adm-t2 mb-1">Label</label>
                <input className="fb-input text-sm" placeholder="Shown in picker" {...f('label')} />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-medium adm-t2 mb-1">Category</label>
              <MeetDropdown value={form.category} onChange={(v) => setForm({ ...form, category: v })} ariaLabel="Category" options={CATEGORIES.map((c) => ({ value: c, label: human(c) }))} />
            </div>

            {channel === 'whatsapp' ? (
              <div>
                <label className="block text-[12px] font-medium adm-t2 mb-1">Variable slots (in template order)</label>
                <div className="space-y-2">
                  {vars.map((v, i) => (
                    <div key={i} className="grid grid-cols-3 gap-2">
                      <input className="fb-input text-xs" placeholder="key (first_name)" value={v.key} onChange={(e) => setVar(i, 'key', e.target.value)} />
                      <input className="fb-input text-xs" placeholder="label" value={v.label} onChange={(e) => setVar(i, 'label', e.target.value)} />
                      <input className="fb-input text-xs" placeholder="example" value={v.example} onChange={(e) => setVar(i, 'example', e.target.value)} />
                    </div>
                  ))}
                </div>
                <button type="button" className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-maroon adm-focus sm:!min-h-0" onClick={() => setVars([...vars, { key: '', label: '', example: '' }])}><Ic d={IC.plus} size={12} />Add slot</button>
                <p className="text-[12px] adm-t3 mt-1">Order must match the approved template's variables exactly.</p>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-[12px] font-medium adm-t2 mb-1">Subject</label>
                  <input className="fb-input text-sm" placeholder="Supports {{first_name}}" {...f('subject')} />
                </div>
                <div>
                  <label className="block text-[12px] font-medium adm-t2 mb-1">HTML body</label>
                  <textarea className="fb-input text-sm" rows={5} placeholder="HTML — {{first_name}}, {{business_name}}…" {...f('body')} />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <Btn variant="outline" size="sm" type="button" onClick={onClose}>Cancel</Btn>
              <Btn size="sm" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save template'}</Btn>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
