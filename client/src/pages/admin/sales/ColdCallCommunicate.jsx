// The follow-up window: pick one message, send it by WhatsApp and/or email.
// Opens after a call is saved (pre-picked for the outcome) or from Communicate.
import { useEffect, useState } from 'react';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import toast from 'react-hot-toast';
import { Btn } from '../../../components/admin/ui';
import { crmColdCallSend, crmUpdateTemplate } from '../../../services/api';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import { MESSAGE_SETS, previewText, sendResultMessage, formatPhone, outcomeLabel } from './coldCallUtils';

const VALID_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const whenText = (iso) => (iso ? new Date(iso).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
const initials = (s) => String(s || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

const Tile = ({ d, tone }) => <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-sm ${tone}`}><Ic d={d} size={16} /></span>;

function Pill({ tone, children, onClick, open }) {
  const cls = { ok: 'adm-badge-ok', warn: 'adm-badge-warn', off: 'adm-chip adm-t3' }[tone];
  const dot = { ok: 'bg-[var(--adm-ok)]', warn: 'bg-[var(--adm-warn)]', off: 'bg-[var(--adm-text-3)]' }[tone];
  return (
    <button type="button" onClick={onClick} aria-expanded={open} title="Show the message"
      className={`!min-h-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold whitespace-nowrap ${cls}`}>
      <span className={`w-2 h-2 rounded-full ${dot}`} />{children}<Ic d={IC.chevD} size={12} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
  );
}

export default function ColdCallCommunicate({ lead, templates, initialCategory, callbackAt, savedOutcome, afterSave, onClose, onDone, onTemplatesChanged }) {
  const [category, setCategory] = useState(initialCategory);
  const [toEmail, setToEmail] = useState(lead.email || '');
  const [open, setOpen] = useState(null);           // which channel's message is expanded
  const [busy, setBusy] = useState(false);
  const emailTpl = templates.find((t) => t.channel === 'email' && t.category === category);
  const waTpl = templates.find((t) => t.channel === 'whatsapp' && t.category === category);
  const emailOk = VALID_EMAIL.test(toEmail.trim());
  const waOk = /\d{10}/.test(String(lead.whatsapp_phone || lead.phone || '').replace(/\D/g, ''));
  const waReady = !!(waTpl?.is_active && waOk);
  const emailReady = !!(emailTpl?.is_active && emailOk);
  const [sendWa, setSendWa] = useState(waReady);
  const [sendEmail, setSendEmail] = useState(emailReady);

  // A different message re-ticks whatever is ready for it.
  useEffect(() => { setSendWa(waReady); setSendEmail(emailReady); }, [category]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const business = lead.business_name || lead.name || '';
  const ctx = { business, callbackTime: whenText(callbackAt) };
  const count = (sendEmail && emailReady ? 1 : 0) + (sendWa && waReady ? 1 : 0);
  const options = MESSAGE_SETS.filter((m) => templates.some((t) => t.category === m.category));

  const approve = async () => {
    try { await crmUpdateTemplate(waTpl.id, { is_active: true }); toast.success('Marked approved'); onTemplatesChanged?.(); }
    catch (e) { toast.error(e.response?.data?.message || 'Could not update template'); }
  };

  const send = async () => {
    if (!count || busy) return;
    setBusy(true);
    try {
      const { data } = await crmColdCallSend(lead.id, {
        email: sendEmail && emailReady ? { category } : null,
        whatsapp: sendWa && waReady ? { category } : null,
        callbackAt: callbackAt || null,
        toEmail: sendEmail && toEmail.trim() !== (lead.email || '') ? toEmail.trim() : undefined,
      });
      for (const [ch, r] of Object.entries(data?.sends || {})) {
        const m = sendResultMessage(ch, r);
        if (m.kind === 'success') toast.success(m.text); else if (m.kind === 'info') toast(m.text); else toast.error(m.text);
      }
      onDone(afterSave);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Could not send');
    } finally { setBusy(false); }
  };

  const channelCard = ({ key, title, icon, ready, checked, setChecked, to, pill }) => (
    <div className={`rounded-md border p-4 flex flex-wrap items-center gap-3 ${checked && ready ? 'border-maroon/30' : 'adm-border'}`}>
      <input type="checkbox" aria-label={`Send ${title}`} className="h-4 !min-h-0 !w-4 !p-0 accent-maroon shrink-0" checked={checked && ready} disabled={!ready}
        onChange={(e) => setChecked(e.target.checked)} />
      {icon}
      <div className="min-w-[110px] flex-1">
        <div className="text-[15px] font-bold adm-t1">{title}</div>
        <div className="text-[13px] adm-t3 truncate">{to}</div>
      </div>
      {pill}
    </div>
  );

  // Tracked-link params ({ ref }) are the lead's own invite code / link, filled at send.
  const waBody = (waTpl?.variables || []).reduce((body, v, i) => (v.ref
    ? body.replace(new RegExp(`\\{\\{\\s*${i + 1}\\s*\\}\\}`, 'g'), v.ref === 'link' ? 'https://meeticulous.com/for/<their category>?i=CODE' : 'CODE')
    : body), String(waTpl?.body || ''));
  const preview = open === 'whatsapp' ? previewText(waBody, ctx)
    : open === 'email' && emailTpl ? `${previewText(emailTpl.subject, ctx)}\n\n${previewText(emailTpl.body, ctx)}` : '';

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/45 p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Send follow-up">
      <div className="adm-card rounded-md w-full max-w-[740px] p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="!mb-0 text-lg font-bold adm-t1">Send follow-up to this lead</h2>
            <p className="text-[13px] adm-t3">Pick a template, then send it by WhatsApp, email or both.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="!min-h-0 grid h-9 w-9 shrink-0 place-items-center rounded-sm adm-t2 adm-hoverable adm-focus"><Ic d={IC.x} size={16} /></button>
        </div>

        <div className="rounded-md adm-chip p-4 flex items-center gap-4">
          <span className="w-11 h-11 rounded-full bg-maroon/15 text-maroon font-bold text-[15px] flex items-center justify-center shrink-0">{initials(business)}</span>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-bold adm-t1 truncate">{business || 'This lead'}</div>
            <div className="text-[13px] adm-t3 truncate">{formatPhone(lead.phone)}{toEmail ? ` · ${toEmail}` : ''}</div>
          </div>
          {savedOutcome && <span className="shrink-0 rounded-sm border border-maroon/40 bg-maroon/10 text-maroon px-3 py-1.5 text-[13px] font-semibold">{outcomeLabel(savedOutcome)}</span>}
        </div>

        <label className="block">
          <span className="text-[13px] font-bold adm-t1">Template</span>
          <MeetDropdown className="mt-2" value={category} onChange={(v) => { setCategory(v); setOpen(null); }} ariaLabel="Template" options={options.map((m) => ({ value: m.category, label: m.label }))} />
        </label>

        <div>
          <div className="text-[13px] font-bold adm-t1 mb-2">Send via</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {channelCard({
              key: 'whatsapp', title: 'WhatsApp', icon: <Tile d={IC.msgSq} tone="adm-badge-ok" />, ready: waReady, checked: sendWa, setChecked: setSendWa,
              to: formatPhone(lead.whatsapp_phone || lead.phone),
              pill: !waTpl ? <Pill tone="off" open={false}>No template</Pill>
                : !waTpl.is_active ? <Pill tone="warn" open={open === 'whatsapp'} onClick={() => setOpen(open === 'whatsapp' ? null : 'whatsapp')}>Pending</Pill>
                  : <Pill tone={waOk ? 'ok' : 'off'} open={open === 'whatsapp'} onClick={() => setOpen(open === 'whatsapp' ? null : 'whatsapp')}>{waOk ? 'Ready' : 'No number'}</Pill>,
            })}
            {channelCard({
              key: 'email', title: 'Email', icon: <Tile d={IC.mail} tone="adm-badge-info" />, ready: emailReady, checked: sendEmail, setChecked: setSendEmail,
              to: lead.email ? toEmail : (
                <input className="fb-input text-[13px] !w-full !min-h-0 !py-1 mt-0.5" type="email" placeholder="Type their email" value={toEmail}
                  onChange={(e) => { setToEmail(e.target.value); if (VALID_EMAIL.test(e.target.value.trim())) setSendEmail(true); }} />
              ),
              pill: !emailTpl ? <Pill tone="off" open={false}>No template</Pill>
                : <Pill tone={emailOk ? 'ok' : 'off'} open={open === 'email'} onClick={() => setOpen(open === 'email' ? null : 'email')}>{emailOk ? 'Ready' : 'Add email'}</Pill>,
            })}
          </div>
          {waTpl && !waTpl.is_active && (
            <div className="text-[12px] adm-t3 mt-2">WhatsApp sends once Meta approves this template. Approved already? <button type="button" className="!min-h-0 font-semibold text-maroon" onClick={approve}>Mark approved</button></div>
          )}
          {preview && <div className={`mt-3 rounded-sm p-3 text-[13px] leading-relaxed whitespace-pre-wrap max-h-56 overflow-y-auto ${open === 'whatsapp' ? 'bg-[var(--adm-ok-bg)] adm-t1' : 'border adm-border adm-t2'}`}>{preview}</div>}
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-4 border-t adm-border">
          <Ic d={IC.zap} size={18} className="text-maroon" />
          <span className="text-[13px] adm-t3 flex-1 min-w-[200px]">Sends now (you just spoke, so quiet hours don't apply). Logged to the lead.</span>
          <Btn variant="outline" onClick={() => onDone(afterSave)}>{afterSave ? 'Skip' : 'Cancel'}</Btn>
          <Btn icon="send" disabled={!count || busy} onClick={send}>{busy ? 'Sending…' : 'Send follow-up'}</Btn>
        </div>
      </div>
    </div>
  );
}
