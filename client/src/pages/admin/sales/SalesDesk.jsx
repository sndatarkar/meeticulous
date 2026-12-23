import { useEffect, useState, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { CalendarClock, CheckCircle2, Flame, MessageCircle, MousePointerClick, Rocket, TrendingUp, X } from 'lucide-react';
import { toastError } from '../../../utils/toastError';
import { PageHeader, Card, Skeleton, Badge, Btn } from '../../../components/admin/ui';
import LeadDrawer from './LeadDrawer';
import LeadPanel from './LeadPanel';
import { crmGetDesk, crmSetStatus, crmCreateFollowUp, crmJobStatus, crmRunJob } from '../../../services/api';
import { needsReason, relTime } from './salesConstants';
import ReasonModal from './ReasonModal';
import { confirmDialog } from '../../../components/admin/ui/ConfirmDialog';

// The Sales Desk: five auto-populated queues the one-person team works top to
// bottom. Read-only over GET /admin/crm/desk (deskService) — no searching for
// who to contact. Click a lead → the shared LeadPanel for the actual work: beside
// the list on wide screens, in the LeadDrawer below that.

const QUEUES = [
  { key: 'needs_attention', Icon: Flame,         title: 'Needs Attention', blurb: 'Start here — the most urgent.' },
  { key: 'replies',         Icon: MessageCircle, title: 'Replies',         blurb: 'They answered. Answer back.' },
  { key: 'followups',       Icon: CalendarClock, title: 'Follow-ups due',  blurb: 'Due today or overdue.' },
  { key: 'high_intent',     Icon: TrendingUp,    title: 'High Intent',     blurb: 'Strong buying signals, unclaimed.' },
  { key: 'activation',      Icon: Rocket,        title: 'Activation',      blurb: 'Signed up — help them go live.' },
];

const INTENT_TONE = { high: 'ok', medium: 'warn', low: 'neutral', activated: 'info' };

// Tailwind `xl`: from here the lead fits beside the list.
const WIDE = '(min-width: 1280px)';
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const sync = () => setWide(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return wide;
}

// Quick actions — all reuse existing endpoints, no per-action backend. `to` = the
// stage the lead moves to; nurture: the engine re-enrols it into the right sequence.
const ACTIONS = [
  { key: 'snooze',  label: 'Snooze 2d' },
  { key: 'nurture', label: 'To nurture', to: 'contacted', done: 'Back to nurture' },
  { key: 'won',     label: 'Won', to: 'paid', done: 'Marked Won', confirm: 'Mark this lead as Won (paid)?' },
  { key: 'lost',    label: 'Lost', to: 'lost', done: 'Marked Lost', confirm: 'Mark this lead as Lost?' },
];

function DeskLeadRow({ lead, selected, busy, onOpen, onAction }) {
  const lastTouch = lead.last_reply_at || lead.last_contacted_at;
  return (
    <li className={`rounded-sm border ${selected ? 'border-[var(--adm-accent)] bg-[var(--adm-card-hover)]' : 'adm-border'}`}>
      <button type="button" id={`desk-lead-${lead.id}`} aria-current={selected || undefined} onClick={() => onOpen(lead.id)}
        className="adm-row block w-full text-left rounded-sm px-3 pt-3 pb-2">
        <span className="flex items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="block text-sm font-semibold adm-t1 truncate">{lead.business_name || lead.name || 'Unnamed lead'}</span>
            {lead.business_name && lead.name && <span className="block text-xs adm-t2 truncate">{lead.name}</span>}
          </span>
          <Badge tone={INTENT_TONE[lead.intent] || 'neutral'}>{lead.score ?? 0} · {lead.intent || 'low'}</Badge>
        </span>
        {lead.reasons?.length > 0 && (
          <span className="flex flex-wrap gap-1 mt-2">
            {lead.reasons.map((r, i) => (
              <span key={i} className="adm-badge adm-badge-info !whitespace-normal">{r}</span>
            ))}
          </span>
        )}
        <span className="flex items-center justify-between gap-2 mt-2 text-xs adm-t2">
          <span className="truncate">{lead.next_action || 'Nurturing'}</span>
          {lastTouch && <span className="shrink-0">{relTime(lastTouch)}</span>}
        </span>
      </button>
      <div className="flex flex-wrap gap-1.5 px-3 pb-3">
        {ACTIONS.map((a) => (
          <Btn key={a.key} type="button" variant="outline" size="sm" className="!px-2" disabled={busy} onClick={() => onAction(lead, a)}>{a.label}</Btn>
        ))}
      </div>
    </li>
  );
}

function QueueTabs({ data, value, onChange }) {
  const onKeyDown = (e) => {
    const i = QUEUES.findIndex((q) => q.key === value);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: QUEUES.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const { key } = QUEUES[(to + QUEUES.length) % QUEUES.length];
    onChange(key);
    document.getElementById(`desk-tab-${key}`)?.focus();
  };
  return (
    <div role="tablist" aria-label="Sales Desk queues" onKeyDown={onKeyDown} className="flex gap-1 overflow-x-auto [scrollbar-width:none] border-b adm-border mb-4">
      {QUEUES.map(({ key, Icon, title }) => {
        const on = key === value;
        return (
          <button key={key} type="button" role="tab" id={`desk-tab-${key}`} aria-selected={on} aria-controls="desk-queue"
            tabIndex={on ? 0 : -1} onClick={() => onChange(key)}
            className={`adm-row relative !rounded-sm shrink-0 inline-flex items-center gap-2 px-3 py-3 text-sm font-semibold whitespace-nowrap ${on ? 'text-[var(--adm-accent)]' : 'adm-t2'}`}>
            <Icon size={16} aria-hidden="true" />
            {title}
            <span className="adm-badge adm-badge-neutral">{data?.[key]?.count ?? 0}</span>
            {on && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--adm-accent)]" />}
          </button>
        );
      })}
    </div>
  );
}

