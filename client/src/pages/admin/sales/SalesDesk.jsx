import { useEffect, useState, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle2 } from '../../../components/admin/MtIcons';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { toastError } from '../../../utils/toastError';
import firstNameOf from '../../../utils/firstName';
import { PageHeader, Card, Skeleton, Badge, Btn } from '../../../components/admin/ui';
import LeadDrawer from './LeadDrawer';
import { ActionModal } from './LeadPanel';
import {
  crmGetDesk, crmGetLead, crmSetStatus, crmSetDnc, crmComeBack, crmLogCall, crmSendEmail, crmAddLeadNote,
  crmListTemplates, crmJobStatus, crmRunJob,
} from '../../../services/api';
import { needsReason, relTime } from './salesConstants';
import ReasonModal from './ReasonModal';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';

// The Sales Desk: one list, one line and one suggested step per lead, worked top to
// bottom. The rows come from GET /admin/crm/desk (deskService); the step is chosen here
// from why the lead is on the list. The work opens under the line. Once someone has been
// contacted they leave the list and come back on the 3rd working day (founder, 2026-12-24),
// or sooner if they reply.
const COME_BACK_DAYS = 3;
const SHORT = 5;   // a longer group shows this many until asked

const GROUPS = [
  { key: 'reply', title: 'Answer these first',  why: 'They wrote to you.' },
  { key: 'due',   title: 'You said you would',  why: 'These are dates you set.' },
  { key: 'talk',  title: 'Worth talking to',    why: 'Strong interest, or quiet for a while.' },
  { key: 'live',  title: 'Help them get live',  why: 'They signed up but have no paid booking yet.' },
];

const DO_LABEL = { email: 'Write email', call: 'Call', snooze: 'Snooze', stop: 'Stop messages', open: 'Open' };

/** One row per lead, in the first group that fits, with its suggested step. */
function toList(desk) {
  const rows = new Map();
  const add = (queue, group) => (desk[queue]?.leads || []).forEach((l) => {
    const isTask = l.reasons?.some((r) => r.startsWith('Follow-up due'));
    const row = rows.get(l.id) || { ...l, reasons: [], group: queue === 'followups' && !isTask ? 'talk' : group };
    row.reasons = [...new Set([...row.reasons, ...(l.reasons || [])])];
    if (queue === 'activation') row.step = l.next_action;
    rows.set(l.id, row);
  });
  add('replies', 'reply'); add('followups', 'due'); add('high_intent', 'talk'); add('activation', 'live'); add('needs_attention', 'talk');
  return [...rows.values()].map((l) => ({ ...l, ...suggest(l) }));
}

function suggest(l) {
  const f = firstNameOf(l.name || l.business_name, 'this lead');
  const write = l.has_email ? 'email' : l.has_phone ? 'call' : 'open';
  if (l.group === 'reply') {
    if (['angry', 'unsubscribe'].includes(l.last_reply_intent)) return { title: `Stop all messages to ${f}?`, act: 'stop' };
    if (l.last_reply_intent === 'not_now') return { title: `Bring ${f} back later`, act: 'snooze' };
    return { title: `Reply to ${f}`, act: write };
  }
  if (l.group === 'live') return { title: l.step.replace(/^Help /, `Help ${f} `).replace(/^Ask them/, `Ask ${f}`), act: write };
  const talk = l.has_phone ? 'call' : write;
  if (l.group === 'due') {
    const task = l.reasons.find((r) => r.startsWith('Follow-up due')).replace(/^Follow-up due:?\s*/, '');
    return { title: !task || /^follow.?up$/i.test(task) ? `Follow up with ${f}` : task, act: talk };
  }
  return { title: `Talk to ${f}`, act: talk };
}

const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const toHtml = (t) => `<p>${esc(t.trim()).replace(/\n/g, '<br>')}</p>`;
const dayOf = (iso) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

// Why the server would not send (services/crm/sendGate.js).
const NOT_SENT = {
  sends_disabled: 'Sending from the CRM is switched off.',
  do_not_contact: 'They asked not to be contacted.',
  invalid_email: 'Their email address does not look right.',
  placeholder_email: 'We only have a placeholder email address for them.',
  email_unsubscribed: 'They unsubscribed from our emails.',
  email_suppressed: 'Emails to them are blocked.',
};

