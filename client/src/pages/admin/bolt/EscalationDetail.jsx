// Bolt-escalation detail — transcript, replies, email/note reply, wa.me link,
// close/reopen. Extracted so BOTH the Escalations page AND the unified Support
// inbox render the same thing (no duplication). Fetches itself by id.
import { useEffect, useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import { adminGetEscalation, adminReplyEscalation, adminUpdateEscalation } from '../../../services/api';
import { Badge, Btn, Card, Skeleton } from '../../../components/admin/ui';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { REASON_GROUPS } from '../../../utils/supportReasons';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import { LoadError, FIELD, H2 } from '../pageBits';

const STATUS_TONE = { open: 'warn', replied: 'ok', closed: 'neutral' };
const fmtDateTime = (s) => (s ? new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export default function EscalationDetail({ id, onBack, onChanged }) {
  const [sel, setSel] = useState(null);
  const [reply, setReply] = useState({ channel: 'email', body: '', busy: false });
  const [closeOpen, setCloseOpen] = useState(false);
  const [reasonCode, setReasonCode] = useState('');
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try { const { data } = await adminGetEscalation(id); setSel(data); }
    catch { toast.error('Could not open escalation'); setFailed(true); }
  }, [id]);
  useEffect(() => { setReply({ channel: 'email', body: '', busy: false }); load(); }, [load]);

  const sendReply = async () => {
    const body = reply.body.trim();
    if (!body || reply.busy) return;
    setReply((r) => ({ ...r, busy: true }));
    try {
      await adminReplyEscalation(id, { channel: reply.channel, body });
      toast.success(reply.channel === 'email' ? 'Email sent' : reply.channel === 'whatsapp' ? 'WhatsApp reply logged' : 'Note saved');
      setReply({ channel: reply.channel, body: '', busy: false });
      await load();
      onChanged?.();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Reply failed');
      setReply((r) => ({ ...r, busy: false }));
    }
  };

  const setEscalationStatus = async (status, reason) => {
    try {
      await adminUpdateEscalation(id, reason ? { status, reason_code: reason } : { status });
      toast.success(`Marked ${status}`);
      setSel((s) => ({ ...s, escalation: { ...s.escalation, status } }));
      setCloseOpen(false); setReasonCode('');
      onChanged?.();
    } catch { toast.error('Update failed'); }
  };

  const back = (
    <button type="button" onClick={onBack} className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-maroon adm-focus">
      <Ic d={IC.arrowL} size={14} /> Back to inbox
    </button>
  );
  if (!sel) {
    return (
      <div>
        {back}
        {failed ? <LoadError onRetry={load}>Could not open this conversation.</LoadError> : (
          <div role="status" aria-busy="true" className="grid gap-4 xl:grid-cols-12">
            <span className="sr-only">Loading…</span>
            <div className="space-y-4 xl:col-span-7"><Skeleton className="h-72 !rounded-md" /><Skeleton className="h-44 !rounded-md" /></div>
            <Skeleton className="h-64 !rounded-md xl:col-span-5" />
          </div>
        )}
      </div>
    );
  }
  const e = sel.escalation;
  const wa = e.phone ? `https://wa.me/${String(e.phone).replace(/[^\d]/g, '')}` : null;
  const facts = [
    ['Who', e.logged_in ? `${e.name || '—'} · ${e.is_host ? 'Host' : 'Guest'}` : 'Anonymous'],
    ['Channel', e.contact_channel || '—'], ['Email', e.email || '—'], ['Phone', e.phone || '—'],
    ['Reason', e.reason || '—'], ['Rating', e.rating ? `${e.rating}/5` : '—'], ['Page', e.page_url || '—'],
  ];
  // A channel with no contact detail cannot be used.
  const channels = [['email', 'Email reply', !e.email], ['whatsapp', 'Log WhatsApp', !e.phone], ['note', 'Internal note', false]];

  return (
    <div>
      {back}
      <div className="grid items-start gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-7">
          <Card>
            <h2 className={H2}>Transcript</h2>
            <div className="mt-3 space-y-2">
              {sel.transcript.length === 0 ? <p className="text-[13px] adm-t3">No transcript stored.</p>
                : sel.transcript.map((m, i) => (
                  <div key={i} className={`rounded-sm px-3 py-2 text-[13px] leading-relaxed ${m.role === 'user' ? 'bg-[var(--adm-hover)]' : 'border adm-border'}`}>
                    <p className="text-[12px] font-semibold adm-t3">{m.role === 'user' ? 'Visitor' : 'Tithi'}</p>
                    <p className="whitespace-pre-wrap break-words adm-t1">{m.content}</p>
                  </div>
                ))}
            </div>
          </Card>

          {sel.replies.length > 0 && (
            <Card>
              <h2 className={H2}>Replies</h2>
              <div className="mt-3 space-y-2">
                {sel.replies.map((r) => (
                  <div key={r.id} className="rounded-sm border adm-border px-3 py-2 text-[13px]">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-[12px] adm-t3">
                      <Badge tone={r.channel === 'note' ? 'neutral' : 'ok'}>{r.channel}{r.delivered ? ' · sent' : ''}</Badge>
                      <span>{r.sent_by || '—'}</span><span>·</span><span>{fmtDateTime(r.created_at)}</span>
                    </div>
                    <p className="whitespace-pre-wrap adm-t1">{r.body}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card>
            <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="How to reply">
              {channels.map(([ch, label, off]) => (
                <Btn key={ch} size="sm" variant={reply.channel === ch ? 'primary' : 'outline'} aria-pressed={reply.channel === ch} disabled={off}
                  onClick={() => setReply((r) => ({ ...r, channel: ch }))}>{label}</Btn>
              ))}
            </div>
            <textarea value={reply.body} onChange={(ev) => setReply((r) => ({ ...r, body: ev.target.value }))} rows={4} aria-label="Reply"
              placeholder={reply.channel === 'email' ? `Reply to ${e.email || 'the visitor'}…` : reply.channel === 'whatsapp' ? 'Paste what you sent on WhatsApp (logs it to the thread)…' : 'Log an internal note (not sent to the visitor)…'}
              className={`${FIELD} !h-auto py-2`} />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="min-w-0 flex-1 text-[12px] adm-t3">
                {reply.channel === 'email' && !e.email && 'No verified email — use WhatsApp or a note.'}
                {reply.channel === 'whatsapp' && 'Send the message with the "Reply on WhatsApp" button first, then log it here for the record.'}
              </p>
              <Btn size="sm" onClick={sendReply} disabled={reply.busy || !reply.body.trim()}>
                {reply.busy ? 'Saving…' : reply.channel === 'email' ? 'Send email' : reply.channel === 'whatsapp' ? 'Log WhatsApp reply' : 'Save note'}
              </Btn>
            </div>
          </Card>
        </div>

        <Card className="min-w-0 xl:col-span-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold adm-t1">{e.reference}</span>
            <Badge tone={STATUS_TONE[e.status] || 'neutral'}><span className="capitalize">{e.status}</span></Badge>
            <Badge tone="neutral">Tithi</Badge>
            {e.contact_verified && <Badge tone="ok">Verified</Badge>}
            <span className="ml-auto text-[12px] adm-t3">{fmtDateTime(e.created_at)}</span>
          </div>
          <h2 className={H2}>{e.summary || '—'}</h2>
          <dl className="mt-3">
            {facts.map(([k, v]) => (
              <div key={k} className="flex items-start justify-between gap-4 border-b adm-border py-2 text-[13px]">
                <dt className="flex-shrink-0 adm-t3">{k}</dt><dd className="min-w-0 break-words text-right font-medium adm-t1">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className="adm-card adm-hoverable adm-focus inline-flex items-center gap-2 rounded-sm px-3 py-1.5 text-[13px] font-semibold adm-t1">
                <Ic d={IC.external} size={13} /> Reply on WhatsApp
              </a>
            )}
            {e.status !== 'closed' && <Btn size="sm" variant="outline" icon="check" onClick={() => setCloseOpen((v) => !v)}>Mark closed</Btn>}
            {e.status === 'closed' && <Btn size="sm" variant="outline" icon="refresh" onClick={() => setEscalationStatus('open')}>Reopen</Btn>}
          </div>
          {closeOpen && e.status !== 'closed' && (
            <div className="mt-3 space-y-3 rounded-sm bg-[var(--adm-hover)] p-3">
              <p className="text-[13px] font-medium adm-t2">Why did they need us?</p>
              <MeetDropdown ariaLabel="Reason" size="sm" value={reasonCode} onChange={setReasonCode} placeholder="Reason (optional)…"
                options={REASON_GROUPS.flatMap((g) => g.items.map((r) => ({ value: r.code, label: r.label, sublabel: g.category })))} />
              <div className="flex gap-2">
                <Btn size="sm" onClick={() => setEscalationStatus('closed', reasonCode)}>Close</Btn>
                <Btn size="sm" variant="ghost" onClick={() => { setCloseOpen(false); setReasonCode(''); }}>Cancel</Btn>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
