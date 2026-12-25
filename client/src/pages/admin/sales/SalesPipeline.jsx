import { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Ic from '../../../components/admin/Ic';
import { IC } from '../../../components/admin/icons';
import { ArrowRight, Phone, Mail, MessageCircle } from '../../../components/admin/MtIcons';
import { PageHeader, Badge, Btn, Tabs, Skeleton } from '../../../components/admin/ui';
import MeetDropdown from '../../../components/ui/MeetDropdown';
import { crmListLeads, crmSetStatus, crmListFollowUps, adminListStaff } from '../../../services/api';
import { BOARDS, STATUS_LABEL, needsReason, relTime, count } from './salesConstants';
import ReasonModal from './ReasonModal';
import toast from 'react-hot-toast';

const PER_COL = 50;
const FIRST = 10;                                  // cards shown before "Show more"
const NO_OWNER = 'none';
const initials = (n) => (n || '?').trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?';

// Where the card's Email / WhatsApp actions point — the team's shared inboxes,
// not a per-lead deep link (leads are worked from these two consoles).
const GMAIL_URL = 'https://mail.google.com/mail/u/1/#inbox';
const AISENSY_URL = 'https://www.app.aisensy.com/projects/6a1a56d8d44ba264bf5109a2/contacts';

// Stage colour, keyed by column so a shared handoff column keeps its colour on both boards.
const STAGE_COLOR = {
  new: 'var(--neutral-400)', contacted: 'var(--pink-400)', qualified: 'var(--marigold-400)', demo: 'var(--rose-500)', paid: 'var(--adm-ok)',
  activated: 'var(--pink-400)', won: 'var(--marigold-400)', customer: 'var(--rose-500)',
  retained: 'var(--marigold-400)', ambassador: 'var(--pink-400)', enterprised: 'var(--neutral-400)', champion: 'var(--adm-ok)',
  not_reachable: 'var(--neutral-400)', not_interested: 'var(--pink-400)', disqualified: 'var(--marigold-400)', lost: 'var(--rose-500)', churned: 'var(--adm-danger)',
};

const dayMonth = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const copyPhone = async (phone) => {
  if (!phone) return toast.error('No number on this lead');
  try { await navigator.clipboard.writeText(phone); toast.success(`Copied ${phone}`); }
  catch { toast.error('Copy failed'); }
};

// Compact action row on each lead card — Call (copies number) / Email / WhatsApp.
const ActionBtn = ({ icon: Icon, label, title, onClick }) => (
  <button type="button" title={title} onClick={onClick}
    className="flex flex-col items-center justify-center gap-0.5 py-1.5 !rounded-sm text-[12px] leading-4 font-medium adm-t2 adm-hoverable transition-colors">
    <Icon size={14} strokeWidth={2} aria-hidden="true" className="adm-t3" />
    {label}
  </button>
);

// The pipeline — four team-owned boards over one lead record. Switch boards with
// the tabs; drag a card between the active board's stages, or use its Move button
// (next stage), to move it. Guests are
// excluded (lead_type=host). A move that needsReason() opens the reason modal.
export default function SalesPipeline() {
  const nav = useNavigate();
  const [sp, setSp] = useSearchParams();
  const boardKey = BOARDS.some((b) => b.key === sp.get('board')) ? sp.get('board') : 'presale';
  const board = BOARDS.find((b) => b.key === boardKey);
  const isSequence = boardKey !== 'exit';        // Exit columns are outcomes, so there is no "next" one

  const [cols, setCols] = useState({});          // status -> { rows, total }
  const [followMap, setFollowMap] = useState({});
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [owner, setOwner] = useState('');
  const [source, setSource] = useState('');
  const [open, setOpen] = useState(() => new Set());       // columns showing every loaded card
  const [dragOver, setDragOver] = useState(null);
  const [reason, setReason] = useState(null);    // { id, from, to, name } | null
  const [reasonBusy, setReasonBusy] = useState(false);
  const [saving, setSaving] = useState(() => new Set());   // lead ids with a move in flight
  const lastNext = useRef(0);

  const staffById = useMemo(() => Object.fromEntries(staff.map((s) => [s.id, s])), [staff]);

  const load = () => {
    setLoading(true);
    Promise.all([
      // Each column may gather more than one status (e.g. Contacted also holds
      // Responded/replied) — fetch them all and merge into the column's bucket.
      Promise.all(board.columns.map(async (c) => {
        const parts = await Promise.all(c.statuses.map((s) =>
          crmListLeads({ status: s, leadType: 'host', pageSize: PER_COL })
            .then(({ data }) => data).catch(() => ({ rows: [], total: 0, failed: true }))));
        return [c.key, { rows: parts.flatMap((p) => p.rows || []), total: parts.reduce((a, p) => a + (p.total || 0), 0), failed: parts.some((p) => p.failed) }];
      })),
      crmListFollowUps({}).then(({ data }) => data).catch(() => []),
    ]).then(([pairs, fu]) => {
      setCols(Object.fromEntries(pairs));
      setFailed(pairs.some(([, c]) => c.failed));
      const m = {}; (Array.isArray(fu) ? fu : []).forEach((f) => { if (!m[f.lead_id] || f.due_at < m[f.lead_id]) m[f.lead_id] = f.due_at; });
      setFollowMap(m);
    }).finally(() => setLoading(false));
  };
  // Reload whenever the active board changes.
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [boardKey]);
  // Staff list once, for owner display + assignment.
  useEffect(() => {
    adminListStaff().then(({ data }) => setStaff((Array.isArray(data) ? data : data?.staff || []).filter((s) => s.is_active !== false)))
      .catch(() => setStaff([]));
  }, []);

  // Optimistically move a card between columns, then persist. Returns a revert fn.
  const applyMove = (id, from, to) => {
    const lead = (cols[from]?.rows || []).find((r) => r.id === id);
    if (!lead) return null;
    setCols((c) => ({
      ...c,
      [from]: { ...c[from], rows: c[from].rows.filter((r) => r.id !== id), total: Math.max(0, (c[from].total || 1) - 1) },
      [to]: { ...c[to], rows: [{ ...lead, status: to }, ...(c[to]?.rows || [])], total: (c[to]?.total || 0) + 1 },
    }));
    return lead;
  };

  const commitMove = async (id, to, lead, moveReason) => {
    setSaving((s) => new Set(s).add(id));
    try { await crmSetStatus(id, to, moveReason); toast.success(`${lead.name || 'Lead'} → ${STATUS_LABEL[to]}`); }
    catch (e) { toast.error(e?.response?.data?.message || 'Move failed'); load(); }
    finally { setSaving((s) => { const n = new Set(s); n.delete(id); return n; }); }
  };

  // The one path for a move, by drop or by button.
  // from = the lead's real status; fromCol = the column it sat in.
  const moveLead = ({ id, from, fromCol }, toKey) => {
    if (fromCol === toKey || reason || saving.has(id)) return;
    const lead = applyMove(id, fromCol, toKey);
    if (!lead) return;
    if (needsReason(from, toKey)) {
      setReason({ id, from, to: toKey, name: lead.name, _lead: lead });   // hold for the modal
    } else {
      commitMove(id, toKey, lead);
    }
  };

  const onDrop = (toKey) => {
    setDragOver(null);
    const raw = window.__crmDrag; window.__crmDrag = null;
    if (raw) moveLead(raw, toKey);
  };

  const onNext = (e, r, fromCol, toKey) => {
    // The next card slides under the pointer, so a double click would move that lead too.
    if (Date.now() - lastNext.current < 500) return;
    lastNext.current = Date.now();
    moveLead({ id: r.id, from: r.status, fromCol }, toKey);
    // Keyboard press (detail 0): the button left with the card, so take focus along.
    if (e.detail === 0 && !needsReason(r.status, toKey)) requestAnimationFrame(() => document.getElementById(`lead-${r.id}`)?.focus());
  };

  const confirmReason = async (text) => {
    if (!reason) return;
    setReasonBusy(true);
    await commitMove(reason.id, reason.to, reason._lead, text);
    setReasonBusy(false);
    setReason(null);
  };
  const cancelReason = () => { if (reasonBusy) return; setReason(null); load(); };   // revert the optimistic move

  // Owner and source come from the cards already on this board, so every choice finds something.
  const loaded = board.columns.flatMap((c) => cols[c.key]?.rows || []);
  const total = board.columns.reduce((a, c) => a + (cols[c.key]?.total || 0), 0);
  const uniq = (list) => [...new Set(list)].filter(Boolean).sort();
  const ownerOptions = [
    ...uniq(loaded.map((r) => r.owner_admin_id)).map((id) => ({ value: id, label: staffById[id]?.name || 'Former team member' })),
    { value: NO_OWNER, label: 'No owner' },
  ];
  const sourceOptions = uniq(loaded.map((r) => r.source)).map((v) => ({ value: v, label: v }));
  const filtered = !!(owner || source);
  const matches = (r) => (!owner || (owner === NO_OWNER ? !r.owner_admin_id : r.owner_admin_id === owner)) && (!source || r.source === source);
  const clear = () => { setOwner(''); setSource(''); };

  return (
    <div className="space-y-5">
      <PageHeader title="Pipeline" subtitle={`${board.label} · owned by ${board.owner}. Drag a lead to another stage${isSequence ? ', or use its Move button' : ''}. Moving back, to an exit or to a first paid stage asks for a reason.`}
        actions={<Btn size="sm" icon="plus" onClick={() => nav('/admin/sales/leads?new=1')}>Add lead</Btn>} />

      {failed && (
        <div role="alert" className="adm-badge-danger flex flex-wrap items-center justify-between gap-3 rounded-sm px-4 py-3 text-[13px]">
          <span>Some stages did not load. Those columns show a dash.</span>
          <Btn size="sm" variant="outline" icon="refresh" onClick={load}>Try again</Btn>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Tabs label="Board" value={boardKey} onChange={(k) => { clear(); setOpen(new Set()); setSp({ board: k }, { replace: true }); }} options={BOARDS.map((b) => [b.key, b.label])} />
        {!loading && <p className="text-[13px] adm-t2"><strong className="font-semibold adm-t1 tabular-nums">{failed ? '—' : count(total)}</strong> leads on this board</p>}
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
          <MeetDropdown size="sm" className="min-w-[140px]" value={owner} onChange={setOwner} placeholder="Any owner" ariaLabel="Owner" options={ownerOptions} />
          <MeetDropdown size="sm" className="min-w-[140px]" value={source} onChange={setSource} placeholder="Any source" ariaLabel="Source" options={sourceOptions} />
          {filtered && <Btn variant="outline" size="sm" onClick={clear}>Clear</Btn>}
        </div>
      </div>
      {filtered && loaded.length < total && <p className="text-[12px] adm-t3">Filters look at the {count(loaded.length)} leads loaded here, out of {count(total)}. Use the Leads page to search them all.</p>}

      <p className="text-[12px] adm-t3 md:hidden">
        {isSequence ? 'On a phone, use the Move button on a card, or open the lead to pick any stage.' : 'On a phone, open a lead to change its stage.'}
      </p>

      {loading ? (
        <div role="status" aria-busy="true" className="flex gap-3 overflow-hidden pb-4">
          <span className="sr-only">Loading the board…</span>
          {board.columns.map((c) => (
            <div key={c.key} className="min-w-[200px] flex-1 space-y-2 rounded-md border adm-border p-2">
              <Skeleton className="h-6 w-24" /><Skeleton className="h-32 w-full !rounded-sm" /><Skeleton className="h-32 w-full !rounded-sm" />
            </div>
          ))}
        </div>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-4 [scrollbar-color:var(--adm-border)_transparent]">
          {/* Columns stretch (flex-1) to fill the width so 4–5 boards fit a wide
              screen with no horizontal scroll; the min-width only bites (and
              re-enables scroll) on narrow viewports. */}
          {board.columns.map((c, i) => {
            const col = cols[c.key] || { rows: [], total: 0 };
            const fit = filtered ? col.rows.filter(matches) : col.rows;
            const cards = open.has(c.key) ? fit : fit.slice(0, FIRST);
            const next = isSequence ? board.columns[i + 1] : null;
            const color = STAGE_COLOR[c.key];
            return (
              <div key={c.key} data-stage={c.key}
                className={`flex-1 min-w-[200px] self-start rounded-md border overflow-hidden transition-colors ${dragOver === c.key ? 'border-[var(--adm-accent)] bg-[var(--adm-hover)]' : 'adm-border bg-[var(--adm-hover)]'}`}
                onDragOver={(e) => { e.preventDefault(); setDragOver(c.key); }}
                onDragLeave={() => setDragOver((d) => (d === c.key ? null : d))}
                onDrop={() => onDrop(c.key)}>
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-t-4"
                  style={{ borderTopColor: color }}>
                  <h2 className="!mb-0 flex min-w-0 items-center gap-2 truncate text-[13px] leading-5 font-bold adm-t1">
                    <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />
                    {c.label}{c.handoff && <span title="Shared handoff column" className="ml-1.5 inline-block align-[-2px] adm-t3"><Ic d={IC.external} size={12} /></span>}
                  </h2>
                  <span className="text-[12px] font-semibold adm-t1 tabular-nums">{col.failed ? '—' : count(filtered ? fit.length : col.total)}</span>
                </div>
                <div className="space-y-2 p-2 min-h-[56px]">
                  {fit.length === 0 && <p className="text-[12px] adm-t3 px-1 py-2">{col.failed ? 'Could not load' : filtered ? 'No leads match' : 'No leads'}</p>}
                  {cards.map((r) => {
                    const due = followMap[r.id]; const overdue = due && new Date(due) < new Date();
                    const own = r.owner_admin_id ? staffById[r.owner_admin_id] : null;
                    const locked = !!reason || saving.has(r.id);
                    return (
                      <div key={r.id} className="adm-card rounded-sm overflow-hidden cursor-grab active:cursor-grabbing adm-row"
                        draggable={!locked}
                        onDragStart={() => { window.__crmDrag = { id: r.id, from: r.status, fromCol: c.key }; }}
                        onClick={() => nav(`/admin/sales/leads/${r.id}`)}>
                        <div className="p-3 space-y-1.5">
                          {/* A real link, so Enter opens the lead; draggable off so the card is what drags. */}
                          <div className="flex items-center gap-2.5">
                          <span aria-hidden="true" className="adm-badge-info grid h-8 w-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold">{initials(r.name)}</span>
                          <div className="min-w-0 flex-1">
                          <Link id={`lead-${r.id}`} to={`/admin/sales/leads/${r.id}`} draggable={false} onClick={(e) => e.stopPropagation()}
                            className="block truncate rounded-sm text-[14px] leading-5 font-semibold adm-t1 focus-visible:!outline-offset-0">
                            {r.name || 'Unnamed'}
                          </Link>
                          <p className="truncate text-[12px] leading-4 adm-t3">{r.source || 'No source'}</p>
                          </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[12px] leading-4 adm-t3">
                            <span className="truncate">Active {relTime(r.last_activity_at || r.created_at)}</span>
                            {own && <span title={`Owner: ${own.name}`} className="shrink-0 truncate max-w-[84px] adm-t2 font-medium">{(own.name || '').split(' ')[0]}</span>}
                          </div>
                          {/* Status only when the card sits outside its own stage */}
                          {(r.status !== c.key || due) && (
                            <div className="flex flex-wrap gap-1">
                              {r.status !== c.key && <Badge>{STATUS_LABEL[r.status]}</Badge>}
                              {due && <Badge tone={overdue ? 'danger' : 'neutral'}>{overdue ? `Overdue since ${dayMonth(due)}` : `Follow-up ${dayMonth(due)}`}</Badge>}
                            </div>
                          )}
                        </div>
                        <div onClick={(e) => e.stopPropagation()}>
                          {next && (
                            <div className="px-2 pb-2">
                              <button type="button" disabled={locked} aria-label={`Move to ${next.label}: ${r.name || 'Unnamed'}`}
                                onClick={(e) => onNext(e, r, c.key, next.key)}
                                className="w-full flex items-center justify-between gap-1 px-2 !rounded-sm text-[12px] font-semibold text-[var(--adm-accent)] bg-[var(--adm-info-bg)] hover:bg-[var(--adm-hover)] disabled:opacity-50 transition-colors">
                                <span className="truncate">Move to {next.label}</span>
                                <ArrowRight size={14} strokeWidth={2} aria-hidden="true" className="shrink-0" />
                              </button>
                            </div>
                          )}
                          <div className="grid grid-cols-[1fr_1fr_1.35fr] border-t adm-border">
                            <ActionBtn icon={Phone} label="Call" title="Copy number" onClick={() => copyPhone(r.phone)} />
                            <ActionBtn icon={Mail} label="Email" title="Open Gmail" onClick={() => window.open(GMAIL_URL, '_blank', 'noopener,noreferrer')} />
                            <ActionBtn icon={MessageCircle} label="WhatsApp" title="Open AiSensy" onClick={() => window.open(AISENSY_URL, '_blank', 'noopener,noreferrer')} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {fit.length > cards.length && (
                    <button type="button" onClick={() => setOpen((o) => new Set(o).add(c.key))}
                      className="w-full !rounded-sm border adm-border px-2 py-1.5 text-[12px] font-semibold text-[var(--adm-accent)] transition-colors adm-hoverable adm-focus sm:!min-h-0">
                      Show {fit.length - cards.length} more
                    </button>
                  )}
                  {!filtered && cards.length === fit.length && col.total > fit.length && fit.length > 0 && (
                    <p className="px-1 py-1 text-[12px] adm-t3">First {fit.length} of {count(col.total)}. <Link to="/admin/sales/leads" className="font-semibold text-maroon hover:underline">See all in Leads</Link></p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ReasonModal open={reason} onConfirm={confirmReason} onCancel={cancelReason} busy={reasonBusy} />
    </div>
  );
}
