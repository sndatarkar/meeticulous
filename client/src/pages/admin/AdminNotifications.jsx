import MeetDropdown from '../../components/ui/MeetDropdown';
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  adminGetNotifProvider, adminUpdateNotifProvider, adminTestNotifProvider,
  adminGetNotifEvents, adminUpdateNotifEvent,
  adminTestNotifSend, adminGetNotifLogs, adminRetryNotifLog,
} from '../../services/api';
import { PageHeader, Card, Btn, Badge } from '../../components/admin/ui';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';

const Toggle = ({ on, onChange, color = 'bg-[var(--adm-ok)]', label }) => (
  <button onClick={onChange} type="button" role="switch" aria-checked={on} aria-label={label}
    className={`relative w-10 h-5 rounded-full transition-colors flex-shrink-0 ${on ? color : 'bg-[var(--adm-text-3)]'}`}>
    <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${on ? 'left-[22px]' : 'left-0.5'}`} />
  </button>
);

const STATUS_TONE = { sent: 'ok', failed: 'danger', pending: 'warn' };
const StatusBadge = ({ status }) => <Badge tone={STATUS_TONE[status] || 'neutral'}>{status}</Badge>;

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
  const [events, setEvents] = useState([]);
  const [savingEventId, setSavingEventId] = useState(null);
  const [testTarget, setTestTarget] = useState({});

  // ── Logs state ──
  const [logs, setLogs] = useState([]);
  const [logFilter, setLogFilter] = useState({ status: searchParams.get('status') || '', channel: '' });
  const [loadingLogs, setLoadingLogs] = useState(false);

  const loadProvider = useCallback(() => {
    adminGetNotifProvider().then((r) => {
      setProvider(r.data);
      setApiKeyInput(r.data.api_key_masked || '');
      setConnectedNumber(r.data.settings_json?.connected_number || '');
      setWebhookUrl(r.data.settings_json?.webhook_url || '');
      setWhatsappEnabled(!!r.data.is_active);
    }).catch(() => toast.error('Failed to load provider config'));
  }, []);

  const loadEvents = useCallback(() => {
    adminGetNotifEvents().then((r) => setEvents(r.data)).catch(() => toast.error('Failed to load events'));
  }, []);

  const loadLogs = useCallback(() => {
    setLoadingLogs(true);
    const params = {};
    if (logFilter.status)  params.status = logFilter.status;
    if (logFilter.channel) params.channel = logFilter.channel;
    adminGetNotifLogs(params).then((r) => setLogs(r.data)).catch(() => toast.error('Failed to load logs'))
      .finally(() => setLoadingLogs(false));
  }, [logFilter]);

  useEffect(() => { loadProvider(); loadEvents(); }, [loadProvider, loadEvents]);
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

  return (
    <div>
      <PageHeader title="Notification Settings" subtitle="WhatsApp (AiSensy) + email configuration, event registry and delivery logs" />

      <div className="flex flex-wrap gap-1 mb-6 bg-[var(--adm-hover)] p-1 rounded-lg w-fit">
        {[['provider', 'AiSensy Configuration'], ['events', 'Events'], ['logs', 'Logs']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-1.5 rounded-md text-[13px] font-medium transition-colors ${tab === k ? 'adm-card adm-t1' : 'adm-t3 hover:text-[color:var(--adm-text-2)]'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* ── AiSensy Configuration ── */}
      {tab === 'provider' && (
        <Card className="max-w-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold adm-t1">AiSensy WhatsApp</p>
              <p className="text-xs adm-t3">
                Status:{' '}
                {provider?.configured
                  ? <span className={whatsappEnabled ? 'text-[color:var(--adm-ok)] font-semibold' : 'text-[color:var(--adm-warn)] font-semibold'}>{whatsappEnabled ? 'Connected & enabled' : 'Configured, disabled'}</span>
                  : <span className="text-[color:var(--adm-danger)] font-semibold">Not configured</span>}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs adm-t2">Enable WhatsApp</span>
              <Toggle on={whatsappEnabled} onChange={() => setWhatsappEnabled((v) => !v)} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium adm-t1 mb-1">API Key</label>
            <input type="text" className="fb-input font-mono text-xs" value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Paste AiSensy API campaign key" />
            <p className="text-xs adm-t3 mt-1">Stored server-side only. Shown masked. Paste a new key to replace.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium adm-t1 mb-1">Connected Number</label>
              <input type="text" className="fb-input" value={connectedNumber}
                onChange={(e) => setConnectedNumber(e.target.value)} placeholder="+15551234567" />
            </div>
            <div>
              <label className="block text-sm font-medium adm-t1 mb-1">Webhook URL</label>
              <input type="text" className="fb-input" value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://..." />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <Btn onClick={() => saveProvider()} disabled={savingProvider}>
              {savingProvider ? 'Saving…' : 'Save'}
            </Btn>
            <Btn variant="outline" onClick={testConnection} disabled={testingConn}>
              {testingConn ? 'Testing…' : 'Test Connection'}
            </Btn>
            {whatsappEnabled && (
              <Btn variant="outline" className="!text-[color:var(--adm-danger)]" onClick={() => { setWhatsappEnabled(false); saveProvider(false); }}>
                Disable
              </Btn>
            )}
          </div>
        </Card>
      )}

      {/* ── Event registry ── */}
      {tab === 'events' && (
        <div className="space-y-3">
          {events.length === 0 && <p className="text-sm adm-t3">No events found — run migration v1.9.</p>}
          {events.map((evt) => (
            <Card key={evt.id} className="rounded-xl p-4">
              <div className="flex flex-wrap items-center gap-3 justify-between">
                <div className="min-w-0">
                  <p className="text-sm font-bold adm-t1 font-mono">{evt.event_key}</p>
                  <p className="text-xs adm-t3">{evt.display_name}
                    {evt.updated_at && <span className="ml-2">· modified {new Date(evt.updated_at).toLocaleString('en-IN')}</span>}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 text-xs adm-t2">
                    WhatsApp <Toggle on={!!evt.whatsapp_enabled} onChange={() => saveEvent(evt, { whatsapp_enabled: !evt.whatsapp_enabled })} />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs adm-t2">
                    Email <Toggle on={!!evt.email_enabled} onChange={() => saveEvent(evt, { email_enabled: !evt.email_enabled })} color="bg-[var(--adm-accent)]" />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs adm-t2">
                    Active <Toggle on={!!evt.is_active} onChange={() => saveEvent(evt, { is_active: !evt.is_active })} color="bg-[var(--adm-accent)]" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-[12px] font-semibold adm-t3 mb-1">AiSensy Campaign Name</label>
                  <input type="text" className="fb-input text-sm" defaultValue={evt.campaign_name || ''}
                    onBlur={(e) => { if (e.target.value !== (evt.campaign_name || '')) saveEvent(evt, { campaign_name: e.target.value }); }}
                    placeholder="campaign name in AiSensy" />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold adm-t3 mb-1">Email Subject</label>
                  <input type="text" className="fb-input text-sm" defaultValue={evt.email_subject || ''}
                    onBlur={(e) => { if (e.target.value !== (evt.email_subject || '')) saveEvent(evt, { email_subject: e.target.value }); }} />
                </div>
              </div>

              {TEMPLATE_PREVIEWS[evt.event_key] && (
                <p className="text-[12px] adm-t3 mt-2 font-mono">Template vars: {TEMPLATE_PREVIEWS[evt.event_key]}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t adm-border">
                <input type="text" className="fb-input text-sm flex-1 min-w-[200px]"
                  placeholder="Phone (91XXXXXXXXXX) or email for test"
                  value={testTarget[evt.id] || ''}
                  onChange={(e) => setTestTarget((p) => ({ ...p, [evt.id]: e.target.value }))} />
                <button onClick={() => sendTest(evt, 'whatsapp')}
                  className="btn text-xs font-semibold px-3 py-2 adm-badge-ok hover:opacity-80">
                  Test WhatsApp
                </button>
                <button onClick={() => sendTest(evt, 'email')}
                  className="btn text-xs font-semibold px-3 py-2 adm-badge-info hover:opacity-80">
                  Test Email
                </button>
                {savingEventId === evt.id && <span className="text-xs adm-t3">Saving…</span>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* ── Logs ── */}
      {tab === 'logs' && (
        <div className="adm-card rounded-md overflow-hidden">
          <div className="flex items-center gap-2 p-3 border-b adm-border">
            <MeetDropdown size="sm" className="w-36" ariaLabel="Channel" placeholder="All channels" value={logFilter.channel}
              onChange={(v) => setLogFilter((f) => ({ ...f, channel: v }))}
              options={[{ value: '', label: 'All channels' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'email', label: 'Email' }]} />
            <MeetDropdown size="sm" className="w-36" ariaLabel="Status" placeholder="All statuses" value={logFilter.status}
              onChange={(v) => setLogFilter((f) => ({ ...f, status: v }))}
              options={[{ value: '', label: 'All statuses' }, { value: 'sent', label: 'Sent' }, { value: 'failed', label: 'Failed' }]} />
            <Btn variant="outline" size="sm" onClick={loadLogs}>Refresh</Btn>
          </div>
          {loadingLogs ? (
            <SkeletonRows />
          ) : logs.length === 0 ? (
            <p className="text-center text-sm adm-t3 py-8">No notification logs yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="adm-table w-full text-sm">
                <thead>
                  <tr className="text-left text-[12px] adm-t3 border-b adm-border">
                    <th className="px-4 py-2">Time</th><th className="px-4 py-2">Event</th>
                    <th className="px-4 py-2">Channel</th><th className="px-4 py-2">Destination</th>
                    <th className="px-4 py-2">Status</th><th className="px-4 py-2">Error</th><th className="px-4 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.id} className="border-b adm-border last:border-0 adm-hoverable">
                      <td className="px-4 py-2 text-xs adm-t3 whitespace-nowrap">{new Date(log.created_at).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-2 font-mono text-xs adm-t2">{log.event_key}</td>
                      <td className="px-4 py-2 text-xs capitalize adm-t2">{log.channel}</td>
                      <td className="px-4 py-2 text-xs adm-t2">{log.destination}</td>
                      <td className="px-4 py-2"><StatusBadge status={log.status} /></td>
                      <td className="px-4 py-2 text-xs text-[color:var(--adm-danger)] max-w-[200px] truncate" title={log.error || ''}>{log.error || '—'}</td>
                      <td className="px-4 py-2">
                        {log.status === 'failed' && (
                          <button onClick={() => retry(log)} className="text-xs font-semibold text-maroon hover:underline">Retry</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminNotifications;
