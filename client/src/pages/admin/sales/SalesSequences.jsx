import { useEffect, useState } from 'react';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { PageHeader, Card, Btn, Badge, StatRow, Tabs, FilterBar, SearchBox, Skeleton, openDetail } from '../../../components/admin/ui';
import SequenceFlow from '../../../components/admin/SequenceFlow';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import { crmListSequences, crmCreateSequence, crmListTemplates } from '../../../services/api';
import toast from 'react-hot-toast';
import { count } from './salesConstants';
import { Empty } from './EmptyState';

// Drip sequences the lifecycle engine (and manual enrolment) fire step by step
// through the gated send queue. Names matching the engine's SEQ constants
// (e.g. "New Lead nurture") are auto-enrolled; any others are manual-enrol only.
//
// `audience` scopes the page (v3.160): 'customer' = host lifecycle (Growth),
// 'lead' = cold acquisition drips (Marketing). The list is filtered server-side
// by this value; new sequences created here are stamped with it.

const CHANNELS = ['email', 'whatsapp'];
const CHANNEL_LABEL = { email: 'Email', whatsapp: 'WhatsApp' };
const CHECK = 'h-4 !min-h-0 !w-4 accent-[var(--mt-maroon)]';

const stepsOf = (seq) => [...(seq.crm_sequence_steps || [])].sort((a, b) => a.step_no - b.step_no);
const stepText = (st) => (st.channel === 'whatsapp' ? st.template_key : st.subject) || '';
const stopsOn = (seq) => [seq.stop_on_reply && 'reply', seq.stop_on_convert && 'convert'].filter(Boolean).join(', ') || 'never';
const plural = (n, word) => `${count(n)} ${word}${n === 1 ? '' : 's'}`;

const openSequence = (seq) => {
  const steps = stepsOf(seq);
  openDetail({
    title: seq.name, subtitle: 'Sequence', icon: 'swap', badge: seq.is_active ? 'Active' : 'Inactive', badgeTone: seq.is_active ? 'ok' : 'neutral',
    value: count(steps.length), caption: steps.length === 1 ? 'Step' : 'Steps', description: seq.description || undefined,
    fields: [
      { label: 'Email steps', value: count(steps.filter((s) => s.channel === 'email').length) },
      { label: 'WhatsApp steps', value: count(steps.filter((s) => s.channel === 'whatsapp').length) },
      { label: 'Time from first to last step', value: `${count(steps.slice(1).reduce((a, s) => a + (s.delay_hours || 0), 0))} hours` },
      { label: 'Stops on', value: stopsOn(seq) },
    ],
    content: <Card><h3 className="!mb-4 text-sm font-bold adm-t1">Flow</h3><SequenceFlow seq={seq} /></Card>,
  });
};

