import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import MeetDropdown from '../../components/ui/MeetDropdown';
import toast from 'react-hot-toast';
import { toastError } from '../../utils/toastError';
import {
  adminEmailTemplates, adminEmailTemplate, adminEmailUpdate, adminEmailDuplicate,
  adminEmailArchive, adminEmailPreview, adminEmailTest,
  adminEmailLogs, adminEmailRetry, adminEmailSettings, adminEmailSaveSettings, adminEmailEvents,
} from '../../services/api';
import { PageHeader, Card, Btn, Badge, FilterBar, Pager, SearchBox, Table, TableSkeleton, Tabs, usePaged } from '../../components/admin/ui';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import AdminFilters from '../../components/admin/ui/AdminFilters';
import { LoadError, Empty, Field, FIELD, FormSkeleton, H2 } from './pageBits';

const STATUS_TONE = {
  active: 'ok', draft: 'neutral',
  archived: 'warn', sent: 'ok',
  queued: 'info', failed: 'danger', test: 'info',
};

const Pill = ({ s }) => <Badge tone={STATUS_TONE[s] || 'neutral'}><span className="capitalize">{s}</span></Badge>;

const TABS = [['templates', 'Templates'], ['logs', 'Email Logs'], ['settings', 'Settings'], ['events', 'System Events']];
const TAB_KEYS = TABS.map(([k]) => k);
const AREA = `${FIELD} !h-auto py-2`;

