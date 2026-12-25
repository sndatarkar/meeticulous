import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import Ic from '../../components/admin/Ic';
import { IC } from '../../components/admin/icons';
import { PageHeader, Card, Btn, Badge, Table, TableSkeleton, Pager, usePaged, openDetail } from '../../components/admin/ui';
import {
  adminGetBlockedIps, adminCreateBlockedIp, adminDeleteBlockedIp,
  adminGetAllowlist, adminCreateAllowlistIp, adminDeleteAllowlistIp,
} from '../../services/api';
import { confirmDialog } from '../../components/admin/ui/ConfirmDialog';
import { Empty, FIELD, H2, LoadError } from './pageBits';

const fmtDate = (s) => {
  if (!s) return '—';
  try { return new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); }
  catch { return '—'; }
};

// Humanise how long until a ban expires (or "Permanent" when no expiry).
const timeLeft = (expires_at) => {
  if (!expires_at) return 'Permanent';
  const ms = new Date(expires_at).getTime() - Date.now();
  if (ms <= 0) return 'Expired';
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  if (h >= 24) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  if (h >= 1) return `${h}h ${m}m left`;
  return `${m}m left`;
};

const SOURCE_BADGE = {
  manual:        { label: 'Manual',     tone: 'neutral' },
  auto:          { label: 'Auto',       tone: 'warn' },
  auto_attack:   { label: 'Attack',     tone: 'danger' },
  admin_lockout: { label: 'Admin lock', tone: 'info' },
};

// One list of IP rules: heading, add row, table.
const RuleCard = ({ icon, tone, title, text, form, table }) => (
  <Card>
    <div className="mb-4 flex items-start gap-3">
      <span className={`adm-badge-${tone} flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-sm`}><Ic d={IC[icon]} size={16} /></span>
      <div><h2 className={H2}>{title}</h2><p className="text-[13px] leading-5 adm-t3">{text}</p></div>
    </div>
    <div className="mb-4 flex flex-wrap items-center gap-3">{form}</div>
    {table}
  </Card>
);