const Field = ({ id, label, as: As = 'input', ...rest }) => (
  <div>
    <label htmlFor={id} className="block text-[13px] font-semibold adm-t1 mb-1">{label}</label>
    <As id={id} className="fb-input w-full text-[13px] adm-t1" {...rest} />
  </div>
);

/** A lead's address or number, fetched only when it is about to be used. */
function Contact({ leadId, field }) {
  const [value, setValue] = useState();
  useEffect(() => {
    let on = true;
    crmGetLead(leadId).then(({ data }) => on && setValue(data?.lead?.[field] || '')).catch(() => on && setValue(null));
    return () => { on = false; };
  }, [leadId, field]);
  if (value === undefined) return <p className="text-[13px] adm-t2">Getting their {field}…</p>;
  if (!value) return <p className="text-[13px] adm-t2">{value === null ? `Couldn't load their ${field}. Open full details to see it.` : `We have no ${field} for them.`}</p>;
  const copy = () => navigator.clipboard.writeText(value).then(() => toast.success('Copied')).catch(() => toast.error('Could not copy'));
  return (
    <p className="flex flex-wrap items-center gap-2">
      <a href={`${field === 'email' ? 'mailto' : 'tel'}:${value}`} className="adm-focus text-[15px] font-semibold text-maroon break-all">{value}</a>
      <Btn type="button" variant="outline" size="sm" onClick={copy}>Copy</Btn>
    </p>
  );
}

const BackLater = () => <p className="text-[13px] adm-t2">They come back on the 3rd working day, or sooner if they reply.</p>;

function EmailPanel({ lead, f, sendingOn, busy, draft, setDraft, run }) {
  const [err, setErr] = useState('');
  if (!sendingOn) {
    return (
      <>
        <p className="text-[13px] adm-t1">Sending from the CRM is switched off. Write to {f} from your own email, then mark it here.</p>
        <Contact leadId={lead.id} field="email" />
        <Btn type="button" className="justify-self-start" disabled={busy}
          onClick={() => run(() => crmAddLeadNote(lead.id, 'Emailed from outside the CRM.'), { done: 'Marked as emailed', comeBack: true })}>I’ve emailed {f}</Btn>
        <BackLater />
      </>
    );
  }
  const send = async (e) => {
    e.preventDefault();
    const { subject = '', message = '' } = draft;
    if (!subject.trim() || !message.trim()) { setErr('Add a subject and a message first.'); return; }
    setErr(await run(async () => {
      const { data } = await crmSendEmail(lead.id, { subject: subject.trim(), html: toHtml(message), text: message.trim() });
      if (!['sent', 'queued'].includes(data?.status)) throw new Error(NOT_SENT[data?.error] || 'The email did not go through.');
    }, { done: 'Email sent', comeBack: true, inline: true }) || '');
  };
  return (
    <form onSubmit={send} className="grid gap-3">
      <Field id={`subject-${lead.id}`} label="Subject" value={draft.subject || ''} onChange={(e) => setDraft({ subject: e.target.value })} />
      <Field id={`message-${lead.id}`} label={`Email to ${f}`} as="textarea" rows={6} value={draft.message || ''} onChange={(e) => setDraft({ message: e.target.value })} />
      {err && <p role="alert" className="text-[13px] font-medium text-[color:var(--adm-danger)]">{err} Your text is still here.</p>}
      <Btn type="submit" className="justify-self-start" disabled={busy}>{busy ? 'Sending…' : `Send email to ${f}`}</Btn>
      <BackLater />
    </form>
  );
}

function CallPanel({ lead, f, busy, draft, setDraft, run }) {
  return (
    <>
      <Contact leadId={lead.id} field="phone" />
      <Field id={`note-${lead.id}`} label="Note (optional)" as="textarea" rows={2} value={draft.note || ''} onChange={(e) => setDraft({ note: e.target.value })} />
      <p className="text-[13px] adm-t2">After the call, choose what happened.</p>
      <div className="flex flex-wrap gap-2">
        {['We spoke', 'No answer'].map((outcome) => (
          <Btn key={outcome} type="button" variant="outline" disabled={busy}
            onClick={() => run(() => crmLogCall(lead.id, { outcome, body: (draft.note || '').trim() }), { done: `Call to ${f} logged`, comeBack: true })}>{outcome}</Btn>
        ))}
      </div>
      <BackLater />
    </>
  );
}

