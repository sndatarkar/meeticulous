import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, Headset, ShieldQuestion, Plus, ChevronDown, Paperclip, X, MessagesSquare, Bell, BellOff } from 'lucide-react';
import toast from 'react-hot-toast';
import { getRealtime } from '../../services/supabaseClient';
import {
  getSupportThread, getSupportThreads, getSupportMessages, startSupportTopic,
  sendSupportMessage, uploadSupportAttachment, escalateSupport, rateSupportThread,
  getSupportHours,
} from '../../services/api';

const CSAT_EMOJI = { 1: '😠', 2: '😕', 3: '😐', 4: '🙂', 5: '🤩' };
import { cn } from '../dashboard/ui/cn';
import { SUPPORT_CATEGORIES } from '../../utils/supportTeams';
import { isMuted, setMuted } from '../../utils/chime';
import { useMessageChime } from '../../hooks/useMessageChime';
import TithiReply from '../common/TithiReply';
import { mergeMessages } from '../../utils/supportMessages';

// Tame the article-scale <Markdown> styles down to chat-bubble size: no giant
// headings, tight paragraph/list spacing, no dangling last-child margin.
const CHAT_MD = 'text-[13.5px] leading-relaxed [&>div]:text-[13.5px] [&>div]:text-ink '
  + '[&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_ul]:my-1 [&_ul]:pl-4 [&_ol]:my-1 [&_ol]:pl-4 [&_li]:mb-0.5 '
  + '[&_h1]:text-sm [&_h1]:mt-0 [&_h1]:mb-1 [&_h2]:text-sm [&_h2]:mt-2 [&_h2]:mb-1 [&_h3]:text-[13px] [&_h3]:mt-2 [&_h3]:mb-0.5';

// Tithi's profile photo (replaces the old violet "T" initial).
const TITHI_PHOTO = '/images/team/tithi.webp';

// Three-dot "Bolt is typing" bubble, shown while the async bot reply is in flight.
const TypingBubble = () => (
  <div className="flex max-w-[82%] gap-2" role="status" aria-label="Tithi is typing">
    <img src={TITHI_PHOTO} alt="Tithi" className="h-7 w-7 shrink-0 rounded-full object-cover" />
    <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm bg-blush px-3 py-2.5">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-rose"
          style={{ animationDelay: `${i * 150}ms` }} />
      ))}
    </div>
  </div>
);

// One reusable support-chat panel. Host and guest both use it — the server derives
// host vs guest from the auth token, so the client is identical. The thread's Supabase
// Realtime channel only says "look again"; every message shown comes from the REST history.

// Tithi is Meeticulous's AI assistant (founder rule, 2026-12-09): named as one, and a
// person always appears under their own name — "Talk to a person" never lands on Tithi.
const GREETING = "Hi! I'm Tithi, Meeticulous's AI assistant. Ask me anything — and tap 'Talk to a person' whenever you want the team.";

// Host-side poll cadence (audit B6, was a flat 1.5s): fast only while Tithi's reply
// is due, slow otherwise, and slower still once Realtime has proven it delivers.
const POLL_TYPING_MS = 3000;
const POLL_IDLE_MS = 10000;
const POLL_RT_MS = 30000;
const PING_GAP_MS = 1000; // pings load at most this often: anyone on the thread can send them
const TYPING_TIMEOUT_MS = 30000;

const BANNER = {
  bot:      { text: 'Tithi is Meeticulous’s AI assistant. Tap "Talk to a person" any time you want the team.', cls: 'border-rose/20 bg-blush text-maroon' },
  waiting:  { text: 'You’re in the queue — the Meeticulous team will reply right here.', cls: 'border-marigold-300 bg-marigold-100 text-marigold-800' },
  assigned: { text: 'A support agent is with you.', cls: 'border-c-emerald/20 bg-c-emerald/10 text-c-emerald' },
  resolved: { text: 'This conversation was marked resolved. Send a message to reopen it.', cls: 'border-ink/10 bg-ink/5 text-ink/60' },
};