function QueueList({ q, data, selectedId, busyId, onOpen, onAction }) {
  const count = data?.count ?? 0;
  const leads = data?.leads ?? [];
  return (
    <Card role="tabpanel" id="desk-queue" aria-labelledby={`desk-tab-${q.key}`} tabIndex={0}
      className="adm-focus !p-3 xl:max-h-[calc(100dvh-5.5rem)] xl:overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--adm-border)_transparent]">
      <p className="text-[13px] adm-t2 mb-3">{q.blurb}</p>
      {leads.length === 0 ? (
        <p className="text-sm adm-t2 py-8 flex items-center justify-center gap-2">
          <CheckCircle2 size={16} className="shrink-0 text-[var(--adm-ok)]" aria-hidden="true" />Nothing here — you're on top of it.
        </p>
      ) : (
        <>
          <ul className="space-y-2">
            {leads.map((l) => (
              <DeskLeadRow key={l.id} lead={l} selected={l.id === selectedId} busy={l.id === busyId} onOpen={onOpen} onAction={onAction} />
            ))}
          </ul>
          {count > leads.length && (
            <p className="text-xs adm-t2 text-center pt-3">+{count - leads.length} more</p>
          )}
        </>
      )}
    </Card>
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
    <div className="flex flex-wrap items-center gap-2 mb-4 text-xs">
      <span className="adm-t2">Refresh data:</span>
      {jobs.map((j) => (
        <button key={j.key} type="button" disabled={!!busy} onClick={() => run(j.key)}
          className="adm-card adm-hoverable adm-focus px-3 py-1.5 rounded-full adm-t1 disabled:opacity-50">
          {busy === j.key ? 'Running…' : j.label}
          <span className="adm-t2 ml-1.5">{j.lastRunAt ? relTime(j.lastRunAt) : 'never'}</span>
        </button>
      ))}
    </div>
  );
}

