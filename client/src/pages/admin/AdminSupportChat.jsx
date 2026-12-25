// Support Chat inbox — the human side of the host/guest ↔ Bolt → human handoff.
// List (waiting / mine / all) → transcript detail with a live-updating composer.
// Shares the thread's Supabase Realtime channel with the guest/host SupportChat panel.
// A ping there only says "look again"; every message shown comes from the REST history.
import { useEffect, useRef, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import { getRealtime } from '../../services/supabaseClient';
import {
  adminSupportQueue, adminGetSupportThread, adminReplySupport, adminNoteSupport, adminResolveSupport,
  adminAssignSupport, adminTransferSupport, adminUnassignSupport, adminSupportAgents, adminSupportContext, adminListEscalations,
} from '../../services/api';
import { PageHeader, Badge, Btn, Card, Skeleton, StatRow, Tabs, FilterBar, SearchBox, openDetail } from '../../components/admin/ui';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { LoadError, FIELD } from './pageBits';
import EscalationDetail from './bolt/EscalationDetail';
import { priorityOf, waitMinutes, slaLevel, fmtWait, inboxSort, SLA_BREACH_MIN } from '../../utils/supportSla';
import { teamForText, teamFor, priorityFor, TEAM_FILTERS, TEAM_LABEL } from '../../utils/supportTeams';
import { playChime, isMuted, setMuted } from '../../utils/chime';
import { useMessageChime } from '../../hooks/useMessageChime';
import { REASON_GROUPS } from '../../utils/supportReasons';
import MeetDropdown from '../../components/ui/MeetDropdown';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { mergeMessages } from '../../utils/supportMessages';
import firstNameOf from '../../utils/firstName';

const FILTERS = [['mine', 'My inbox'], ['unassigned', 'Unassigned'], ['all', 'All open'], ['waiting', 'Waiting'], ['resolved', 'Resolved']];
const RESOLVED_PAGE = 50; // server page size for the resolved list
const OPEN_CAP = 100; // the server sends at most this many open chats
const STATUS_TONE = { bot: 'neutral', waiting: 'warn', assigned: 'ok', resolved: 'neutral' };
const ESC_TONE = { open: 'warn', replied: 'ok', closed: 'neutral' };
// Normalize both stores into one queue row. _kind routes the click + detail view.
const normThread = (t) => ({
  _kind: 'thread', id: t.id, reference: t.reference, status: t.status, tone: STATUS_TONE[t.status] || 'neutral',
  whoLabel: t.participant_type === 'host' ? 'Host' : t.participant_type === 'guest' ? 'Guest' : t.participant_type || '—',
  title: t.subject || t.ai_summary || `${t.participant_type || 'Support'} conversation`, unread: t.admin_unread || 0,
  preview: t.last_message || null,
  agent: t.status === 'assigned' ? t.agent_name : null, at: t.last_message_at || t.created_at,
  // Waiting on us: escalated & unclaimed, or a customer replied on a claimed thread.
  waitingOnUs: t.status === 'waiting' || (t.status === 'assigned' && (t.admin_unread || 0) > 0),
  // Intake category first (audit U3), subject regex for topics without one.
  waitingSince: t.last_message_at, priority: priorityFor(t), team: teamFor(t),
});
const normEsc = (e) => ({
  _kind: 'esc', id: e.id, reference: e.reference, status: e.status, tone: ESC_TONE[e.status] || 'neutral',
  whoLabel: e.logged_in ? (e.is_host ? 'Host' : 'Guest') : 'Anon',
  title: e.summary || 'Tithi escalation', preview: e.reason || null, unread: 0, agent: null, at: e.created_at,
  waitingOnUs: e.status === 'open', waitingSince: e.created_at,
  priority: priorityOf(`${e.summary || ''} ${e.reason || ''}`), team: teamForText(`${e.summary || ''} ${e.reason || ''}`),
});
const fmtTime = (s) => { try { return new Date(s).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); } catch { return ''; } };
const who = (t) => (t.participant_type === 'host' ? 'Host' : t.participant_type === 'guest' ? 'Guest' : t.participant_type || '—');