const fmtTime = (iso) => {
  if (!iso) return '';
  try { return new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); } catch { return ''; }
};

// Short date for the topic switcher rows, e.g. "12 Aug".
const fmtDay = (iso) => {
  try { return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); } catch { return ''; }
};

const Bubble = ({ m }) => {
  if (m.sender === 'system') {
    return <div className="mx-auto rounded-full border border-maroon/5 bg-white px-3 py-1 text-center text-[11.5px] text-ink/40">{m.body}</div>;
  }
  const mine = m.sender === 'user';
  const isBot = m.sender === 'bot';
  return (
    <div className={cn('flex max-w-[82%] gap-2', mine && 'flex-row-reverse self-end')}>
      {!mine && (isBot ? (
        <img src={TITHI_PHOTO} alt="Tithi" className="h-7 w-7 shrink-0 rounded-full object-cover" />
      ) : (
        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
          {m.sender_name?.[0]?.toUpperCase() || 'S'}
        </div>
      ))}
      <div className={cn('rounded-2xl px-3 py-2 text-[13.5px] leading-relaxed',
        mine ? 'rounded-tr-sm bg-primary text-white' : isBot ? 'rounded-tl-sm bg-blush text-ink' : 'rounded-tl-sm bg-blush/60 text-ink')}>
        {!mine && !isBot && m.sender_name && <p className="mb-0.5 text-[11px] font-semibold text-primary">{m.sender_name}</p>}
        {m.attachment_url && (
          <a href={m.attachment_url} target="_blank" rel="noopener noreferrer" className="block">
            <img src={m.attachment_url} alt="attachment"
              className={cn('max-h-56 max-w-full rounded-lg object-contain', m.body && 'mb-1.5')} />
          </a>
        )}
        {m.body && (isBot
          ? <div className={CHAT_MD}><TithiReply text={m.body} /></div>
          : <p className="whitespace-pre-wrap break-words">{m.body}</p>)}
        <p className={cn('mt-1 text-[10px]', mine ? 'text-white/60' : 'text-ink/40')}>{fmtTime(m.created_at)}</p>
      </div>
    </div>
  );
};

// The message being typed, kept when the chat closes or the Help page swaps its phone and
// desktop layouts. Memory only: gone on refresh and on log out (which reloads the page).
let unsent = '';