export default function SalesSequences({
  audience = null,
  title = 'Sequences',
  subtitle = 'Automated drip journeys. Steps fire through the gated send queue — nothing sends while the CRM kill-switch is off.',
}) {
  const [sequences, setSequences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [state, setState] = useState('all');
  const [openId, setOpenId] = useState(null); // sequence whose flowchart is expanded

  const load = () => crmListSequences(audience)
    .then(({ data }) => { setSequences(Array.isArray(data) ? data : []); setFailed(false); })
    .catch(() => { setSequences([]); setFailed(true); })
    .finally(() => setLoading(false));
  useEffect(() => { setLoading(true); load(); }, [audience]); // eslint-disable-line react-hooks/exhaustive-deps

  const on = sequences.filter((x) => x.is_active);
  const off = sequences.length - on.length;
  const steps = sequences.flatMap(stepsOf);
  const wa = steps.filter((x) => x.channel === 'whatsapp').length;
  const num = (n) => count(failed ? null : n);
  const panel = (d) => (failed ? undefined : () => openDetail({ subtitle: title, ...d }));
  const cards = [
    { label: 'Total sequences', icon: 'swap', value: num(sequences.length), sub: failed ? undefined : `${plural(steps.length, 'step')} in all`,
      info: 'Every sequence made for this audience, active or not.',
      onClick: panel({ title: 'Total sequences', icon: 'swap', value: num(sequences.length), caption: 'Active and inactive',
        share: { title: 'Steps in each sequence', unit: 'count', items: sequences.map((x) => ({ label: x.name, value: stepsOf(x).length })) } }) },
    { label: 'Active', icon: 'play', iconColor: 'green', value: num(on.length), sub: failed ? undefined : `${count(off)} inactive`,
      info: 'Sequences that are switched on. Messages still wait for the send switch.',
      onClick: panel({ title: 'Active sequences', icon: 'play', value: num(on.length), caption: 'Switched on',
        share: { title: 'Active and inactive', unit: 'count', items: [{ label: 'Active', value: on.length }, { label: 'Inactive', value: off }] },
        fields: on.map((x) => ({ label: x.name, value: plural(stepsOf(x).length, 'step') })) }) },
    { label: 'WhatsApp steps', icon: 'chat', iconColor: 'amber', value: num(wa), sub: failed ? undefined : plural(steps.length - wa, 'email step'),
      info: 'Steps that send a WhatsApp template. The rest are emails, which count towards the daily email limit.',
      onClick: panel({ title: 'Steps by channel', icon: 'chat', value: num(steps.length), caption: 'Steps in all',
        share: { title: 'By channel', unit: 'count', items: [{ label: 'WhatsApp', value: wa }, { label: 'Email', value: steps.length - wa }] } }) },
  ];

  const term = q.trim().toLowerCase();
  const shown = sequences.filter((x) => (state === 'all' || (state === 'active') === !!x.is_active)
    && (!term || [x.name, x.description, ...stepsOf(x).map(stepText)].some((t) => (t || '').toLowerCase().includes(term))));
  const add = <Btn size="sm" icon="plus" onClick={() => setShowNew(true)}>New sequence</Btn>;

  return (
    <>
      <div className="space-y-5">
        <PageHeader title={title} subtitle={subtitle} actions={add} />
        {failed && (
          <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[13px]">
            <span>Could not load the sequences. Check your connection and try again.</span>
            <Btn size="sm" variant="outline" icon="refresh" onClick={() => { setLoading(true); load(); }}>Try again</Btn>
          </div>
        )}
        <StatRow loading={loading} cards={cards} />

        {loading ? (
          <div role="status" aria-busy="true" className="space-y-3">
            <span className="sr-only">Loading sequences…</span>
            {[1, 2, 3].map((n) => <Card key={n}><Skeleton className="h-5 w-48" /><Skeleton className="mt-2 h-4 w-72 max-w-full" /><Skeleton className="mt-4 h-6 w-full" /></Card>)}
          </div>
        ) : failed ? null : sequences.length === 0 ? (
          <Card className="!p-0"><Empty title="No sequences yet" hint={`Build a set of messages once, then enrol ${audience === 'lead' ? 'leads' : 'hosts'} into it from the lead panel.`}>{add}</Empty></Card>
        ) : (
          <>
            <FilterBar className="!mb-0">
              <SearchBox className="min-w-[220px] flex-1" placeholder="Search name, trigger or message…" value={q} onChange={setQ} />
              <Tabs label="Sequences to show" value={state} onChange={setState} options={[['all', 'All', sequences.length], ['active', 'Active', on.length], ['inactive', 'Inactive', off]]} />
            </FilterBar>
            {shown.length === 0
              ? <Card className="!p-0"><Empty title="No sequences match" hint="Try another word or show all."><Btn size="sm" variant="outline" onClick={() => { setQ(''); setState('all'); }}>Clear filters</Btn></Empty></Card>
              : (
                <div className="space-y-3">
                  {shown.map((x) => <SequenceCard key={x.id} seq={x} open={openId === x.id} onToggle={() => setOpenId(openId === x.id ? null : x.id)} />)}
                </div>
              )}
          </>
        )}
      </div>

      {showNew && <NewSequenceModal audience={audience} onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); load(); }} />}
    </>
  );
}

