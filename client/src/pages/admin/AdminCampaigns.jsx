import { useState, useEffect, useCallback } from 'react';
import MeetDropdown from '../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import { errorMessage } from '../../utils/toastError';
import {
  adminCampaigns, adminCampCreate, adminCampLaunch,
  adminCampSegments, adminCampSegPreview, adminCampSyncContacts,
  adminEmailTemplates, adminCampWaTemplates, adminCampWaCreate, adminCampRecipients, adminCampResolveAudience,
} from '../../services/api';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { PageHeader, Card, Btn, Badge, Tabs, FilterBar, SearchBox, Table, TableSkeleton, Pager, usePaged, Skeleton } from '../../components/admin/ui';
import AdminCampaignComposer from './AdminCampaignComposer';
import AdminPushComposer from './AdminPushComposer';
import { sessionCan } from '../../components/admin/adminNav';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

const LARGE_AUDIENCE = 50; // above this, require typing the exact count to confirm

const STATUS_TONE = { draft: 'neutral', scheduled: 'info',
  sending: 'warn', sent: 'ok',
  paused: 'info', failed: 'danger',
  // per-recipient states (campaign detail)
  queued: 'neutral', delivered: 'ok', opened: 'info', clicked: 'ok', upgraded: 'ok', bounced: 'danger', skipped: 'neutral',
  dismissed: 'neutral', opted_out: 'danger' };

// Push detail chips (slice 2 tracking): what the phone reported + why a send was held back.
const PUSH_CHIPS = [['converted_pro', 'Upgraded to Pro in 7 days'], ['dismissed', 'Swiped away'], ['opted_out', 'Turned offers off'], ['clicked_a0', 'Tapped button'],
  ['skip_opted_out', 'Opted out before send'], ['skip_frequency_cap_day', 'Held: had one today'],
  ['skip_frequency_cap_week', 'Held: 3 this week'], ['skip_no_devices', 'No device'],
  ['on_android', 'Android'], ['on_ios', 'iPhone'], ['on_desktop', 'Desktop']];
const LAUNCH_ERRORS = { test_required: 'Send a test of this exact content first.', no_content: 'Add the content first.' };
const canPush = () => { try { return sessionCan(JSON.parse(localStorage.getItem('bas_admin') || 'null'), 'campaigns.push'); } catch { return false; } };
const Pill = ({ s }) => <Badge tone={STATUS_TONE[s] || 'neutral'}>{cap(s)}</Badge>;
const cap = (t) => (t === 'whatsapp' ? 'WhatsApp' : t ? (t[0].toUpperCase() + t.slice(1)).replace(/_/g, ' ') : '—');
const day = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const num = (n) => Number(n ?? 0).toLocaleString('en-IN');
const LABEL = 'mb-1 block text-[12px] font-semibold adm-t2';

const BLANK = { name: '', channel: 'email', segment_id: '', template_id: '', whatsapp_template_id: '', subject_override: '', throttle_per_min: 120 };

