/**
 * AdminPushComposer — marketing push composer (Phase 2 slice 3, super admin only).
 * Plan: docs/push-marketing-phase2-plan.md §9.
 *
 * Flow: write → Save → Send test (to your own phone, mandatory) → Launch.
 * Launch stays locked until the SAVED content is the TESTED content; the server
 * enforces the same rule (campaignService.launch → 'test_required').
 * Previews are honest about each platform: iPhone shows text only.
 */
import { useState, useEffect } from 'react';
import MeetDropdown from '../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import {
  adminCampSegments, adminCampResolveAudience, adminCampCreate, adminCampUpdate,
  adminCampTestPush, adminUploadImage,
} from '../../services/api';
import { Card, Btn } from '../../components/admin/ui';

const LIMIT = { title: 50, body: 120, button: 24 };
const OPTOUT = 'Turn off offers';
const EE = '/icons/ee/ee-192.png';
const isPath = (p) => typeof p === 'string' && p.startsWith('/') && !p.startsWith('//');

const BLANK = { name: '', segment_id: '', push_title: '', push_body: '', push_image: '', push_icon: '', push_link: '/', btn_title: '', btn_link: '' };

// What the server stores, from the form.
const toPayload = (f) => ({
  name: f.name.trim(), channel: 'push', segment_id: f.segment_id, audience_type: 'segment',
  push_title: f.push_title.trim(), push_body: f.push_body.trim(),
  push_image: f.push_image.trim() || null, push_icon: f.push_icon.trim() || null,
  push_link: f.push_link.trim() || '/',
  push_actions: f.btn_title.trim() ? [{ title: f.btn_title.trim(), link: f.btn_link.trim() || '/' }] : [],
});

const Counter = ({ v, max }) => (
  <span className={`text-[12px] ${v.length > max ? 'text-[color:var(--adm-danger)] font-semibold' : 'adm-t3'}`}>{v.length}/{max}</span>
);

const Field = ({ label, hint, children }) => (
  <div>
    <div className="flex items-baseline justify-between mb-1">
      <label className="block text-xs font-semibold adm-t3">{label}</label>{hint}
    </div>
    {children}
  </div>
);

// ── Previews ─────────────────────────────────────────────────
const Buttons = ({ f }) => (
  <div className="flex gap-4 px-3 pb-2.5 text-[12px] font-semibold text-maroon">
    {f.btn_title.trim() && <span>{f.btn_title.trim().slice(0, LIMIT.button)}</span>}
    <span>{OPTOUT}</span>
  </div>
);

const AndroidPreview = ({ f }) => (
  <div className="rounded-2xl bg-white shadow-sm border adm-border overflow-hidden text-ink">
    <div className="flex items-center gap-1.5 px-3 pt-2.5 text-[12px] text-ink/70">
      <img src={EE} alt="" className="w-4 h-4 rounded-full" /> Meeticulous · now
    </div>
    <div className="flex gap-3 px-3 py-1.5">
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold truncate">{f.push_title || 'Title'}</p>
        <p className="text-[12px] text-ink/70 line-clamp-2">{f.push_body || 'Your message'}</p>
      </div>
      {f.push_icon && <img src={f.push_icon} alt="" className="w-10 h-10 rounded-md object-cover shrink-0" />}
    </div>
    {f.push_image && <img src={f.push_image} alt="" className="w-full aspect-[2/1] object-cover" />}
    <Buttons f={f} />
  </div>
);

const IphonePreview = ({ f }) => (
  <div>
    <div className="rounded-2xl bg-cream/90 shadow-sm border adm-border px-3 py-2.5 flex gap-2.5 text-ink">
      <img src={EE} alt="" className="w-8 h-8 rounded-lg shrink-0" />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold truncate">{f.push_title || 'Title'}</p>
        <p className="text-[12px] text-ink/70 line-clamp-3">{f.push_body || 'Your message'}</p>
      </div>
    </div>
    <p className="text-[12px] adm-t3 mt-1">iPhone shows no picture and no buttons: the words must work alone.</p>
  </div>
);