// Small status pill tones for booking/payment/kyc state on the context rail.
const PILL = {
  paid: 'ok', unpaid: 'warn', refunded: 'neutral',
  confirmed: 'ok', completed: 'info', pending: 'warn',
  cancelled: 'danger', no_show: 'danger',
  approved: 'ok', rejected: 'danger', none: 'neutral',
};
const Pill = ({ v }) => (v ? <Badge tone={PILL[v]}>{String(v).replace('_', ' ')}</Badge> : null);
const fmtDay = (s) => { try { return s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'; } catch { return '—'; } };
const Row = ({ k, children }) => (
  <div className="flex items-center justify-between gap-2 py-1.5 text-[13px]"><span className="adm-t3">{k}</span><span className="text-right font-medium adm-t1">{children}</span></div>
);

// One-click canned replies — short chip label + the full, warm customer-care
// message that gets SENT (no draft step; clicking a chip posts it immediately).
// Human templates in our tone, not AI.
const THREAD_POLL_MS = 5000;  // open thread, until Realtime proves itself
const QUEUE_POLL_MS = 30000;  // queue, and the open thread once Realtime delivers
const PING_GAP_MS = 3000; // pings load at most this often: the customer can send them too
// The thread pane auto-scrolls to every new message, so the agent is always "at the
// bottom": an open-thread chime only plays when the tab is hidden.
const ALWAYS_AT_BOTTOM = { current: true };

const QUICK_REPLIES = [
  { label: 'Greeting', text: "Hi there! Thanks so much for reaching out — I'm here to help. Give me just a moment to look into this for you." },
  { label: 'Sorry', text: "I'm really sorry for the inconvenience — I completely understand how frustrating this must be, and I'll do my very best to sort it out for you." },
  { label: 'Thanks', text: 'Thank you so much for your patience and for taking the time to reach out to us — it genuinely means a lot.' },
  { label: "You're welcome", text: "You're most welcome! It's truly my pleasure to help — that's exactly what we're here for." },
  { label: 'One moment', text: "Please bear with me for just a moment while I check this for you — I won't keep you waiting long." },
  { label: 'Looking into it', text: "I'm looking into this for you right now and will come back to you with an update very shortly. Thanks for hanging in there." },
  { label: 'Need details', text: 'Could you share a few more details so I can understand exactly what happened? It will help me get this resolved for you much faster.' },
  { label: 'Will follow up', text: "I'll personally follow up on this and get back to you the moment I have an update. Thank you for your patience while we look into it." },
  { label: 'Resolved', text: "I'm glad we could get this sorted out for you! Please don't hesitate to reach out any time if anything else comes up — we're always here." },
  { label: 'Anything else?', text: 'Is there anything else I can help you with today? I would be more than happy to assist.' },
];

const QUEUE_GRID = 'grid gap-3 md:grid-cols-2 xl:grid-cols-3';

// Tones for a past support thread's status in the Previous-tickets list.
const TICKET_TONE = { resolved: 'ok', assigned: 'info', waiting: 'warn', bot: 'neutral' };

// The number cards count every open conversation, whichever tab or filter is on.
const queueCards = (open, now) => {
  const breached = (it) => slaLevel(waitMinutes(it, now)) === 'breach';
  const n = (test) => open.items.filter(test).length;
  const shown = (v) => (open ? `${v()}${open.capped ? '+' : ''}` : '—');
  const late = open ? n(breached) : 0;
  const teams = (test) => open && { title: 'By team', items: TEAM_FILTERS.slice(1).map((t) => ({ label: t.label, value: n((it) => it.team === t.id && test(it)) })) };
  const kinds = open && { title: 'Where they came from', items: [{ label: 'Dashboard chat', value: n((it) => it._kind === 'thread') }, { label: 'Tithi widget', value: n((it) => it._kind === 'esc') }] };
  return [
    { label: 'Open Conversations', value: shown(() => open.items.length), sub: 'chats and Tithi escalations', icon: 'inbox',
      info: 'Everything that is not resolved or closed, for the whole team.', share: kinds },
    { label: `Late Replies (${Math.floor(SLA_BREACH_MIN / 60)}h+)`, value: shown(() => late), sub: !open ? undefined : late ? 'needs a reply now' : 'nobody is waiting too long', icon: 'alert', iconColor: late ? 'red' : open ? 'green' : undefined, highlight: late > 0,
      info: `Conversations that have waited ${Math.floor(SLA_BREACH_MIN / 60)} hours or more for our reply.` },
    { label: 'Unassigned', value: shown(() => n((it) => !it.agent)), sub: 'nobody has claimed these', icon: 'clock', iconColor: 'amber',
      info: 'Open conversations with no team member on them. Tithi escalations have no owner, so they are counted here.', share: teams((it) => !it.agent) },
    { label: 'Waiting on Us', value: shown(() => n((it) => it.waitingOnUs)), sub: 'the customer spoke last', icon: 'chat',
      info: 'Conversations where the next message should come from our team.', share: teams((it) => it.waitingOnUs) },
  ].map(({ share, ...c }) => ({
    ...c, onClick: open ? () => openDetail({ title: c.label, subtitle: 'Support inbox', icon: c.icon, value: c.value, caption: c.sub, description: c.info, share,
      notes: open.capped ? [`The server sends the newest ${OPEN_CAP} chats, so there may be more.`] : undefined }) : undefined,
  }));
};

// The context rail — "give support eyes". Customer's live record beside the chat.
function ContextRail({ ctx, thread }) {
  if (ctx === false) return <Card role="alert" className="!p-4 text-[13px] adm-t2">Could not load this customer's details.</Card>;
  if (!ctx) {
    return (
      <div role="status" aria-busy="true" className="space-y-3">
        <span className="sr-only">Loading…</span>
        {['h-40', 'h-32', 'h-24'].map((h) => <Skeleton key={h} className={`${h} !rounded-md`} />)}
      </div>
    );
  }
  const p = ctx.profile || {};
  const isHost = ctx.kind === 'host';
  return (
    <aside className="flex flex-col gap-3">
      <div className="adm-card rounded-md p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[13px] font-bold adm-t1">Customer</p>
          {isHost && thread.user_id && (
            <a href={`/admin/host360/${thread.user_id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-semibold text-maroon">Open Host 360 <Ic d={IC.external} size={12} /></a>
          )}
        </div>
        <div className="flex items-center gap-2.5">
          {/* Real photo when we have one; initials show through if it's missing/broken. */}
          <div className="relative h-9 w-9 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--adm-info-bg)] text-[13px] font-bold text-[var(--adm-info)]">
              {(p.name || '?').trim().slice(0, 2).toUpperCase()}
            </div>
            {p.photo && (
              <img src={p.photo} alt="" onError={(e) => e.currentTarget.remove()}
                className="absolute inset-0 h-9 w-9 rounded-full object-cover" />
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold adm-t1">{p.name || '—'}</p>
            {p.phone && <p className="text-[12px] adm-t3">{p.phone}</p>}
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border adm-border px-2 py-0.5 text-[12px] font-medium adm-t2">{isHost ? 'Host' : 'Guest'}</span>
          {p.joinedAt && <span className="text-[12px] adm-t3">Joined {fmtDay(p.joinedAt)}</span>}
        </div>
        {isHost && (
          <div className="mt-2 border-t adm-border pt-2">
            <Row k="Plan">{p.plan || '—'}{p.planExpiresAt ? ` · exp ${fmtDay(p.planExpiresAt)}` : ''}</Row>
            <Row k="Onboarding">{p.onboardingCompleted ? 'Done' : 'Incomplete'}</Row>
            {ctx.host && (
              <>
                <Row k="Listing live"><Pill v={ctx.host.listingActive ? 'confirmed' : 'cancelled'} /></Row>
                <Row k="KYC"><Pill v={ctx.host.kyc?.status || 'none'} /></Row>
                <Row k="Payout">{ctx.host.payoutLinked ? 'Linked' : 'Not linked'}</Row>
              </>
            )}
          </div>
        )}
      </div>

      <div className="adm-card rounded-md p-4">
        <p className="mb-2 text-[13px] font-bold adm-t1">Recent bookings</p>
        {(!ctx.bookings || ctx.bookings.length === 0)
          ? <p className="text-[12px] adm-t3">None found.</p>
          : (
            <div className="flex flex-col gap-2">
              {ctx.bookings.map((b, i) => (
                <div key={i} className="rounded-sm bg-[var(--adm-hover)] px-3 py-2 text-[12px]">
                  <div className="flex items-center justify-between">
                    <code className="text-[12px] font-semibold adm-t2">{b.ref}</code>
                    <span className="adm-t3">{fmtDay(b.when)}</span>
                  </div>
                  <p className="truncate adm-t1">{b.service || (isHost ? (b.guest || 'Booking') : 'Booking')}</p>
                  <div className="mt-1 flex gap-1"><Pill v={b.status} /><Pill v={b.payment_status} /></div>
                </div>
              ))}
            </div>
          )}
      </div>

      <div className="adm-card rounded-md p-4">
        <p className="mb-2 text-[13px] font-bold adm-t1">Previous tickets</p>
        {(!ctx.tickets || ctx.tickets.total === 0)
          ? <p className="text-[12px] adm-t3">No earlier conversations.</p>
          : (
            <div className="flex flex-col gap-2">
              <p className="text-[12px] font-medium adm-t2">{ctx.tickets.total} conversation{ctx.tickets.total > 1 ? 's' : ''}</p>
              {ctx.tickets.items.map((tk, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-sm bg-[var(--adm-hover)] px-3 py-2 text-[12px]">
                  <div className="min-w-0">
                    <p className="truncate adm-t1">{tk.subject || 'Conversation'}</p>
                    <p className="text-[12px] adm-t3"><code className="font-semibold">{tk.ref}</code> · {fmtDay(tk.at)}</p>
                  </div>
                  <Badge tone={TICKET_TONE[tk.status]}><span className="capitalize">{tk.status || '—'}</span></Badge>
                </div>
              ))}
            </div>
          )}
      </div>
    </aside>
  );
}

// One transcript line. Admin replies sit right, everyone else left (bot violet,
// system as a centered pill), matching the guest/host panel's visual language.
function Bubble({ m }) {
  if (m.sender === 'system') {
    return <div className="mx-auto rounded-full border adm-border px-3 py-1 text-center text-[12px] adm-t3">{m.body}</div>;
  }
  // Internal note: agent-only. Dashed kit-tinted card, right-aligned like admin messages.
  if (m.sender === 'note') {
    return (
      <div className="flex max-w-[82%] flex-col self-end items-end">
        <div className="rounded-2xl rounded-tr-sm border border-dashed border-[var(--adm-accent)] adm-th px-3 py-2 text-[13.5px] leading-relaxed adm-t1">
          <p className="mb-0.5 text-[12px] font-semibold text-maroon">Internal note{m.sender_name ? ` · ${m.sender_name}` : ''}</p>
          {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
          <p className="mt-1 text-[12px] adm-t3">{fmtTime(m.created_at)}</p>
        </div>
      </div>
    );
  }
  const mine = m.sender === 'admin';
  const isBot = m.sender === 'bot';
  return (
    <div className={'flex max-w-[82%] flex-col ' + (mine ? 'self-end items-end' : 'items-start')}>
      <div className={'rounded-2xl px-3 py-2 text-[13.5px] leading-relaxed ' + (
        mine ? 'rounded-tr-sm bg-maroon text-white'
          : isBot ? 'rounded-tl-sm bg-[var(--adm-hover)] adm-t1'
            : 'rounded-tl-sm border adm-border adm-th adm-t1')}>
        {!mine && (m.sender_name || isBot) && (
          <p className="mb-0.5 text-[12px] font-semibold text-maroon">
            {isBot ? 'Tithi' : m.sender_name}
          </p>
        )}
        {m.attachment_url && (
          <a href={m.attachment_url} target="_blank" rel="noopener noreferrer" className="block">
            <img src={m.attachment_url} alt="attachment"
              className={'max-h-56 max-w-full rounded-lg object-contain ' + (m.body ? 'mb-1.5' : '')} />
          </a>
        )}
        {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
        <p className={'mt-1 text-[12px] ' + (mine ? 'text-white/80' : 'adm-t3')}>{fmtTime(m.created_at)}</p>
      </div>
    </div>
  );
}

export default function AdminSupportChat() {
  const [filter, setFilter] = useState('waiting');
  const [search, setSearch] = useState('');        // Resolved tab search box
  const [dq, setDq] = useState('');                // debounced copy that drives the query
  const [more, setMore] = useState({ page: 0, hasMore: false, busy: false }); // Resolved paging
  const [teamFilter, setTeamFilter] = useState('all');
  const [items, setItems] = useState([]);      // merged threads + Bolt escalations
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [openSet, setOpenSet] = useState(undefined); // every open conversation, for the number cards. null = did not load
  const [q, setQ] = useState('');              // search over the conversations on screen
  const [sel, setSel] = useState(null);        // { thread, messages }
  const [selEsc, setSelEsc] = useState(null);  // escalation id when a Bolt row is open
  const [reply, setReply] = useState({ body: '', busy: false });
  const [noteMode, setNoteMode] = useState(false); // composer posts an internal note instead of a reply
  const [context, setContext] = useState(null);
  const [assigning, setAssigning] = useState(false);
  const [agents, setAgents] = useState([]);  // transfer targets (active admins, persona names)
  const [now, setNow] = useState(() => Date.now()); // ticks the SLA clock
  const [resolveOpen, setResolveOpen] = useState(false); // reason picker before resolve
  const [reasonCode, setReasonCode] = useState('');
  const bottomRef = useRef(null);
  const replyRef = useRef(null);
  const rtHealthyRef = useRef(false); // flips once a Realtime message actually arrives
  const seqRef = useRef(0);            // bumped per queue request; a response from an older one is dropped
  const unreadRef = useRef(null);      // { filter, sum } of admin_unread at the last queue load
  const [muted, setMutedState] = useState(isMuted);
  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };
  // Chime + title badge for host messages in the open thread (audit M10).
  useMessageChime(sel?.messages, { threadId: sel?.thread?.id, isOther: (m) => m.sender === 'user', atBottomRef: ALWAYS_AT_BOTTOM, label: 'New message' });

  // Re-render each minute so waiting timers + breach badges stay live.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  // Debounce the search box (300ms) — no polling, one request per pause in typing.
  useEffect(() => { const id = setTimeout(() => setDq(search.trim()), 300); return () => clearTimeout(id); }, [search]);

  // The other tabs load only a part of the queue, so the number cards read the open set themselves.
  const loadOpenSet = useCallback(async () => {
    try {
      const [t, e] = await Promise.all([adminSupportQueue('all'), adminListEscalations({ status: 'all' })]);
      const threads = t.data?.threads || [];
      const escs = (e.data?.escalations || []).filter((x) => x.status !== 'closed');
      setOpenSet({ items: [...threads.map(normThread), ...escs.map(normEsc)], capped: threads.length >= OPEN_CAP });
    } catch { setOpenSet((cur) => cur || null); }
  }, []);

  // Unified queue: dashboard threads + Bolt escalations in one list. Escalations
  // have no assignee, so the "Mine" filter shows threads only.
  const loadQueue = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true); // the 30s background refresh must not flash the spinner
    // "Unassigned" is a client-side view over the full open set (no server filter);
    // the sort/filter step below keeps only rows with no assignee.
    const serverFilter = filter === 'unassigned' ? 'all' : filter;
    const seq = ++seqRef.current;
    const wantEsc = serverFilter !== 'mine' && serverFilter !== 'resolved';
    const [tq, eq] = await Promise.allSettled([
      serverFilter === 'resolved' ? adminSupportQueue('resolved', dq, 0) : adminSupportQueue(serverFilter),
      wantEsc ? adminListEscalations({ status: serverFilter === 'waiting' ? 'open' : 'all' }) : Promise.resolve({ data: { escalations: [] } }),
    ]);
    if (seq !== seqRef.current) return; // a newer filter/search superseded this request
    const bothFailed = tq.status === 'rejected' && eq.status === 'rejected';
    if (bothFailed) toast.error('Could not load the inbox');
    setFailed(bothFailed || (serverFilter === 'resolved' && tq.status === 'rejected'));
    const threads = (tq.value?.data?.threads || []).map(normThread);
    // A refresh that finds MORE unread host messages than the last one (same view)
    // means someone wrote on a thread the agent isn't looking at — chime.
    if (tq.status === 'fulfilled') {
      const sum = threads.reduce((n, t) => n + (t.unread || 0), 0);
      if (unreadRef.current?.filter === filter && sum > unreadRef.current.sum) playChime();
      unreadRef.current = { filter, sum };
    }
    let escs = (eq.value?.data?.escalations || []);
    if (serverFilter === 'all') escs = escs.filter((e) => e.status !== 'closed'); // "All" = open work only
    const merged = [...threads, ...escs.map(normEsc)];
    setItems(merged); // sorted at render with the live clock
    if (serverFilter === 'all' && tq.status === 'fulfilled' && eq.status === 'fulfilled') setOpenSet({ items: merged, capped: threads.length >= OPEN_CAP });
    else loadOpenSet();
    setMore({ page: 0, hasMore: serverFilter === 'resolved' && threads.length === RESOLVED_PAGE, busy: false });
    setLoading(false);
  }, [filter, dq, loadOpenSet]);
  useEffect(() => { loadQueue(); }, [loadQueue]);

  const loadMore = async () => {
    const page = more.page + 1;
    const seq = ++seqRef.current;
    setMore((m) => ({ ...m, busy: true }));
    try {
      const { data } = await adminSupportQueue('resolved', dq, page);
      if (seq !== seqRef.current) return; // filter/search changed while loading
      const rows = (data?.threads || []).map(normThread);
      setItems((cur) => [...cur, ...rows]);
      setMore({ page, hasMore: rows.length === RESOLVED_PAGE, busy: false });
    } catch { toast.error('Could not load more'); setMore((m) => ({ ...m, busy: false })); }
  };

  // Safety net: Realtime can silently fail to join, which left new host messages
  // invisible until a manual refresh. Poll the queue every 30s while the tab is visible.
  useEffect(() => {
    // Resolved is history: a poll would reset its pages, so it is skipped there.
    const id = setInterval(() => { if (document.visibilityState === 'visible' && filter !== 'resolved') loadQueue({ silent: true }); }, QUEUE_POLL_MS);
    return () => clearInterval(id);
  }, [loadQueue]);

  const append = useCallback((m) => {
    setSel((s) => {
      if (!s) return s;
      const messages = mergeMessages(s.messages, [m]);
      return messages === s.messages ? s : { ...s, messages };
    });
  }, []);

  // Quick replies insert, never send (audit M8): a misclick mid-issue used to post a
  // canned line. Appended after any draft with one space; the agent edits and sends.
  const insertQuickReply = (text) => {
    setReply((r) => ({ ...r, body: r.body.trim() ? `${r.body.trimEnd()} ${text}` : text }));
    replyRef.current?.focus();
    // Caret to the end once the new value has rendered.
    requestAnimationFrame(() => {
      const el = replyRef.current;
      if (el) el.setSelectionRange(el.value.length, el.value.length);
    });
  };

  const open = async (id) => {
    setReply({ body: '', busy: false });
    setContext(null);
    setResolveOpen(false); setReasonCode(''); // a reason belongs to one thread
    try { const { data } = await adminGetSupportThread(id); setSel(data); }
    catch { toast.error('Could not open thread'); return; }
    // Context rail loads independently — the transcript never waits on it.
    adminSupportContext(id).then(({ data }) => setContext(data.context || false)).catch(() => setContext(false));
  };

  // "Assign to me": claim the thread; the server posts the one-time warm intro.
  const assignToMe = async () => {
    if (!sel || assigning) return;
    setAssigning(true);
    try {
      await adminAssignSupport(sel.thread.id);
      const { data } = await adminGetSupportThread(sel.thread.id); // pick up intro + status
      // We just claimed it — force 'assigned' so the composer opens immediately
      // even if the re-fetch races the write.
      setSel({ ...data, thread: { ...data.thread, status: 'assigned' } });
      loadQueue();
      setTimeout(() => replyRef.current?.focus(), 0); // land straight in the composer
    } catch { toast.error('Could not assign'); }
    finally { setAssigning(false); }
  };

  useEffect(() => { adminSupportAgents().then(({ data }) => setAgents(data.agents || [])).catch(() => {}); }, []);

  // Transfer / unassign: reload the thread so the note + new status show.
  const reassign = async (call, failMsg) => {
    try {
      await call();
      const { data } = await adminGetSupportThread(sel.thread.id);
      setSel(data);
      loadQueue();
    } catch (e) { toastError(e, failMsg); }
  };
  const transferTo = (adminId) => adminId && reassign(() => adminTransferSupport(sel.thread.id, adminId), 'Could not transfer');
  const unassign = () => reassign(() => adminUnassignSupport(sel.thread.id), 'Could not unassign');

  // Live updates for the open thread only. A ping has no content, and anything in it is
  // ignored: it only triggers a load from the server.
  const pullRef = useRef(null);
  const channel = sel?.thread?.channel;
  useEffect(() => {
    if (!channel) return undefined;
    let cancelled = false;
    let chan = null;
    const onPing = () => { rtHealthyRef.current = true; pullRef.current?.(); };
    (async () => {
      const sb = await getRealtime();
      if (cancelled) return;
      chan = sb
        .channel(channel)
        .on('broadcast', { event: 'message' }, onPing)
        .on('broadcast', { event: 'status' }, onPing)
        .subscribe((status, err) => {
          // A failed join is otherwise silent — the poll hides it. Surface it.
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') console.warn('[support realtime]', status, err?.message || '');
        });
    })();
    return () => {
      cancelled = true;
      // Remove THIS effect's channel.
      if (chan) getRealtime().then((sb) => sb.removeChannel(chan)).catch(() => {});
    };
  }, [channel]);

  // Poll the open thread: every 5s, or 30s once Realtime has proven it delivers.
  // Full refetch merged by id — a time cursor would skip a customer message that
  // landed just before the agent's own reply. Results for a left thread are dropped.
  useEffect(() => {
    const id = sel?.thread?.id;
    if (!id) return undefined;
    let timer;
    let stopped = false;
    let inFlight = false; // one loop only: a ping mid-request must not start a second
    let pinged = false;   // a ping that has not been answered by a load yet
    let lastLoad = 0;
    const pingWait = () => Math.max(0, lastLoad + PING_GAP_MS - Date.now());
    const tick = async () => {
      inFlight = true;
      lastLoad = Date.now();
      let failed = false;
      const live = pinged; // a ping loads in a hidden tab too: the chime and title badge need it
      pinged = false;
      if (live || document.visibilityState === 'visible') {
        try {
          const hidden = document.visibilityState !== 'visible';
          const { data } = await adminGetSupportThread(id, hidden ? { peek: 1 } : undefined);
          setSel((s) => {
            if (!s || s.thread.id !== id) return s;
            // Merge by id; a held signed attachment url is refreshed before it expires.
            return { ...s, thread: { ...s.thread, ...data.thread }, messages: mergeMessages(s.messages, data.messages) };
          });
        } catch { failed = live; pinged = pinged || live; /* next tick retries */ }
      }
      inFlight = false;
      if (stopped) return; // agent left this thread while the request was in flight
      timer = setTimeout(tick, failed ? THREAD_POLL_MS : pinged ? pingWait() : rtHealthyRef.current ? QUEUE_POLL_MS : THREAD_POLL_MS);
    };
    timer = setTimeout(tick, rtHealthyRef.current ? QUEUE_POLL_MS : THREAD_POLL_MS);
    const pull = () => {
      pinged = true;
      if (inFlight) return; // the running load may be too early; tick goes again after it
      clearTimeout(timer);
      timer = setTimeout(tick, pingWait());
    };
    pullRef.current = pull;
    return () => { stopped = true; clearTimeout(timer); if (pullRef.current === pull) pullRef.current = null; };
  }, [sel?.thread?.id]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [sel?.messages]);

  useEffect(() => { setNoteMode(false); }, [sel?.thread?.id]);

  // Post a reply — shared by the composer (Send) and the auto-send quick chips.
  const postReply = async (text) => {
    const body = (text ?? '').trim();
    if (!body || reply.busy || !sel) return;
    setReply({ body: '', busy: true });
    try {
      if (noteMode) {
        // Internal note: appended locally (never broadcast); no status change, no queue reload.
        const { data } = await adminNoteSupport(sel.thread.id, body);
        append(data.message);
        setReply({ body: '', busy: false });
        return;
      }
      const { data: msg } = await adminReplySupport(sel.thread.id, { body });
      append(msg);
      // Replying claims the thread server-side (bot/waiting → assigned).
      setSel((s) => (s && s.thread.status !== 'assigned' ? { ...s, thread: { ...s.thread, status: 'assigned' } } : s));
      loadQueue();
    } catch (err) {
      if (noteMode) toastError(err, 'Note failed'); else toast.error('Reply failed');
      setReply({ body, busy: false });
      return;
    }
    setReply({ body: '', busy: false });
  };
  const send = (e) => { e?.preventDefault(); postReply(reply.body); };

  const doResolve = async () => {
    if (!sel || !reasonCode) return;
    try {
      try {
        await adminResolveSupport(sel.thread.id, { reason_code: reasonCode });
      } catch (e) {
        // The host had the last word (audit B9): confirm before closing on them.
        const d = e?.response?.data;
        if (e?.response?.status !== 409 || d?.code !== 'HOST_SPOKE_LAST') throw e;
        if (!await confirmDialog(d.message || 'The host spoke last. Resolve anyway?')) return;
        await adminResolveSupport(sel.thread.id, { reason_code: reasonCode, force: true });
      }
      toast.success('Marked resolved');
      setSel((s) => (s ? { ...s, thread: { ...s.thread, status: 'resolved' } } : s));
      setResolveOpen(false); setReasonCode('');
      loadQueue();
    } catch { toast.error('Could not resolve'); }
  };

  // Bolt-escalation detail — shared component, opened from a Tithi row in the queue.
  if (selEsc) {
    return <EscalationDetail id={selEsc} onBack={() => { setSelEsc(null); loadQueue(); }} onChanged={loadQueue} />;
  }

  // Thread detail view.
  if (sel) {
    const t = sel.thread;
    const unclaimed = t.status === 'bot' || t.status === 'waiting';
    const assignedLabel = t.status === 'assigned' ? (t.agent_name || 'Support Team') : null;
    const pri = priorityFor(t);
    const waitRow = { waitingOnUs: t.status === 'waiting' || (t.status === 'assigned' && (t.admin_unread || 0) > 0), waitingSince: t.last_message_at };
    const wmin = waitMinutes(waitRow, now);
    const wlvl = slaLevel(wmin);
    const firstName = firstNameOf(context?.profile?.name, 'the customer');
    return (
      // Fixed-height workspace: the page itself doesn't scroll — only the message
      // list does. Composer, quick replies + sidebar stay put. Height = viewport
      // minus the sticky admin header (60px) and this main's padding.
      <div className="flex flex-col h-[calc(100dvh-6.5rem)] lg:h-[calc(100dvh-7.5rem)]">
        {/* Minimal contextual header — not a card. Back + ticket identity only. */}
        <div className="mb-2.5 flex flex-shrink-0 flex-wrap items-center gap-2 text-[12px]">
          <button type="button" onClick={() => setSel(null)} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-maroon adm-focus"><Ic d={IC.arrowL} size={14} /> Back to queue</button>
          <span className="adm-border ml-1 border-l pl-2.5" />
          <span className="text-sm font-bold adm-t1">{t.reference}</span>
          <span className="adm-t3">· {who(t)}</span>
          <Badge tone={STATUS_TONE[t.status] || 'neutral'}><span className="capitalize">{t.status}</span></Badge>
          {pri === 'high' && <Badge tone="danger">High</Badge>}
          {assignedLabel && <span className="adm-t3">· {assignedLabel}</span>}
          {t.status === 'assigned' && (
            <>
              <select aria-label="Transfer" value="" onChange={(e) => transferTo(e.target.value)}
                className="h-8 !w-auto !py-0 sm:!min-h-0 rounded-sm border adm-border bg-[var(--adm-card)] px-2 text-[12px] adm-t1 adm-focus">
                <option value="">Transfer…</option>
                {agents.filter((a) => a.id !== t.assigned_admin).map((a) => <option key={a.id} value={a.id}>{a.label || a.name}</option>)}
              </select>
              <Btn type="button" size="sm" variant="outline" onClick={unassign}>Unassign</Btn>
            </>
          )}
          {wmin != null && (
            <span className={'ml-auto inline-flex items-center gap-1 font-medium ' + (wlvl === 'breach' ? 'text-[var(--adm-danger)]' : wlvl === 'warn' ? 'text-[var(--adm-warn)]' : 'adm-t3')}>
              <Ic d={IC.clock} size={14} />{fmtWait(wmin)}
            </span>
          )}
        </div>

        <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[1fr_300px]">
          {/* Chat column — the workspace. Only the message list scrolls. */}
          <div className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-md adm-card">
            {/* AI brief (audit M11) — written on assign/reopen, picked up by the 5s
                thread poll. Until it lands (or with no AI budget) the intake line shows. */}
            {t.ai_brief ? (
              <section aria-label="AI brief" className="flex-shrink-0 border-b adm-border bg-[var(--adm-hover)] px-4 py-2.5">
                <p className="mb-1 text-[12px] font-semibold text-maroon">AI brief</p>
                <ul className="space-y-0.5 text-[12px] leading-snug adm-t1">
                  {t.ai_brief.split('\n').filter(Boolean).map((line) => <li key={line}>{line}</li>)}
                </ul>
              </section>
            ) : t.ai_summary && (
              <p className="flex-shrink-0 border-b adm-border bg-[var(--adm-hover)] px-4 py-2 text-[12px] adm-t1">
                <span className="font-semibold">Tithi:</span> {t.ai_summary}
              </p>
            )}
            <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-4">
              {sel.messages.length === 0
                ? <p className="m-auto text-sm adm-t3">No messages yet.</p>
                : sel.messages.map((m) => <Bubble key={m.id} m={m} />)}
              <div ref={bottomRef} />
            </div>

            {/* Dock — the one thing that changes with ownership. */}
            <div className="flex-shrink-0 border-t adm-border">
              {t.status === 'resolved' ? (
                <p className="flex items-center justify-center gap-2 px-4 py-4 text-[13px] adm-t3"><Ic d={IC.checkCircle} size={16} /> This conversation is resolved.</p>
              ) : unclaimed ? (
                // Unassigned: no composer — take ownership first.
                <div className="flex flex-col items-center gap-1.5 px-4 py-5">
                  <Btn type="button" onClick={assignToMe} disabled={assigning}>{assigning ? 'Assigning…' : 'Assign to me'}</Btn>
                  <p className="text-[12px] adm-t3">Take ownership of this conversation to start replying.</p>
                </div>
              ) : (
                // Assigned: full composer. Quick-reply chips auto-send on click.
                <form onSubmit={send} className="px-3 pb-3 pt-2.5">
                  <div className="mb-2 flex gap-1.5" role="group" aria-label="Composer mode">
                    {[[false, 'Reply'], [true, 'Internal note']].map(([v, label]) => (
                      <button key={label} type="button" aria-pressed={noteMode === v} onClick={() => setNoteMode(v)}
                        className={'rounded-full px-2.5 py-0.5 text-[12px] font-medium transition-colors ' + (noteMode === v
                          ? 'bg-maroon text-white' : 'border adm-border adm-t2 adm-hoverable')}>
                        {label}
                      </button>
                    ))}
                  </div>
                  {/* Quick replies — one scrollable row so they never steal the message area. Hidden in note mode. */}
                  {!noteMode && <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5" style={{ scrollbarWidth: 'none' }}>
                    {QUICK_REPLIES.map((q) => (
                      <button key={q.label} type="button" title={q.text} onClick={() => insertQuickReply(q.text)}
                        disabled={reply.busy}
                        className="flex-shrink-0 whitespace-nowrap rounded-full bg-[var(--adm-hover)] px-3 py-0.5 text-[12px] font-medium adm-t2 transition-colors hover:text-[var(--adm-accent)] disabled:opacity-40">
                        {q.label}
                      </button>
                    ))}
                  </div>}
                  <textarea
                    ref={replyRef}
                    value={reply.body} onChange={(ev) => setReply((r) => ({ ...r, body: ev.target.value }))}
                    onKeyDown={(ev) => { if (ev.key === 'Enter' && !ev.shiftKey) send(ev); }}
                    rows={2} placeholder={noteMode ? 'Only agents can see this note…' : `Reply to ${firstName}…`} aria-label={noteMode ? 'Internal note' : 'Reply'}
                    className={`${FIELD} !h-auto resize-none py-2 ` + (noteMode ? '!border-dashed !border-[var(--adm-accent)] !bg-[var(--adm-th-bg)]' : '')} />
                  <div className="mt-2 flex items-center justify-end gap-2">
                    <Btn type="button" size="sm" variant="outline" onClick={() => setResolveOpen((v) => !v)}>Resolve</Btn>
                    <Btn type="submit" size="sm" icon={noteMode ? 'note' : 'send'} disabled={reply.busy || !reply.body.trim()}>
                      {reply.busy ? 'Sending…' : noteMode ? 'Add note' : 'Send'}
                    </Btn>
                  </div>
                  {resolveOpen && (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-sm border adm-border adm-th px-3 py-2">
                      <span className="text-[12px] font-medium adm-t2">Why did they need us?</span>
                      {/* MeetDropdown has no optgroups — the category rides as each option's sublabel. */}
                      <MeetDropdown size="sm" searchable ariaLabel="Resolution reason" className="w-64"
                        value={reasonCode} onChange={setReasonCode} placeholder="Select a reason…"
                        options={REASON_GROUPS.flatMap((g) => g.items.map((r) => ({ value: r.code, label: r.label, sublabel: g.category })))} />
                      <Btn type="button" size="sm" onClick={doResolve} disabled={!reasonCode}>Resolve ticket</Btn>
                      <Btn type="button" size="sm" variant="ghost" onClick={() => { setResolveOpen(false); setReasonCode(''); }}>Cancel</Btn>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>

          {/* Sidebar — stays put while messages scroll; scrolls on its own if tall. */}
          <div className="hidden min-h-0 overflow-y-auto lg:block">
            <ContextRail ctx={context} thread={t} />
          </div>
        </div>
      </div>
    );
  }

  // Queue view — sorted live (waiting-on-us longest-first), SLA + priority surfaced.
  const word = q.trim().toLowerCase();
  const sorted = [...items]
    .filter((it) => teamFilter === 'all' || it.team === teamFilter)
    .filter((it) => filter !== 'unassigned' || (!it.agent && it.status !== 'resolved')) // no assignee only
    // Resolved chats are searched on the server; the open ones are all here already.
    .filter((it) => filter === 'resolved' || !word || [it.reference, it.title, it.preview, it.agent, it.whoLabel].some((t) => String(t || '').toLowerCase().includes(word)))
    .sort((a, b) => (filter === 'resolved' ? 0 : inboxSort(a, b, now))); // resolved keeps the server's newest-resolved-first order
  const breaches = sorted.reduce((n, it) => n + (slaLevel(waitMinutes(it, now)) === 'breach' ? 1 : 0), 0);
  const narrowed = word || teamFilter !== 'all';
  return (
    <div className="space-y-5">
      <PageHeader title="Support Inbox" subtitle="Every conversation in one place — dashboard chats and Tithi widget escalations."
        actions={(
          <Btn type="button" size="sm" variant="outline" icon={muted ? 'bellOff' : 'bell'} onClick={toggleMute} aria-pressed={muted}
            aria-label={muted ? 'Unmute message sounds' : 'Mute message sounds'}>{muted ? 'Sounds off' : 'Sounds on'}</Btn>
        )} />

      {openSet === null && <LoadError onRetry={loadOpenSet}>The totals did not load. The conversations below still work.</LoadError>}
      <StatRow cards={queueCards(openSet || null, now)} loading={openSet === undefined} />

      <FilterBar>
        <Tabs label="Queue" options={FILTERS} value={filter} onChange={setFilter} />
        {filter === 'resolved'
          ? <SearchBox value={search} onChange={setSearch} maxLength={80} placeholder="Search reference, subject or name" aria-label="Search resolved chats" className="w-full sm:w-72 xl:ml-auto" />
          : <SearchBox value={q} onChange={setQ} placeholder="Search these conversations" className="w-full sm:w-64 xl:ml-auto" />}
        <div title="Route: CXO handles money & bugs, Support the rest">
          <MeetDropdown size="sm" ariaLabel="Team" value={teamFilter} onChange={setTeamFilter}
            options={TEAM_FILTERS.map((f) => ({ value: f.id, label: f.label }))} />
        </div>
      </FilterBar>

      {breaches > 0 && (
        <p className="flex items-center gap-2 rounded-md bg-[var(--adm-danger-bg)] px-4 py-3 text-[13px] font-medium text-[var(--adm-danger)]">
          <Ic d={IC.clock} size={16} />
          <span>{breaches} conversation{breaches > 1 ? 's' : ''} breaching SLA — waiting {Math.floor(SLA_BREACH_MIN / 60)}h+ for a reply.</span>
        </p>
      )}

      {loading ? (
        <div role="status" aria-busy="true" className={QUEUE_GRID}>
          <span className="sr-only">Loading…</span>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="adm-card space-y-3 rounded-md p-4">
              <Skeleton className="h-4 w-32" />
              <div className="flex gap-3"><Skeleton className="h-9 w-9 !rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-3/4" /><Skeleton className="h-3 w-full" /></div></div>
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
      ) : failed ? <LoadError onRetry={() => loadQueue()}>Could not load the inbox.</LoadError>
        : sorted.length === 0 ? (
          <AdminEmptyState icon={IC.inbox} title={narrowed ? 'No conversation matches' : filter === 'waiting' ? 'Nothing waiting' : filter === 'resolved' ? 'No resolved chats match.' : 'Nothing open here.'}
            description={narrowed ? 'Try another word, team or tab.' : filter === 'waiting' ? 'Tithi is handling everything.' : 'New conversations show up here by themselves.'} />
        ) : (
          <div className={QUEUE_GRID}>
            {sorted.map((it) => {
              const mins = waitMinutes(it, now);
              const lvl = slaLevel(mins);
              // Claimable = nobody owns it yet → the CTA is the live maroon action.
              const claimable = it._kind === 'thread' ? (it.status === 'waiting' || it.status === 'bot') : it.status === 'open';
              const ageMins = it.at ? Math.max(0, Math.round((now - new Date(it.at).getTime()) / 60000)) : null;
              return (
                <button key={`${it._kind}:${it.id}`} type="button"
                  onClick={() => (it._kind === 'thread' ? open(it.id) : setSelEsc(it.id))}
                  className={`flex min-w-0 flex-col rounded-md adm-card adm-focus p-4 text-left transition-colors hover:bg-[var(--adm-card-hover)] ${lvl === 'breach' ? '!border-[var(--adm-danger)]' : ''}`}>
                  <span className="mb-3 flex w-full flex-wrap items-center gap-1.5">
                    <span className="text-[12px] font-bold adm-t1">{it.reference}</span>
                    {it.priority === 'high' && <Badge tone="danger">High</Badge>}
                    {mins != null && (
                      <Badge tone={lvl === 'breach' ? 'danger' : lvl === 'warn' ? 'warn' : 'neutral'}>
                        {lvl === 'breach' ? `Overdue ${fmtWait(mins)}` : `Waiting ${fmtWait(mins)}`}
                      </Badge>
                    )}
                    {ageMins != null && <span className="ml-auto text-[12px] adm-t3">{fmtWait(ageMins)} ago</span>}
                  </span>
                  <span className="flex w-full min-w-0 items-start gap-3">
                    <span className="adm-badge-info grid h-9 w-9 flex-shrink-0 place-items-center rounded-full" title={it._kind === 'thread' ? 'Dashboard chat' : 'Tithi widget escalation'}>
                      <Ic d={it._kind === 'thread' ? IC.user : IC.bot} size={16} />
                    </span>
                    <span className="block min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[12px] adm-t3">{it.whoLabel} · {it._kind === 'thread' ? 'Dashboard chat' : 'Tithi widget'}{it.unread > 0 && <Badge tone="ok">{it.unread} new</Badge>}</span>
                      <span className="mt-0.5 block text-[13px] font-bold leading-snug adm-t1 line-clamp-2">{it.title}</span>
                      {it.preview && <span className="mt-1 block text-[12px] leading-relaxed adm-t2 line-clamp-2">{it.preview}</span>}
                    </span>
                  </span>
                  <span className="mt-auto block w-full pt-3">
                    <span className="flex items-center gap-2 border-t adm-border pt-3 text-[12px] adm-t3">
                      <Badge tone={it.team === 'cxo' ? 'info' : 'neutral'}>{TEAM_LABEL[it.team]}</Badge>
                      <span className={`min-w-0 truncate ${it.agent ? 'font-semibold text-maroon' : ''}`}>{it.agent || 'Unassigned'}</span>
                      <span className={`ml-auto flex-shrink-0 whitespace-nowrap rounded-sm px-3 py-1.5 font-semibold ${claimable ? 'bg-maroon text-white' : 'border adm-border adm-t1'}`}>
                        {claimable ? 'Open & claim' : it.agent ? 'View' : 'Open'}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      {filter === 'resolved' && more.hasMore && !loading && (
        <div className="text-center">
          <Btn type="button" size="sm" variant="outline" onClick={loadMore} disabled={more.busy}>{more.busy ? 'Getting more…' : 'Load more'}</Btn>
        </div>
      )}
    </div>
  );
}