const AdminCampaigns = () => {
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [channel, setChannel] = useState('all');
  const [segments, setSegments] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [waTemplates, setWaTemplates] = useState([]);
  const [building, setBuilding] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [count, setCount] = useState(null);

  const [composing, setComposing] = useState(false);
  const [pushComposing, setPushComposing] = useState(false);
  // Campaign detail / history
  const [detailTarget, setDetailTarget] = useState(null);
  const [detail, setDetail] = useState(null); // {summary, recipients, truncated}
  // Launch confirmation
  const [launchTarget, setLaunchTarget] = useState(null); // campaign row
  const [launchCount, setLaunchCount] = useState(null);   // resolved recipient count
  const [launchTyped, setLaunchTyped] = useState('');
  const [launching, setLaunching] = useState(false);
  // WhatsApp template registry
  const [waManage, setWaManage] = useState(false);
  const [waForm, setWaForm] = useState({ name: '', aisensy_campaign_name: '', fields: '' });

  const load = useCallback(() => { adminCampaigns().then((r) => { setList(r.data); setFailed(false); }).catch(() => { setFailed(true); toast.error('Failed to load campaigns'); }); }, []);
  const loadWa = useCallback(() => { adminCampWaTemplates().then((r) => setWaTemplates(r.data)).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    adminCampSegments().then((r) => setSegments(r.data)).catch(() => {});
    adminEmailTemplates({ status: 'active' }).then((r) => setTemplates(r.data)).catch(() => {});
    loadWa();
  }, [loadWa]);

  const previewCount = async (segId, channel) => {
    const seg = segments.find((s) => s.id === segId);
    if (!seg) return setCount(null);
    try { const r = await adminCampSegPreview(seg.definition, channel); setCount(r.data.count); } catch { setCount(null); }
  };

  const save = async () => {
    const isWa = form.channel === 'whatsapp';
    if (!form.name || !form.segment_id) return toast.error('Name and segment are required');
    if (isWa && !form.whatsapp_template_id) return toast.error('Select an approved WhatsApp template');
    if (!isWa && !form.template_id) return toast.error('Select an email template');
    try {
      await adminCampCreate(form); toast.success('Draft saved');
      setBuilding(false); setForm(BLANK); setCount(null); load();
    } catch (e) { toast.error(e?.response?.data?.message || 'Save failed'); }
  };

  const openLaunch = async (c) => {
    setLaunchTarget(c); setLaunchCount(null); setLaunchTyped('');
    try {
      const r = await adminCampResolveAudience({
        audience_type: c.audience_type || 'segment', segment_id: c.segment_id || null,
        audience_ref: c.audience_ref || null, channel: c.channel || 'email',
      });
      setLaunchCount(r.data.count);
    } catch { setLaunchCount(-1); } // -1 = count unavailable (still allow, with a warning)
  };
  const closeLaunch = () => { setLaunchTarget(null); setLaunchCount(null); setLaunchTyped(''); };
  const doLaunch = async () => {
    if (!launchTarget) return;
    setLaunching(true);
    try { const r = await adminCampLaunch(launchTarget.id); toast.success(r.data.message); closeLaunch(); load(); }
    catch (e) { const m = errorMessage(e, 'Launch failed'); toast.error(LAUNCH_ERRORS[m] || m); }
    finally { setLaunching(false); }
  };
  const needsTyped = launchCount > LARGE_AUDIENCE;
  const canLaunch = launchCount !== 0 && (!needsTyped || launchTyped.trim() === String(launchCount));

  const openDetail = async (c) => {
    setDetailTarget(c); setDetail(null);
    try { const r = await adminCampRecipients(c.id); setDetail(r.data); }
    catch { setDetail({ summary: { total: 0 }, recipients: [] }); }
  };

  const syncContacts = async () => {
    try { const r = await adminCampSyncContacts(); toast.success(`Synced ${r.data.upserted} contacts`); }
    catch { toast.error('Sync failed'); }
  };

  const saveWaTemplate = async () => {
    if (!waForm.name || !waForm.aisensy_campaign_name) return toast.error('Name and AiSensy campaign name are required');
    // "fields" = comma-separated contact fields for {{1}},{{2}}… → variable_map.
    const fields = waForm.fields.split(',').map((f) => f.trim()).filter(Boolean);
    const variable_map = {}; fields.forEach((f, i) => { variable_map[i + 1] = f; });
    try {
      await adminCampWaCreate({ name: waForm.name, aisensy_campaign_name: waForm.aisensy_campaign_name, variable_map, param_count: fields.length });
      toast.success('WhatsApp template added'); setWaForm({ name: '', aisensy_campaign_name: '', fields: '' }); loadWa();
    } catch (e) { toast.error(e?.response?.data?.message || 'Save failed'); }
  };

  const isWa = form.channel === 'whatsapp';
  const all = list || [];
  const term = q.trim().toLowerCase();
  const { rows, pager } = usePaged(all.filter((c) => (channel === 'all' || c.channel === channel) && (!term || (c.name || '').toLowerCase().includes(term))), 10, `${channel}|${term}`);
  const inChannel = (k) => (list ? all.filter((c) => c.channel === k).length : undefined);
  const columns = [
    { key: 'name', label: 'Campaign', render: (c) => <span className="font-semibold adm-t1">{c.name}</span> },
    { key: 'channel', label: 'Channel', render: (c) => cap(c.channel) },
    { key: 'status', label: 'Status', render: (c) => <Pill s={c.status} /> },
    { key: 'sent', label: 'Sent / total', className: 'text-right', render: (c) => <span className="whitespace-nowrap tabular-nums adm-t1">{num(c.stats?.sent)} / {num(c.stats?.total)}</span> },
    { key: 'created_at', label: 'Created', render: (c) => <span className="whitespace-nowrap">{day(c.created_at)}</span> },
    { key: 'actions', label: <span className="sr-only">Actions</span>, className: 'text-right', render: (c) => (
      <div className="flex justify-end gap-2" onClick={(e) => e.stopPropagation()}>
        <Btn size="sm" variant="ghost" aria-label={`Details of ${c.name}`} onClick={() => openDetail(c)}>Details</Btn>
        {['draft', 'scheduled'].includes(c.status) && <Btn size="sm" variant="outline" icon="send" aria-label={`Launch ${c.name}`} onClick={() => openLaunch(c)}>Launch</Btn>}
      </div>) },
  ];

  if (composing) return <AdminCampaignComposer onClose={() => { setComposing(false); load(); }} />;
  if (pushComposing) {
    return <AdminPushComposer onClose={() => { setPushComposing(false); load(); }}
      onLaunch={(c) => { setPushComposing(false); load(); openLaunch(c); }} />;
  }

  return (
    <>
    <div className="space-y-5">
      <PageHeader title="Campaigns" subtitle="Email, WhatsApp and push messages to people who said yes to them."
        actions={<>
          <Btn variant="outline" size="sm" icon="chat" aria-expanded={waManage} onClick={() => setWaManage((v) => !v)}>WhatsApp templates</Btn>
          <Btn variant="outline" size="sm" icon="refresh" onClick={syncContacts}>Sync contacts</Btn>
          <Btn variant="outline" size="sm" icon="file" onClick={() => setBuilding(true)}>Template campaign</Btn>
          {canPush() && <Btn variant="outline" size="sm" icon="bell" onClick={() => setPushComposing(true)}>Create push</Btn>}
          <Btn size="sm" icon="plus" onClick={() => setComposing(true)}>Create email</Btn>
        </>} />

      {/* WhatsApp template registry */}
      {waManage && (
        <Card>
          <h2 className="!mb-3 text-base leading-6 font-bold adm-t1">Approved AiSensy templates</h2>
          <div className="space-y-1 mb-4">
            {waTemplates.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-sm border-b adm-border last:border-0 py-1.5">
                <span className="font-medium adm-t1">{t.name} <span className="text-[12px] adm-t3">({t.aisensy_campaign_name})</span></span>
                <span className="text-[12px] adm-t3">{t.param_count} vars · {t.approval_status}</span>
              </div>
            ))}
            {waTemplates.length === 0 && <p className="text-xs adm-t3">No WhatsApp templates yet.</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input className="fb-input text-sm" placeholder="Label" value={waForm.name} onChange={(e) => setWaForm({ ...waForm, name: e.target.value })} />
            <input className="fb-input text-sm" placeholder="AiSensy campaign name" value={waForm.aisensy_campaign_name} onChange={(e) => setWaForm({ ...waForm, aisensy_campaign_name: e.target.value })} />
            <input className="fb-input text-sm" placeholder="Fields for {{1}},{{2}}… (comma-sep)" value={waForm.fields} onChange={(e) => setWaForm({ ...waForm, fields: e.target.value })} />
          </div>
          <p className="text-[12px] adm-t3 mt-1">e.g. <code>first_name, service_name, vendor_name</code> maps to {'{{1}} {{2}} {{3}}'}.</p>
          <Btn size="sm" onClick={saveWaTemplate} className="mt-3">Add template</Btn>
        </Card>
      )}

      {building && (
        <Card className="space-y-3">
          <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">Template campaign</h2>
          <div><label className={LABEL}>Channel</label>
            <MeetDropdown size="sm" ariaLabel="Channel" value={form.channel}
              onChange={(channel) => { setForm({ ...form, channel }); if (form.segment_id) previewCount(form.segment_id, channel); }}
              options={[{ value: 'email', label: 'Email' }, { value: 'whatsapp', label: 'WhatsApp' }]} /></div>
          <div><label className={LABEL}>Campaign name</label>
            <input className="fb-input text-sm" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className={LABEL}>Audience (segment)</label>
            <MeetDropdown size="sm" ariaLabel="Audience segment" value={form.segment_id} placeholder="Select a segment…"
              onChange={(v) => { setForm({ ...form, segment_id: v }); previewCount(v, form.channel); }}
              options={segments.map((s) => ({ value: s.id, label: s.name }))} />
            {count !== null && <p className="text-[12px] adm-t2 mt-1">≈ {count} consented {isWa ? 'WhatsApp' : 'email'} recipients</p>}
          </div>

          {isWa ? (
            <div><label className={LABEL}>Approved WhatsApp template</label>
              <MeetDropdown size="sm" ariaLabel="WhatsApp template" value={form.whatsapp_template_id} placeholder="Select a template…"
                onChange={(v) => setForm({ ...form, whatsapp_template_id: v })}
                options={waTemplates.map((t) => ({ value: t.id, label: `${t.name} (${t.param_count} vars)` }))} />
              {waTemplates.length === 0 && <p className="text-[12px] text-[color:var(--adm-warn)] mt-1">No WhatsApp templates yet — add one via “WhatsApp templates”.</p>}
            </div>
          ) : (
            <>
              <div><label className={LABEL}>Email template</label>
                <MeetDropdown size="sm" ariaLabel="Email template" value={form.template_id} placeholder="Select a template…"
                  onChange={(v) => setForm({ ...form, template_id: v })}
                  options={templates.map((t) => ({ value: t.id, label: t.name }))} /></div>
              <div><label className={LABEL}>Subject override (optional)</label>
                <input className="fb-input text-sm" value={form.subject_override} onChange={(e) => setForm({ ...form, subject_override: e.target.value })} /></div>
            </>
          )}

          <div className="flex gap-2 pt-2 border-t adm-border">
            <Btn size="sm" onClick={save}>Save draft</Btn>
            <Btn variant="outline" size="sm" onClick={() => { setBuilding(false); setForm(BLANK); setCount(null); }}>Cancel</Btn>
          </div>
        </Card>
      )}

      {failed && (
        <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[13px]">
          <span>Could not load the campaigns. Check your connection and try again.</span>
          <Btn size="sm" variant="outline" icon="refresh" onClick={load}>Try again</Btn>
        </div>
      )}
      <FilterBar className="!mb-0">
        <SearchBox className="min-w-[220px] flex-1" placeholder="Search by name…" value={q} onChange={setQ} />
        <Tabs label="Channel" value={channel} onChange={setChannel}
          options={[['all', 'All', list?.length], ['email', 'Email', inChannel('email')], ['whatsapp', 'WhatsApp', inChannel('whatsapp')], ['push', 'Push', inChannel('push')]]} />
      </FilterBar>
      {!list ? !failed && <TableSkeleton rows={6} cols={6} /> : (
        <Table columns={columns} rows={rows} rowKey={(c) => c.id} onRowClick={openDetail} footer={<Pager {...pager} noun="campaigns" />}
          empty={(
            <div className="px-6 py-12 text-center">
              <p className="mb-1 text-sm font-semibold adm-t1">{all.length ? 'Nothing matches' : 'No campaigns yet'}</p>
              <p className="mb-4 text-[13px] adm-t3">{all.length ? 'Try another name or channel.' : 'Write your first email and send yourself a test.'}</p>
              {all.length ? <Btn size="sm" variant="outline" onClick={() => { setQ(''); setChannel('all'); }}>Clear filters</Btn> : <Btn size="sm" icon="plus" onClick={() => setComposing(true)}>Write an email</Btn>}
            </div>)} />
      )}
    </div>

      {/* Campaign history / delivery detail */}
      {detailTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setDetailTarget(null)}>
          <div role="dialog" aria-modal="true" aria-label={detailTarget.name} className="adm-card rounded-md w-full max-w-3xl max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 border-b adm-border">
              <div>
                <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">{detailTarget.name}</h2>
                <p className="text-[12px] adm-t3">{cap(detailTarget.channel)} · {cap(detailTarget.status)} · {day(detailTarget.created_at)}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setDetailTarget(null)} className="grid h-9 w-9 shrink-0 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus sm:!min-h-0"><Ic d={IC.x} size={16} /></button>
            </div>

            {!detail ? <SkeletonRows /> : (
              <>
                <div className="flex flex-wrap gap-2 px-4 py-3 border-b adm-border">
                  {[['total', 'Total'], ['queued', 'Queued'], ['sent', 'Sent'], ['delivered', 'Delivered'], ['opened', 'Opened'], ['clicked', 'Clicked'], ['bounced', 'Bounced'], ['failed', 'Failed'], ['skipped', 'Skipped'],
                    ...(detailTarget.channel === 'push' ? PUSH_CHIPS : [])]
                    .filter(([k]) => detail.summary[k])
                    .map(([k, label]) => {
                      // Open/click rate against delivered — the number you actually read.
                      // Push has no delivery receipt (the protocol reports none): rate is per sent.
                      const d = (detailTarget.channel === 'push' ? detail.summary.sent : detail.summary.delivered) || 0;
                      // Conversion rate is per tap: only tappers can convert (slice 4).
                      const pct = (k === 'opened' || k === 'clicked') && d ? ` (${Math.round((detail.summary[k] / d) * 100)}%)`
                        : k === 'converted_pro' && detail.summary.clicked ? ` (${Math.round((detail.summary[k] / detail.summary.clicked) * 100)}% of taps)` : '';
                      return (
                        <span key={k} className="text-[12px] px-2 py-1 rounded-xs border adm-border adm-t2">
                          {label}: <span className="font-semibold adm-t1">{detail.summary[k]}{pct}</span>
                        </span>
                      );
                    })}
                </div>
                <div className="overflow-auto">
                  <table className="adm-table w-full text-[13px]">
                    <thead><tr className="text-left adm-t3 border-b adm-border sticky top-0 adm-card">
                      <th className="px-4 py-2">Name</th><th className="px-4 py-2">{detailTarget.channel === 'push' ? 'Devices' : 'Email'}</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">Delivery</th>
                    </tr></thead>
                    <tbody>
                      {detail.recipients.map((r) => (
                        <tr key={r.id} className="border-b adm-border last:border-0">
                          <td className="px-4 py-1.5 adm-t1">{r.name || '—'}</td>
                          <td className="px-4 py-1.5 adm-t2">{r.email}</td>
                          <td className="px-4 py-1.5"><Pill s={r.status} /></td>
                          <td className="px-4 py-1.5">
                            {r.delivery ? <Pill s={r.delivery} /> : <span className="adm-t3">{r.error ? r.error : '—'}</span>}
                          </td>
                        </tr>
                      ))}
                      {detail.recipients.length === 0 && <tr><td colSpan="4" className="px-4 py-6 text-center adm-t3">No recipients yet — launch to snapshot the audience.</td></tr>}
                    </tbody>
                  </table>
                </div>
                {detail.truncated && <p className="text-[12px] adm-t3 px-4 py-2 border-t adm-border">Showing first 1000.</p>}
              </>
            )}
          </div>
        </div>
      )}

      {/* Launch confirmation + typed-count guardrail */}
      {launchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={closeLaunch}>
          <div role="dialog" aria-modal="true" aria-label={`Send ${launchTarget.name}`} className="adm-card rounded-md w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="!mb-1 text-base leading-6 font-bold adm-t1">Send “{launchTarget.name}”?</h2>
            {launchCount === null ? (
              <div role="status" className="py-3"><span className="sr-only">Counting recipients…</span><Skeleton className="h-4 w-56" /></div>
            ) : launchCount === -1 ? (
              <p className="text-xs text-[color:var(--adm-warn)] py-2">Couldn’t resolve the recipient count. You can still send, but double-check the audience first.</p>
            ) : (
              <p className="text-sm adm-t2 my-2">
                This sends to <span className="font-bold adm-t1">{launchCount}</span> consented recipient{launchCount === 1 ? '' : 's'}
                {!['whatsapp', 'push'].includes(launchTarget.channel) && <> as <span className="font-medium">Shubham &lt;shubham@meeticulous.in&gt;</span></>}.
                {launchTarget.channel === 'push' && <span className="block text-[12px] adm-t3 mt-1">Phones get it between 9am and 9pm IST, max 1 a day and 3 a week per host.</span>}
                {launchCount === 0 && <span className="block text-[color:var(--adm-warn)] mt-1">No consented recipients — nothing to send.</span>}
              </p>
            )}
            {needsTyped && (
              <div className="my-3">
                <label className={LABEL}>Large audience — type <span className="adm-t1">{launchCount}</span> to confirm</label>
                <input className="fb-input text-sm" value={launchTyped} onChange={(e) => setLaunchTyped(e.target.value)} placeholder={String(launchCount)} />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="outline" size="sm" onClick={closeLaunch}>Cancel</Btn>
              <Btn size="sm" onClick={doLaunch} disabled={launching || launchCount === null || !canLaunch}>
                {launching ? 'Sending…' : `Send${launchCount > 0 ? ` to ${launchCount}` : ''}`}
              </Btn>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminCampaigns;