const AdminBlockedIps = () => {
  const [blocked, setBlocked] = useState([]);
  const [allowlist, setAllowlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [ip, setIp] = useState('');
  const [reason, setReason] = useState('');
  const [permanent, setPermanent] = useState(false);
  const [blocking, setBlocking] = useState(false);

  const [allowIp, setAllowIp] = useState('');
  const [allowNote, setAllowNote] = useState('');
  const [allowing, setAllowing] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setFailed(false);
    Promise.all([adminGetBlockedIps(), adminGetAllowlist()])
      .then(([b, a]) => {
        setBlocked(b.data?.blocked || []);
        setAllowlist(a.data?.allowlist || []);
      })
      .catch(() => { setFailed(true); toast.error('Failed to load IP rules'); })
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const block = async () => {
    const v = ip.trim();
    if (!v) return toast.error('Enter an IP address');
    setBlocking(true);
    try {
      await adminCreateBlockedIp({ ip: v, reason: reason.trim() || undefined, permanent });
      setIp(''); setReason(''); setPermanent(false);
      toast.success('IP blocked');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not block that IP');
    } finally { setBlocking(false); }
  };

  const unblock = async (row) => {
    if (!await confirmDialog(`Unblock ${row.ip}?`)) return;
    try {
      await adminDeleteBlockedIp(row.ip);
      toast.success('IP unblocked');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not unblock');
    }
  };

  const allow = async () => {
    const v = allowIp.trim();
    if (!v) return toast.error('Enter an IP address');
    setAllowing(true);
    try {
      await adminCreateAllowlistIp({ ip: v, note: allowNote.trim() || undefined });
      setAllowIp(''); setAllowNote('');
      toast.success('IP allowlisted');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not allowlist that IP');
    } finally { setAllowing(false); }
  };

  const unallow = async (row) => {
    if (!await confirmDialog(`Remove ${row.ip} from the allowlist?`)) return;
    try {
      await adminDeleteAllowlistIp(row.ip);
      toast.success('Removed from allowlist');
      load();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not remove');
    }
  };

  const blockedPage = usePaged(blocked);
  const allowPage = usePaged(allowlist);
  const added = (row) => `${fmtDate(row.created_at)}${row.created_by ? ` · ${row.created_by}` : ''}`;
  const sourceBadge = (row) => SOURCE_BADGE[row.source] || SOURCE_BADGE.manual;
  const rowButton = (label, run) => (row) => (
    <Btn variant="outline" size="sm" aria-label={`${label} ${row.ip}`} onClick={(e) => { e.stopPropagation(); run(row); }}>{label}</Btn>
  );
  const ipColumn = { key: 'ip', label: 'IP Address', render: (row) => <span className="font-mono font-semibold adm-t1">{row.ip}</span> };
  const addedColumn = { key: 'created_at', label: 'Added', className: 'whitespace-nowrap', render: added };

  const openBlocked = (row) => openDetail({
    title: row.ip, subtitle: 'Blocked IP', icon: 'ban', badge: sourceBadge(row).label, badgeTone: sourceBadge(row).tone,
    description: row.reason || 'No reason was recorded.',
    fields: [{ label: 'Expires', value: timeLeft(row.expires_at) }, { label: 'Added', value: added(row) }],
    actions: [{ label: 'Unblock', onClick: () => unblock(row) }],
  });
  const openAllowed = (row) => openDetail({
    title: row.ip, subtitle: 'Allowlisted IP', icon: 'shieldOk', badge: 'Never blocked', badgeTone: 'ok',
    description: row.note || 'No note was recorded.', fields: [{ label: 'Added', value: added(row) }],
    actions: [{ label: 'Remove', onClick: () => unallow(row) }],
  });

  const table = (cols, props) => (loading ? <TableSkeleton rows={3} cols={cols} /> : failed ? null : <Table rowKey={(row) => row.ip} {...props} />);

  return (
    <div className="space-y-5">
      <PageHeader title="Blocked IPs" subtitle="Who the platform turns away, and who it never does." />
      {failed && <LoadError onRetry={load}>Could not load the IP rules.</LoadError>}

      <RuleCard icon="ban" tone="danger" title="Blocked"
        text="IPs are auto-banned for repeated rate-limit violations, attack patterns, and admin-login brute-force. Add or remove bans manually below. Allowlisted IPs can never be auto-banned — add your office IP and monitors there first."
        form={<>
          <input className={`${FIELD} min-w-[160px] flex-1`} aria-label="IP address to block" placeholder="IP address (e.g. 203.0.113.5)"
            value={ip} onChange={(e) => setIp(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && block()} />
          <input className={`${FIELD} min-w-[180px] flex-1`} aria-label="Reason" placeholder="Reason (optional)"
            value={reason} onChange={(e) => setReason(e.target.value)} />
          <label className="flex select-none items-center gap-2 text-[13px] adm-t2">
            <input type="checkbox" className="h-4 !min-h-0 !w-4" checked={permanent} onChange={(e) => setPermanent(e.target.checked)} />
            Permanent
          </label>
          <Btn variant="danger" size="sm" icon="ban" onClick={block} disabled={blocking} className="shrink-0">Block</Btn>
        </>}
        table={table(6, {
          rows: blockedPage.rows, onRowClick: openBlocked, footer: <Pager {...blockedPage.pager} noun="blocked IPs" />,
          empty: <Empty>No IPs are currently blocked.</Empty>,
          columns: [
            ipColumn,
            { key: 'source', label: 'Source', render: (row) => <Badge tone={sourceBadge(row).tone}>{sourceBadge(row).label}</Badge> },
            { key: 'reason', label: 'Reason', render: (row) => <span className="block max-w-[320px] truncate" title={row.reason || ''}>{row.reason || '—'}</span> },
            { key: 'expires_at', label: 'Expires', className: 'whitespace-nowrap', render: (row) => timeLeft(row.expires_at) },
            addedColumn,
            { key: 'actions', label: 'Actions', className: 'text-right', render: rowButton('Unblock', unblock) },
          ],
        })} />

      <RuleCard icon="shieldOk" tone="ok" title="Allowlist"
        text={<>These IPs are <strong>never</strong> blocked or auto-banned. Add the founder/office IP and any uptime monitors here.</>}
        form={<>
          <input className={`${FIELD} min-w-[160px] flex-1`} aria-label="IP address to allow" placeholder="IP address"
            value={allowIp} onChange={(e) => setAllowIp(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && allow()} />
          <input className={`${FIELD} min-w-[180px] flex-1`} aria-label="Note" placeholder="Note (e.g. office, UptimeRobot)"
            value={allowNote} onChange={(e) => setAllowNote(e.target.value)} />
          <Btn size="sm" icon="plus" onClick={allow} disabled={allowing} className="shrink-0">Allow</Btn>
        </>}
        table={table(4, {
          rows: allowPage.rows, onRowClick: openAllowed, footer: <Pager {...allowPage.pager} noun="allowed IPs" />,
          empty: <Empty>No allowlisted IPs yet.</Empty>,
          columns: [
            ipColumn,
            { key: 'note', label: 'Note', render: (row) => row.note || '—' },
            addedColumn,
            { key: 'actions', label: 'Actions', className: 'text-right', render: rowButton('Remove', unallow) },
          ],
        })} />
    </div>
  );
};

export default AdminBlockedIps;
