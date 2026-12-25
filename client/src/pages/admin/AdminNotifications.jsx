import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  adminGetNotifProvider, adminUpdateNotifProvider, adminTestNotifProvider,
  adminGetNotifEvents, adminUpdateNotifEvent,
  adminTestNotifSend, adminGetNotifLogs, adminRetryNotifLog,
} from '../../services/api';
import { PageHeader, Card, Btn, Badge, StatRow, Tabs, FilterBar, SearchBox, Table, TableSkeleton, PanelSkeleton, Pager, usePaged, openDetail } from '../../components/admin/ui';

const Toggle = ({ on, onChange, label }) => (
  <button onClick={onChange} type="button" role="switch" aria-checked={on} aria-label={label}
    className={`relative h-5 !min-h-0 w-10 flex-shrink-0 rounded-full transition-colors adm-focus ${on ? 'bg-[var(--mt-maroon)]' : 'bg-[var(--adm-text-3)]'}`}>
    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-[left] ${on ? 'left-[22px]' : 'left-0.5'}`} />
  </button>
);

const count = (n) => (n == null ? '—' : Number(n).toLocaleString('en-IN'));
const cap = (t) => (t === 'whatsapp' ? 'WhatsApp' : t ? t[0].toUpperCase() + t.slice(1) : '—');
const when = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const LOG_PAGE = 100; // the server sends the newest 100 logs

const Failed = ({ children, onRetry }) => (
  <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[13px]">
    <span>{children}</span><Btn size="sm" variant="outline" icon="refresh" onClick={onRetry}>Try again</Btn>
  </div>
);

const STATUS_TONE = { sent: 'ok', failed: 'danger', pending: 'warn' };
const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || 'neutral'}>{cap(status)}</Badge>;

// Template variable previews for the approved AiSensy templates
const TEMPLATE_PREVIEWS = {
  BOOKING_OTP:                 '{{1}} = OTP code',
  BOOKING_CONFIRMED_CUSTOMER:  '{{1}} customer · {{2}} service · {{3}} host · {{4}} date/time',
  BOOKING_CONFIRMED_VENDOR:    '{{1}} host · {{2}} customer · {{3}} service · {{4}} date/time',
  BOOKING_COMPLETED_CUSTOMER:  '{{1}} customer · {{2}} service · {{3}} host · {{4}} date/time',
  BOOKING_CANCELLED_CUSTOMER:  '{{1}} customer · {{2}} service · {{3}} host · {{4}} date/time',
  BOOKING_CANCELLED_VENDOR:    '{{1}} host · {{2}} customer · {{3}} service · {{4}} date/time',
  // Reminders carry a 5th var = join link (online) / directions link (offline)
  BOOKING_REMINDER_CUSTOMER:   '{{1}} customer · {{2}} service · {{3}} host · {{4}} date/time · {{5}} join/location link',
  BOOKING_REMINDER_VENDOR:     '{{1}} host · {{2}} customer · {{3}} service · {{4}} date/time · {{5}} join/location link',
  BOOKING_RESCHEDULED_CUSTOMER:'{{1}} customer · {{2}} service · {{3}} host · {{4}} date/time',
  BOOKING_RESCHEDULED_VENDOR:  '{{1}} host · {{2}} customer · {{3}} service · {{4}} date/time',
};

const NOTIF_TAB_KEYS = ['provider', 'events', 'logs'];

const AdminNotifications = () => {
  // Deep-link support: the ops dashboard "Failed WhatsApp/notifs" card links
  // here with ?tab=logs&status=failed. Seed the initial tab + log status filter.
  const [searchParams] = useSearchParams();
  const initTab = NOTIF_TAB_KEYS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'provider';
  const [tab, setTab] = useState(initTab);

  // ── Provider state ──
  const [provider, setProvider] = useState(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [connectedNumber, setConnectedNumber] = useState('');
  const [webhookUrl, setWebhookUrl] = useState('');
  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [savingProvider, setSavingProvider] = useState(false);
  const [testingConn, setTestingConn] = useState(false);

  // ── Events state ──
  const [events, setEvents] = useState(null);
  const [failed, setFailed] = useState({});       // which of provider / events / logs did not load
  const mark = (key, v) => setFailed((f) => ({ ...f, [key]: v }));
  const [q, setQ] = useState('');
  const [savingEventId, setSavingEventId] = useState(null);
  const [testTarget, setTestTarget] = useState({});

  // ── Logs state ──
  const [logs, setLogs] = useState([]);
  const [logFilter, setLogFilter] = useState({ status: searchParams.get('status') || '', channel: '' });
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [recent, setRecent] = useState(null);     // newest logs, unfiltered, for the 24 hour card
  const [recentFailed, setRecentFailed] = useState(false);

  const loadProvider = useCallback(() => {
    adminGetNotifProvider().then((r) => {
      mark('provider', false);
      setProvider(r.data);
      setApiKeyInput(r.data.api_key_masked || '');
      setConnectedNumber(r.data.settings_json?.connected_number || '');
      setWebhookUrl(r.data.settings_json?.webhook_url || '');
      setWhatsappEnabled(!!r.data.is_active);
    }).catch(() => { mark('provider', true); toast.error('Failed to load provider config'); });
  }, []);

  const loadEvents = useCallback(() => {
    adminGetNotifEvents().then((r) => { setEvents(r.data); mark('events', false); }).catch(() => { mark('events', true); toast.error('Failed to load events'); });
  }, []);

  const loadLogs = useCallback(() => {
    setLoadingLogs(true);
    const params = {};
    if (logFilter.status)  params.status = logFilter.status;
    if (logFilter.channel) params.channel = logFilter.channel;
    adminGetNotifLogs(params).then((r) => { setLogs(r.data); mark('logs', false); }).catch(() => { setLogs([]); mark('logs', true); toast.error('Failed to load logs'); })
      .finally(() => setLoadingLogs(false));
  }, [logFilter]);

  const loadRecent = useCallback(() => {
    adminGetNotifLogs({}).then((r) => { setRecent(r.data); setRecentFailed(false); }).catch(() => setRecentFailed(true));
  }, []);
  useEffect(() => { loadProvider(); loadEvents(); loadRecent(); }, [loadProvider, loadEvents, loadRecent]);
  useEffect(() => { if (tab === 'logs') loadLogs(); }, [tab, loadLogs]);

  const saveProvider = async (overrideActive) => {
    setSavingProvider(true);
    try {
      const r = await adminUpdateNotifProvider({
        api_key: apiKeyInput,
        connected_number: connectedNumber,
        webhook_url: webhookUrl,
        is_active: overrideActive !== undefined ? overrideActive : whatsappEnabled,
      });
      setApiKeyInput(r.data.api_key_masked || '');
      setWhatsappEnabled(!!r.data.is_active);
      toast.success('AiSensy settings saved');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Save failed');
    } finally {
      setSavingProvider(false);
    }
  };

  const testConnection = async () => {
    setTestingConn(true);
    try {
      const r = await adminTestNotifProvider();
      toast.success(r.data.message || 'Connection OK');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Connection test failed');
    } finally {
      setTestingConn(false);
    }
  };

  const saveEvent = async (evt, changes) => {
    setSavingEventId(evt.id);
    try {
      const r = await adminUpdateNotifEvent(evt.id, changes);
      setEvents((prev) => prev.map((e) => (e.id === evt.id ? r.data : e)));
      toast.success(`${evt.event_key} updated`);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Update failed');
    } finally {
      setSavingEventId(null);
    }
  };

  const sendTest = async (evt, channel) => {
    const destination = (testTarget[evt.id] || '').trim();
    if (!destination) return toast.error(channel === 'whatsapp' ? 'Enter a phone number' : 'Enter an email');
    try {
      const r = await adminTestNotifSend({ event_key: evt.event_key, channel, destination });
      toast.success(r.data.message || 'Test sent');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Test failed');
    }
  };

  const retry = async (log) => {
    try {
      const r = await adminRetryNotifLog(log.id);
      toast.success(r.data.message || 'Retried');
      loadLogs();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Retry failed');
    }
  };

  // ── Number cards ──
  const evts = events || [];
  const live = evts.filter((e) => e.is_active);
  const lastDay = (recent || []).filter((l) => Date.now() - new Date(l.created_at) < 864e5);
  const by = (status) => lastDay.filter((l) => l.status === status).length;
  // If all the loaded logs are from today there may be more, so say so instead of showing a wrong total.
  const more = lastDay.length >= LOG_PAGE ? '+' : '';
  const gateway = !provider ? '—' : !provider.configured ? 'Not set up' : whatsappEnabled ? 'On' : 'Off';
  const cards = [
    { label: 'Events', icon: 'bell', value: count(events?.length), sub: events ? `${count(live.length)} active` : undefined,
      info: 'Moments that can send a message, such as a booking being confirmed.',
      onClick: events ? () => openDetail({ title: 'Events', subtitle: 'Notifications', icon: 'bell', value: count(evts.length), caption: 'Set up',
        share: { title: 'Active and off', unit: 'count', items: [{ label: 'Active', value: live.length }, { label: 'Off', value: evts.length - live.length }] },
        fields: [{ label: 'Send on WhatsApp', value: count(evts.filter((e) => e.whatsapp_enabled).length) }, { label: 'Send by email', value: count(evts.filter((e) => e.email_enabled).length) }],
        actions: [{ label: 'Open events', onClick: () => setTab('events') }] }) : undefined },
    { label: 'Sent in the last 24 hours', icon: 'send', iconColor: 'green', value: recent ? `${count(by('sent'))}${more}` : '—', highlight: by('failed') > 0,
      sub: recent ? `${count(by('failed'))} failed${more ? ', from the newest 100' : ''}` : undefined,
      info: 'WhatsApp messages and emails that went out in the last 24 hours, counted from the newest 100 logs.',
      onClick: recent ? () => openDetail({ title: 'Last 24 hours', subtitle: 'Notifications', icon: 'send', value: `${count(lastDay.length)}${more}`, caption: 'Tried to send',
        share: { title: 'What happened', unit: 'count', items: [...new Set(lastDay.map((l) => l.status))].map((k) => ({ label: cap(k), value: by(k) })) },
        fields: ['whatsapp', 'email'].map((c) => ({ label: cap(c), value: count(lastDay.filter((l) => l.channel === c).length) })),
        actions: [{ label: 'Open logs', onClick: () => setTab('logs') }] }) : undefined },
    { label: 'WhatsApp sending', icon: 'chat', iconColor: 'amber', value: gateway, sub: provider ? 'Through AiSensy' : undefined,
      info: 'Whether WhatsApp messages can go out right now.',
      onClick: provider ? () => openDetail({ title: 'WhatsApp sending', subtitle: 'AiSensy', icon: 'chat', value: gateway, caption: 'Right now',
        fields: [{ label: 'API key', value: provider.configured ? 'Saved' : 'Missing', tone: provider.configured ? 'ok' : 'danger' }, { label: 'Connected number', value: connectedNumber || '—' }, { label: 'Webhook URL', value: webhookUrl || '—' }],
        actions: [{ label: 'Open settings', onClick: () => setTab('provider') }] }) : undefined },
  ];

  const term = q.trim().toLowerCase();
  const shownEvents = evts.filter((e) => !term || [e.event_key, e.display_name, e.campaign_name, e.email_subject].some((t) => (t || '').toLowerCase().includes(term)));
  const eventPages = usePaged(shownEvents, 10, q);
  const logPages = usePaged(logs, 10, logFilter);
  const openLog = (log) => openDetail({
    title: log.event_key, subtitle: 'Delivery', icon: log.channel === 'email' ? 'mail' : 'chat', badge: cap(log.status), badgeTone: STATUS_TONE[log.status] || 'neutral',
    fields: [{ label: 'Channel', value: cap(log.channel) }, { label: 'Sent to', value: log.destination || '—' }, { label: 'Time', value: when(log.created_at) }],
    notes: log.error ? [log.error] : undefined,
    actions: log.status === 'failed' ? [{ label: 'Try again', onClick: () => retry(log) }] : undefined,
  });
  const logColumns = [
    { key: 'created_at', label: 'Time', render: (l) => <span className="whitespace-nowrap">{when(l.created_at)}</span> },
    { key: 'event_key', label: 'Event', render: (l) => <span className="font-semibold adm-t1">{l.event_key}</span> },
    { key: 'channel', label: 'Channel', render: (l) => cap(l.channel) },
    { key: 'destination', label: 'Sent to', render: (l) => l.destination || '—' },
    { key: 'status', label: 'Status', render: (l) => <StatusBadge status={l.status} /> },
    { key: 'error', label: 'Error', render: (l) => <p className="max-w-[220px] truncate" title={l.error || ''}>{l.error || '—'}</p> },
    { key: 'retry', label: <span className="sr-only">Action</span>, className: 'text-right', render: (l) => l.status === 'failed' && (
      <Btn size="sm" variant="outline" icon="refresh" onClick={(e) => { e.stopPropagation(); retry(l); }}>Retry</Btn>) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Notification settings" subtitle="WhatsApp and email set-up, the events that send a message, and what was delivered." />

      {recentFailed && <Failed onRetry={loadRecent}>Could not count the last 24 hours.</Failed>}
      <StatRow cards={cards} loading={(!provider && !failed.provider) || (!events && !failed.events)} />

      <Tabs label="Notification settings" value={tab} onChange={setTab}
        options={[['provider', 'WhatsApp set-up'], ['events', 'Events', events?.length], ['logs', 'Logs']]} />

      {/* ── AiSensy Configuration ── */}
      {tab === 'provider' && (failed.provider ? <Failed onRetry={loadProvider}>Could not load the WhatsApp settings. Saving now could overwrite them.</Failed>
        : !provider ? <PanelSkeleton /> : (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="!mb-0 flex flex-wrap items-center gap-2 text-base leading-6 font-bold adm-t1">AiSensy WhatsApp
                <Badge tone={!provider.configured ? 'danger' : whatsappEnabled ? 'ok' : 'warn'}>{!provider.configured ? 'Not set up' : whatsappEnabled ? 'Connected and on' : 'Set up, off'}</Badge>
              </h2>
              <p className="text-[13px] adm-t2">Bookings, reminders and login codes go out through this account.</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[13px] adm-t2">Send on WhatsApp</span>
              <Toggle label="Send on WhatsApp" on={whatsappEnabled} onChange={() => setWhatsappEnabled((v) => !v)} />
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block text-[13px] font-medium adm-t1">API key</span>
            <input type="text" className="fb-input text-[13px]" value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste AiSensy API campaign key" />
            <span className="mt-1 block text-[12px] adm-t3">Kept on the server and shown masked. Paste a new key to replace it.</span>
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[13px] font-medium adm-t1">Connected number</span>
              <input type="text" className="fb-input" value={connectedNumber}
                onChange={(e) => setConnectedNumber(e.target.value)} placeholder="+15551234567" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] font-medium adm-t1">Webhook URL</span>
              <input type="text" className="fb-input" value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://..." />
            </label>
          </div>

          <div className="flex flex-wrap gap-2 border-t adm-border pt-4">
            <Btn size="sm" onClick={() => saveProvider()} disabled={savingProvider}>{savingProvider ? 'Saving…' : 'Save'}</Btn>
            <Btn size="sm" variant="outline" onClick={testConnection} disabled={testingConn}>{testingConn ? 'Testing…' : 'Test connection'}</Btn>
            {whatsappEnabled && (
              <Btn size="sm" variant="outline" className="!text-[color:var(--adm-accent)]" onClick={() => { setWhatsappEnabled(false); saveProvider(false); }}>Turn off</Btn>
            )}
          </div>
        </Card>
      ))}

      {/* ── Event registry ── */}
      {tab === 'events' && (failed.events ? <Failed onRetry={loadEvents}>Could not load the events.</Failed> : !events ? <PanelSkeleton /> : (
        <div className="space-y-3">
          <FilterBar className="!mb-0"><SearchBox className="min-w-[220px] flex-1" placeholder="Search events…" value={q} onChange={setQ} /></FilterBar>
          {shownEvents.length === 0 && <Card className="!p-10 text-center text-[13px] adm-t3">{evts.length ? 'No event matches that search.' : 'No events set up yet.'}</Card>}
          {eventPages.rows.map((evt) => (
            <Card key={evt.id}>
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <div className="min-w-0">
                  <h2 className="!mb-0 break-words text-sm font-bold adm-t1">{evt.event_key}</h2>
                  <p className="text-[12px] adm-t3">{evt.display_name}
                    {evt.updated_at && <span className="ml-2">· changed {when(evt.updated_at)}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[12px] adm-t2">
                  <span className="flex items-center gap-1.5">WhatsApp <Toggle label={`${evt.event_key} on WhatsApp`} on={!!evt.whatsapp_enabled} onChange={() => saveEvent(evt, { whatsapp_enabled: !evt.whatsapp_enabled })} /></span>
                  <span className="flex items-center gap-1.5">Email <Toggle label={`${evt.event_key} by email`} on={!!evt.email_enabled} onChange={() => saveEvent(evt, { email_enabled: !evt.email_enabled })} /></span>
                  <span className="flex items-center gap-1.5">Active <Toggle label={`${evt.event_key} active`} on={!!evt.is_active} onChange={() => saveEvent(evt, { is_active: !evt.is_active })} /></span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-[12px] font-semibold adm-t3 mb-1">AiSensy campaign name</label>
                  <input type="text" className="fb-input text-sm" defaultValue={evt.campaign_name || ''}
                    onBlur={(e) => { if (e.target.value !== (evt.campaign_name || '')) saveEvent(evt, { campaign_name: e.target.value }); }}
                    placeholder="campaign name in AiSensy" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold adm-t3 mb-1">Email subject</label>
                  <input type="text" className="fb-input text-sm" defaultValue={evt.email_subject || ''}
                    onBlur={(e) => { if (e.target.value !== (evt.email_subject || '')) saveEvent(evt, { email_subject: e.target.value }); }} />
                </div>
              </div>

              {TEMPLATE_PREVIEWS[evt.event_key] && (
                <p className="text-[12px] adm-t3 mt-2">Template slots: {TEMPLATE_PREVIEWS[evt.event_key]}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t adm-border">
                <input type="text" className="fb-input text-sm flex-1 min-w-[200px]"
                  placeholder="Phone (91XXXXXXXXXX) or email for test"
                  value={testTarget[evt.id] || ''}
                  onChange={(e) => setTestTarget((p) => ({ ...p, [evt.id]: e.target.value }))} />
                <Btn size="sm" variant="outline" icon="chat" onClick={() => sendTest(evt, 'whatsapp')}>Test WhatsApp</Btn>
                <Btn size="sm" variant="outline" icon="mail" onClick={() => sendTest(evt, 'email')}>Test email</Btn>
                {savingEventId === evt.id && <span className="text-xs adm-t3">Saving…</span>}
              </div>
            </Card>
          ))}
          <div className="adm-card overflow-hidden rounded-md [&>div]:!border-t-0"><Pager {...eventPages.pager} noun="events" /></div>
        </div>
      ))}

      {/* ── Logs ── */}
      {tab === 'logs' && (
        <>
          <FilterBar className="!mb-0">
            <MeetDropdown size="sm" className="w-40" ariaLabel="Channel" placeholder="All channels" value={logFilter.channel}
              onChange={(v) => setLogFilter((f) => ({ ...f, channel: v }))}
              options={[{ value: '', label: 'All channels' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'email', label: 'Email' }]} />
            <MeetDropdown size="sm" className="w-40" ariaLabel="Status" placeholder="All statuses" value={logFilter.status}
              onChange={(v) => setLogFilter((f) => ({ ...f, status: v }))}
              options={[{ value: '', label: 'All statuses' }, { value: 'sent', label: 'Sent' }, { value: 'failed', label: 'Failed' }]} />
            <Btn variant="outline" size="sm" icon="refresh" onClick={loadLogs}>Refresh</Btn>
            {logs.length >= LOG_PAGE && <p className="text-[12px] adm-t3">Showing the newest {LOG_PAGE} logs.</p>}
          </FilterBar>
          {loadingLogs ? <TableSkeleton rows={6} cols={6} /> : failed.logs ? <Failed onRetry={loadLogs}>Could not load the logs.</Failed> : (
            <Table columns={logColumns} rows={logPages.rows} rowKey={(l) => l.id} onRowClick={openLog} footer={<Pager {...logPages.pager} noun="logs" />}
              empty={<p className="px-6 py-10 text-center text-[13px] adm-t3">{logFilter.status || logFilter.channel ? 'No log matches these filters.' : 'No notification logs yet.'}</p>} />
          )}
        </>
      )}
    </div>
  );
};

export default AdminNotifications;
