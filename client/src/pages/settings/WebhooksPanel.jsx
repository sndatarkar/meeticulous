// Settings → Integrations → Webhooks (Kept). A host pastes a link from Make, Pabbly,
// Zapier or a CRM and we post their bookings there. Shown only behind the
// `host_webhooks` flag (see IntegrationsPane). The signing secret lives in component
// state only: it is shown once and is gone after "Done" or a reload.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CircleAlert, CircleCheck, Copy, Webhook } from 'lucide-react';
import {
  createHostWebhook, deleteHostWebhook, getHostWebhooks, rotateHostWebhookSecret, testHostWebhook, updateHostWebhook,
} from '../../services/api';
import { Badge, Button, ConfirmSheet, FieldStyle, Input, Label, Skeleton, buttonClasses, cn } from '../../components/dashboard/ui';
import { useRegisterRefresh } from '../../components/dashboard/ui/refreshContext';
import { Panel } from '../../components/dashboard/ui/v2';
import { errorMessage } from '../../utils/toastError';
import { relTime } from '../../utils/relTime';
import { WEBHOOK_EVENTS, deliveryLabel, eventLabel, splitUrl, testResultText } from './webhooksModel';

const DELIVERY_TONE = { Delivered: 'success', Retrying: 'warning', Sending: 'neutral', Failed: 'danger' };
const RECENT = 5;

// Update the screen first, then move focus: the target may only exist after the update.
// `allowed` is worked out before the update. A tap moves focus always; a finished request only
// when focusIsFree, because the host may be typing in another form by then.
const thenFocus = (update, ref, allowed = true) => { flushSync(update); if (allowed) ref.current?.focus(); };
const focusIsFree = (area) => document.activeElement === document.body || !!area?.contains(document.activeElement);

/* Why something went wrong, next to where it happened. The colour comes with an icon and words. */
const Problem = ({ id, children }) => (
  <p id={id} role="alert" className="mb-0 mt-1.5 flex items-start gap-1.5 text-[13px] font-medium text-error-fg">
    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />{children}
  </p>
);

/* ── Add / edit ────────────────────────────────────────────────────────── */
function WebhookForm({ webhook, focusFirst, onSubmit, onCancel, children }) {
  const id = useId();
  const formRef = useRef(null);
  const urlRef = useRef(null);
  const eventsRef = useRef(null);
  const saveRef = useRef(null);
  const [url, setUrl] = useState(webhook?.url || '');
  const [events, setEvents] = useState(webhook?.events || WEBHOOK_EVENTS);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (focusFirst) urlRef.current?.focus(); }, [focusFirst]);

  const toggle = (type) => {
    setEvents((now) => WEBHOOK_EVENTS.filter((e) => (e === type ? !now.includes(e) : now.includes(e))));
    setErrors((e) => ({ ...e, events: null }));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const found = {
      url: url.trim() ? null : 'Paste the link from your tool first.',
      events: events.length ? null : 'Choose at least one.',
    };
    setErrors(found);
    if (found.url) { urlRef.current?.focus(); return; }
    if (found.events) { eventsRef.current?.focus(); return; }
    setSaving(true);
    try {
      await onSubmit({ url: url.trim(), events });
    } catch (err) {
      const message = errorMessage(err, 'We could not save this. Please try again.');
      const aboutUrl = err?.response?.status === 400;
      thenFocus(() => { setSaving(false); setErrors(aboutUrl ? { url: message } : { form: message }); },
        aboutUrl ? urlRef : saveRef, focusIsFree(formRef.current));
    }
  };

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4" aria-label={webhook ? 'Edit webhook' : 'Add a webhook'}>
      <div>
        <Label htmlFor={`${id}-url`}>Webhook URL</Label>
        <FieldStyle.Provider value="filled">
          <Input ref={urlRef} id={`${id}-url`} type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false} data-clarity-mask="true"
            placeholder="https://" className="!text-[16px]" value={url} invalid={!!errors.url} aria-invalid={!!errors.url}
            aria-describedby={cn(errors.url && `${id}-url-error`, `${id}-url-hint`)}
            onChange={(e) => { setUrl(e.target.value); setErrors((x) => ({ ...x, url: null })); }} />
        </FieldStyle.Provider>
        {errors.url && <Problem id={`${id}-url-error`}>{errors.url}</Problem>}
        <p id={`${id}-url-hint`} className="mb-0 mt-1.5 text-[13px] text-muted">Your tool gives you this link. Copy it there and paste it here.</p>
      </div>

      <fieldset className="m-0 min-w-0 border-0 p-0" aria-describedby={errors.events ? `${id}-events-error` : undefined}>
        <legend className="mb-0 p-0 text-sm font-medium text-neutral-700">Send a booking when it is</legend>
        <div className="flex flex-wrap gap-x-6">
          {WEBHOOK_EVENTS.map((type, i) => (
            <label key={type} className="mt-check relative min-h-[44px] !items-center">
              <input ref={i === 0 ? eventsRef : undefined} type="checkbox" checked={events.includes(type)} onChange={() => toggle(type)} />
              <span className="mt-check__box" aria-hidden="true" />
              <span>{eventLabel(type)}</span>
            </label>
          ))}
        </div>
        {errors.events && <Problem id={`${id}-events-error`}>{errors.events}</Problem>}
      </fieldset>

      <p className="mb-0 text-[13px] text-muted">We send your guest&apos;s name, email and phone to this address. Only use tools you trust.</p>

      <div>
        <div className="flex flex-wrap gap-2">
          <Button ref={saveRef} type="submit" size="lg" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          {onCancel && <Button size="lg" variant="ghost" disabled={saving} onClick={onCancel}>Cancel</Button>}
        </div>
        {errors.form && <Problem>{errors.form}</Problem>}
      </div>
      {children}
    </form>
  );
}

