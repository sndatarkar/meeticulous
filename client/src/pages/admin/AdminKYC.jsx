import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { PageHeader, Table, Btn, Badge, FilterBar, SearchBox, Tabs, Pager, usePaged, TableSkeleton } from '../../components/admin/ui';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import Ic from '../../components/admin/Ic';
import { adminKycStats, adminListKyc, adminGetKyc, adminDecideKyc } from '../../services/api';
import { SkeletonRows } from '../../components/admin/ui/Skeleton';
import { IC } from '../../components/admin/icons';

const TITLES = { pending: 'Pending KYC', approved: 'Verified KYC', rejected: 'Rejected KYC' };
const LABEL = { pending: 'Pending', approved: 'Verified', rejected: 'Rejected' };
const EMPTY = { pending: 'Nothing is waiting', approved: 'Nobody verified yet', rejected: 'No rejections' };

// The same tabs on the overview and on each list. counts: from adminKycStats, or undefined.
export const KycTabs = ({ value, counts = {} }) => (
  <Tabs label="KYC pages" value={value} to={(k) => (k === 'overview' ? '/admin/kyc' : `/admin/kyc/${k}`)}
    options={[['overview', 'Overview'], ['pending', 'Pending', counts.pending], ['approved', 'Verified', counts.approved], ['rejected', 'Rejected', counts.rejected]]} />
);
const TONE = { pending: 'warn', approved: 'ok', rejected: 'danger' };
const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

// Signed document link — opens in a new tab; rel guards against tab-nabbing.
const DocLink = ({ href, label }) =>
  href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-maroon hover:underline">{label}<Ic d={IC.external} size={13} /></a>
  ) : (
    <span className="adm-t3">{label}: —</span>
  );

export const KycDetail = ({ id, onClose, onDecided }) => {
  const [row, setRow] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { adminGetKyc(id).then(({ data }) => setRow(data)).catch(() => onClose()); }, [id, onClose]);

  const decide = async (status) => {
    if (status === 'rejected' && !note.trim()) return alert('Add a rejection reason.');
    setBusy(true);
    try {
      await adminDecideKyc(id, { status, note });
      onDecided();
    } catch (e) {
      alert(e.response?.data?.message || 'Failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose}>
      <div className="adm-card h-full w-full max-w-md overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="!mb-0 text-base leading-6 font-bold adm-t1">KYC review</h2>
          <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-sm adm-t3 adm-hoverable adm-focus"><Ic d={IC.x} size={18} /></button>
        </div>
        {!row ? (
          <SkeletonRows rows={8} />
        ) : (
          <div className="space-y-4 text-[13px]">
            <Badge tone={TONE[row.status]}>{LABEL[row.status] || row.status}</Badge>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              {[
                ['Name', row.full_name], ['Email', row.email], ['Phone', row.phone],
                ['PAN', row.pan_number], ['Aadhaar', row.aadhaar_number],
                ['Holder', row.holder_name], ['Bank', row.bank_name], ['Account', row.account_number],
                ['IFSC', row.ifsc], ['Branch', row.branch || '—'], ['Type', row.account_type],
              ].map(([k, v]) => (
                <div key={k}><dt className="adm-t3 text-xs">{k}</dt><dd className="adm-t1">{v || '—'}</dd></div>
              ))}
            </dl>
            <div className="flex flex-col gap-1">
              <DocLink href={row.selfie_url} label="Live selfie" />
              <DocLink href={row.pan_doc_url} label="PAN document" />
              <DocLink href={row.aadhaar_doc_url} label="Aadhaar document" />
            </div>
            {row.review_note && <p className="rounded-sm adm-badge-danger p-3">Note: {row.review_note}</p>}
            {row.status === 'pending' && (
              <div className="space-y-3 border-t adm-border pt-4">
                <textarea
                  value={note} onChange={(e) => setNote(e.target.value)} rows={2}
                  placeholder="Reason (required to reject)…"
                  className="w-full rounded-xs border adm-border bg-[var(--adm-bg)] p-3 text-[13px] adm-t1 adm-focus"
                />
                <div className="flex gap-2">
                  <Btn variant="danger" onClick={() => decide('rejected')} disabled={busy}>Reject</Btn>
                  <Btn onClick={() => decide('approved')} disabled={busy}>Approve</Btn>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const AdminKYC = () => {
  const { status = 'pending' } = useParams();
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState(null);
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    adminListKyc(status).then(({ data }) => { setRows(data || []); setFailed(false); }).catch(() => { setRows([]); setFailed(true); }).finally(() => setLoading(false));
    adminKycStats().then(({ data }) => setCounts(data?.counts)).catch(() => setCounts(undefined)); // only the tab counts
  }, [status]);
  useEffect(() => { load(); }, [load]);

  const word = query.trim().toLowerCase();
  const { rows: shown, pager } = usePaged(rows.filter((r) => [r.full_name, r.email, r.phone].some((t) => String(t || '').toLowerCase().includes(word))));
  const { onPage } = pager;
  useEffect(() => { onPage(1); }, [status, query]); // eslint-disable-line react-hooks/exhaustive-deps

  const columns = [
    { key: 'full_name', label: 'Name', render: (r) => <span className="font-semibold adm-t1">{r.full_name || '—'}</span> },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone', className: 'whitespace-nowrap tabular-nums' },
    { key: 'created_at', label: 'Submitted', className: 'whitespace-nowrap', render: (r) => fmtDate(r.created_at) },
    ...(status === 'pending' ? [] : [{ key: 'reviewed_at', label: 'Reviewed', className: 'whitespace-nowrap', render: (r) => fmtDate(r.reviewed_at) }]),
    { key: 'status', label: 'Status', render: (r) => <Badge tone={TONE[r.status]}>{LABEL[r.status] || r.status}</Badge> },
  ];

  return (
    <>
      <div className="space-y-5">
        <PageHeader title={TITLES[status] || 'KYC'} subtitle="Identity verification management" actions={<KycTabs value={status} counts={counts} />} />
        {failed && !loading && (
          <p role="alert" className="flex flex-wrap items-center gap-3 text-[13px] font-medium text-[color:var(--adm-danger)]">
            The submissions did not load. <Btn size="sm" variant="outline" onClick={load}>Try again</Btn>
          </p>
        )}
        <div>
          <FilterBar><SearchBox value={query} onChange={setQuery} placeholder="Search by name, email or phone" className="w-full sm:w-80" /></FilterBar>
          {loading ? <TableSkeleton rows={8} cols={5} /> : failed ? null : (
            <Table columns={columns} rows={shown} rowKey={(r) => r.id} onRowClick={(r) => setOpenId(r.id)} footer={<Pager {...pager} noun="submissions" />}
              empty={<AdminEmptyState icon={IC.shieldOk} title={rows.length ? 'No submissions match' : EMPTY[status] || 'No submissions'}
                description={rows.length ? 'Try another name, email or phone.' : 'KYC submissions appear here as hosts complete verification.'} />} />
          )}
        </div>
      </div>
      {openId && <KycDetail id={openId} onClose={() => setOpenId(null)} onDecided={() => { setOpenId(null); load(); }} />}
    </>
  );
};
export default AdminKYC;