export default function SalesDesk() {
  const wide = useWide();
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [queue, setQueue] = useState(null);
  const [leadId, setLeadId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [move, setMove] = useState(null);   // a move waiting for its reason: { id, from, to, name, action }
  const loadSeq = useRef(0);

  // Later loads refresh in place: the list, the tab and the open lead stay as they are.
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setError(false);
    try {
      const { data: desk } = await crmGetDesk();
      if (seq !== loadSeq.current) return;
      setData(desk);
      setQueue((cur) => cur ?? (QUEUES.find((q) => desk?.[q.key]?.leads?.length) || QUEUES[0]).key);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setError(true);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Card quick-actions — reuse existing lead endpoints, then refresh the desk. Resolves to whether it worked.
  const act = useCallback(async (id, action, reason) => {
    setBusyId(id);
    try {
      if (action.to) {
        await crmSetStatus(id, action.to, reason);
        toast.success(action.done);
      } else {
        await crmCreateFollowUp(id, { title: 'Follow up', dueAt: new Date(Date.now() + 2 * 864e5).toISOString(), remind: true });
        toast.success('Snoozed 2 days');
      }
      // A new String is a new prop value, so an open LeadPanel refetches in place;
      // a new `key` would blank it and drop half-typed edits.
      setLeadId((cur) => (String(cur) === String(id) ? new String(id) : cur)); // eslint-disable-line no-new-wrappers
      await load();
      return true;
    } catch (e) {
      toastError(e, 'Action failed');
      return false;
    } finally {
      setBusyId(null);
    }
  }, [load]);

  // The server refuses a backward, exit or first-paid move without a reason, so ask for it first.
  const onAction = async (lead, action) => {
    if (action.to && needsReason(lead.status, action.to)) {
      setMove({ id: lead.id, from: lead.status, to: action.to, name: lead.business_name || lead.name, action });
    } else if (!action.confirm || await confirmDialog(action.confirm)) {
      act(lead.id, action);
    }
  };
  const confirmMove = async (reason) => { if (await act(move.id, move.action, reason)) setMove(null); };

  const selectedId = leadId && String(leadId);
  const close = () => {
    setLeadId(null);
    document.getElementById(`desk-lead-${selectedId}`)?.focus();
  };

  return (
    <div>
      <PageHeader
        title="Sales Desk"
        subtitle="Your queues, auto-populated. Work top to bottom — no searching."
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
          <p className={`adm-t1 font-semibold text-sm ${data ? '' : 'mb-3'}`}>{data ? "Couldn't refresh the desk. This list may be out of date." : "Couldn't load the desk"}</p>
          <Btn type="button" variant="outline" size="sm" onClick={load}>Retry</Btn>
        </Card>
      )}

      {!data ? !error && (
        <div role="status" aria-busy="true">
          <span className="sr-only">Loading…</span>
          <Skeleton className="h-12 mb-4" />
          <div className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)] 2xl:grid-cols-[400px_minmax(0,1fr)]">
            <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-36" />)}</div>
            <Skeleton className="hidden xl:block" />
          </div>
        </div>
      ) : (
        <>
          <QueueTabs data={data} value={queue} onChange={setQueue} />
          <div className="grid grid-cols-1 gap-4 items-start xl:grid-cols-[360px_minmax(0,1fr)] 2xl:grid-cols-[400px_minmax(0,1fr)]">
            <QueueList key={queue} q={QUEUES.find((q) => q.key === queue)} data={data[queue]} selectedId={selectedId} busyId={busyId} onOpen={setLeadId} onAction={onAction} />
            {wide && (
              <Card role="region" aria-label="Lead details" className="!p-0 xl:max-h-[calc(100dvh-5.5rem)] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:var(--adm-border)_transparent]">
                {leadId ? (
                  <>
                    <div className="flex items-center justify-between gap-3 px-4 py-2 border-b adm-border">
                      <a href={`/admin/sales/leads/${selectedId}`} className="adm-focus py-1.5 text-[13px] font-semibold adm-t2 hover:text-maroon">Open full page ↗</a>
                      <button type="button" onClick={close} aria-label="Close lead details" className="adm-hoverable adm-focus adm-t2 grid h-9 w-9 place-items-center rounded-sm"><X size={18} aria-hidden="true" /></button>
                    </div>
                    {/* Keyed by lead, so one lead's data and half-typed edits never show under another.
                        LeadPanel's two-column top row follows the window, not this narrower card, so it is stacked here. */}
                    <div className="p-4 [&_.md\:grid-cols-2]:!grid-cols-1"><LeadPanel key={selectedId} leadId={leadId} onChanged={load} onClose={close} variant="drawer" /></div>
                  </>
                ) : (
                  <p className="flex flex-col items-center gap-2 px-6 py-20 text-center text-sm adm-t2">
                    <MousePointerClick size={22} aria-hidden="true" />Pick a lead from the list to see its details here.
                  </p>
                )}
              </Card>
            )}
          </div>
        </>
      )}

      {!wide && leadId && (
        <LeadDrawer leadId={leadId} onClose={close} onChanged={load} />
      )}

      <ReasonModal open={move} busy={!!busyId} onConfirm={confirmMove} onCancel={() => { if (!busyId) setMove(null); }} />
    </div>
  );
}