/* ── The signing secret, shown once ────────────────────────────────────── */
function SecretOnce({ value, mayFocus, onDone }) {
  const titleRef = useRef(null);
  useEffect(() => { if (mayFocus()) titleRef.current?.focus(); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); toast.success('Signing secret copied'); }
    catch { toast.error('Could not copy. Select the text and copy it.'); }
  };
  return (
    <div className="mt-4 rounded-md bg-cream p-4">
      <h4 ref={titleRef} tabIndex={-1} className="mb-0 font-sans text-[14px] font-semibold text-ink outline-none">Your signing secret</h4>
      <p className="mb-0 mt-1 text-[13px] text-muted">Only for tools that ask for a signing secret. Most do not.</p>
      <p data-ph-mask data-clarity-mask="true" className="mb-0 mt-3 select-all break-all text-[14px] font-medium text-ink">{value}</p>
      <p className="mb-0 mt-3 text-[13px] font-medium text-ink">Copy this now. We will not show it again.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="lg" variant="secondary" onClick={copy}><Copy className="h-4 w-4" strokeWidth={2} aria-hidden="true" />Copy</Button>
        <Button size="lg" variant="ghost" onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}

/* ── One saved webhook ─────────────────────────────────────────────────── */
function WebhookRow({ webhook, deleteOnly, secret, onSecret, onChange, onGone }) {
  const rowRef = useRef(null);
  const titleId = useId();
  const titleRef = useRef(null);
  const editRef = useRef(null);
  const deleteRef = useRef(null);
  const rotateRef = useRef(null);
  const ranFrom = useRef(null);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(null); // 'delete' | 'secret'
  const [busy, setBusy] = useState(null); // the action whose request is running
  const [note, setNote] = useState(null); // { ok, text }: how the last action went
  const { host, rest } = splitUrl(webhook.url);
  const paused = webhook.status === 'paused';

  // A button loses focus while disabled; give it back so a keyboard user keeps their place.
  useEffect(() => {
    if (!busy && document.activeElement === document.body) ranFrom.current?.focus();
  }, [busy]);

  // The confirm sheet sits outside the row, so the button that started the request counts too.
  const mayFocus = () => focusIsFree(rowRef.current) || document.activeElement === ranFrom.current;

  // Deleted in another tab. A toast, because the row (and its note) is about to go.
  const alreadyGone = (err) => {
    if (err?.response?.status !== 404) return false;
    toast.error('This webhook was already deleted.');
    onGone(mayFocus());
    return true;
  };

  const run = async (name, request, fallback) => {
    ranFrom.current = document.activeElement;
    setBusy(name);
    setNote(null);
    let ok = true;
    try { await request(); }
    catch (err) { ok = false; if (!alreadyGone(err)) setNote({ ok, text: errorMessage(err, fallback) }); }
    setBusy(null);
    return ok;
  };

  const sendTest = () => run('test', async () => {
    const { data } = await testHostWebhook(webhook.id);
    setNote({ ok: data.ok, text: testResultText(data) });
  }, 'We could not send the test. Please try again.');

  const resume = () => run('resume', async () => {
    const { data } = await updateHostWebhook(webhook.id, { status: 'active' });
    thenFocus(() => { onChange(data.webhook); setNote({ ok: true, text: 'Resumed. New bookings will be sent.' }); }, titleRef, mayFocus());
  }, 'We could not resume this. Please try again.');

  const save = async (fields) => {
    let data;
    try { ({ data } = await updateHostWebhook(webhook.id, fields)); }
    catch (err) { if (alreadyGone(err)) return; throw err; }
    thenFocus(() => { onChange(data.webhook); setNote(null); setEditing(false); }, editRef, mayFocus());
    toast.success('Webhook saved');
  };

  // Both confirm sheets: a success moves focus itself, a failure goes back to the button that asked.
  const closeSheet = (ok, ref) => (ok ? setAsking(null) : thenFocus(() => setAsking(null), ref, mayFocus()));

  const remove = async () => {
    const ok = await run('delete', async () => {
      try { await deleteHostWebhook(webhook.id); }
      catch (err) { if (err?.response?.status !== 404) throw err; } // already gone: same outcome
      onGone(mayFocus());
    }, 'We could not delete this. Please try again.');
    closeSheet(ok, deleteRef);
  };

  const newSecret = async () => {
    const ok = await run('secret', async () => {
      const { data } = await rotateHostWebhookSecret(webhook.id);
      onSecret(data.secret);
    }, 'We could not make a new secret. Please try again.');
    closeSheet(ok, rotateRef);
  };

  return (
    <li ref={rowRef} className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 ref={titleRef} id={titleId} tabIndex={-1} className="mb-0 truncate font-sans text-[14px] font-semibold text-ink outline-none lg:text-[15px]">
            <span>{host}</span><span data-ph-mask data-clarity-mask="true" className="font-normal text-faint">{rest}</span>
          </h3>
          <p className="mb-0 mt-0.5 text-[13px] text-muted">{webhook.events.map(eventLabel).join(', ')}</p>
        </div>
        {!deleteOnly && <Badge tone={paused ? 'warning' : 'success'} className="shrink-0">{paused ? 'Paused' : 'Active'}</Badge>}
      </div>

      {paused && !deleteOnly && (
        <p className="mb-0 mt-2 text-[13px] font-medium text-ink">Paused after 3 days of failed sends. Fix the address, then resume.</p>
      )}

      {editing ? (
        <div className="mt-4">
          <WebhookForm webhook={webhook} focusFirst onSubmit={save} onCancel={() => thenFocus(() => setEditing(false), editRef)}>
            <div className="border-0 border-t border-solid border-neutral-200 pt-4">
              <p className="mb-0 text-[13px] text-muted">
                A signing secret is only for tools that ask for one. If you make a new one, the old one stops working at once.
              </p>
              <Button ref={rotateRef} size="lg" variant="ghost" className="-ml-5 mt-1" disabled={!!busy} onClick={() => setAsking('secret')}>New signing secret</Button>
            </div>
          </WebhookForm>
        </div>
      ) : (
        <div role="group" aria-labelledby={titleId} className="-ml-3 mt-2 flex flex-wrap items-center gap-x-1 gap-y-2">
          {/* On a phone Resume gets its own line, so the other three stay together. */}
          {paused && !deleteOnly && (
            <span className="basis-full pl-3 sm:basis-auto sm:pr-1">
              <Button size="lg" disabled={!!busy} onClick={resume}>{busy === 'resume' ? 'Resuming…' : 'Resume'}</Button>
            </span>
          )}
          {!deleteOnly && <Button size="lg" variant="ghost" className="!px-3" disabled={!!busy} onClick={sendTest}>{busy === 'test' ? 'Sending…' : 'Send test'}</Button>}
          {!deleteOnly && <Button ref={editRef} size="lg" variant="ghost" className="!px-3" disabled={!!busy} onClick={() => { setNote(null); setEditing(true); }}>Edit</Button>}
          <Button ref={deleteRef} size="lg" variant="ghost" className="!px-3 !text-error-fg hover:!bg-error-bg" disabled={!!busy} onClick={() => setAsking('delete')}>Delete</Button>
        </div>
      )}

      {/* Always in the page, so a screen reader hears the result arrive. */}
      <div aria-live="polite">
        {note && (
          <p className={cn('mb-0 mt-2 flex items-start gap-1.5 text-[13px] font-medium', note.ok ? 'text-success-fg' : 'text-error-fg')}>
            {note.ok ? <CircleCheck className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" /> : <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />}
            <span>{note.text}</span>
          </p>
        )}
      </div>

      {secret && <SecretOnce value={secret} mayFocus={mayFocus} onDone={() => thenFocus(() => onSecret(null), titleRef)} />}

      <ConfirmSheet open={asking === 'delete'} danger title="Delete this webhook?" message={`We will stop sending your bookings to ${host}. You can add it again later.`}
        confirmLabel="Delete" busy={busy === 'delete'} onConfirm={remove} onClose={() => thenFocus(() => setAsking(null), deleteRef)} />
      <ConfirmSheet open={asking === 'secret'} title="Make a new signing secret?" message="The old one stops working at once. Your tool will need the new one."
        confirmLabel="Make a new one" busy={busy === 'secret'} onConfirm={newSecret} onClose={() => thenFocus(() => setAsking(null), rotateRef)} />
    </li>
  );
}

/* ── What we sent lately ───────────────────────────────────────────────── */
function Recent({ deliveries }) {
  const id = useId();
  const [all, setAll] = useState(false);
  if (!deliveries.length) return null;
  return (
    <div className="mt-6 border-0 border-t border-solid border-neutral-200 pt-4">
      <h3 id={id} className="mb-0 font-sans text-[14px] font-semibold text-ink lg:text-[15px]">Recent</h3>
      <ul aria-labelledby={id} className="mb-0 mt-1 list-none p-0">
        {(all ? deliveries : deliveries.slice(0, RECENT)).map((d) => {
          const label = deliveryLabel(d);
          return (
            // Phone: guest and status over event and time. From sm: one line of four columns.
            <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 py-2.5 text-[13px] sm:grid-cols-[6.5rem_minmax(0,1fr)_6rem_5rem]">
              <span data-ph-mask className="truncate text-[14px] font-medium text-ink sm:order-2">{d.guest_name || 'Guest'}</span>
              <span className="justify-self-end sm:order-3 sm:justify-self-start"><Badge tone={DELIVERY_TONE[label]}>{label}</Badge></span>
              <span className="text-muted sm:order-1">{eventLabel(d.event)}</span>
              <span className="justify-self-end text-muted sm:order-4">{relTime(d.created_at)}</span>
            </li>
          );
        })}
      </ul>
      {deliveries.length > RECENT && (
        <Button size="lg" variant="ghost" className="-ml-5" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show fewer' : 'Show all'}</Button>
      )}
    </div>
  );
}

/* ── The card ──────────────────────────────────────────────────────────── */
export default function WebhooksPanel() {
  const headRef = useRef(null);
  const addRef = useRef(null);
  const [data, setData] = useState(undefined); // undefined = loading, null = failed
  const [adding, setAdding] = useState(false);
  const [secrets, setSecrets] = useState({}); // webhook id → its new secret, until "Done"
  const changes = useRef(0); // how often the list changed here
  const shown = useRef(false); // a list is on screen

  const load = useCallback(() => {
    const before = changes.current;
    return getHostWebhooks()
      .then(({ data: d }) => {
        // Something was saved or deleted while this read was on its way: it may be out of date, so ask again.
        if (changes.current !== before) return load();
        shown.current = true;
        return setData(d);
      })
      .catch(() => {
        if (shown.current) toast.error('We could not refresh your webhooks.'); // keep the list
        else setData(null);
      });
  }, []);
  useEffect(() => { load(); }, [load]);
  useRegisterRefresh(load);

  const setHooks = (change) => { changes.current += 1; setData((d) => ({ ...d, webhooks: change(d.webhooks) })); };
  const replace = (next) => (list) => list.map((x) => (x.id === next.id ? next : x));
  const setSecret = (id, value) => setSecrets((all) => ({ ...all, [id]: value }));
  const create = async (fields) => {
    const { data: d } = await createHostWebhook(fields);
    // A refresh during the save may have brought it already.
    setHooks((list) => (list.some((x) => x.id === d.webhook.id) ? replace(d.webhook)(list) : [...list, d.webhook]));
    setSecret(d.webhook.id, d.secret);
    setAdding(false);
    toast.success('Webhook saved');
  };
  const drop = (id, mayFocus) => {
    thenFocus(() => { setHooks((list) => list.filter((x) => x.id !== id)); setSecret(id, null); }, headRef, mayFocus);
    load(); // its deliveries went with it, so Recent has to be read again
  };

  const { limit, webhooks = [], deliveries = [] } = data || {};
  const locked = limit === 0;
  const room = limit === -1 || webhooks.length < limit;

  const body = () => {
    if (data === undefined) {
      return (
        <div role="status" className="flex flex-col gap-3">
          <span className="sr-only">Loading your webhooks</span>
          <Skeleton className="h-4 w-24" /><Skeleton className="h-11 w-full" /><Skeleton className="h-4 w-2/3" />
        </div>
      );
    }
    if (data === null) {
      return (
        <div role="alert">
          <p className="mb-0 text-[14px] text-ink">We could not load your webhooks.</p>
          <Button size="lg" variant="secondary" className="mt-3" onClick={() => { setData(undefined); load(); }}>Try again</Button>
        </div>
      );
    }
    return (
      <>
        {locked && (
          <>
            {webhooks.length > 0 && <p className="mb-3 text-[13px] text-muted">Your saved webhooks are not sending. Upgrade to turn them back on, or delete them.</p>}
            <Link to="/dashboard/upgrade" className={buttonClasses({ size: 'lg' })}>Upgrade to Pro</Link>
          </>
        )}
        {webhooks.length > 0 && (
          <ul aria-label="Your webhooks" className={cn('mb-0 list-none divide-x-0 divide-y divide-solid divide-neutral-200 p-0', locked && 'mt-5')}>
            {webhooks.map((w) => (
              <WebhookRow key={w.id} webhook={w} deleteOnly={locked} secret={secrets[w.id]}
                onSecret={(value) => setSecret(w.id, value)}
                onChange={(next) => setHooks(replace(next))}
                onGone={(mayFocus) => drop(w.id, mayFocus)} />
            ))}
          </ul>
        )}
        {!locked && webhooks.length === 0 && <WebhookForm onSubmit={create} />}
        {!locked && webhooks.length > 0 && room && (
          <div className="mt-4 border-0 border-t border-solid border-neutral-200 pt-4">
            {adding
              ? <WebhookForm focusFirst onSubmit={create} onCancel={() => thenFocus(() => setAdding(false), addRef)} />
              : <Button ref={addRef} size="lg" variant="secondary" onClick={() => setAdding(true)}>Add another</Button>}
          </div>
        )}
        {!locked && <Recent deliveries={deliveries} />}
      </>
    );
  };

  return (
    <Panel>
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-sm bg-blush text-maroon"><Webhook className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          {/* The type sits on a span: index.css gives every h2 the maroon display face, and this
              title has to match Google Calendar's above. */}
          <h2 ref={headRef} tabIndex={-1} className="mb-0 text-[15px] leading-normal outline-none lg:text-[16px]"><span className="font-sans font-semibold tracking-normal text-ink">Webhooks</span></h2>
          <p className="mb-0 mt-0.5 text-[13px] text-muted lg:text-[14px]">Send bookings to Make, Pabbly, Zapier or your CRM</p>
        </div>
        <Badge tone="info" className="shrink-0">Pro</Badge>
      </div>
      <div className="mt-5 sm:pl-14">{body()}</div>
    </Panel>
  );
}
