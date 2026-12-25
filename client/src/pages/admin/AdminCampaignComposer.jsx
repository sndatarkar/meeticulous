/**
 * AdminCampaignComposer — visual email composer with live preview.
 *
 * Left: campaign meta (name/subject/preview/sender/segment) + a block editor.
 * Right: device-toggled iframe showing the ACTUAL compiled email HTML (server
 * compiles the same block model that gets sent — the preview is real, not a mock).
 *
 * Phase 2: compose + preview + save draft. Test-send and the send/confirm flow
 * arrive in Phase 4; recipient list + manual/single audience in Phase 3.
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import MeetDropdown from '../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import { adminCampSegments, adminCampSegPreview, adminCampPreview, adminCampCreate, adminUploadImage, adminCampContacts, adminCampResolveAudience, adminCampTest } from '../../services/api';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { Card, Btn, PageHeader, Tabs } from '../../components/admin/ui';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

// Palette: block type → factory for a fresh block.
const NEW_BLOCK = {
  heading: () => ({ type: 'heading', text: 'Heading', level: 2, align: 'left' }),
  text:    () => ({ type: 'text', text: 'Write something to your audience…', align: 'left' }),
  image:   () => ({ type: 'image', src: '', href: '', alt: '', width: 600 }),
  button:  () => ({ type: 'button', label: 'View', href: 'https://meeticulous.com', align: 'left' }),
  divider: () => ({ type: 'divider' }),
  spacer:  () => ({ type: 'spacer', size: 16 }),
  // Founder-voice blocks (ported from the design catalog).
  metric:      () => ({ type: 'metric', value: '78 hosts', label: 'now on Meeticulous' }),
  callout:     () => ({ type: 'callout', text: 'The one thing I want you to take away…', background: '#fff4ed' }),
  checklist:   () => ({ type: 'checklist', items: ['First point', 'Second point'], columns: 1 }),
  beforeAfter: () => ({ type: 'beforeAfter', beforeTitle: 'Before', before: 'Chasing payments\nManual reminders', afterTitle: 'After', after: 'Auto-paid\nCalm inbox' }),
  caseCard:    () => ({ type: 'caseCard', name: 'A host in Pune', text: 'Doubled bookings in 60 days.' }),
  quote:       () => ({ type: 'quote', text: 'You never chase payment.', author: 'Shubham' }),
  editorial:   () => ({ type: 'editorial', eyebrow: 'From the desk of Shubham', heading: 'A short note', body: 'Write the story here…' }),
};
const PALETTE = ['heading', 'text', 'image', 'button', 'divider', 'spacer',
  'metric', 'callout', 'checklist', 'beforeAfter', 'caseCard', 'quote', 'editorial'];

// Ready-made founder-voice layouts. Picking one replaces the block list; blocks
// are deep-cloned on load so edits never mutate these constants.
const STARTER_DESIGNS = [
  { name: 'Founder note', blocks: [
    { type: 'editorial', eyebrow: 'From the desk of Shubham', heading: 'Why I built Meeticulous',
      body: 'I got tired of watching good people spend their evenings chasing payments and juggling DMs instead of doing the work they love. So we built the calm way to sell your time — where the admin runs itself and you never chase a payment again.' },
    { type: 'quote', text: 'You should never have to chase a payment again.', author: 'Shubham', align: 'center' },
    { type: 'button', label: "See what's new", href: 'https://meeticulous.com', align: 'left' },
  ] },
  { name: 'Milestone', blocks: [
    { type: 'heading', text: 'A quick milestone worth sharing', level: 1, align: 'left' },
    { type: 'metric', value: '78 hosts', label: 'now run their bookings on Meeticulous' },
    { type: 'text', text: "When we started, the goal was simple: give you a calm way to sell your time. Here's where that's gotten us — and where we're headed next.", align: 'left' },
    { type: 'checklist', items: ['Instant payouts, no chasing', 'Automatic reminders', 'One link for everything you offer'], columns: 1 },
    { type: 'button', label: 'Explore your dashboard', href: 'https://meeticulous.com/dashboard', align: 'left' },
  ] },
  { name: 'Re-engage a quiet host', blocks: [
    { type: 'heading', text: "Your calendar's been quiet — let's fix that", level: 2, align: 'left' },
    { type: 'text', text: "It's been a while since your last booking. A few small changes usually make the difference.", align: 'left' },
    { type: 'beforeAfter', beforeTitle: 'Now', before: 'Empty slots\nManual follow-ups', afterTitle: 'After a tune-up', after: 'Steady bookings\nAuto reminders' },
    { type: 'caseCard', name: 'A host in Pune', text: 'Refreshed her page and doubled bookings in 60 days.' },
    { type: 'button', label: 'Tune up my page', href: 'https://meeticulous.com/dashboard', align: 'left' },
  ] },
];

const Field = ({ label, children }) => (
  <div><label className="block text-[12px] font-semibold adm-t3 mb-1">{label}</label>{children}</div>
);
const AlignPicker = ({ value, onChange }) => (
  <MeetDropdown size="sm" ariaLabel="Alignment" value={value || 'left'} onChange={onChange}
    options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }]} />
);

const BlockEditor = ({ block, onChange, onUpload }) => {
  const set = (patch) => onChange({ ...block, ...patch });
  switch (block.type) {
    case 'heading':
      return (
        <div className="space-y-2">
          <input className="fb-input text-sm" value={block.text} onChange={(e) => set({ text: e.target.value })} placeholder="Heading text" />
          <div className="grid grid-cols-2 gap-2">
            <MeetDropdown size="sm" ariaLabel="Heading size" value={String(block.level)} onChange={(v) => set({ level: +v })}
              options={[{ value: '1', label: 'Large' }, { value: '2', label: 'Medium' }, { value: '3', label: 'Small' }]} />
            <AlignPicker value={block.align} onChange={(align) => set({ align })} />
          </div>
        </div>
      );
    case 'text':
      return (
        <div className="space-y-2">
          <textarea className="fb-input text-sm font-sans" rows={4} value={block.text} onChange={(e) => set({ text: e.target.value })} placeholder="Body text — {{first_name}} is personalized per recipient" />
          <AlignPicker value={block.align} onChange={(align) => set({ align })} />
        </div>
      );
    case 'image':
      return (
        <div className="space-y-2">
          {block.src ? <img src={block.src} alt="" className="max-h-28 rounded-xs border adm-border" /> : null}
          <div className="flex gap-2 items-center">
            <label className="text-[12px] adm-t2 cursor-pointer underline">
              Upload
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && onUpload(e.target.files[0], (url) => set({ src: url }))} />
            </label>
            <input className="fb-input text-sm flex-1" value={block.src} onChange={(e) => set({ src: e.target.value })} placeholder="or paste https:// image URL" />
          </div>
          <input className="fb-input text-sm" value={block.href} onChange={(e) => set({ href: e.target.value })} placeholder="Link URL (optional)" />
          <div className="grid grid-cols-2 gap-2">
            <input className="fb-input text-sm" value={block.alt} onChange={(e) => set({ alt: e.target.value })} placeholder="Alt text" />
            <input className="fb-input text-sm" type="number" value={block.width} onChange={(e) => set({ width: +e.target.value })} placeholder="Width px" />
          </div>
        </div>
      );
    case 'button':
      return (
        <div className="space-y-2">
          <input className="fb-input text-sm" value={block.label} onChange={(e) => set({ label: e.target.value })} placeholder="Button label" />
          <input className="fb-input text-sm" value={block.href} onChange={(e) => set({ href: e.target.value })} placeholder="Button URL" />
          <AlignPicker value={block.align} onChange={(align) => set({ align })} />
        </div>
      );
    case 'spacer':
      return <input className="fb-input text-sm" type="number" value={block.size} onChange={(e) => set({ size: +e.target.value })} placeholder="Height px" />;
    case 'divider':
      return <p className="text-[12px] adm-t3">Horizontal divider.</p>;
    case 'metric':
      return (
        <div className="space-y-2">
          <input className="fb-input text-sm" value={block.value} onChange={(e) => set({ value: e.target.value })} placeholder="Big number — e.g. 3,200 hosts" />
          <input className="fb-input text-sm" value={block.label} onChange={(e) => set({ label: e.target.value })} placeholder="Caption under the number" />
        </div>
      );
    case 'callout':
      return (
        <div className="space-y-2">
          <textarea className="fb-input text-sm font-sans" rows={3} value={block.text} onChange={(e) => set({ text: e.target.value })} placeholder="Key insight — stands out with a colored bar" />
          <input className="fb-input text-sm" value={block.background || ''} onChange={(e) => set({ background: e.target.value })} placeholder="Background hex (optional, e.g. #fff4ed)" />
        </div>
      );
    case 'checklist':
      return (
        <div className="space-y-2">
          <textarea className="fb-input text-sm font-sans" rows={4}
            value={(block.items || []).join('\n')}
            onChange={(e) => set({ items: e.target.value.split('\n') })}
            placeholder="One item per line, each gets a tick" />
          <MeetDropdown size="sm" ariaLabel="Columns" value={String(block.columns || 1)} onChange={(v) => set({ columns: +v })}
            options={[{ value: '1', label: 'One column' }, { value: '2', label: 'Two columns' }]} />
        </div>
      );
    case 'beforeAfter':
      return (
        <div className="grid grid-cols-2 gap-2">
          <input className="fb-input text-sm" value={block.beforeTitle} onChange={(e) => set({ beforeTitle: e.target.value })} placeholder="Left title" />
          <input className="fb-input text-sm" value={block.afterTitle} onChange={(e) => set({ afterTitle: e.target.value })} placeholder="Right title" />
          <textarea className="fb-input text-sm font-sans" rows={3} value={block.before} onChange={(e) => set({ before: e.target.value })} placeholder="Left body (one line each)" />
          <textarea className="fb-input text-sm font-sans" rows={3} value={block.after} onChange={(e) => set({ after: e.target.value })} placeholder="Right body (one line each)" />
        </div>
      );
    case 'caseCard':
      return (
        <div className="space-y-2">
          <input className="fb-input text-sm" value={block.name} onChange={(e) => set({ name: e.target.value })} placeholder="Who — e.g. A host in Pune" />
          <textarea className="fb-input text-sm font-sans" rows={3} value={block.text} onChange={(e) => set({ text: e.target.value })} placeholder="What happened" />
        </div>
      );
    case 'quote':
      return (
        <div className="space-y-2">
          <textarea className="fb-input text-sm font-sans" rows={3} value={block.text} onChange={(e) => set({ text: e.target.value })} placeholder="The line worth remembering" />
          <div className="grid grid-cols-2 gap-2">
            <input className="fb-input text-sm" value={block.author} onChange={(e) => set({ author: e.target.value })} placeholder="Attribution" />
            <AlignPicker value={block.align} onChange={(align) => set({ align })} />
          </div>
        </div>
      );
    case 'editorial':
      return (
        <div className="space-y-2">
          <input className="fb-input text-sm" value={block.eyebrow} onChange={(e) => set({ eyebrow: e.target.value })} placeholder="Eyebrow — e.g. From the desk of Shubham" />
          <input className="fb-input text-sm" value={block.heading} onChange={(e) => set({ heading: e.target.value })} placeholder="Heading" />
          <textarea className="fb-input text-sm font-sans" rows={5} value={block.body} onChange={(e) => set({ body: e.target.value })} placeholder="Editorial paragraph" />
        </div>
      );
    default:
      return null;
  }
};

const AdminCampaignComposer = ({ onClose }) => {
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [previewText, setPreviewText] = useState('');
  const [audience, setAudience] = useState('customer'); // shell: customer|vendor
  const [audMode, setAudMode] = useState('segment'); // segment | people
  const [segmentId, setSegmentId] = useState('');
  const [segments, setSegments] = useState([]);
  const [count, setCount] = useState(null);
  // Manual/single picker
  const [peopleQuery, setPeopleQuery] = useState('');
  const [peopleResults, setPeopleResults] = useState([]);
  const [selected, setSelected] = useState([]); // [{id,name,email}]
  // View-recipients modal
  const [viewing, setViewing] = useState(false);
  const [recips, setRecips] = useState(null); // {count,recipients,truncated}
  const [blocks, setBlocks] = useState([NEW_BLOCK.heading(), NEW_BLOCK.text()]);
  const [device, setDevice] = useState('desktop');
  const [html, setHtml] = useState('');
  const [saving, setSaving] = useState(false);
  const [previewErr, setPreviewErr] = useState(false);
  // Test send
  const [testEmail, setTestEmail] = useState('');
  const [testing, setTesting] = useState(false);

  useEffect(() => { adminCampSegments().then((r) => setSegments(r.data)).catch(() => {}); }, []);

  const previewCount = async (segId) => {
    const seg = segments.find((s) => s.id === segId);
    if (!seg) return setCount(null);
    try { const r = await adminCampSegPreview(seg.definition, 'email'); setCount(r.data.count); } catch { setCount(null); }
  };

  // Manual/single audience → audience_type + audience_ref, or a segment.
  const audiencePayload = () => {
    if (audMode === 'people') {
      return { audience_type: selected.length === 1 ? 'single' : 'manual', audience_ref: { contact_ids: selected.map((p) => p.id) } };
    }
    return { audience_type: 'segment', definition: segments.find((s) => s.id === segmentId)?.definition || {} };
  };

  const searchPeople = async (q) => {
    setPeopleQuery(q);
    if (q.trim().length < 2) return setPeopleResults([]);
    try { const r = await adminCampContacts({ search: q, limit: 20 }); setPeopleResults(r.data || []); } catch { setPeopleResults([]); }
  };
  const addPerson = (c) => setSelected((s) => (s.find((p) => p.id === c.id) ? s : [...s, { id: c.id, name: c.name, email: c.email }]));
  const removePerson = (id) => setSelected((s) => s.filter((p) => p.id !== id));

  const viewRecipients = async () => {
    setViewing(true); setRecips(null);
    try {
      const p = audiencePayload();
      const r = await adminCampResolveAudience({ ...p, channel: 'email' });
      setRecips(r.data);
    } catch { setRecips({ count: 0, recipients: [] }); }
  };

  // Debounced live preview: server compiles the exact block model we'll send.
  const timer = useRef(null);
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        const r = await adminCampPreview({ design_json: { blocks }, subject, preview_text: previewText, audience });
        setHtml(r.data.html); setPreviewErr(false);
      } catch { setPreviewErr(true); }
    }, 500);
    return () => clearTimeout(timer.current);
  }, [blocks, subject, previewText, audience]);

  const upload = useCallback(async (file, done) => {
    try { const r = await adminUploadImage(file, 'email'); done(r.data.url); toast.success('Image uploaded'); }
    catch { toast.error('Upload failed'); }
  }, []);

  const loadStarter = async (idx) => {
    const d = STARTER_DESIGNS[idx];
    if (!d) return;
    if (blocks.length && !await confirmDialog('Replace the current blocks with this layout?')) return;
    setBlocks(JSON.parse(JSON.stringify(d.blocks)));
  };
  const addBlock = (type) => setBlocks((b) => [...b, NEW_BLOCK[type]()]);
  const patchBlock = (i, nb) => setBlocks((b) => b.map((x, j) => (j === i ? nb : x)));
  const removeBlock = (i) => setBlocks((b) => b.filter((_, j) => j !== i));
  const move = (i, d) => setBlocks((b) => {
    const j = i + d; if (j < 0 || j >= b.length) return b;
    const copy = [...b]; [copy[i], copy[j]] = [copy[j], copy[i]]; return copy;
  });

  const sendTest = async () => {
    if (!blocks.length) return toast.error('Add at least one content block');
    setTesting(true);
    try {
      const r = await adminCampTest({
        design_json: { blocks }, subject, preview_text: previewText, audience,
        to: testEmail.trim() || undefined, // backend defaults to the admin's own email
      });
      toast.success(`Test sent to ${r.data.to}`);
    } catch (e) { toast.error(e?.response?.data?.message || 'Test send failed'); }
    finally { setTesting(false); }
  };

  const saveDraft = async () => {
    if (!name.trim()) return toast.error('Campaign name is required');
    if (!subject.trim()) return toast.error('Subject is required');
    if (!blocks.length) return toast.error('Add at least one content block');
    setSaving(true);
    try {
      const aud = audMode === 'people'
        ? { audience_type: selected.length === 1 ? 'single' : 'manual', audience_ref: { contact_ids: selected.map((p) => p.id) }, segment_id: null }
        : { audience_type: 'segment', segment_id: segmentId || null };
      await adminCampCreate({
        name, channel: 'email', ...aud,
        subject, preview_text: previewText, sender_key: 'shubham',
        design_json: { blocks }, throttle_per_min: 120, layout: audience,
      });
      toast.success('Draft saved');
      onClose?.();
    } catch (e) { toast.error(e?.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="Create email" subtitle="From Shubham · Founder <shubham@meeticulous.in>" actions={(
        <>
          <input className="fb-input text-sm !w-52" aria-label="Send the test to" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="Test to (your email)" />
          <Btn variant="outline" icon="send" onClick={sendTest} disabled={testing}>{testing ? 'Sending…' : 'Send test'}</Btn>
          <Btn variant="outline" onClick={onClose}>Cancel</Btn>
          <Btn onClick={saveDraft} disabled={saving}>{saving ? 'Saving…' : 'Save draft'}</Btn>
        </>
      )} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* ── Editor ── */}
        <div className="space-y-5">
          <Card className="space-y-3">
            <Field label="Campaign name (internal)"><input className="fb-input text-sm" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. August host update" /></Field>
            <Field label="Subject"><input className="fb-input text-sm" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Inbox subject line" /></Field>
            <Field label="Preview text (inbox preheader)"><input className="fb-input text-sm" value={previewText} onChange={(e) => setPreviewText(e.target.value)} placeholder="Shown after the subject in most inboxes" /></Field>
            <Field label="Layout">
              <MeetDropdown size="sm" ariaLabel="Layout" value={audience} onChange={setAudience}
                options={[{ value: 'customer', label: 'Guest (branded footer)' }, { value: 'vendor', label: 'Host (minimal footer)' }, { value: 'cold', label: 'Cold outreach (no header, plain)' }]} />
            </Field>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[15px] font-semibold adm-t1">Recipients</p>
              <Tabs label="Who gets it" value={audMode} onChange={setAudMode} options={[['segment', 'Segment'], ['people', 'Pick people']]} />
            </div>

            {audMode === 'segment' ? (
              <>
                <MeetDropdown size="sm" ariaLabel="Segment" value={segmentId} placeholder="Select a segment…"
                  onChange={(v) => { setSegmentId(v); previewCount(v); }}
                  options={segments.map((s) => ({ value: s.id, label: s.name }))} />
                {count !== null && <p className="text-[12px] adm-t2">≈ {count} consented email recipients</p>}
              </>
            ) : (
              <>
                <input className="fb-input text-sm" value={peopleQuery} onChange={(e) => searchPeople(e.target.value)} placeholder="Search name, email, or phone…" />
                {peopleResults.length > 0 && (
                  <div className="border adm-border rounded-sm max-h-40 overflow-auto divide-y adm-border">
                    {peopleResults.map((c) => (
                      <button key={c.id} onClick={() => addPerson(c)} className="block w-full text-left px-3 py-1.5 text-[12px] adm-hoverable">
                        <span className="font-medium adm-t1">{c.name || '—'}</span> <span className="adm-t3">{c.email || c.phone}</span>
                        <span className="adm-t3 ml-1">· {c.contact_type}</span>
                      </button>
                    ))}
                  </div>
                )}
                {selected.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selected.map((p) => (
                      <span key={p.id} className="inline-flex items-center gap-1 text-[12px] adm-badge-info rounded-full px-2 py-0.5">
                        {p.name || p.email}
                        <button type="button" aria-label={`Remove ${p.name || p.email}`} onClick={() => removePerson(p.id)} className="!min-h-0 adm-focus"><Ic d={IC.x} size={12} /></button>
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[12px] adm-t2">{selected.length} selected · opted-out contacts are dropped at send</p>
              </>
            )}

            <button onClick={viewRecipients}
              disabled={audMode === 'segment' ? !segmentId : selected.length === 0}
              className="text-[12px] text-maroon font-semibold hover:underline disabled:opacity-40 disabled:no-underline">View recipients</button>
          </Card>

          <Card className="space-y-2">
            <Field label="Start from a layout (optional)">
              <MeetDropdown size="sm" ariaLabel="Starter layout" value="" placeholder="Blank, build your own"
                onChange={(v) => { if (v !== '') loadStarter(+v); }}
                options={STARTER_DESIGNS.map((d, i) => ({ value: String(i), label: d.name }))} />
            </Field>
            <div className="flex flex-col gap-2">
              <p className="text-[15px] font-semibold adm-t1">Content blocks</p>
              <div className="flex flex-wrap gap-1">
                {PALETTE.map((t) => <button key={t} onClick={() => addBlock(t)} className="inline-flex items-center gap-1 rounded-xs border adm-border px-2 py-1 text-[12px] capitalize adm-t2 adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.plus} size={12} />{t}</button>)}
              </div>
            </div>
            {blocks.map((b, i) => (
              <div key={i} className="border adm-border rounded-sm p-2.5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-semibold adm-t3 capitalize">{b.type}</span>
                  <div className="flex gap-1 text-[12px] adm-t3">
                    <button type="button" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0} className="grid h-8 w-8 place-items-center rounded-xs sm:!min-h-0 adm-t2 adm-hoverable adm-focus disabled:opacity-30"><Ic d={IC.chevU} size={14} /></button>
                    <button type="button" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === blocks.length - 1} className="grid h-8 w-8 place-items-center rounded-xs sm:!min-h-0 adm-t2 adm-hoverable adm-focus disabled:opacity-30"><Ic d={IC.chevD} size={14} /></button>
                    <button type="button" aria-label="Remove block" onClick={() => removeBlock(i)} className="grid h-8 w-8 place-items-center rounded-xs sm:!min-h-0 text-maroon adm-hoverable adm-focus disabled:opacity-30"><Ic d={IC.trash} size={14} /></button>
                  </div>
                </div>
                <BlockEditor block={b} onChange={(nb) => patchBlock(i, nb)} onUpload={upload} />
              </div>
            ))}
            {blocks.length === 0 && <p className="text-[12px] adm-t3 py-3 text-center">No blocks yet. Add one above.</p>}
          </Card>
        </div>

        {/* ── Preview ── */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[15px] font-semibold adm-t1">Live preview</p>
            <Tabs label="Preview size" value={device} onChange={setDevice} options={[['desktop', 'Desktop'], ['mobile', 'Mobile']]} />
          </div>
          <div className="adm-card rounded-md p-3 flex justify-center overflow-auto" style={{ minHeight: 480 }}>
            {previewErr
              ? <p className="text-[12px] text-[color:var(--adm-danger)] self-center">Could not show the preview.</p>
              : (
                <iframe title="Email preview" srcDoc={html} sandbox=""
                  style={{ width: device === 'mobile' ? 375 : '100%', maxWidth: device === 'mobile' ? 375 : 640, height: 620, border: '1px solid var(--adm-border)', borderRadius: 8, background: '#fff' }} />
              )}
          </div>
          <p className="text-[12px] adm-t3 mt-2">Real inboxes (Gmail, Outlook, Apple Mail) differ a little. Send a test before launching.</p>
        </div>
      </div>

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setViewing(false)}>
          <div className="adm-card rounded-md w-full max-w-lg max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b adm-border">
              <p className="text-[15px] font-semibold adm-t1">Recipients{recips ? ` · ${recips.count}` : ''}</p>
              <button type="button" aria-label="Close" onClick={() => setViewing(false)} className="grid h-9 w-9 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus"><Ic d={IC.x} size={16} /></button>
            </div>
            <div className="overflow-auto">
              {!recips ? <SkeletonRows /> : (
                <table className="w-full text-[12px]">
                  <thead><tr className="text-left adm-t3 border-b adm-border">
                    <th className="px-4 py-2">Name</th><th className="px-4 py-2">Email</th><th className="px-4 py-2">Type</th>
                  </tr></thead>
                  <tbody>
                    {recips.recipients.map((r) => (
                      <tr key={r.id} className="border-b adm-border last:border-0">
                        <td className="px-4 py-1.5 adm-t1">{r.name || '—'}</td>
                        <td className="px-4 py-1.5 adm-t2">{r.email}</td>
                        <td className="px-4 py-1.5 adm-t3 capitalize">{r.contact_type}</td>
                      </tr>
                    ))}
                    {recips.recipients.length === 0 && <tr><td colSpan="3" className="px-4 py-6 text-center adm-t3">No consented recipients.</td></tr>}
                  </tbody>
                </table>
              )}
            </div>
            {recips?.truncated && <p className="text-[12px] adm-t3 px-4 py-2 border-t adm-border">Showing first 1000.</p>}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCampaignComposer;