const AdminCommunication = () => {
  // Deep-link support: the ops dashboard "Failed emails" card links here with
  // ?tab=logs&status=failed. Seed initial tab + log status filter from the URL.
  const [searchParams] = useSearchParams();
  const initTab = TAB_KEYS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'templates';
  const [tab, setTab] = useState(initTab);

  // templates
  const [templates, setTemplates] = useState(null); // null = loading
  const [filters, setFilters] = useState({ search: '', category: '', status: '' });
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(null);
  const [preview, setPreview] = useState('');
  const [testTo, setTestTo] = useState('');
  const [saving, setSaving] = useState(false);

  // logs
  const [logs, setLogs] = useState(null);
  const [logFilter, setLogFilter] = useState({ email: '', status: searchParams.get('status') || '', event: '' });

  // settings + events
  const [settings, setSettings] = useState(null);
  const [events, setEvents] = useState(null);
  const [failed, setFailed] = useState({}); // { [tab]: true } when its load failed
  const mark = (k, v) => setFailed((f) => ({ ...f, [k]: v }));

  const loadTemplates = useCallback(() => {
    const p = {};
    if (filters.search) p.search = filters.search;
    if (filters.category) p.category = filters.category;
    if (filters.status) p.status = filters.status;
    adminEmailTemplates(p).then((r) => { setTemplates(r.data || []); mark('templates', false); }).catch(() => { toast.error('Failed to load templates'); mark('templates', true); });
  }, [filters]);

  const loadLogs = useCallback(() => {
    const p = {};
    if (logFilter.email) p.email = logFilter.email;
    if (logFilter.status) p.status = logFilter.status;
    if (logFilter.event) p.event = logFilter.event;
    adminEmailLogs(p).then((r) => { setLogs(r.data || []); mark('logs', false); }).catch(() => { toast.error('Failed to load logs'); mark('logs', true); });
  }, [logFilter]);

  useEffect(() => { loadTemplates(); }, [loadTemplates]);
  useEffect(() => { if (tab === 'logs') loadLogs(); }, [tab, loadLogs]);
  const loadSettings = useCallback(() => {
    mark('settings', false);
    adminEmailSettings().then((r) => setSettings(r.data)).catch(() => mark('settings', true));
  }, []);
  const loadEvents = useCallback(() => {
    mark('events', false);
    adminEmailEvents().then((r) => setEvents(r.data.events || [])).catch(() => mark('events', true));
  }, []);
  useEffect(() => { if (tab === 'settings' && !settings) loadSettings(); }, [tab, settings, loadSettings]);
  useEffect(() => { if (tab === 'events' && !events) loadEvents(); }, [tab, events, loadEvents]);

  const openEdit = async (t) => {
    const r = await adminEmailTemplate(t.id);
    setEditing(t.id); setForm(r.data); setPreview(''); setTestTo('');
  };

  const doPreview = async () => {
    try {
      // save current edits implicitly is not done; preview uses saved version,
      // so save-then-preview for accuracy
      await adminEmailUpdate(editing, form);
      const r = await adminEmailPreview(editing, {});
      setPreview(r.data.html);
      if (r.data.missing?.length) toast(`Unresolved: ${r.data.missing.join(', ')}`, { icon: <Ic d={IC.alert} size={16} /> });
    } catch (e) { toast.error(e?.response?.data?.message || 'Preview failed'); }
  };

  const save = async () => {
    setSaving(true);
    try { await adminEmailUpdate(editing, form); toast.success('Template saved'); loadTemplates(); }
    catch (e) { toast.error(e?.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  const sendTest = async () => {
    if (!testTo.trim()) return toast.error('Enter a recipient email');
    try { await adminEmailUpdate(editing, form); const r = await adminEmailTest(editing, testTo.trim()); toast.success(r.data.message); }
    catch (e) { toast.error(e?.response?.data?.message || 'Test failed'); }
  };

  const duplicate = async (t) => { try { await adminEmailDuplicate(t.id); toast.success('Duplicated (draft)'); loadTemplates(); } catch { toast.error('Duplicate failed'); } };
  const archive = async (t) => { try { await adminEmailArchive(t.id); toast.success('Archived'); loadTemplates(); } catch (e) { toast.error(e?.response?.data?.message || 'Archive failed'); } };
  const retry = async (l) => { try { await adminEmailRetry(l.id); toast.success('Re-queued'); loadLogs(); } catch (e) { toastError(e, 'Retry failed'); } };

  const saveSettings = async () => {
    try { const r = await adminEmailSaveSettings(settings); setSettings(r.data); toast.success('Settings saved'); }
    catch (e) { toast.error(e?.response?.data?.message || 'Save failed'); }
  };

  const tplPaged = usePaged(templates || [], 10);
  const logPaged = usePaged(logs || [], 10, logFilter);
  const evPaged = usePaged(events || [], 10);
  const bind = (obj, setObj) => (k) => ({ value: obj?.[k] || '', onChange: (e) => setObj({ ...obj, [k]: e.target.value }), className: FIELD });
  const tpl = bind(form, setForm);
  const cfg = bind(settings, setSettings);

  const templateCols = [
    { key: 'name', label: 'Template', render: (t) => (
      <div className="min-w-[180px]"><p className="font-semibold adm-t1">{t.name}</p><p className="text-[12px] adm-t3">{t.event_key}{t.audience !== 'all' ? ` · ${t.audience}` : ''}</p></div>
    ) },
    { key: 'category', label: 'Category' },
    { key: 'status', label: 'Status', render: (t) => <Pill s={t.status} /> },
    { key: 'updated_at', label: 'Last updated', className: 'whitespace-nowrap', render: (t) => (t.updated_at ? new Date(t.updated_at).toLocaleDateString('en-IN') : '—') },
    { key: 'actions', label: '', className: 'text-right', render: (t) => (
      <div className="flex justify-end gap-2 whitespace-nowrap">
        <Btn size="sm" variant="outline" icon="pencil" onClick={() => openEdit(t)}>Edit</Btn>
        <Btn size="sm" variant="outline" icon="copy" onClick={() => duplicate(t)}>Duplicate</Btn>
        {t.status !== 'archived' && <Btn size="sm" variant="ghost" onClick={() => archive(t)}>Archive</Btn>}
      </div>
    ) },
  ];
  const logCols = [
    { key: 'created_at', label: 'Time', className: 'whitespace-nowrap', render: (l) => new Date(l.created_at).toLocaleString('en-IN') },
    { key: 'recipient', label: 'Recipient', render: (l) => <span className="font-semibold adm-t1">{l.recipient}</span> },
    { key: 'event_key', label: 'Event' },
    { key: 'status', label: 'Status', render: (l) => <Pill s={l.status} /> },
    { key: 'attempts', label: 'Tries', className: 'tabular-nums' },
    { key: 'error', label: 'Error', render: (l) => (l.error ? <p className="max-w-[200px] truncate text-[12px] text-[color:var(--adm-danger)]" title={l.error}>{l.error}</p> : '—') },
    { key: 'retry', label: '', className: 'text-right', render: (l) => l.status === 'failed' && <Btn size="sm" variant="outline" icon="refresh" onClick={() => retry(l)}>Retry</Btn> },
  ];
  const eventCols = [
    { key: 'event_key', label: 'Event', render: (ev) => <span className="font-semibold adm-t1">{ev.event_key}</span> },
    { key: 'templates', label: 'Templates', render: (ev) => ev.templates.map((t) => t.name).join(', ') },
    { key: 'has_active', label: 'Active', render: (ev) => (ev.has_active ? <Pill s="active" /> : <Badge tone="danger">none</Badge>) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Communications" subtitle="Email templates, delivery logs, provider settings and system events. No campaigns or newsletters."
        actions={<Tabs label="Sections" options={TABS} value={tab} onChange={(k) => { setTab(k); setEditing(null); }} />} />

      {/* ── Templates ── */}
      {tab === 'templates' && !editing && (
        <>
          <FilterBar>
            <SearchBox value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} placeholder="Search templates" className="w-full sm:w-64" />
            <AdminFilters
              value={{ category: filters.category || undefined, status: filters.status || undefined }}
              onChange={(next) => setFilters((f) => ({ ...f, category: next.category || '', status: next.status || '' }))}
              config={[
                { key: 'category', label: 'Category', options: ['Authentication','Security','Booking','Profile','Badge','Subscription','Celebrations'].map((c) => ({ value: c, label: c })) },
                { key: 'status', label: 'Status', search: false, options: [{ value: 'active', label: 'Active' }, { value: 'draft', label: 'Draft' }, { value: 'archived', label: 'Archived' }] },
              ]}
            />
          </FilterBar>
          {failed.templates ? <LoadError onRetry={loadTemplates}>Could not load the templates.</LoadError>
            : !templates ? <TableSkeleton rows={8} cols={5} />
              : <Table columns={templateCols} rows={tplPaged.rows} rowKey={(t) => t.id} footer={<Pager {...tplPaged.pager} noun="templates" />}
                  empty={<Empty>{filters.search || filters.category || filters.status ? 'No template matches these filters.' : 'No templates.'}</Empty>} />}
        </>
      )}

      {/* ── Template editor ── */}
      {tab === 'templates' && editing && form && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Btn size="sm" variant="outline" icon="arrowL" onClick={() => setEditing(null)}>Back</Btn>
              <span className="truncate text-[12px] adm-t3">{form.event_key}</span>
            </div>
            <Field label="Template name"><input {...tpl('name')} /></Field>
            <Field label="Subject"><input {...tpl('subject')} /></Field>
            <Field label="Preview text"><input {...tpl('preview_text')} /></Field>
            <Field label="HTML body (no header or footer, they are added automatically)"><textarea {...tpl('html_content')} rows="11" className={`${AREA} font-mono !text-[12px]`} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Button label"><input {...tpl('cta_label')} /></Field>
              <Field label="Button link"><input {...tpl('cta_url')} /></Field>
            </div>
            <p className="break-words text-[12px] adm-t3">Variables: <code>{'{{first_name}} {{service_name}} {{vendor_name}} {{booking_date}} {{booking_time}} {{otp}} {{badge_name}} {{plan_name}} {{support_email}}'}</code></p>
            <div className="flex flex-wrap gap-2 border-t adm-border pt-4">
              <Btn size="sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Btn>
              <Btn variant="outline" size="sm" icon="eye" onClick={doPreview}>Live Preview</Btn>
              <input aria-label="Send a test to" className={`${FIELD} !w-auto min-w-[140px] flex-1`} placeholder="test@email" value={testTo} onChange={(e) => setTestTo(e.target.value)} />
              <Btn variant="outline" size="sm" icon="send" onClick={sendTest}>Send Test</Btn>
            </div>
          </Card>
          <Card>
            <h2 className={H2}>Live preview <span className="text-[12px] font-normal adm-t3">(sample data)</span></h2>
            {preview
              ? <iframe title="preview" srcDoc={preview} className="mt-4 h-[640px] w-full rounded-sm border adm-border" />
              : <div className="flex h-[640px] items-center justify-center text-[13px] adm-t3">Click “Live Preview” to render.</div>}
          </Card>
        </div>
      )}

      {/* ── Logs ── */}
      {tab === 'logs' && (
        <>
          <FilterBar>
            <SearchBox value={logFilter.email} onChange={(v) => setLogFilter((f) => ({ ...f, email: v }))} placeholder="Search by email" className="w-full sm:w-56" />
            <SearchBox value={logFilter.event} onChange={(v) => setLogFilter((f) => ({ ...f, event: v }))} placeholder="Event key" className="w-full sm:w-44" />
            <AdminFilters
              value={{ status: logFilter.status || undefined }}
              onChange={(next) => setLogFilter((f) => ({ ...f, status: next.status || '' }))}
              config={[{ key: 'status', label: 'Status', search: false, options: [{ value: 'sent', label: 'Sent' }, { value: 'queued', label: 'Queued' }, { value: 'failed', label: 'Failed' }] }]}
            />
            <Btn variant="outline" size="sm" icon="refresh" className="sm:ml-auto" onClick={loadLogs}>Refresh</Btn>
          </FilterBar>
          {failed.logs ? <LoadError onRetry={loadLogs}>Could not load the email logs.</LoadError>
            : !logs ? <TableSkeleton rows={8} cols={6} />
              : <Table columns={logCols} rows={logPaged.rows} rowKey={(l) => l.id} footer={<Pager {...logPaged.pager} noun="emails" />}
                  empty={<Empty>{logFilter.email || logFilter.event || logFilter.status ? 'No email matches these filters.' : 'No email logs.'}</Empty>} />}
          {logs?.length >= 100 && <p className="text-[12px] adm-t3">Showing the newest 100 emails.</p>}
        </>
      )}

      {/* ── Settings ── */}
      {tab === 'settings' && (failed.settings ? <LoadError onRetry={loadSettings}>Could not load the email settings.</LoadError>
        : !settings ? <FormSkeleton rows={4} /> : (
          <Card className="space-y-4">
            <h2 className={H2}>Email provider</h2>
            <div>
              <p className="mb-1 text-[12px] adm-t3">Provider</p>
              <div className="w-44"><MeetDropdown size="sm" ariaLabel="Provider" value={settings.provider} onChange={(v) => setSettings({ ...settings, provider: v })}
                options={[{ value: 'smtp', label: 'SMTP' }, { value: 'resend', label: 'Resend' }, { value: 'ses', label: 'Amazon SES' }]} /></div>
              <p className="mt-1 text-[12px] adm-t3">Swap providers without code changes. SMTP is the default.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="From name"><input {...cfg('from_name')} /></Field>
              <Field label="From email"><input {...cfg('from_email')} /></Field>
              <Field label="Support email"><input {...cfg('support_email')} /></Field>
              <Field label="Website URL"><input {...cfg('website_url')} /></Field>
              <Field label="Logo URL"><input {...cfg('logo_url')} /></Field>
              <Field label="Brand color"><input {...cfg('brand_color')} /></Field>
            </div>
            <div className="flex justify-end border-t adm-border pt-4"><Btn size="sm" onClick={saveSettings}>Save settings</Btn></div>
          </Card>
        ))}

      {/* ── Events ── */}
      {tab === 'events' && (failed.events ? <LoadError onRetry={loadEvents}>Could not load the system events.</LoadError>
        : !events ? <TableSkeleton rows={8} cols={3} />
          : <Table columns={eventCols} rows={evPaged.rows} rowKey={(ev) => ev.event_key} footer={<Pager {...evPaged.pager} noun="events" />} empty={<Empty>No system events.</Empty>} />)}
    </div>
  );
};

export default AdminCommunication;