const DesktopPreview = ({ f }) => (
  <div className="rounded-xl bg-white shadow-sm border adm-border overflow-hidden text-ink">
    <div className="flex gap-3 p-3">
      <img src={f.push_icon || EE} alt="" className="w-10 h-10 rounded-md object-cover shrink-0" />
      <div className="min-w-0">
        <p className="text-[13px] font-semibold truncate">{f.push_title || 'Title'}</p>
        <p className="text-[12px] text-ink/70 line-clamp-2">{f.push_body || 'Your message'}</p>
        <p className="text-[12px] text-ink/70">meeticulous.com</p>
      </div>
    </div>
    {f.push_image && <img src={f.push_image} alt="" className="w-full aspect-[2/1] object-cover" />}
    <Buttons f={f} />
  </div>
);

// ── Composer ─────────────────────────────────────────────────
export default function AdminPushComposer({ onClose, onLaunch }) {
  const [f, setF] = useState(BLANK);
  const [segments, setSegments] = useState([]);
  const [reach, setReach] = useState(null);
  const [saved, setSaved] = useState(null);     // { id, key } after a save
  const [testedKey, setTestedKey] = useState(null);
  const [testTo, setTestTo] = useState('');
  const [busy, setBusy] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });

  useEffect(() => { adminCampSegments().then((r) => setSegments(r.data)).catch(() => {}); }, []);
  useEffect(() => {
    if (!f.segment_id) return setReach(null);
    setReach('…');
    adminCampResolveAudience({ audience_type: 'segment', segment_id: f.segment_id, channel: 'push' })
      .then((r) => setReach(r.data.count)).catch(() => setReach(null));
  }, [f.segment_id]);

  const key = JSON.stringify(toPayload(f));
  const isSaved = saved?.key === key;
  const isTested = isSaved && testedKey === key;

  const problems = [
    !f.name.trim() && 'name', !f.segment_id && 'audience',
    !f.push_title.trim() && 'title', !f.push_body.trim() && 'text',
    f.push_title.length > LIMIT.title && 'title too long', f.push_body.length > LIMIT.body && 'text too long',
    !isPath(f.push_link || '/') && 'link must be a path like /pricing',
    f.btn_title.trim() && f.btn_link && !isPath(f.btn_link) && 'button link must be a path',
    f.btn_title.length > LIMIT.button && 'button label too long',
  ].filter(Boolean);

  const upload = (k) => async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(k);
    try { const r = await adminUploadImage(file, 'push'); setF((p) => ({ ...p, [k]: r.data.url })); }
    catch (err) { toastError(err, 'Upload failed'); }
    finally { setBusy(''); e.target.value = ''; }
  };

  const save = async () => {
    if (problems.length) return toast.error(`Fix: ${problems[0]}`);
    setBusy('save');
    try {
      const body = toPayload(f);
      const r = saved?.id ? await adminCampUpdate(saved.id, body) : await adminCampCreate(body);
      const id = saved?.id || r.data?.campaign?.id;
      setSaved({ id, key }); toast.success('Draft saved');
    } catch (e) { toastError(e, 'Save failed'); }
    finally { setBusy(''); }
  };

  const test = async () => {
    setBusy('test');
    try {
      const r = await adminCampTestPush(saved.id, testTo.trim() ? { to: testTo.trim() } : {});
      setTestedKey(key);
      toast.success(`Test sent to ${r.data.to} (${r.data.devices} device${r.data.devices === 1 ? '' : 's'})`);
    } catch (e) { toastError(e, 'Test failed'); }
    finally { setBusy(''); }
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-lg font-semibold adm-t1">New push</p>
          <p className="text-xs adm-t3">Hosts who said yes to “Offers &amp; tips”. Max 1 a day, 3 a week, 9am–9pm IST.</p>
        </div>
        <Btn variant="outline" size="sm" onClick={onClose}>Back</Btn>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <Field label="Campaign name (only you see it)">
            <input className="fb-input text-sm" value={f.name} onChange={set('name')} />
          </Field>
          <Field label="Audience (segment)">
            <MeetDropdown size="sm" ariaLabel="Audience segment" value={f.segment_id} placeholder="Select a segment…"
              onChange={set('segment_id')} options={segments.map((s) => ({ value: s.id, label: s.name }))} />
            {reach !== null && (
              <p className="text-[12px] adm-t2 mt-1">
                {reach === '…' ? 'Counting…' : <><span className="font-semibold adm-t1">{reach}</span> opted-in host{reach === 1 ? '' : 's'} with a device. Caps and quiet hours may hold some back.</>}
              </p>
            )}
          </Field>
          <Field label="Title" hint={<Counter v={f.push_title} max={LIMIT.title} />}>
            <input className="fb-input text-sm" value={f.push_title} onChange={set('push_title')} placeholder="Want popcorn? 🍿" />
          </Field>
          <Field label="Text" hint={<Counter v={f.push_body} max={LIMIT.body} />}>
            <textarea className="fb-input text-sm" rows={2} value={f.push_body} onChange={set('push_body')} />
          </Field>
          <Field label="Big picture (optional, 2:1, Android + desktop)">
            <div className="flex gap-2 items-center">
              <input className="fb-input text-sm flex-1" value={f.push_image} onChange={set('push_image')} placeholder="https://…" />
              <label className="text-xs font-semibold text-maroon cursor-pointer whitespace-nowrap">
                {busy === 'push_image' ? 'Uploading…' : 'Upload'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload('push_image')} />
              </label>
            </div>
          </Field>
          <Field label="Thumbnail on the right (optional, square)">
            <div className="flex gap-2 items-center">
              <input className="fb-input text-sm flex-1" value={f.push_icon} onChange={set('push_icon')} placeholder="https://…" />
              <label className="text-xs font-semibold text-maroon cursor-pointer whitespace-nowrap">
                {busy === 'push_icon' ? 'Uploading…' : 'Upload'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={upload('push_icon')} />
              </label>
            </div>
          </Field>
          <Field label="Opens (a page on meeticulous.com)">
            <input className="fb-input text-sm" value={f.push_link} onChange={set('push_link')} placeholder="/pricing" />
            {!isPath(f.push_link || '/') && <p className="text-[12px] text-[color:var(--adm-danger)] mt-1">Use a path like /pricing, not a full link.</p>}
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Button (optional)" hint={<Counter v={f.btn_title} max={LIMIT.button} />}>
              <input className="fb-input text-sm" value={f.btn_title} onChange={set('btn_title')} placeholder="See plans" />
            </Field>
            <Field label="Button opens">
              <input className="fb-input text-sm" value={f.btn_link} onChange={set('btn_link')} placeholder="/pricing" />
            </Field>
          </div>
          <p className="text-[12px] adm-t3">“{OPTOUT}” is always added as the last button.</p>

          <div className="pt-3 border-t adm-border space-y-2">
            <div className="flex flex-wrap gap-2 items-center">
              <Btn size="sm" onClick={save} disabled={busy === 'save' || isSaved}>{isSaved ? 'Saved' : busy === 'save' ? 'Saving…' : '1 · Save draft'}</Btn>
              <input className="fb-input text-sm w-48" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="Test to (default: you)" />
              <Btn size="sm" variant="outline" onClick={test} disabled={!isSaved || busy === 'test'}>
                {busy === 'test' ? 'Sending…' : isTested ? 'Tested ✓ (send again)' : '2 · Send test'}
              </Btn>
              <Btn size="sm" onClick={() => onLaunch({ id: saved.id, name: f.name.trim(), channel: 'push', segment_id: f.segment_id, audience_type: 'segment' })}
                disabled={!isTested}>3 · Launch</Btn>
            </div>
            <p className="text-[12px] adm-t3">
              {!isSaved ? 'Save first. Any edit needs a new save and a new test.' : !isTested ? 'Send a test to your own phone and check it before launching.' : 'Ready. Nothing goes out while the marketing_push switch is OFF.'}
            </p>
          </div>
        </Card>

        <div className="space-y-4">
          <div><p className="text-xs font-semibold adm-t3 mb-1.5">Android (expanded)</p><AndroidPreview f={f} /></div>
          <div><p className="text-xs font-semibold adm-t3 mb-1.5">iPhone</p><IphonePreview f={f} /></div>
          <div><p className="text-xs font-semibold adm-t3 mb-1.5">Desktop (Chrome)</p><DesktopPreview f={f} /></div>
        </div>
      </div>
    </div>
  );
}