// `frame` (optional) replaces the outer box classes, so a host page can size and
// style the chat for its own layout (Kept Help hub). Guests' /user/chat passes none.
export default function SupportChat({ frame } = {}) {
  const [thread, setThread] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState(unsent);
  useEffect(() => { unsent = input; }, [input]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [hours, setHours] = useState({ open: true, label: '' });
  const [intake, setIntake] = useState(null); // null | { detail, busy } while collecting the problem
  const [threads, setThreads] = useState([]); // topic switcher
  const [showTopics, setShowTopics] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [rated, setRated] = useState(false); // local flag after CSAT submit
  const [reopening, setReopening] = useState(false); // Reopen tapped: composer focused, banner swapped (client-only; sending reopens server-side)
  const inputRef = useRef(null);
  const [attach, setAttach] = useState(null); // { file, preview } staged image, pre-send
  const fileRef = useRef(null);
  useEffect(() => { setReopening(false); }, [thread?.id]);
  const bottomRef = useRef(null);
  const scrollRef = useRef(null);
  const atBottomRef = useRef(true);
  const chanRef = useRef(null);
  const sendingRef = useRef(false); // sync guard: a double-click must not create two topics
  const typingRef = useRef(false);  // mirrors showTyping for the poll loop
  const pollKickRef = useRef(null); // re-arms the poll at the fast cadence
  const [muted, setMutedState] = useState(isMuted);
  const toggleMute = () => { setMuted(!muted); setMutedState(!muted); };
  // Chime + title badge for replies from Tithi or the team — never your own.
  useMessageChime(messages, { threadId: thread?.id, isOther: (m) => m.sender === 'admin' || m.sender === 'bot', atBottomRef });

  // Track whether the user is pinned to the bottom, so incoming messages don't
  // yank them down mid-scroll while they read history.
  const onScroll = () => {
    const el = scrollRef.current;
    if (el) atBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };

  const append = useCallback((m) => {
    setMessages((prev) => mergeMessages(prev, [m]));
  }, []);

  // Initial load.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let { data } = await getSupportThread();
        // Deep link from a reply/resolved email or bell: ?thread=<id> opens that topic.
        // ponytail: reads window.location so the panel needs no Router; a bad id falls back.
        const wanted = new URLSearchParams(window.location.search).get('thread');
        if (wanted && wanted !== data.thread?.id) {
          try { ({ data } = await getSupportMessages(wanted)); } catch { /* keep the default topic */ }
        }
        if (!active) return;
        setThread(data.thread || null);
        setMessages(data.messages || []);
        // Loading the thread marks it read server-side — clear the nav badge.
        window.dispatchEvent(new Event('support:unread-changed'));
      } catch {
        toast.error('Couldn’t load your chat');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // Whether live support is open now — drives "Talk to a person" vs "Raise a ticket".
  useEffect(() => {
    let active = true;
    getSupportHours().then(({ data }) => { if (active) setHours(data); }).catch(() => {});
    return () => { active = false; };
  }, []);

  // The user's topics, for the switcher. Best-effort — a failure just hides the list.
  const refreshThreads = useCallback(() => {
    getSupportThreads().then(({ data }) => setThreads(data.threads || [])).catch(() => {});
  }, []);
  useEffect(() => { refreshThreads(); }, [refreshThreads]);

  // Switch the panel to another existing topic.
  const switchTo = async (id) => {
    setShowTopics(false);
    if (!id || id === thread?.id || switching) return;
    setSwitching(true);
    try {
      const { data } = await getSupportMessages(id);
      setThread(data.thread);
      setMessages(data.messages || []);
      window.dispatchEvent(new Event('support:unread-changed'));
    } catch { toast.error('Couldn’t open that topic'); }
    finally { setSwitching(false); }
  };

  // Start a fresh topic — a clean panel, old history untouched and still reachable.
  // Nothing is created until the first send (audit B5: no empty topics).
  const newTopic = () => {
    setShowTopics(false);
    if (switching) return;
    setThread(null);
    setMessages([]);
    setIntake(null);
  };

  // Realtime: the server names this thread's channel. A ping has no content, and
  // anything in it is ignored: it only triggers a load from the server. Delivery is
  // best-effort, so a visible-tab poll backs it up: without it a dropped ping leaves a
  // reply sitting in the DB, unseen until a refresh.
  useEffect(() => {
    if (!thread?.id) return undefined;
    let cancelled = false;
    let rtHealthy = false;
    let pinged = false; // a ping that has not been answered by a load yet

    // Poll fallback — reconcile against server history while the tab is visible.
    // Full refetch merged by id (`append` dedupes; no time cursor — a cursor once lost
    // messages, P0 review). Also picks up status changes a dropped broadcast missed.
    // Cadence: 3s while Tithi's reply is due, else 10s, 30s once Realtime works.
    const id = thread.id;
    let timer;
    let inFlight = false; // one loop only: a kick mid-request must not start a second
    const delay = () => (rtHealthy ? POLL_RT_MS : typingRef.current ? POLL_TYPING_MS : POLL_IDLE_MS);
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
          const { data } = await getSupportMessages(id);
          if (cancelled) return;
          (data.messages || []).forEach(append);
          if (data.thread) setThread((t) => (t?.id === data.thread.id ? { ...t, ...data.thread } : t));
          // Loading the thread marks it read server-side — clear the nav badge.
          if (live) window.dispatchEvent(new Event('support:unread-changed'));
        } catch { failed = live; pinged = pinged || live; /* next tick retries */ }
      }
      inFlight = false;
      clearTimeout(timer);
      if (!cancelled) timer = setTimeout(tick, failed ? POLL_IDLE_MS : pinged ? pingWait() : delay());
    };
    timer = setTimeout(tick, delay());

    const onPing = () => {
      if (cancelled) return;
      rtHealthy = true; // Realtime delivers here — the poll can relax to 30s
      pinged = true;
      if (inFlight) return; // the running load may be too early; tick goes again after it
      clearTimeout(timer);
      timer = setTimeout(tick, pingWait());
    };
    if (thread.channel) {
      getRealtime().then((sb) => {
        if (cancelled) return;
        chanRef.current = sb
          .channel(thread.channel)
          .on('broadcast', { event: 'message' }, onPing)
          .on('broadcast', { event: 'status' }, onPing)
          .subscribe((status, err) => {
            // A failed join is otherwise silent — the poll hides it. Surface it.
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') console.warn('[support realtime]', status, err?.message || '');
          });
      }).catch(() => {});
    }

    // While a request is in flight the tick reschedules itself at delay(), which is
    // already fast once Tithi is due — so the kick only re-arms an idle wait.
    pollKickRef.current = () => {
      if (inFlight || cancelled || pinged) return; // a ping loads sooner than this would
      clearTimeout(timer);
      timer = setTimeout(tick, POLL_TYPING_MS);
    };

    return () => {
      cancelled = true;
      clearTimeout(timer);
      pollKickRef.current = null;
      const chan = chanRef.current;
      chanRef.current = null;
      if (chan) getRealtime().then((sb) => sb.removeChannel(chan)).catch(() => {});
    };
  }, [thread?.id, thread?.channel, append]);

  // Auto-scroll to newest only when already at the bottom (or it's the user's own
  // send — see below), never interrupting a scroll-up through history.
  useEffect(() => {
    if (atBottomRef.current) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Bot is "typing" while we're in the bot phase and the last message is the
  // user's — i.e. the async Bolt reply is on its way.
  const last = messages[messages.length - 1];
  const botTyping = thread?.status === 'bot' && last?.sender === 'user';
  // Give up on the indicator after 30s (audit B7) — a late reply still renders.
  const [typingGaveUp, setTypingGaveUp] = useState(null); // id of the message it gave up on
  useEffect(() => {
    if (!botTyping) return undefined;
    const lastId = last?.id;
    const t = setTimeout(() => setTypingGaveUp(lastId), TYPING_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [botTyping, last?.id]);
  const showTyping = botTyping && typingGaveUp !== last?.id;
  typingRef.current = showTyping;
  useEffect(() => {
    if (!showTyping) return;
    pollKickRef.current?.(); // a reply is due — check soon, not in 10s
    if (atBottomRef.current) bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [showTyping]);

  // Stage an image the user picked — validate size/type client-side, show a
  // preview, upload only on send. Revokes the old preview URL to avoid a leak.
  const pickFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same file
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast.error('Only JPG, PNG, or WEBP images');
    if (file.size > 2 * 1024 * 1024) return toast.error('Image must be under 2MB');
    setAttach((prev) => { if (prev?.preview) URL.revokeObjectURL(prev.preview); return { file, preview: URL.createObjectURL(file) }; });
  };
  const clearAttach = () => setAttach((prev) => { if (prev?.preview) URL.revokeObjectURL(prev.preview); return null; });

  const send = async (e) => {
    e?.preventDefault();
    const body = input.trim();
    if ((!body && !attach) || sendingRef.current) return;
    sendingRef.current = true;
    const staged = attach;
    setInput('');
    clearAttach();
    setSending(true);
    atBottomRef.current = true; // sending your own message always scrolls to it
    try {
      let t = thread;
      // First message of a topic creates it (audit B5) — in one call when it's text,
      // so Tithi answers and the topic is titled from it.
      if (!t && !staged) {
        const { data } = await startSupportTopic({ body });
        setThread(data.thread);
        setMessages(data.messages || []);
        refreshThreads();
        return;
      }
      if (!t) { // an image first needs a topic id to upload against
        ({ data: { thread: t } } = await startSupportTopic());
        setThread(t);
        refreshThreads();
      }
      let attachment_url;
      if (staged) {
        // Send the stored path; `url` is only a signed preview (audit B11).
        const { data } = await uploadSupportAttachment(t.id, staged.file);
        attachment_url = data.path;
      }
      const { data: msg } = await sendSupportMessage(t.id, { body, attachment_url });
      append(msg);
      setReopening(false);
    } catch {
      toast.error('Message failed to send');
      setInput(body);
      if (staged) setAttach(staged); // restore so the user can retry
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  // Submit the intake: the user has described the problem in detail — hand off to a
  // human (in hours) or log a ticket (off hours). The detail becomes the thread's
  // summary so the team opens with context.
  const submitIntake = async (e) => {
    e?.preventDefault();
    const detail = (intake?.detail || '').trim();
    if (detail.length < 15 || !intake?.category || !thread) return;
    setIntake((s) => ({ ...s, busy: true }));
    atBottomRef.current = true;
    try {
      const { data } = await escalateSupport(thread.id, { summary: detail, category: intake.category });
      setThread((t) => ({ ...t, ...data.thread }));
      setIntake(null);
    } catch {
      toast.error('Couldn’t reach the team — try again');
      setIntake((s) => ({ ...s, busy: false }));
    }
  };

  const rate = async (n) => {
    if (!thread) return;
    setRated(true); // optimistic
    try {
      const { data } = await rateSupportThread(thread.id, { rating: n });
      setThread((t) => ({ ...t, ...data.thread }));
    } catch { toast.error('Couldn’t save your rating'); setRated(false); }
  };

  const banner = thread ? BANNER[thread.status] : null;
  // The honest wait (audit U2): the reply target in hours, the next opening off hours.
  const bannerText = thread?.status === 'waiting'
    ? (hours.open
      ? `Usually replies within ${hours.reply_target_label || '2 business hours'}${hours.label ? ` · ${hours.label}` : ''}`
      : `The team is offline — back ${hours.next_open_label || 'soon'}. We'll reply right here.`)
    : (reopening && thread?.status === 'resolved')
      ? "Tell us what's still not working — sending reopens this conversation."
      : banner?.text;
  const showCsat = thread?.status === 'resolved' && !thread?.rating && !rated;
  const isBotPhase = thread?.status === 'bot';
  // A person is always one tap away in the bot phase (audit B7) — no dead ends.
  const canEscalate = isBotPhase && !intake;

  return (
    <div className={frame || 'flex h-[calc(100vh-9rem)] min-h-[440px] flex-col overflow-hidden rounded-2xl border border-maroon/10 bg-white shadow-sm'}>
      {/* Header */}
      {/* Narrow phones: both controls go icon-only (labels from sm up), so the
          title and status each keep one full line and truncate on their own. */}
      <div className="flex items-center gap-2.5 border-b border-maroon/5 bg-blush/40 px-3 py-3 sm:gap-3 sm:px-4">
        <img src={TITHI_PHOTO} alt="Tithi" className="h-9 w-9 shrink-0 rounded-full object-cover" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-sm font-bold text-ink">Meeticulous support</p>
          <p className="truncate text-[12px] text-ink/50">
            {!thread || isBotPhase ? 'Tithi · AI assistant' : 'Our team is on it'}
            {thread?.reference && <span className="text-ink/30"> · {thread.reference}</span>}
          </p>
        </div>

        {/* Topic switcher — the user's past & current chats. Shown as soon as one
            exists so history is always reachable, not only after a second topic. */}
        {threads.length >= 1 && (
          <div className="relative">
            <button type="button" onClick={() => setShowTopics((v) => !v)}
              aria-haspopup="listbox" aria-expanded={showTopics} aria-label="Chats" title="Your chats"
              className="inline-flex h-9 min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-full border border-maroon/10 bg-white px-2 text-[12px] font-medium text-muted hover:bg-blush/40 sm:h-auto sm:px-2.5 sm:py-1.5">
              <MessagesSquare className="h-4 w-4 sm:hidden" strokeWidth={1.9} />
              <span className="hidden sm:inline">Chats</span> <ChevronDown className="hidden h-3.5 w-3.5 sm:inline" />
            </button>
            {showTopics && (
              <div role="listbox" className="absolute right-0 z-10 mt-1 max-h-64 w-64 overflow-y-auto rounded-xl border border-maroon/10 bg-white p-1 shadow-lg">
                {threads.map((t) => (
                  <button key={t.id} type="button" role="option" aria-selected={t.id === thread?.id} onClick={() => switchTo(t.id)}
                    className={cn('flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left hover:bg-blush/40',
                      t.id === thread?.id && 'bg-primary/5')}>
                    <span className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[12.5px] text-ink">{t.subject || t.reference}</span>
                      {t.user_unread > 0 && <span className="shrink-0 rounded-full bg-primary px-1.5 text-[10px] font-semibold text-white">{t.user_unread}</span>}
                    </span>
                    <span className="flex items-center gap-1.5 text-[10px] text-ink/40">
                      <span className="font-mono">{t.reference}</span>
                      <span>·</span>
                      <span className="uppercase">{t.status}</span>
                      {t.last_message_at && <><span>·</span><span>{fmtDay(t.last_message_at)}</span></>}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <button type="button" onClick={toggleMute} aria-pressed={muted}
          aria-label={muted ? 'Unmute message sounds' : 'Mute message sounds'} title={muted ? 'Sounds off' : 'Sounds on'}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink/40 hover:bg-blush/60 hover:text-muted">
          {muted ? <BellOff className="h-4 w-4" strokeWidth={1.9} /> : <Bell className="h-4 w-4" strokeWidth={1.9} />}
        </button>
        <button type="button" onClick={newTopic} disabled={switching} title="Start a new topic" aria-label="New topic"
          className="inline-flex h-9 min-w-[36px] shrink-0 items-center justify-center gap-1 rounded-full border border-primary/30 bg-white px-2 text-[12px] font-semibold text-primary hover:bg-primary/5 disabled:opacity-40 sm:h-auto sm:px-2.5 sm:py-1.5">
          <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" /> <span className="hidden sm:inline">New topic</span>
        </button>
      </div>

      {banner && <div className={cn('mx-3 mt-3 rounded-xl border px-3 py-2 text-[12.5px] font-medium', banner.cls)}>{bannerText}</div>}

      {thread?.status === 'resolved' && (
        <div className="mx-3 mt-2 flex justify-center">
          <button type="button" onClick={() => { setReopening(true); inputRef.current?.focus(); }}
            className="rounded-full border border-maroon/30 bg-white px-3 py-1.5 text-xs font-semibold text-maroon hover:bg-blush/50">Reopen</button>
        </div>
      )}
      {showCsat && (
        <div className="mx-3 mt-2 rounded-xl border border-maroon/5 bg-white px-3 py-2 text-center">
          <p className="mb-1 text-[12px] text-muted">How did we do?</p>
          <div className="flex justify-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => rate(n)} aria-label={`Rate ${n} of 5`}
                className="text-xl transition-transform hover:scale-125">{CSAT_EMOJI[n]}</button>
            ))}
          </div>
        </div>
      )}
      {thread?.status === 'resolved' && (thread?.rating || rated) && (
        <p className="mx-3 mt-2 text-center text-[12px] text-ink/40">Thanks for the feedback.</p>
      )}

      {/* Messages */}
      <div ref={scrollRef} onScroll={onScroll} className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-3 py-3">
        {loading ? (
          <div className="m-auto flex flex-col items-center gap-2 text-ink/40">
            <ShieldQuestion className="h-6 w-6 animate-pulse" />
            <p className="text-sm">Loading your chat…</p>
          </div>
        ) : (
          <>
            {!thread && <Bubble m={{ id: 'greeting', sender: 'bot', body: GREETING }} />}
            {messages.map((m) => <Bubble key={m.id} m={m} />)}
            {showTyping && <TypingBubble />}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Human handoff — always offered in the bot phase. */}
      {canEscalate && (
        <div className="flex items-center justify-center border-t border-maroon/5 bg-white px-3 py-2">
          <button type="button" onClick={() => setIntake({ detail: '', category: null, busy: false })}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-white px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5">
            <Headset className="h-3.5 w-3.5" /> {hours.open ? 'Talk to a person' : 'Raise a ticket'}
          </button>
        </div>
      )}

      {/* Intake — describe the problem in detail before a human is assigned. */}
      {intake ? (
        <form onSubmit={submitIntake} className="border-t border-maroon/5 bg-white px-3 py-3">
          <p className="mb-1.5 text-[12.5px] font-semibold text-ink">
            {hours.open ? 'Tell us what you need help with' : 'Leave the team a detailed message'}
          </p>
          <p className="mb-2 text-[11.5px] text-ink/40">
            {hours.open
              ? 'Describe the problem in detail — include booking IDs, dates, or links so we can help fast.'
              : `We're offline right now (${hours.label || 'off-hours'}). Add full detail and we'll reply here when we're back.`}
          </p>
          <div role="radiogroup" aria-label="What is it about?" className="mb-2 flex flex-wrap gap-1.5">
            {SUPPORT_CATEGORIES.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={intake.category === c.id}
                onClick={() => setIntake((s) => ({ ...s, category: c.id }))}
                className={cn('rounded-full border px-3 py-1 text-[12px] font-medium transition-colors',
                  intake.category === c.id ? 'border-primary bg-primary text-white' : 'border-maroon/15 bg-white text-ink/70 hover:bg-blush/50')}>
                {c.label}
              </button>
            ))}
          </div>
          <textarea
            value={intake.detail}
            onChange={(e) => setIntake((s) => ({ ...s, detail: e.target.value }))}
            rows={3} autoFocus
            placeholder="What's going on? The more detail, the faster we can solve it."
            aria-label="Describe your problem"
            className="w-full resize-none rounded-xl border border-maroon/10 bg-sand px-3 py-2 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <button type="button" onClick={() => setIntake(null)} className="text-xs font-medium text-ink/40 hover:text-muted">Cancel</button>
            <button type="submit" disabled={intake.busy || !intake.category || intake.detail.trim().length < 15}
              className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-dark disabled:opacity-40">
              {intake.busy ? 'Sending…' : hours.open ? 'Connect me to a person' : 'Submit ticket'}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={send} className="border-t border-maroon/5 bg-white px-3 py-2.5">
          {attach && (
            <div className="mb-2 flex items-center gap-2">
              <div className="relative">
                <img src={attach.preview} alt="attachment preview" className="h-14 w-14 rounded-lg border border-maroon/10 object-cover" />
                <button type="button" onClick={clearAttach} aria-label="Remove image"
                  className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-white hover:bg-maroon">
                  <X className="h-3 w-3" />
                </button>
              </div>
              <span className="text-[11.5px] text-ink/40">Image ready — add a note or send</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={pickFile} className="hidden" />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={sending} aria-label="Attach image"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink/40 transition-colors hover:bg-blush hover:text-muted disabled:opacity-40">
              <Paperclip className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Write a message…"
              aria-label="Message"
              className="flex-1 rounded-full border border-maroon/10 bg-sand px-4 py-2.5 text-sm text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <button type="submit" disabled={sending || (!input.trim() && !attach)} aria-label="Send"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-white transition-colors hover:bg-primary-dark disabled:opacity-40">
              <Send className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