function SnoozePanel({ lead, f, busy, run }) {
  const [date, setDate] = useState('');
  const snooze = (when) => run(null, { done: `${f} is snoozed`, comeBack: { ...when, title: `Follow up with ${f}`, remind: true } });
  const tomorrow = new Date(Date.now() + 864e5).toLocaleDateString('en-CA');
  return (
    <>
      <p className="text-[13px] adm-t1">When should {f} come back? If they write first, they come back straight away.</p>
      <div className="flex flex-wrap gap-2">
        <Btn type="button" variant="outline" disabled={busy} onClick={() => snooze({ workingDays: 1 })}>Next working day</Btn>
        <Btn type="button" variant="outline" disabled={busy} onClick={() => snooze({ workingDays: 3 })}>3rd working day</Btn>
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); snooze({ dueAt: `${date}T10:00:00+05:30` }); }}>
        <Field id={`until-${lead.id}`} label="Or pick a date" type="date" required min={tomorrow} value={date} onChange={(e) => setDate(e.target.value)} />
        <Btn type="submit" variant="outline" disabled={busy}>Snooze until then</Btn>
      </form>
    </>
  );
}

const BETTER = ['Call instead', 'Write instead', 'Wait', 'They should not be here'];

function DeskItem({ lead, top, open, busy, noted, sendingOn, draft, setDraft, onOpen, run, onStatus, onWhatsApp, onDetails, onNoted }) {
  const f = firstNameOf(lead.name || lead.business_name, 'them');
  const who = lead.business_name && lead.name && lead.business_name !== lead.name ? `${lead.name}, ${lead.business_name}` : lead.name || lead.business_name || 'Unnamed lead';
  const why = lead.reasons.filter((r) => !r.startsWith('Follow-up due')).map((r) => r.replace(' — ', ': '));
  const panel = `desk-panel-${lead.id}`;
  const toggle = (mode) => (mode === 'open' ? onDetails() : onOpen(open === mode ? null : mode));
  const props = { lead, f, busy, draft, setDraft, run, sendingOn };
  const more = [
    lead.has_email && ['Write email', () => onOpen('email')],
    lead.has_phone && ['Call', () => onOpen('call')],
    lead.has_phone && sendingOn && ['Send WhatsApp', onWhatsApp],
    ['Snooze', () => onOpen('snooze')],
    ['I’ve already contacted them', () => run(() => crmAddLeadNote(lead.id, 'Contacted outside the CRM.'), { done: 'Marked as contacted', comeBack: true })],
    ['To nurture', () => onStatus('contacted', 'Back to nurture')],
    ['Mark as won', () => onStatus('paid', 'Marked as won')],
    ['Mark as lost', () => onStatus('lost', 'Marked as lost')],
    ['Stop messages', () => onOpen('stop')],
    ['Open full details', onDetails],
    ['This suggestion is wrong', () => onOpen('wrong')],
  ].filter(Boolean);
  return (
    <li className={`px-4 sm:px-5 py-4 border-t adm-border ${top ? 'bg-[var(--adm-hover)]' : ''}`}>
      <div className="grid gap-x-4 gap-y-2 items-center sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <h3 className="!mb-0 text-[15px] font-semibold adm-t1">{lead.title}</h3>
          <p className="text-[13px] adm-t2 break-words">
            {[who, lead.profession, lead.city].filter(Boolean).join(', ')}.
            {lead.group === 'reply' && lead.last_reply_at ? ` Wrote ${relTime(lead.last_reply_at)}.` : ''}
            {why.length ? ` ${why.join('. ')}.` : ''}
            {lead.group === 'due' && lead.step ? ` Next step: ${lead.step.toLowerCase()}.` : ''}
          </p>
          {noted && <p className="mt-1"><Badge>Noted: {noted.toLowerCase()}</Badge></p>}
        </div>
        <div className="flex gap-2">
          <Btn type="button" id={`desk-do-${lead.id}`} variant={top && !open ? 'primary' : 'outline'} disabled={busy}
            aria-expanded={lead.act === 'open' ? undefined : open === lead.act} aria-controls={open === lead.act ? panel : undefined}
            aria-label={`${open === lead.act ? 'Close' : DO_LABEL[lead.act]}: ${who}`} onClick={() => toggle(lead.act)}>{open === lead.act ? 'Close' : DO_LABEL[lead.act]}</Btn>
          <Btn type="button" variant="ghost" disabled={busy} aria-expanded={open === 'more'} aria-controls={open === 'more' ? panel : undefined}
            aria-label={`More: ${who}`} onClick={() => toggle('more')}>More</Btn>
        </div>
      </div>
      {open && (
        <div id={panel} onKeyDown={(e) => { if (e.key === 'Escape') onOpen(null); }} className="adm-card rounded-sm p-4 mt-3 grid gap-3">
          {open === 'email' && <EmailPanel {...props} />}
          {open === 'call' && <CallPanel {...props} />}
          {open === 'snooze' && <SnoozePanel {...props} />}
          {open === 'stop' && (
            <>
              <p className="text-[13px] adm-t1">{who} will get no more emails or WhatsApp messages from the CRM, including automatic ones. You can turn this off in their full details.</p>
              <Btn type="button" className="justify-self-start" disabled={busy} onClick={() => run(() => crmSetDnc(lead.id, true), { done: `No more messages to ${f}` })}>Stop all messages</Btn>
            </>
          )}
          {open === 'more' && (
            <div className="flex flex-wrap gap-2">
              {more.map(([label, go]) => <Btn key={label} type="button" variant="outline" size="sm" disabled={busy} onClick={go}>{label}</Btn>)}
            </div>
          )}
          {open === 'wrong' && (
            <>
              <p className="text-[13px] adm-t1">What would be better? It is saved as a note on the lead, so we can improve the suggestions.</p>
              <div className="flex flex-wrap gap-2">
                {BETTER.map((b) => (
                  <Btn key={b} type="button" variant="outline" size="sm" disabled={busy}
                    onClick={() => run(() => crmAddLeadNote(lead.id, `Desk suggestion marked wrong: "${lead.title}". Better: ${b}.`), { done: 'Thanks, noted', stay: () => onNoted(b) })}>{b}</Btn>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}

// Run-now buttons: the CRM jobs run on slow timers (they once cost ~315k DB calls
// a day), so the team refreshes right before working the desk. Never sends email.
export function RunNowBar({ onDone }) {
  const [jobs, setJobs] = useState([]);
  const [busy, setBusy] = useState(null);
  const loadJobs = useCallback(() => { crmJobStatus().then(({ data }) => setJobs(data || [])).catch(() => {}); }, []);
  useEffect(() => { loadJobs(); }, [loadJobs]);

  const run = async (key) => {
    setBusy(key);
    try {
      const { data } = await crmRunJob(key);
      if (data?.ran) { toast.success('Done'); onDone?.(); }
      else toast('Already running — try again in a minute');
    } catch (e) {
      toastError(e, 'running that job');
    } finally { setBusy(null); loadJobs(); }
  };

  if (!jobs.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 mb-5 text-[12px]">
      <span className="adm-t2">Refresh data:</span>
      {jobs.map((j) => (
        <button key={j.key} type="button" disabled={!!busy} onClick={() => run(j.key)}
          className="adm-card adm-hoverable adm-focus inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 adm-t1 sm:!min-h-0 disabled:opacity-50">
          <Ic d={IC.refresh} size={13} className="text-maroon" />
          {busy === j.key ? 'Running…' : j.label}
          <span className="adm-t2">{j.lastRunAt ? relTime(j.lastRunAt) : 'never'}</span>
        </button>
      ))}
    </div>
  );
}

export default function SalesDesk() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState({});         // { id, mode }: the one open panel
  const [busyId, setBusyId] = useState(null);
  const [detailsId, setDetailsId] = useState(null);
  const [wa, setWa] = useState(null);           // { lead, templates } for the WhatsApp dialog
  const [move, setMove] = useState(null);       // a stage move waiting for its reason
  const [drafts, setDrafts] = useState({});     // half-typed text, kept when a panel closes
  const [noted, setNoted] = useState({});
  const [showAll, setShowAll] = useState({});
  const [done, setDone] = useState(0);
  const loadSeq = useRef(0);
  const focusTop = useRef(false);

  // Later loads refresh in place: the open panel and drafts stay as they are.
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setError(false);
    try {
      const { data: desk } = await crmGetDesk(100);
      if (seq === loadSeq.current) setData(desk);
    } catch (e) {
      if (seq === loadSeq.current) setError(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const list = data ? toList(data) : [];
  const groups = GROUPS.map((g) => ({ ...g, leads: list.filter((l) => l.group === g.key) })).filter((g) => g.leads.length);
  const topId = groups[0]?.leads[0].id;
  const openId = list.some((l) => l.id === open.id) ? open.id : null;
  const cut = data && Object.values(data).some((q) => q?.count > q?.leads?.length);

  // Keyboard users land on the next person once one is finished, and in the panel they open.
  useEffect(() => {
    if (!focusTop.current) return;
    focusTop.current = false;
    document.getElementById(`desk-do-${topId}`)?.focus({ preventScroll: true });
  }, [data, topId]);
  useEffect(() => {
    if (openId) document.getElementById(`desk-panel-${openId}`)?.querySelector('input, textarea, button')?.focus({ preventScroll: true });
  }, [openId, open.mode]);

  // Do one thing for a lead, then take them off the list. `comeBack` sets the follow-up that
  // brings them back. Resolves to an error message when `inline`, else shows it as a toast.
  const run = async (lead, action, { done: said, comeBack, stay, inline }) => {
    setBusyId(lead.id);
    try {
      if (action) await action();
      let back = '';
      if (comeBack) {
        const when = comeBack === true ? { workingDays: COME_BACK_DAYS, title: `Check in with ${firstNameOf(lead.name || lead.business_name, 'this lead')}` } : comeBack;
        try {
          const { data: next } = await crmComeBack(lead.id, when);
          back = `. Back on ${dayOf(next.due_at)}`;
        } catch (e) {
          if (!action) throw e;   // nothing else happened, so this is the failure
          toast.error(`${said}, but the follow-up was not saved, so they may stay on this list.`);
          setOpen({}); await load();
          return '';
        }
      }
      toast.success(said + back);
      setOpen({});
      if (stay) { stay(); return ''; }
      setDrafts(({ [lead.id]: _sent, ...rest }) => rest);
      setDone((n) => n + 1);
      focusTop.current = true;
      await load();
      return '';
    } catch (e) {
      const msg = e?.response?.data?.message || (e?.isAxiosError ? 'That did not go through. Check your connection and try again.' : e?.message) || 'That did not go through.';
      if (inline) return msg;
      toastError(e, 'That did not go through');
      return msg;
    } finally {
      setBusyId(null);
    }
  };

  // The server refuses a backward, exit or first-paid move without a reason, so ask for it first.
  const onStatus = async (lead, to, said) => {
    if (needsReason(lead.status, to)) setMove({ id: lead.id, from: lead.status, to, name: lead.business_name || lead.name, lead, said });
    else if (to === 'contacted' || await confirmDialog(`${said}?`)) run(lead, () => crmSetStatus(lead.id, to), { done: said });
  };
  const confirmMove = async (reason) => {
    if (!await run(move.lead, () => crmSetStatus(move.id, move.to, reason), { done: move.said })) setMove(null);
  };

  const openWhatsApp = async (lead) => {
    setBusyId(lead.id);
    try {
      const [{ data: full }, { data: templates }] = await Promise.all([crmGetLead(lead.id), crmListTemplates('whatsapp')]);
      setWa({ lead: full.lead, templates: Array.isArray(templates) ? templates : [], row: lead });
    } catch (e) { toastError(e, 'Couldn’t open WhatsApp messages'); } finally { setBusyId(null); }
  };

  const item = (l) => (
    <DeskItem key={l.id} lead={l} top={l.id === topId} open={l.id === openId ? open.mode : null} busy={busyId === l.id}
      noted={noted[l.id]} sendingOn={data.sending_on !== false}
      draft={drafts[l.id] || {}} setDraft={(d) => setDrafts((all) => ({ ...all, [l.id]: { ...all[l.id], ...d } }))}
      onOpen={(mode) => { setOpen(mode ? { id: l.id, mode } : {}); if (!mode) document.getElementById(`desk-do-${l.id}`)?.focus({ preventScroll: true }); }}
      run={(action, opts) => run(l, action, opts)} onStatus={(to, said) => onStatus(l, to, said)}
      onWhatsApp={() => openWhatsApp(l)} onDetails={() => setDetailsId(l.id)}
      onNoted={(b) => setNoted((n) => ({ ...n, [l.id]: b }))} />
  );

  return (
    <div>
      <PageHeader
        title="Sales Desk"
        subtitle={data ? `${list.length} to do${done ? `, ${done} done` : ''}. Start at the top and work down.` : 'Who to speak to today, and what to do next.'}
        actions={
          <nav aria-label="Sales pages" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-semibold">
            <a href="/admin/sales/relationships" className="adm-focus py-1.5 adm-t2 hover:text-maroon">Relationships</a>
            <a href="/admin/sales/leads" className="adm-focus py-1.5 adm-t2 hover:text-maroon">All leads</a>
            <a href="/admin/sales/pipeline" className="adm-focus py-1.5 adm-t2 hover:text-maroon">Pipeline</a>
            <a href="/admin/sales/follow-ups" className="adm-focus py-1.5 adm-t2 hover:text-maroon">Follow-ups</a>
          </nav>
        }
      />

      <RunNowBar onDone={load} />

      {error && (
        <Card role="alert" className={data ? '!p-3 mb-4 flex flex-wrap items-center justify-between gap-2' : 'text-center !p-8'}>
          <p className={`adm-t1 font-semibold text-[13px] ${data ? '' : 'mb-3'}`}>{data ? "Couldn't refresh the desk. This list may be out of date." : "Couldn't load the desk"}</p>
          <Btn type="button" variant="outline" size="sm" onClick={load}>Retry</Btn>
        </Card>
      )}

      {data?.sending_on === false && list.length > 0 && (
        <p className="adm-badge-warn rounded-sm px-4 py-3 mb-4 text-[13px]">Sending from the CRM is switched off. You can still call, snooze, or email people yourself and mark it here.</p>
      )}

      {!data ? !error && (
        <div role="status" aria-busy="true">
          <span className="sr-only">Getting your list</span>
          <Card className="!p-0 overflow-hidden"><div className="space-y-2 px-5 py-4"><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-64" /></div>{[0, 1, 2, 3].map((i) => <div key={i} className="flex items-center justify-between gap-4 border-t adm-border px-5 py-4"><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /></div><Skeleton className="h-9 w-24" /></div>)}</Card>
        </div>
      ) : groups.length === 0 ? (
        <Card className="!p-10 text-center">
          <CheckCircle2 size={24} className="mx-auto mb-3 text-[var(--adm-ok)]" aria-hidden="true" />
          <h2 className="!mb-1 text-lg font-bold adm-t1">{done ? 'That is everyone for today' : 'Nobody is waiting for you'}</h2>
          <p className="text-[13px] adm-t2 mb-4">People you snoozed come back on their day. New replies appear here on their own.</p>
          <a href="/admin/sales/leads" className="adm-focus text-[13px] font-semibold text-maroon">Find new leads</a>
        </Card>
      ) : (
        <div className="space-y-5">
          {groups.map((g) => {
            const short = !showAll[g.key] && g.leads.length > SHORT + 1;
            return (
              <Card key={g.key} role="region" aria-labelledby={`desk-${g.key}`} className="!p-0 overflow-hidden">
                <header className="px-4 sm:px-5 py-4">
                  <h2 id={`desk-${g.key}`} className="!mb-0 text-base leading-6 font-bold adm-t1">{g.title}</h2>
                  <p className="text-[13px] adm-t2">{g.why} {g.leads.length === 1 ? '1 person' : `${g.leads.length} people`}.</p>
                </header>
                <ul>{(short ? g.leads.slice(0, SHORT) : g.leads).map(item)}</ul>
                {short && (
                  <div className="px-4 sm:px-5 py-3 border-t adm-border">
                    <Btn type="button" variant="outline" size="sm" onClick={() => setShowAll((s) => ({ ...s, [g.key]: true }))}>Show {g.leads.length - SHORT} more</Btn>
                  </div>
                )}
              </Card>
            );
          })}
          {cut && <p className="text-[13px] adm-t2 text-center">There are more than 100 in one group. The rest appear as you clear these.</p>}
        </div>
      )}

      <LeadDrawer leadId={detailsId} onClose={() => setDetailsId(null)} onChanged={load} />
      {wa && (
        <ActionModal type="wa" lead={wa.lead} templates={wa.templates} onClose={() => setWa(null)}
          onDone={(row) => { setWa(null); if (row?.status === 'sent') run(wa.row, null, { done: 'WhatsApp sent', comeBack: true }); }} />
      )}
      <ReasonModal open={move} busy={!!busyId} onConfirm={confirmMove} onCancel={() => { if (!busyId) setMove(null); }} />
    </div>
  );
}