function SequenceCard({ seq, open, onToggle }) {
  const steps = stepsOf(seq);
  const channels = [...new Set(steps.map((x) => CHANNEL_LABEL[x.channel] || x.channel))];
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">{seq.name}</h2>
            <Badge tone={seq.is_active ? 'ok' : 'neutral'}>{seq.is_active ? 'Active' : 'Inactive'}</Badge>
          </div>
          {seq.description && <p className="mt-0.5 text-[13px] adm-t2">{seq.description}</p>}
          <p className="mt-1 text-[12px] adm-t3">{plural(steps.length, 'step')} · {channels.join(', ') || 'No channel'} · Stops on: {stopsOn(seq)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Btn size="sm" variant="ghost" icon="info" aria-label={`Details of ${seq.name}`} onClick={() => openSequence(seq)}>Details</Btn>
          <Btn size="sm" variant="outline" icon={open ? 'chevU' : 'chevD'} aria-expanded={open} aria-label={`${open ? 'Hide' : 'View'} flow of ${seq.name}`} onClick={onToggle}>{open ? 'Hide flow' : 'View flow'}</Btn>
        </div>
      </div>

      {open ? (
        <div className="mt-4 border-t adm-border pt-4"><SequenceFlow seq={seq} /></div>
      ) : steps.length > 0 && (
        <ol className="mt-3 flex flex-wrap gap-1.5">
          {steps.map((st) => (
            <li key={st.id || st.step_no} className="inline-flex max-w-full items-center gap-1.5 rounded-xs border adm-border bg-[var(--adm-hover)] px-2 py-1 text-[12px] adm-t2">
              <Ic d={st.channel === 'whatsapp' ? IC.chat : IC.mail} size={12} className="shrink-0 adm-t3" />
              <span className="truncate">{st.step_no}. {stepText(st) || CHANNEL_LABEL[st.channel] || st.channel}</span>
              <span className="shrink-0 tabular-nums adm-t3">+{st.delay_hours}h</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

const emptyStep = () => ({ channel: 'email', delay_hours: 0, template_key: '', subject: '', body: '' });

function NewSequenceModal({ audience, onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', description: '', stop_on_reply: true, stop_on_convert: true });
  const [steps, setSteps] = useState([emptyStep()]);
  const [waTemplates, setWaTemplates] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => { crmListTemplates('whatsapp').then(({ data }) => setWaTemplates(Array.isArray(data) ? data : [])).catch(() => {}); }, []);

  const setStep = (i, k, v) => setSteps(steps.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const addStep = () => setSteps([...steps, emptyStep()]);
  const removeStep = (i) => setSteps(steps.filter((_, j) => j !== i));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name required');
    for (const s of steps) {
      if (s.channel === 'whatsapp' && !s.template_key) return toast.error('Pick a WhatsApp template for every WhatsApp step');
      if (s.channel === 'email' && (!s.subject.trim() || !s.body.trim())) return toast.error('Email steps need a subject and body');
    }
    setBusy(true);
    try {
      await crmCreateSequence({
        name: form.name.trim(), description: form.description.trim(),
        audience: audience === 'lead' ? 'lead' : 'customer', // stamp the page's audience
        stop_on_reply: form.stop_on_reply, stop_on_convert: form.stop_on_convert,
        steps: steps.map((s) => ({
          channel: s.channel, delay_hours: Number(s.delay_hours) || 0,
          template_key: s.channel === 'whatsapp' ? s.template_key : null,
          subject: s.channel === 'email' ? s.subject : null,
          body: s.channel === 'email' ? s.body : null,
        })),
      });
      toast.success('Sequence created');
      onCreated();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not save'); } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-auto">
        <div onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between mb-4">
            <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">New sequence</h2>
            <button type="button" aria-label="Close" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.x} size={16} /></button>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="fb-input text-sm" placeholder="Name (e.g. New Lead nurture)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <input className="fb-input text-sm" placeholder="Description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="flex gap-4 text-[12px] adm-t2">
              <label className="flex items-center gap-1.5"><input type="checkbox" className={CHECK} checked={form.stop_on_reply} onChange={(e) => setForm({ ...form, stop_on_reply: e.target.checked })} /> Stop on reply</label>
              <label className="flex items-center gap-1.5"><input type="checkbox" className={CHECK} checked={form.stop_on_convert} onChange={(e) => setForm({ ...form, stop_on_convert: e.target.checked })} /> Stop on convert</label>
            </div>

            <div className="space-y-2">
              <p className="text-[12px] font-medium adm-t2">Steps (fire in order; delay is from the previous step)</p>
              {steps.map((s, i) => (
                <div key={i} className="rounded-sm border adm-border p-3 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[12px] font-semibold adm-t3">Step {i + 1}</span>
                    <MeetDropdown size="sm" className="w-28" value={s.channel} onChange={(v) => setStep(i, 'channel', v)} ariaLabel={`Step ${i + 1} channel`} options={CHANNELS} />
                    <label className="text-[12px] adm-t3 flex items-center gap-1">wait
                      <input type="number" min="0" className="fb-input text-xs !py-1 w-16" value={s.delay_hours} onChange={(e) => setStep(i, 'delay_hours', e.target.value)} /> h
                    </label>
                    {steps.length > 1 && <button type="button" className="ml-auto inline-flex items-center gap-1 text-[12px] text-maroon adm-focus sm:!min-h-0" onClick={() => removeStep(i)}><Ic d={IC.trash} size={12} />Remove</button>}
                  </div>
                  {s.channel === 'whatsapp' ? (
                    <MeetDropdown value={s.template_key} onChange={(v) => setStep(i, 'template_key', v)} placeholder="Pick an approved WhatsApp template…" ariaLabel={`Step ${i + 1} WhatsApp template`} options={waTemplates.map((t) => ({ value: t.name, label: `${t.label} (${t.name})` }))} />
                  ) : (
                    <>
                      <input className="fb-input text-sm w-full" placeholder="Subject — {{first_name}} supported" value={s.subject} onChange={(e) => setStep(i, 'subject', e.target.value)} />
                      <textarea className="fb-input text-sm w-full" rows={3} placeholder="HTML body — {{first_name}}, {{business_name}}, {{booking_link}}…" value={s.body} onChange={(e) => setStep(i, 'body', e.target.value)} />
                    </>
                  )}
                </div>
              ))}
              <button type="button" className="inline-flex items-center gap-1 text-[12px] font-semibold text-maroon adm-focus sm:!min-h-0" onClick={addStep}><Ic d={IC.plus} size={12} />Add step</button>
              <p className="text-[12px] adm-t3">WhatsApp steps send with no variables (template-only). Personalise with email steps.</p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Btn variant="outline" size="sm" type="button" onClick={onClose}>Cancel</Btn>
              <Btn size="sm" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Create sequence'}</Btn>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
