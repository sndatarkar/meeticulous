import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, BarChart2, Briefcase, CalendarClock, ChevronDown, CircleAlert, CircleHelp, Headset, IdCard, Image, ImagePlus, LayoutGrid, Megaphone, Plus, Type, UserPlus, X } from 'lucide-react';
import { createItem, getMe, getSpaces } from '../../services/communityApi';
import useKeyboardInset from './useKeyboardInset';
import MeetDropdown from '../ui/MeetDropdown';
import { uploadImage, getMyMembership, getMyServices, getAvailableSlots } from '../../services/api';
import { analytics, EVENTS } from '../../services/analytics';
import { useAuth } from '../../context/AuthContext';
import { useFeature } from '../../context/FeatureContext';
import useMentionSuggest from './useMentionSuggest';
import useTermsGate from './useTermsGate';
import { errCode, errorCopy, fmtCount } from './communityErrors';
import ItemCard, { SpaceIcon } from './ItemCard';
import { Avatar } from './AuthorChip';
import CollaboratorPicker from './CollaboratorPicker';
import { DiscardDraft } from './Dialog';
import { CREATIVE_MAX_CHARS, CREATIVE_THEMES } from './PostEmbeds';
import { formatInr } from '../../utils/membershipPricing';

const LIMITS = { TITLE: 150, THREAD: 10000, POST: 1000 }; // mirrors server/services/community/text.js
const MAX_PHOTOS = 10;
const MAX_BYTES = 2 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const FORMATS = {
  text: { label: 'Text', hint: 'A post with up to 10 photos', Icon: Type },
  question: { label: 'Question', hint: 'You can mark the best answer', Icon: CircleHelp },
  announcement: { label: 'Announcement', hint: 'Official accounts only', Icon: Megaphone },
};
const INTENT_HINTS = {
  post: 'Quick update or win · up to 10 photos',
  question: 'You can mark the best answer from replies',
  thread: 'Longer discussion with a title · up to 10,000 chars',
  announcement: 'Official team announcement',
};
const STARTER_PROMPTS = [
  { label: 'Share a win', text: 'One small change that reduced my no-shows this month: ' },
  { label: 'Ask about pricing', text: 'How are other hosts pricing 4-session bundles compared to single bookings?' },
  { label: 'Ask for feedback', text: 'Looking for feedback on my booking page — specifically my intro service description.' },
];
// Spec §13: the Updates space and announcements are for official accounts only (not staff).
const isOfficial = (member) => member?.badge === 'official';
// Defamation nudge (spec 10.7): an @mention plus a complaint word. Advice only, never blocks.
// Mirrors the server mention parser (text.js) without lookbehind (older Safari can't parse it).
const MENTION = /(^|[^\w.@-])@[a-z0-9][a-z0-9-]*(?![\w@-])/i;
const COMPLAINT = /(scam|fraud|cheat|refund|worst|rude|no-show|didn['’]t show)/i;

const canPost = (space, user, member) => {
  if (space.post_policy === 'official') return isOfficial(member);
  if (space.post_policy === 'hosts') return !!user?.is_host;
  return true;
};

// Natural size of the picked file, so the feed can reserve space (empty if it can't be read).
const measure = (file) => new Promise((resolve) => {
  if (typeof URL.createObjectURL !== 'function') return resolve({});
  const src = URL.createObjectURL(file);
  const img = new window.Image();
  img.onload = () => { URL.revokeObjectURL(src); resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
  img.onerror = () => { URL.revokeObjectURL(src); resolve({}); };
  img.src = src;
});

// Auto-fitting left Preview stage: measures the stage and natural card height via ResizeObserver
// and smoothly scales the preview card down whenever a tall 4:5 photo, poll, or embed would
// otherwise overflow the viewport — zero scrollbars on the left side.
function PreviewStage({ spaceLabel, children }) {
  const stageRef = useRef(null);
  const contentRef = useRef(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const stage = stageRef.current;
    const content = contentRef.current;
    if (!stage || !content) return undefined;
    const fit = () => {
      const availH = stage.clientHeight - 48;
      const availW = stage.clientWidth - 48;
      const natH = content.scrollHeight;
      const natW = content.scrollWidth;
      if (availH <= 0 || availW <= 0 || natH <= 0 || natW <= 0) return;
      const next = Math.min(1, availH / natH, availW / natW);
      setScale(Math.max(0.55, Number(next.toFixed(3))));
    };
    fit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
    ro?.observe(stage);
    ro?.observe(content);
    window.addEventListener('resize', fit);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, []);

  return (
    <main ref={stageRef} className="hidden h-full min-w-0 flex-col items-center justify-center overflow-hidden p-6 lg:flex lg:w-1/2">
      <div
        ref={contentRef}
        className="w-full max-w-[520px] origin-center transition-transform duration-200 ease-out"
        style={{ transform: scale < 1 ? `scale(${scale})` : undefined }}
      >
        <div className="mb-2.5 flex items-center justify-between">
          <span className="font-display text-[15px] font-bold text-ink">Preview</span>
          <span className="text-[12px] text-muted">{spaceLabel}</span>
        </div>
        <div>{children}</div>
      </div>
    </main>
  );
}

// The composer form + all its state. Rendered inside a Dialog (modal) by Composer.jsx,
// or full-width with a live preview by the /community/new page (NewPost.jsx).
// `variant`: 'modal' | 'page'. `dirtyRef` (modal): the wrapper reads it to confirm before closing.
export default function ComposerForm({ variant = 'modal', onClose, onCreated, defaultKind, defaultSpaceKey, defaultBody, dirtyRef }) {
  const { user } = useAuth();
  const v2 = useFeature('community_v2');
  const navigate = useNavigate();
  const [guard, termsDialog] = useTermsGate();
  const [kind, setKind] = useState(defaultKind === 'thread' ? 'thread' : 'post');
  const [format, setFormat] = useState(defaultKind === 'question' ? 'question' : 'text');
  const [spaces, setSpaces] = useState([]);
  const [member, setMember] = useState(null);
  const [space, setSpace] = useState(defaultSpaceKey || '');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState(defaultBody || '');
  const [photos, setPhotos] = useState([]); // {id, preview, url?, width?, height?, busy}
  const [menu, setMenu] = useState(false);
  const [err, setErr] = useState('');
  const [photoErr, setPhotoErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [banned, setBanned] = useState(false);
  // One box open at a time: 'attach' | 'collab' | 'theme' | 'gate' | 'space' | null.
  // Two or three at once squashed the writing area. A box that closes keeps what is in
  // it, and shows as a small chip (extras, below).
  const [panel, setPanel] = useState(null);
  const panelSetter = (name) => (next) => setPanel((p) => {
    const on = typeof next === 'function' ? next(p === name) : next;
    if (on) return name;
    return p === name ? null : p;
  });
  const audienceOpen = panel === 'space';
  const setAudienceOpen = panelSetter('space');
  const spaceOpen = audienceOpen;
  const setSpaceOpen = setAudienceOpen;
  const gateOpen = panel === 'gate';
  const [titleOpen, setTitleOpen] = useState(defaultKind === 'thread');
  const [dragging, setDragging] = useState(false);
  // Rich Meeticulous composer attachments: 'none' | 'poll' | 'service' | 'slot_drop'
  const [attachMode, setAttachMode] = useState('none');
  const attachOpen = panel === 'attach' && attachMode !== 'none';
  const [cardTheme, setCardTheme] = useState('');
  const themeOpen = panel === 'theme';
  const setThemeOpen = panelSetter('theme');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollDuration, setPollDuration] = useState(24);
  const [myServices, setMyServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [slotDate, setSlotDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 3600 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [availSlots, setAvailSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotTimes, setSlotTimes] = useState([]);
  const MAX_SLOTS = 6;
  // Collaborators (community_collaborators): up to 2 credited co-authors.
  const collabOn = useFeature('community_collaborators');
  const [collaborators, setCollaborators] = useState([]);
  const collabOpen = panel === 'collab';
  const setCollabOpen = panelSetter('collab');
  // Membership audience gate (M3). Only hosts with a live program can gate a post.
  const membershipsOn = useFeature('community_memberships');
  const [program, setProgram] = useState(null);
  const [audience, setAudience] = useState('public');       // 'public' | 'free_subscribers' | 'tier'
  const [audienceTierId, setAudienceTierId] = useState(''); // when audience === 'tier'
  const [teaserLine, setTeaserLine] = useState('');
  const fileRef = useRef(null);
  const bodyRef = useRef(null);
  const fullRef = useRef(null);
  const kbInset = useKeyboardInset();
  const collabRef = useRef(null);
  const attachRef = useRef(null);

  // Full-screen composer: the body grows with its text so photos and collaborators
  // follow it in ONE scroll area (a fixed-height box scrolled inside the page and
  // let the rows below squash over each other on a phone).
  useEffect(() => {
    const el = bodyRef.current;
    if (variant !== 'fullscreen' || !el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [body, variant]);
  // Opening People scrolls the picker into view instead of leaving it off-screen.
  useEffect(() => {
    if (collabOpen) collabRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [collabOpen]);
  // Same for a poll, service or slot panel.
  useEffect(() => {
    if (attachOpen) attachRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [attachOpen, attachMode]);

  // Esc closes the full-screen composer; Tab stays within it. (Esc inside an open
  // mention list is swallowed there, so it closes the list first, not the sheet.)
  const onFullKey = (e) => {
    if (e.key === 'Escape') { onClose?.(); return; }
    if (e.key !== 'Tab' || !fullRef.current) return;
    const f = [...fullRef.current.querySelectorAll('a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled])')];
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  const mention = useMentionSuggest({ value: body, setValue: setBody, inputRef: bodyRef });
  // v2 gets the @mention typeahead; v1 keeps plain-text input unchanged.
  const bodyProps = v2
    ? { ref: bodyRef, onChange: mention.onChange, onKeyDown: mention.onKeyDown, ...mention.aria }
    : { onChange: (e) => setBody(e.target.value) };

  useEffect(() => {
    let live = true;
    getSpaces().then((d) => live && setSpaces(d.spaces || [])).catch(() => {});
    getMe().then((d) => {
      if (!live) return;
      setMember(d.member);
      if (d.member?.banned_until && new Date(d.member.banned_until) > new Date()) setBanned(true);
    }).catch(() => {});
    return () => { live = false; };
  }, []);

  // Load the host's own services when they open Service or Slot Drop attachment mode.
  useEffect(() => {
    if (!user?.is_host || (attachMode !== 'service' && attachMode !== 'slot_drop') || myServices.length) return;
    let live = true;
    const p = getMyServices?.();
    if (p?.then) {
      p.then((res) => {
        if (!live) return;
        const rows = res?.data?.services || res?.data || [];
        const list = Array.isArray(rows) ? rows : [];
        setMyServices(list);
        if (list.length && !selectedServiceId) setSelectedServiceId(list[0].id);
      }).catch(() => {});
    }
    return () => { live = false; };
  }, [user?.is_host, attachMode, myServices.length, selectedServiceId]);

  // Fetch real server-computed open slots for the chosen service + date.
  useEffect(() => {
    if (!user?.id || attachMode !== 'slot_drop' || !selectedServiceId || !slotDate) return undefined;
    let live = true;
    setSlotsLoading(true);
    setSlotTimes([]);
    const p = getAvailableSlots?.(user.id, selectedServiceId, slotDate);
    if (p?.then) {
      p.then((res) => {
        if (!live) return;
        const list = res?.data?.slots || [];
        setAvailSlots(Array.isArray(list) ? list : []);
      }).catch(() => { if (live) setAvailSlots([]); })
        .finally(() => { if (live) setSlotsLoading(false); });
    } else {
      setSlotsLoading(false);
    }
    return () => { live = false; };
  }, [user?.id, attachMode, selectedServiceId, slotDate]);

  const toggleSlotTime = (hhmm) => {
    setSlotTimes((prev) => {
      if (prev.includes(hhmm)) return prev.filter((t) => t !== hhmm);
      if (prev.length >= MAX_SLOTS) return prev;
      return [...prev, hhmm].sort();
    });
  };

  const fmtHHMM = (hhmm) => {
    const [h, m] = String(hhmm).split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
    const d = new Date(2000, 0, 1, h, m);
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const eligible = spaces.filter((s) => canPost(s, user, member));
  const effSpace = eligible.some((s) => s.key === space) ? space : (kind === 'thread' ? eligible[0]?.key || '' : '');
  const formats = Object.keys(FORMATS).filter((f) => f !== 'announcement' || isOfficial(member));
  const thread = kind === 'thread';
  const max = thread ? LIMITS.THREAD : LIMITS.POST;
  const uploading = photos.some((p) => p.busy);
  const over = body.length > max || title.length > LIMITS.TITLE;
  const cleanPollOpts = pollOptions.map((s) => s.trim()).filter(Boolean);
  const selectedService = myServices.find((s) => s.id === selectedServiceId) || null;
  const parsedSlots = slotTimes
    .map((t) => (slotDate && t ? new Date(`${slotDate}T${t}:00`) : null))
    .filter((d) => d && !Number.isNaN(d.getTime()))
    .map((d) => d.toISOString());
  const attachValid = attachMode === 'none'
    || (attachMode === 'poll' && cleanPollOpts.length >= 2)
    || (attachMode === 'service' && !!selectedServiceId)
    || (attachMode === 'slot_drop' && !!selectedServiceId && parsedSlots.length >= 1);
  const canCreative = !thread && attachMode === 'none' && photos.length === 0 && body.length <= CREATIVE_MAX_CHARS;
  const effectiveTheme = canCreative ? cardTheme : '';
  const ready = body.trim() && (!thread || (title.trim() && effSpace)) && attachValid && !over && !uploading && !busy && !banned;
  const text = `${title} ${body}`;
  const nudge = MENTION.test(text) && COMPLAINT.test(text);
  // The modal wrapper reads this to ask before discarding a draft on Esc / backdrop / Close.
  const dirty = !!(title.trim() || body.trim() || photos.length || collaborators.length || cleanPollOpts.length || slotTimes.length);
  if (dirtyRef) dirtyRef.current = dirty;
  const [askDiscard, setAskDiscard] = useState(false); // full-screen composer: closing with a draft

  const addFiles = async (list) => {
    setPhotoErr('');
    const room = MAX_PHOTOS - photos.length;
    const files = [...list].slice(0, room);
    if (list.length > room) setPhotoErr(`You can add up to ${MAX_PHOTOS} photos.`);
    for (const file of files) {
      if (!TYPES.includes(file.type)) { setPhotoErr('Photos must be JPG, PNG or WEBP.'); continue; }
      if (file.size > MAX_BYTES) { setPhotoErr('Photos can be at most 2 MB.'); continue; }
      const id = `${file.name}-${Date.now()}-${Math.random()}`;
      const preview = typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : null;
      setPhotos((p) => [...p, { id, preview, busy: true }]);
      try {
        const fd = new FormData();
        fd.append('image', file);
        const [{ data }, size] = await Promise.all([uploadImage(fd, 'community'), measure(file)]);
        setPhotos((p) => p.map((x) => (x.id === id ? { ...x, url: data.url, ...size, busy: false } : x)));
      } catch {
        setPhotos((p) => p.filter((x) => x.id !== id));
        setPhotoErr("Couldn't upload that photo. Please try again.");
      }
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  // Load the composing host's own program (for the audience selector).
  useEffect(() => {
    if (!membershipsOn || !user?.is_host) return;
    let live = true;
    const p = getMyMembership?.();            // undefined when api is mocked out (tests)
    if (p?.then) p.then(({ data }) => { if (live) setProgram(data?.program || null); }).catch(() => {});
    return () => { live = false; };
  }, [membershipsOn, user?.is_host]);

  const liveTiers = (program?.tiers || []).filter((t) => t.status === 'live');
  const hasLiveFree = liveTiers.some((t) => t.type === 'free');
  // A host can gate once their program is live. 'Free subscribers' only offered when a
  // live free tier exists (otherwise nobody could be a free subscriber).
  const canGate = membershipsOn && program?.status === 'live' && (liveTiers.length > 0 || hasLiveFree);
  const pickAudience = (val) => {
    if (val === 'public') { setAudience('public'); setAudienceTierId(''); }
    else if (val === 'free_subscribers') { setAudience('free_subscribers'); setAudienceTierId(''); }
    else { setAudience('tier'); setAudienceTierId(val); } // val = tier id
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setErr('');
    const effFormat = attachMode !== 'none' ? attachMode : format;
    const payload = {
      kind, format: effFormat, body: body.trim(),
      ...(thread && { title: title.trim() }),
      ...(effSpace && { space_key: effSpace }),
      ...(attachMode === 'poll' && { poll: { options: cleanPollOpts, duration_hours: pollDuration } }),
      ...(attachMode === 'service' && selectedServiceId && { service_id: selectedServiceId }),
      ...(attachMode === 'slot_drop' && selectedServiceId && { service_id: selectedServiceId, slots: parsedSlots }),
      ...(effectiveTheme && { card_theme: effectiveTheme }),
      ...(canGate && audience !== 'public' && { audience }),
      ...(canGate && audience === 'tier' && audienceTierId && { audience_tier_id: audienceTierId }),
      ...(canGate && audience !== 'public' && teaserLine.trim() && { teaser_line: teaserLine.trim() }),
      ...(collabOn && collaborators.length && { collaborator_ids: collaborators.map((c) => c.id) }),
      media: photos.map(({ url, width, height }) => ({ url, width, height })),
    };
    try {
      const { item } = await guard(() => createItem(payload));
      analytics.track(EVENTS.COMMUNITY_POST_CREATED, { kind, format, space: effSpace || null });
      onCreated?.(item);
      if (dirtyRef) dirtyRef.current = false; // created: don't prompt on the close that follows
      onClose?.();
      navigate(item.url);
    } catch (e2) {
      if (!e2?.cancelled) {
        if (errCode(e2) === 'COMMUNITY_BANNED') setBanned(true);
        setErr(errorCopy(e2, user));
      }
      setBusy(false);
    }
  };

  const F = FORMATS[format];
  // Full-screen composer: no post-type tabs before the first word. A title turns the
  // post into a thread (as on the desktop page); Question and Announcement are toggles.
  const spaceChosen = eligible.some((s) => s.key === space);
  const toggleTitle = () => {
    if (thread) { setKind('post'); setTitle(''); return; }
    setKind('thread'); setFormat('text'); setAttachMode('none'); setCardTheme(''); setThemeOpen(false);
    // A thread lives in a space: ask for it now instead of quietly picking one.
    if (!spaceChosen) setAudienceOpen(true);
  };
  const toggleFormat = (f) => {
    if (thread) { setKind('post'); setTitle(''); }
    setAttachMode('none'); // a question or announcement can't also be a poll
    setFormat(format === f ? 'text' : f);
  };
  const pageHeading = thread ? 'New thread' : 'New post';
  const submitLabel = thread ? 'Post thread' : 'Post';

  // Live preview (page only): the real feed card built from the current draft.
  const previewSvc = selectedService ? {
    id: selectedService.id,
    title: selectedService.title,
    description: selectedService.description || null,
    duration: selectedService.duration || null,
    price: selectedService.price ?? 0,
    image_url: selectedService.image_url || null,
    service_type: selectedService.service_type || null,
    booking_url: user?.username && !user.page_closed ? (selectedService.slug ? `/${user.username}/booking/${selectedService.slug}` : `/${user.username}`) : null,
    theme_color: user?.theme_color || null,
  } : null;

  const previewItem = {
    id: 'preview', kind, format: attachMode !== 'none' ? attachMode : format,
    title: thread ? title.trim() : '',
    body: body.trim() || 'Your post will appear here as you write.',
    status: 'visible', created_at: new Date().toISOString(),
    author: {
      display_name: user?.name || user?.first_name || 'You',
      avatar_url: user?.profile_image || null,
      role: user?.is_host ? 'host' : 'guest',
    },
    space: effSpace ? (eligible.find((s) => s.key === effSpace) || null) : null,
    media: photos.map((p) => (p.busy
      ? { id: p.id, busy: true }
      : { id: p.id, url: p.url, width: p.width, height: p.height })),
    poll: attachMode === 'poll' ? {
      closes_at: new Date(Date.now() + pollDuration * 3600 * 1000).toISOString(),
      total_votes: 0,
      viewer_option_id: null,
      options: pollOptions.map((label, i) => ({ id: `p-${i}`, label: label.trim() || `Option ${i + 1}`, vote_count: 0 })),
    } : null,
    service: attachMode === 'service' ? previewSvc : null,
    slot_drop: attachMode === 'slot_drop' && parsedSlots.length ? {
      service: previewSvc,
      slots: parsedSlots.map((start) => ({ start, booked: false })),
    } : null,
    card_theme: effectiveTheme || null,
    like_count: 0, comment_count: 0, viewer: { liked: false }, url: '#',
  };

  const form = (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div role="tablist" aria-label="Type" className="mt-tabs self-start">
        {[['post', 'Post'], ['thread', 'Thread']].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className="mt-tab">{label}</button>
        ))}
      </div>

      <div className="mt-field">
        <span className="mt-label" id="composer-space-label">Space{!thread && <> <span className="mt-hint">(optional for posts)</span></>}</span>
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby="composer-space-label">
          {!thread && (
            <button type="button" onClick={() => setSpace('')} aria-pressed={!effSpace}
              className={`mt-tag ${!effSpace ? 'mt-tag--selected' : ''}`}>Feed only</button>
          )}
          {eligible.map((s) => (
            <button key={s.key} type="button" onClick={() => setSpace(s.key)} aria-pressed={effSpace === s.key}
              className={`mt-tag ${effSpace === s.key ? 'mt-tag--selected' : ''}`}>
              <SpaceIcon spaceKey={s.key} size={16} />{s.name}
            </button>
          ))}
        </div>
        {thread && <span className="mt-hint">Required for threads.</span>}
      </div>

      {canGate && (
        <div className="mt-field">
          <label className="mt-label" htmlFor="composer-audience">Who can see this?</label>
          <MeetDropdown
            id="composer-audience"
            ariaLabel="Who can see this?"
            value={audience === 'tier' ? audienceTierId : audience}
            onChange={pickAudience}
            options={[
              { value: 'public', label: 'Everyone' },
              ...(hasLiveFree ? [{ value: 'free_subscribers', label: 'Free subscribers' }] : []),
              ...liveTiers.filter((t) => t.type === 'paid').map((t) => ({
                value: t.id, label: `${t.name} members (${formatInr(t.price_inr)}/mo)`,
              })),
            ]}
          />
          {audience !== 'public' && (
            <>
              <input className="mt-input mt-2" maxLength={200} value={teaserLine}
                onChange={(e) => setTeaserLine(e.target.value)}
                placeholder="Teaser line shown to non-members (optional)" />
              <span className="mt-hint">Locked for everyone below this tier — they see a teaser + a join prompt.</span>
            </>
          )}
        </div>
      )}

      {thread && (
        <div className="mt-field">
          <label className="mt-label" htmlFor="composer-title">Title</label>
          <div className="mt-input"><input id="composer-title" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="mt-field-foot">
            <span className="mt-hint">Ask it like a question people can answer.</span>
            <span className={`mt-counter ${title.length > LIMITS.TITLE ? 'mt-counter--over' : ''}`}>{fmtCount(title.length)} / {fmtCount(LIMITS.TITLE)}</span>
          </div>
        </div>
      )}

      <div className={`mt-field ${err ? 'mt-field--error' : ''}`}>
        <label className="mt-label" htmlFor="composer-body">{thread ? 'Details' : "What's on your mind?"}</label>
        <div className="mt-input mt-input--textarea relative">
          <textarea id="composer-body" value={body} aria-describedby={err ? 'composer-err' : undefined} aria-invalid={!!err || undefined} {...bodyProps} />
          {v2 && mention.list}
        </div>
        <div className="mt-field-foot">
          {err
            ? <span id="composer-err" role="alert" className="mt-hint mt-hint-row"><CircleAlert size={16} aria-hidden="true" />{err}</span>
            : <span className="mt-hint">{thread ? 'Plain text. Links are added automatically.' : 'Be kind. No phone numbers or emails.'}</span>}
          <span aria-live="polite" className={`mt-counter ${body.length > max ? 'mt-counter--over' : ''}`}>{fmtCount(body.length)} / {fmtCount(max)}</span>
        </div>
      </div>

      {nudge && (
        <div className="mt-nudge" role="status">
          <Headset size={20} aria-hidden="true" />
          <span className="flex-1">Problem with a booking? <Link to="/help">Support can help →</Link></span>
        </div>
      )}

      {(photos.length > 0 || photoErr) && (
        <div className="mt-field">
          <span className="mt-label">Photos <span className="mt-hint">{photos.length} of {MAX_PHOTOS} · JPG, PNG or WEBP, up to 2 MB</span></span>
          <div className="mt-photostrip">
            {photos.map((p, i) => (
              <div key={p.id} className={`mt-thumb ${p.busy ? 'mt-thumb--busy' : ''}`}>
                {p.preview ? <img src={p.preview} alt={`Photo ${i + 1}`} /> : <ImagePlus size={24} aria-hidden="true" />}
                {p.busy && <span className="sr-only" role="status">Uploading photo {i + 1}</span>}
                <button type="button" className="mt-btn mt-btn--secondary" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}><X size={16} aria-hidden="true" /></button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className="mt-thumb-add" onClick={() => fileRef.current?.click()}><ImagePlus size={20} aria-hidden="true" />Add photo</button>
            )}
          </div>
          {photoErr && <span role="alert" className="mt-hint mt-field--error">{photoErr}</span>}
        </div>
      )}

      {collabOn && (
        <div className="mt-field">
          <span className="mt-label">Collaborators <span className="mt-hint">(up to 2, credited on the post)</span></span>
          <CollaboratorPicker value={collaborators} onChange={setCollaborators} selfId={user?.id} />
        </div>
      )}

      <div className="mt-toolbar">
        <button type="button" className="mt-btn mt-btn--secondary mt-btn--s" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
          <F.Icon size={16} aria-hidden="true" />Format: {F.label}<ChevronDown size={16} aria-hidden="true" />
        </button>
        {menu && (
          <div className="mt-menu" role="menu" aria-label="Format">
            {formats.map((f) => {
              const { Icon, label, hint } = FORMATS[f];
              return (
                <button key={f} type="button" role="menuitemradio" aria-checked={format === f} className="mt-menu__item" onClick={() => { setFormat(f); setMenu(false); }}>
                  <Icon size={20} aria-hidden="true" /><span>{label}<small>{hint}</small></span>
                </button>
              );
            })}
          </div>
        )}
        {photos.length === 0 && (
          <button type="button" className="mt-btn mt-btn--ghost mt-iconbtn mt-btn--s" aria-label="Add photo" onClick={() => fileRef.current?.click()}><ImagePlus size={20} aria-hidden="true" /></button>
        )}
        <input ref={fileRef} type="file" accept={TYPES.join(',')} multiple hidden onChange={(e) => addFiles(e.target.files)} />
        <span className="mt-toolbar__grow" />
        <button type="submit" className="mt-btn" disabled={!ready}>{thread ? 'Post thread' : 'Post'}</button>
      </div>
    </form>
  );

  // ── Attachments: one list of tools and one set of panels for BOTH composers. The phone
  // toolbar used to keep its own list and never got these three.
  const attachTools = [
    { mode: 'poll', label: 'Create a poll', Icon: BarChart2 },
    ...(user?.is_host ? [
      { mode: 'service', label: 'Tag a service', Icon: Briefcase },
      { mode: 'slot_drop', label: 'Drop open slots', Icon: CalendarClock },
    ] : []),
  ];
  const toggleAttach = (mode) => {
    setFormat('text'); // one or the other: a poll posts as a poll, not as a question
    // The open one's button takes it off the post; a folded one's opens it again.
    if (attachOpen && attachMode === mode) { setAttachMode('none'); setPanel(null); return; }
    setAttachMode(mode);
    setPanel('attach');
  };
  const attachPanel = attachOpen && (
    <>
      {/* Inline Poll Builder */}
      {attachMode === 'poll' && (
        <div className="flex flex-col gap-2 rounded-2xl border border-line bg-cream p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-ink">Poll options</span>
            <button type="button" onClick={() => setAttachMode('none')} className="min-h-11 px-2 text-[12px] font-semibold text-muted hover:text-maroon lg:min-h-0 lg:px-0">Remove</button>
          </div>
          {pollOptions.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                maxLength={80}
                value={opt}
                onChange={(e) => setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                placeholder={`Choice ${idx + 1}`}
                className="h-11 min-w-0 flex-1 rounded-sm lg:rounded-xl border lg:h-9 border-line bg-white px-3 text-[13px] text-ink outline-none placeholder:text-muted focus:border-maroon"
              />
              {pollOptions.length > 2 && (
                <button
                  type="button"
                  aria-label={`Remove choice ${idx + 1}`}
                  onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-sm lg:rounded-lg lg:h-8 lg:w-8 text-muted hover:bg-blush hover:text-maroon"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {pollOptions.length < 4 ? (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ''])}
                className="inline-flex h-11 items-center gap-1 rounded-sm lg:rounded-lg lg:h-7 bg-white px-2.5 text-[12px] font-semibold text-maroon hover:bg-blush"
              >
                <Plus size={13} aria-hidden="true" />Add choice
              </button>
            ) : <span />}
            <div className="inline-flex items-center gap-1">
              {[[24, '1 day'], [72, '3 days'], [168, '7 days']].map(([h, lbl]) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setPollDuration(h)}
                  className={`h-11 rounded-sm lg:rounded-lg px-2.5 text-[12px] lg:h-7 lg:text-[11.5px] font-semibold transition-colors ${
                    pollDuration === h ? 'bg-maroon text-white' : 'bg-white text-muted hover:text-ink'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Inline Service / Slot Drop Picker (hosts) */}
      {(attachMode === 'service' || attachMode === 'slot_drop') && (
        <div className="flex flex-col gap-2.5 rounded-2xl border border-line bg-cream p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-ink">
              {attachMode === 'slot_drop' ? 'Drop open time slots' : 'Attach a service'}
            </span>
            <button type="button" onClick={() => setAttachMode('none')} className="min-h-11 px-2 text-[12px] font-semibold text-muted hover:text-maroon lg:min-h-0 lg:px-0">Remove</button>
          </div>

          {myServices.length === 0 ? (
            <p className="text-[12.5px] text-muted">No published services found yet. Add a service in your dashboard first.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {myServices.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedServiceId(s.id)}
                  className={`min-h-11 rounded-sm lg:rounded-lg px-3 text-[12px] lg:h-8 lg:min-h-0 font-semibold transition-colors ${
                    selectedServiceId === s.id ? 'bg-blush text-maroon' : 'bg-white text-ink hover:bg-blush/50'
                  }`}
                >
                  {s.title}
                </button>
              ))}
            </div>
          )}

          {attachMode === 'slot_drop' && myServices.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-line pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="slot-drop-date" className="text-[12px] font-semibold text-muted">Date</label>
                  <input
                    id="slot-drop-date"
                    type="date"
                    min={new Date().toISOString().slice(0, 10)}
                    value={slotDate}
                    onChange={(e) => setSlotDate(e.target.value)}
                    className="h-11 rounded-sm lg:rounded-lg border lg:h-8 border-line bg-white px-2.5 text-[12.5px] text-ink outline-none focus:border-maroon"
                  />
                </div>
                <span className="text-[12px] font-medium text-muted tabular-nums">
                  {slotTimes.length} / {MAX_SLOTS} selected
                </span>
              </div>

              {slotsLoading ? (
                <p className="text-[12px] text-muted">Checking your open slots…</p>
              ) : availSlots.length === 0 ? (
                <p className="text-[12px] text-muted">No open slots on this date — try another day.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {availSlots.map((tm) => {
                    const picked = slotTimes.includes(tm);
                    const maxed = !picked && slotTimes.length >= MAX_SLOTS;
                    return (
                      <button
                        key={tm}
                        type="button"
                        disabled={maxed}
                        aria-pressed={picked}
                        onClick={() => toggleSlotTime(tm)}
                        className={`h-11 rounded-sm lg:rounded-lg border lg:h-8 px-2.5 text-[12px] font-semibold transition-colors disabled:opacity-40 ${
                          picked
                            ? 'border-pink-300 mt-c-open-tint text-ink'
                            : 'border-line bg-white text-ink hover:border-maroon/40 hover:bg-blush/30'
                        }`}
                      >
                        {fmtHHMM(tm)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );

  // What is on the post but folded away: one line of chips, so the text keeps the room.
  const attachChip = {
    poll: cleanPollOpts.length >= 2 ? `poll: ${cleanPollOpts.length} choices` : 'poll',
    service: `service: ${selectedService?.title || 'none picked'}`,
    slot_drop: `open slots: ${slotTimes.length || 'none picked'}`,
  }[attachMode];
  const pickCollaborators = (next) => {
    if (next.length > collaborators.length) setPanel(null); // picked: the box has done its job
    setCollaborators(next);
  };
  const foldedAttach = attachMode !== 'none' && !attachOpen;
  const foldedPeople = collabOn && !collabOpen && collaborators.length > 0;
  const extras = (foldedAttach || foldedPeople) && (
    <div className="flex shrink-0 flex-wrap gap-2">
      {foldedAttach && (
        <span className="mt-collab-chip">
          <button type="button" style={{ minHeight: 0 }} onClick={() => setPanel('attach')} className="min-w-0 truncate bg-transparent p-0 pl-2 font-semibold text-maroon">
            {attachValid ? 'Edit' : 'Finish'} {attachChip}
          </button>
          <button type="button" aria-label="Remove attachment" onClick={() => setAttachMode('none')} className="mt-collab-chip__x"><X size={14} strokeWidth={2.5} aria-hidden="true" /></button>
        </span>
      )}
      {foldedPeople && collaborators.map((c) => (
        <span key={c.id} className="mt-collab-chip">
          <Avatar author={{ display_name: c.name, avatar_url: c.avatar_url, role: 'host' }} size="s" />
          <span className="min-w-0 truncate">{c.name}</span>
          <button type="button" aria-label={`Remove ${c.name}`} onClick={() => setCollaborators((l) => l.filter((x) => x.id !== c.id))} className="mt-collab-chip__x"><X size={14} strokeWidth={2.5} aria-hidden="true" /></button>
        </span>
      ))}
    </div>
  );

  // Who can see this (hosts with a live membership): a card icon in the toolbar, with a
  // dot when the post is for members, and a menu that opens upward from the bar.
  const gateOptions = [
    { value: 'public', label: 'Everyone' },
    ...(hasLiveFree ? [{ value: 'free_subscribers', label: 'Free subscribers' }] : []),
    ...liveTiers.filter((t) => t.type === 'paid').map((t) => ({ value: t.id, label: `${t.name} members`, price: `${formatInr(t.price_inr)}/mo` })),
  ];
  const gateValue = audience === 'tier' ? audienceTierId : audience;
  const gateButton = (className) => canGate && (
    <button type="button" onClick={() => setPanel((p) => (p === 'gate' ? null : 'gate'))} aria-haspopup="dialog" aria-expanded={gateOpen}
      aria-label={`Who can see this: ${gateOptions.find((o) => o.value === gateValue)?.label || 'Everyone'}`} title="Who can see this"
      style={{ minHeight: 0 }} className={`relative ${className(gateOpen || audience !== 'public')}`}>
      <IdCard size={19} aria-hidden="true" />
      {audience !== 'public' && <span aria-hidden="true" className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-maroon ring-2 ring-white" />}
    </button>
  );
  const gateMenu = canGate && gateOpen && (
    <div role="dialog" aria-label="Who can see this?" className="absolute bottom-[calc(100%+8px)] left-3 right-3 z-30 rounded-xl border border-line bg-white p-2 shadow-lg sm:left-auto sm:w-[300px] lg:right-5">
      <p className="mb-1 px-2.5 pt-1 text-[12.5px] font-semibold text-ink">Who can see this?</p>
      <div role="radiogroup" aria-label="Who can see this?">
        {gateOptions.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={gateValue === o.value} style={{ minHeight: 0 }}
            onClick={() => { pickAudience(o.value); if (o.value === 'public') setPanel(null); }}
            className={`flex h-11 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[13.5px] transition-colors lg:h-9 lg:text-[12.5px] ${gateValue === o.value ? 'bg-blush font-semibold text-maroon' : 'font-medium text-ink hover:bg-cream'}`}>
            <span className="min-w-0 flex-1 truncate">{o.label}</span>
            {o.price && <span className="shrink-0 tabular-nums text-muted">{o.price}</span>}
          </button>
        ))}
      </div>
      {audience !== 'public' && (
        <input
          aria-label="Teaser line for non-members (optional)"
          className="mt-2 h-11 w-full rounded-sm border border-line bg-white px-3 text-[12.5px] text-ink outline-none placeholder:text-muted focus:border-maroon lg:h-9"
          maxLength={200}
          value={teaserLine}
          onChange={(e) => setTeaserLine(e.target.value)}
          placeholder="Teaser line for non-members (optional)"
        />
      )}
    </div>
  );

  // Full-screen mobile composer (v2): X / you / audience / Post header, borderless canvas
  // with starter chips, and a keyboard-aware bottom toolbar that holds the post types.
  if (variant === 'fullscreen') {
    // Threads need a space the user picked, not the first eligible one.
    const needSpace = thread && !spaceChosen;
    const audienceLabel = needSpace ? 'Choose a space' : (effSpace ? (eligible.find((s) => s.key === effSpace)?.name || 'Space') : 'Main feed');
    // Close, Esc: ask before throwing away a draft (the modal does the same via dirtyRef).
    const closeFull = () => { if (dirty) setAskDiscard(true); else onClose?.(); };
    const me = { display_name: user?.name || user?.first_name || 'You', avatar_url: user?.profile_image || null, role: user?.is_host ? 'host' : 'guest' };
    const tool = (on) => `grid h-11 w-11 shrink-0 place-items-center rounded-xl ${on ? 'bg-blush text-maroon' : 'text-ink hover:bg-blush/50 hover:text-maroon'}`;
    return (
      <>
        {/* Keyboard that overlays (iOS): shrink the sheet to sit above it, so the
            toolbar rests on the keyboard and the scroll area gives up the space. */}
        <div ref={fullRef} className="mt-composer-full" role="dialog" aria-modal="true" aria-label={pageHeading} onKeyDown={(e) => { if (e.key !== 'Escape') onFullKey(e); else if (panel) setPanel(null); else closeFull(); }}
          style={kbInset ? { bottom: kbInset } : undefined}>
          <header className="mt-composer-full__head">
            <button type="button" onClick={closeFull} aria-label="Close composer" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink hover:bg-blush/50"><X size={20} aria-hidden="true" /></button>
            <Avatar author={me} size="s" />
            <button type="button" onClick={() => setAudienceOpen((o) => !o)} aria-haspopup="menu" aria-expanded={audienceOpen} className={`flex h-9 min-w-0 items-center gap-1.5 rounded-xl px-3 text-[13px] font-semibold hover:bg-blush/50 ${needSpace ? 'border border-maroon bg-white text-maroon' : 'bg-cream text-ink'}`}>
              <span className="truncate">{audienceLabel}</span><ChevronDown size={15} aria-hidden="true" className="shrink-0" />
            </button>
            <button type="button" onClick={submit} disabled={!ready || needSpace} className="ml-auto flex h-9 shrink-0 items-center justify-center rounded-xl bg-maroon px-4 text-[13px] font-semibold text-white transition-colors hover:bg-maroon-dark disabled:opacity-40">{submitLabel}</button>
          </header>

          {audienceOpen && (
            <div className="mt-composer-full__audience" role="menu" aria-label="Audience">
              {!thread && (
                <button type="button" role="menuitemradio" aria-checked={!effSpace} onClick={() => { setSpace(''); setAudienceOpen(false); }} className={`rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ${!effSpace ? 'bg-blush text-maroon' : 'bg-cream text-ink'}`}>Main feed</button>
              )}
              {eligible.map((s) => (
                <button key={s.key} type="button" role="menuitemradio" aria-checked={!needSpace && effSpace === s.key} onClick={() => { setSpace(s.key); setAudienceOpen(false); }} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold ${!needSpace && effSpace === s.key ? 'bg-blush text-maroon' : 'bg-cream text-ink'}`}>
                  <SpaceIcon spaceKey={s.key} size={15} />{s.name}
                </button>
              ))}
            </div>
          )}

          {/* One scroll area between the fixed header and the toolbar: title, text,
              prompts, photos and collaborators follow each other and scroll together.
              Tapping the empty space below them puts the caret back in the text. */}
          <div className="mt-composer-full__scroll" onClick={(e) => { if (e.target === e.currentTarget) bodyRef.current?.focus(); }}>
          {thread && (
            <input className="mt-composer-full__title font-display text-lg font-extrabold" aria-label="Title" placeholder="Add a clear title…" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.TITLE} />
          )}

          <div className="relative">
            {/* eslint-disable-next-line jsx-a11y/no-autofocus -- a composer the user tapped into to write */}
            <textarea ref={bodyRef} autoFocus rows={4} onFocus={() => setPanel(null)} aria-label={thread ? 'Details' : "What's on your mind?"} placeholder="Share a win, ask about pricing, or swap a playbook…" value={body} onChange={mention.onChange} onKeyDown={mention.onKeyDown} {...mention.aria} className="mt-composer-full__body" />
            {mention.list}
          </div>

          {!body.trim() && (
            <div className="flex gap-1.5 overflow-x-auto px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {STARTER_PROMPTS.map((p) => (
                <button key={p.label} type="button" onClick={() => { setBody(p.text); bodyRef.current?.focus(); }} className="shrink-0 rounded-lg bg-cream px-2.5 py-1.5 text-[12px] font-medium text-muted hover:bg-blush/50 hover:text-maroon">
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {err && <p role="alert" className="mt-hint mt-field--error px-4 pb-2">{err}</p>}

          {/* Was only shown on desktop: a photo that was too big just never appeared. */}
          {photoErr && <p role="alert" className="mt-hint mt-field--error px-4 pb-2">{photoErr}</p>}

          {photos.length > 0 && (
            <div className="mt-composer-full__photos [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {photos.map((p, i) => (
                <div key={p.id} className={`mt-composer-full__thumb ${p.busy ? 'is-busy' : ''}`}>
                  {p.preview ? <img src={p.preview} alt={`Photo ${i + 1}`} /> : <ImagePlus size={24} aria-hidden="true" />}
                  {p.busy && (
                    <div className="mt-jar-wrap" role="status" aria-label={`Uploading photo ${i + 1}`}>
                      <div className="mt-jar-fill" />
                      <span className="mt-jar-label">Uploading</span>
                    </div>
                  )}
                  <button type="button" className="mt-composer-full__unthumb" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}><X size={14} strokeWidth={2.5} aria-hidden="true" /></button>
                </div>
              ))}
            </div>
          )}

          {attachPanel && <div ref={attachRef} className="px-4 pb-3">{attachPanel}</div>}
          {extras && <div className="px-4 pb-3">{extras}</div>}

          {collabOn && collabOpen && (
            <div ref={collabRef} className="border-t border-line px-4 py-3">
              <span className="mb-2 block text-[13px] font-semibold text-ink">Collaborators <span className="font-normal text-muted">(up to 2)</span></span>
              <CollaboratorPicker value={collaborators} onChange={pickCollaborators} selfId={user?.id} />
            </div>
          )}
          </div>

          {themeOpen && canCreative && (
            <div className="flex items-center gap-2 overflow-x-auto border-t border-line px-4 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                style={{ minHeight: 0 }}
                aria-pressed={!cardTheme}
                onClick={() => setCardTheme('')}
                className={`inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                  !cardTheme ? 'border-maroon bg-blush text-maroon' : 'border-line bg-white text-ink'
                }`}
              >
                Plain
              </button>
              {Object.values(CREATIVE_THEMES).map((t) => {
                const active = cardTheme === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    style={{ minHeight: 0, backgroundColor: t.bg, borderColor: active ? 'var(--mt-maroon)' : t.border, color: t.swatchText }}
                    aria-pressed={active}
                    onClick={() => setCardTheme(active ? '' : t.key)}
                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border pl-1.5 pr-3 text-[12px] font-semibold ${
                      active ? 'ring-2 ring-maroon ring-offset-1' : ''
                    }`}
                  >
                    <img src={t.mascot} alt="" aria-hidden="true" className="h-5 w-5 object-contain" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="mt-composer-full__toolbar relative items-center">
            {gateMenu}
            {/* Icon tools (44px): the post types live here now, not in tabs above the text.
                On a narrow phone the row scrolls sideways; the fade at its edge says so. */}
            <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto pr-6 [mask-image:linear-gradient(to_right,#000_calc(100%-24px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button type="button" onClick={() => fileRef.current?.click()} aria-label="Add photo" className={tool(false)}><Image size={20} aria-hidden="true" /></button>
              <button type="button" onClick={toggleTitle} aria-pressed={thread} aria-label={thread ? 'Remove title' : 'Add title (makes a thread)'} className={tool(thread)}><Type size={20} aria-hidden="true" /></button>
              <button type="button" onClick={() => toggleFormat('question')} aria-pressed={!thread && format === 'question'} aria-label="Ask as a question" className={tool(!thread && format === 'question')}><CircleHelp size={20} aria-hidden="true" /></button>
              {attachTools.map(({ mode, label, Icon }) => (
                <button key={mode} type="button" onClick={() => toggleAttach(mode)} aria-pressed={attachMode === mode} aria-label={label} className={tool(attachMode === mode)}><Icon size={20} aria-hidden="true" /></button>
              ))}
              {isOfficial(member) && (
                <button type="button" onClick={() => toggleFormat('announcement')} aria-pressed={!thread && format === 'announcement'} aria-label="Post as announcement" className={tool(!thread && format === 'announcement')}><Megaphone size={20} aria-hidden="true" /></button>
              )}
              {canCreative && (
                <button type="button" aria-pressed={themeOpen || !!cardTheme} aria-label="Card background" onClick={() => setThemeOpen((o) => !o)} className={`${tool(themeOpen || !!cardTheme)} text-[14px] font-bold`}>Aa</button>
              )}
              {collabOn && (
                <button type="button" aria-pressed={collabOpen} aria-label={`Add collaborators${collaborators.length ? ` (${collaborators.length} added)` : ''}`} onClick={() => setCollabOpen((o) => !o)} className={`relative ${tool(collabOpen)}`}>
                  <UserPlus size={20} aria-hidden="true" />
                  {collaborators.length > 0 && <span aria-hidden="true" className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-maroon px-1 text-[10px] font-bold text-white">{collaborators.length}</span>}
                </button>
              )}
            </div>
            {/* Outside the scrolling row, so it is never hidden past the edge. */}
            {gateButton(tool)}
            <span aria-live="polite" className={`shrink-0 pr-2 text-[12px] tabular-nums ${body.length > max ? 'mt-counter--over font-semibold text-error-fg' : 'text-muted'}`}>
              {/* Nothing to count yet: leave the room to the tools. */}
              {body.length > 0 && `${fmtCount(body.length)} / ${fmtCount(max)}`}
            </span>
            <input ref={fileRef} type="file" accept={TYPES.join(',')} multiple hidden onChange={(e) => addFiles(e.target.files)} />
          </div>
        </div>
        {termsDialog}
        {askDiscard && <DiscardDraft onConfirm={() => onClose?.()} onClose={() => setAskDiscard(false)} />}
      </>
    );
  }

  // Desktop v2 full-viewport 50/50 split studio:
  // Left 50%: centered live Preview stage on warm cream.
  // Right 50% (spaced on all 4 sides): airy LinkedIn-inspired flat white composer card —
  // Avatar + Name + compact inline pill dropdowns (Type, Space, Collaborators) at top,
  // pure borderless writing canvas in the middle, minimal icon row + right-aligned Post CTA at bottom.
  if (variant === 'page') {
    const authorName = user?.name || user?.first_name || 'You';
    const authorInitial = authorName.charAt(0).toUpperCase();
    const spaceLabel = effSpace ? (eligible.find((s) => s.key === effSpace)?.name || 'Space') : 'Main feed';
    const isQuestion = !thread && format === 'question';
    const onDropFiles = (e) => {
      e.preventDefault();
      setDragging(false);
      if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
    };
    const toggleQuestion = () => {
      if (isQuestion) { setFormat('text'); return; }
      setKind('post');
      setTitle('');
      setAttachMode('none');
      setFormat('question');
    };
    const enableTitle = () => {
      setTitleOpen(true);
      setAttachMode('none');
      setCardTheme('');
      setThemeOpen(false);
    };
    const onTitleChange = (val) => {
      setTitle(val);
      if (val.trim()) {
        setKind('thread');
        setFormat('text');
        setAttachMode('none');
        setCardTheme('');
      } else {
        setKind('post');
      }
    };
    const removeTitle = () => {
      setTitleOpen(false);
      setKind('post');
      setTitle('');
    };

    return (
      <>
        <div className="relative flex h-screen overflow-hidden bg-cream">
          {/* Top-left Close X outside the Preview stage */}
          <Link
            to="/community"
            aria-label="Back to the community"
            className="fixed left-5 top-5 z-30 grid h-10 w-10 place-items-center rounded-xl border border-line bg-white text-ink no-underline transition-colors hover:bg-blush hover:text-maroon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
          >
            <X size={19} aria-hidden="true" />
          </Link>

          {/* ── LEFT 50%: Auto-fitting Preview stage (zero scrollbars, scales smoothly to post height) ── */}
          <PreviewStage spaceLabel={spaceLabel}>
            <ItemCard item={previewItem} detail />
          </PreviewStage>

          {/* ── RIGHT 50%: Floating airy white composer card with spacing on all 4 sides (zero scroll) ── */}
          <div className="flex h-full w-full overflow-hidden p-4 sm:p-6 lg:w-1/2 lg:shrink-0">
            <form
              onSubmit={submit}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
              onDrop={onDropFiles}
              onKeyDown={(e) => { if (e.key === 'Escape') setPanel(null); }}
              className={`flex h-full w-full flex-col overflow-hidden rounded-3xl border bg-white transition-colors ${
                dragging ? 'border-maroon ring-2 ring-rose/30' : 'border-line'
              }`}
            >
              <h1 className="sr-only">{pageHeading}</h1>

              {/* Top Identity left · active mode badge (Question / Official Announcement) right */}
              <header className="flex shrink-0 items-center justify-between gap-3 px-6 pb-3 pt-5">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-blush font-display text-[16px] font-extrabold text-maroon">
                    {user?.profile_image
                      ? <img src={user.profile_image} alt={authorName} className="h-full w-full object-cover" />
                      : authorInitial}
                  </div>
                  <div className="truncate font-display text-[15.5px] font-extrabold leading-tight text-ink">{authorName}</div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {isQuestion && (
                    <button
                      type="button"
                      style={{ minHeight: 0 }}
                      onClick={() => setFormat('text')}
                      title="Remove Question badge"
                      className="inline-flex h-7 items-center gap-1.5 rounded-full bg-blush px-3 text-[12px] font-semibold text-maroon transition-colors hover:bg-blush/80"
                    >
                      <CircleHelp size={13} aria-hidden="true" />
                      Question
                      <X size={12} aria-hidden="true" />
                    </button>
                  )}
                  {isOfficial(member) && !thread && (
                    <button
                      type="button"
                      style={{ minHeight: 0 }}
                      aria-pressed={format === 'announcement'}
                      onClick={() => setFormat((f) => (f === 'announcement' ? 'text' : 'announcement'))}
                      className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors ${
                        format === 'announcement' ? 'bg-blush text-maroon' : 'bg-cream text-muted hover:text-maroon'
                      }`}
                    >
                      <Megaphone size={13} aria-hidden="true" />
                      Announcement
                    </button>
                  )}
                </div>
              </header>

              {/* Pure Borderless Writing Canvas — optional + Add title above, counter tucked bottom-right */}
              <div
                className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-6 py-3"
                onClick={() => { setPanel((p) => (p === 'space' || p === 'gate' ? null : p)); }}
              >
                {(thread || titleOpen) ? (
                  <div className="flex shrink-0 items-center gap-2 border-b border-line pb-2.5">
                    <input
                      id="composer-title"
                      aria-label="Title"
                      value={title}
                      onChange={(e) => onTitleChange(e.target.value)}
                      placeholder="Add a title to start a thread (optional)…"
                      className="min-w-0 flex-1 border-0 bg-transparent p-0 font-display text-[21px] font-extrabold tracking-tight text-ink outline-none placeholder:text-muted/65 focus:ring-0"
                    />
                    <button
                      type="button"
                      style={{ minHeight: 0 }}
                      onClick={removeTitle}
                      title="Remove title"
                      aria-label="Remove title"
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-cream hover:text-maroon"
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    style={{ minHeight: 0 }}
                    onClick={enableTitle}
                    className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full bg-transparent px-0 py-0.5 text-[12.5px] font-semibold text-muted/85 transition-colors hover:text-maroon"
                  >
                    <Plus size={14} aria-hidden="true" />
                    Add title
                  </button>
                )}

                {/* Never shorter than a few lines: the canvas scrolls instead. Squashed, the
                    text ran under the photos. */}
                <div className="relative flex min-h-[140px] flex-1 shrink-0 flex-col">
                  <textarea
                    id="composer-body"
                    aria-label={thread ? 'Details' : "What's on your mind?"}
                    aria-describedby={err ? 'composer-err' : undefined}
                    aria-invalid={!!err || undefined}
                    value={body}
                    placeholder="Share your thoughts…"
                    onFocus={() => setPanel(null)}
                    className="min-h-0 w-full flex-1 resize-none border-0 bg-transparent p-0 pb-6 text-[16px] leading-relaxed text-ink outline-none placeholder:text-muted/75 focus:ring-0"
                    {...bodyProps}
                  />
                  <span
                    aria-live="polite"
                    className={`pointer-events-none absolute bottom-0 right-0 mt-counter text-[11.5px] tabular-nums ${
                      body.length > max ? 'mt-counter--over font-semibold text-error-fg' : 'text-muted/80'
                    }`}
                  >
                    {fmtCount(body.length)} / {fmtCount(max)}
                  </span>
                  {v2 && mention.list}
                </div>

                {err && (
                  <span id="composer-err" role="alert" className="mt-hint mt-hint-row text-error-fg">
                    <CircleAlert size={15} aria-hidden="true" />{err}
                  </span>
                )}

                {nudge && (
                  <div className="mt-nudge" role="status">
                    <Headset size={18} aria-hidden="true" />
                    <span className="flex-1 text-[12.5px]">Problem with a booking? <Link to="/help">Support can help →</Link></span>
                  </div>
                )}

                {(photos.length > 0 || photoErr) && (
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {photos.map((p, i) => (
                        <div
                          key={p.id}
                          className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-line bg-cream"
                        >
                          {p.preview
                            ? <img src={p.preview} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />
                            : <div className="grid h-full w-full place-items-center text-muted"><ImagePlus size={20} aria-hidden="true" /></div>}
                          {p.busy && (
                            <div className="mt-jar-wrap" role="status" aria-label={`Uploading photo ${i + 1}`}>
                              <div className="mt-jar-fill" />
                              <span className="mt-jar-label">Uploading</span>
                            </div>
                          )}
                          <button
                            type="button"
                            aria-label={`Remove photo ${i + 1}`}
                            style={{ minHeight: 0, minWidth: 0 }}
                            onClick={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}
                            className="absolute right-1 top-1 z-10 grid h-5 w-5 place-items-center rounded-full bg-ink/80 p-0 text-white transition-colors hover:bg-maroon"
                          >
                            <X size={12} strokeWidth={2.5} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                      {photos.length < MAX_PHOTOS && (
                        <button
                          type="button"
                          onClick={() => fileRef.current?.click()}
                          style={{ minHeight: 0 }}
                          className="flex h-[72px] w-[72px] shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-line-strong bg-white p-0 text-[11.5px] font-semibold text-maroon transition-colors hover:border-maroon hover:bg-blush/30"
                        >
                          <ImagePlus size={18} aria-hidden="true" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                    {photoErr && <span role="alert" className="mt-hint mt-field--error">{photoErr}</span>}
                  </div>
                )}

                {collabOn && collabOpen && (
                  <div className="shrink-0 border-t border-line pt-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-ink">
                        Collaborators <span className="font-normal text-muted">(up to 2)</span>
                      </span>
                      <button
                        type="button"
                        style={{ minHeight: 0 }}
                        onClick={() => setCollabOpen(false)}
                        className="text-[12px] font-semibold text-muted hover:text-maroon"
                      >
                        Done
                      </button>
                    </div>
                    <CollaboratorPicker value={collaborators} onChange={pickCollaborators} selfId={user?.id} />
                  </div>
                )}

                {attachPanel && <div className="shrink-0">{attachPanel}</div>}

                {extras}
              </div>

              {/* Inline Mascot Creative Card Swatch Picker (≤ 140 chars, text-only) */}
              {themeOpen && canCreative && (
                <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line bg-cream/60 px-5 py-2.5">
                  <div className="-m-[3px] flex items-center gap-1.5 overflow-x-auto p-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <button
                      type="button"
                      style={{ minHeight: 0 }}
                      aria-pressed={!cardTheme}
                      onClick={() => setCardTheme('')}
                      className={`inline-flex h-8 shrink-0 items-center rounded-full border px-3 text-[12px] font-semibold transition-colors ${
                        !cardTheme ? 'border-maroon bg-blush text-maroon' : 'border-line bg-white text-ink hover:border-maroon/40'
                      }`}
                    >
                      Plain
                    </button>
                    {Object.values(CREATIVE_THEMES).map((t) => {
                      const active = cardTheme === t.key;
                      return (
                        <button
                          key={t.key}
                          type="button"
                          style={{ minHeight: 0, backgroundColor: t.bg, borderColor: active ? 'var(--mt-maroon)' : t.border, color: t.swatchText }}
                          aria-pressed={active}
                          onClick={() => setCardTheme(active ? '' : t.key)}
                          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border pl-1.5 pr-3 text-[12px] font-semibold transition-opacity hover:opacity-95 ${
                            active ? 'ring-2 ring-maroon ring-offset-1' : ''
                          }`}
                        >
                          <img src={t.mascot} alt="" aria-hidden="true" className="h-5 w-5 object-contain" />
                          <span>{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    style={{ minHeight: 0 }}
                    onClick={() => setThemeOpen(false)}
                    aria-label="Close card background picker"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-muted hover:bg-blush hover:text-maroon"
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}

              {/* Single Unified Bottom Bar: Photo · Question · Poll · Service · Slot drop · Aa Creative · Collaborators left · Space + Post CTA right */}
              <div className="relative flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line px-5 py-3.5">
                {gateMenu}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    title={`Add photos (${photos.length}/${MAX_PHOTOS})`}
                    aria-label="Add photos"
                    style={{ minHeight: 0 }}
                    className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-cream hover:text-maroon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
                  >
                    <Image size={19} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={isQuestion}
                    onClick={toggleQuestion}
                    title="Ask a question (lets you mark the best answer)"
                    aria-label="Ask a question"
                    style={{ minHeight: 0 }}
                    className={`grid h-9 w-9 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose ${
                      isQuestion ? 'bg-blush text-maroon' : 'text-muted hover:bg-cream hover:text-maroon'
                    }`}
                  >
                    <CircleHelp size={19} aria-hidden="true" />
                  </button>
                  {attachTools.map(({ mode, label, Icon }) => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={attachMode === mode}
                      onClick={() => toggleAttach(mode)}
                      title={label}
                      aria-label={label}
                      style={{ minHeight: 0 }}
                      className={`grid h-9 w-9 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose ${
                        attachMode === mode ? 'bg-blush text-maroon' : 'text-muted hover:bg-cream hover:text-maroon'
                      }`}
                    >
                      <Icon size={mode === 'poll' ? 19 : 18} aria-hidden="true" />
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={!canCreative}
                    aria-pressed={themeOpen || !!effectiveTheme}
                    onClick={() => setThemeOpen((o) => !o)}
                    title={canCreative ? 'Style short post as a mascot card (up to 140 chars)' : 'Available for short text-only posts (up to 140 chars)'}
                    aria-label="Card background"
                    style={{ minHeight: 0 }}
                    className={`grid h-9 w-9 place-items-center rounded-full font-display text-[13.5px] font-extrabold tracking-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose disabled:cursor-not-allowed disabled:opacity-35 ${
                      effectiveTheme || (themeOpen && canCreative) ? 'bg-blush text-maroon' : 'text-muted hover:bg-cream hover:text-maroon'
                    }`}
                  >
                    Aa
                  </button>
                  {collabOn && (
                    <button
                      type="button"
                      onClick={() => setCollabOpen((o) => !o)}
                      title="Add collaborators"
                      aria-label="Add collaborators"
                      style={{ minHeight: 0 }}
                      className={`grid h-9 w-9 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose ${
                        collabOpen || collaborators.length ? 'bg-blush text-maroon' : 'text-muted hover:bg-cream hover:text-maroon'
                      }`}
                    >
                      <UserPlus size={19} aria-hidden="true" />
                    </button>
                  )}
                  <input ref={fileRef} type="file" accept={TYPES.join(',')} multiple hidden onChange={(e) => addFiles(e.target.files)} />
                </div>

                <div className="ml-auto flex shrink-0 items-center gap-2">
                  {/* Who sees it, next to where it goes. */}
                  {gateButton((on) => `grid h-9 w-9 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose ${
                    on ? 'bg-blush text-maroon' : 'text-muted hover:bg-cream hover:text-maroon'
                  }`)}
                  {/* Single destination dropdown next to Post button: Main feed or a Space (opens upward cleanly) */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setSpaceOpen((o) => !o)}
                      aria-haspopup="menu"
                      aria-expanded={spaceOpen}
                      style={{ minHeight: 0 }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-cream px-3.5 text-[12.5px] font-semibold text-ink transition-colors hover:bg-blush/60 hover:text-maroon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose"
                    >
                      {effSpace ? <SpaceIcon spaceKey={effSpace} size={13} /> : <LayoutGrid size={13} aria-hidden="true" />}
                      <span className="max-w-[130px] truncate">{spaceLabel}</span>
                      <ChevronDown size={13} aria-hidden="true" />
                    </button>
                    {spaceOpen && (
                      <div role="menu" aria-label="Where to post" className="absolute bottom-[calc(100%+8px)] right-0 z-30 min-w-[176px] rounded-xl border border-line bg-white p-1 shadow-lg">
                        {!thread && (
                          <button
                            type="button"
                            role="menuitemradio"
                            aria-checked={!effSpace}
                            style={{ minHeight: 0 }}
                            onClick={() => { setSpace(''); setSpaceOpen(false); }}
                            className={`flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[12.5px] font-medium transition-colors ${
                              !effSpace ? 'bg-blush font-semibold text-maroon' : 'text-ink hover:bg-cream'
                            }`}
                          >
                            <LayoutGrid size={13} aria-hidden="true" />
                            Main feed
                          </button>
                        )}
                        {eligible.map((s) => (
                          <button
                            key={s.key}
                            type="button"
                            role="menuitemradio"
                            aria-checked={effSpace === s.key}
                            style={{ minHeight: 0 }}
                            onClick={() => { setSpace(s.key); setSpaceOpen(false); }}
                            className={`flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[12.5px] font-medium transition-colors ${
                              effSpace === s.key ? 'bg-blush font-semibold text-maroon' : 'text-ink hover:bg-cream'
                            }`}
                          >
                            <SpaceIcon spaceKey={s.key} size={13} />
                            <span className="truncate">{s.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={!ready}
                    className="inline-flex h-9 items-center justify-center rounded-full bg-maroon px-5 text-[13.5px] font-semibold text-white transition-colors hover:bg-maroon-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose disabled:cursor-not-allowed disabled:bg-cream disabled:text-muted"
                  >
                    {busy ? 'Publishing…' : submitLabel}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
        {termsDialog}
      </>
    );
  }

  return <>{form}{termsDialog}</>;
}

export { LIMITS, canPost };
