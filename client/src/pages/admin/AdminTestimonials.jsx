import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { adminGetPlatformReviews, adminModeratePlatformReview } from '../../services/api';
import AdminEmptyState from '../../components/admin/AdminEmptyState';
import { PageHeader, Badge, Btn, Card, Skeleton, Tabs, Pager, usePaged } from '../../components/admin/ui';
import { Stars } from '../../components/admin/ReviewDrawer';
import { IC } from '../../components/admin/icons';
import { LoadError } from './pageBits';

// Testimonials = reviews OF Meeticulous submitted at /submit-review (v3.185).
// A review reaches the Wall of Love / marketing only when it is Approved here AND
// its author ticked public consent. Edits by the author return it to Pending.
const SHARE_URL = 'https://meeticulous.com/submit-review';

const TABS = [['pending', 'Pending'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['', 'All']];
const TONE = { pending: 'warn', approved: 'ok', rejected: 'danger' };
const fmt = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const GRID = 'grid gap-4 lg:grid-cols-2';

const AdminTestimonials = () => {
  const [status, setStatus] = useState('pending');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try {
      const { data } = await adminGetPlatformReviews(status ? { status } : {});
      setRows(Array.isArray(data) ? data : []);
    } catch { toast.error('Failed to load testimonials'); setFailed(true); }
    finally { setLoading(false); }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const moderate = async (r, next) => {
    setBusyId(r.id);
    try { await adminModeratePlatformReview(r.id, { status: next }); toast.success('Saved'); await load(); }
    catch (e) { toast.error(e?.response?.data?.message || 'Action failed'); }
    finally { setBusyId(null); }
  };

  const copyLink = () => {
    navigator.clipboard?.writeText(SHARE_URL).then(() => toast.success('Link copied'), () => toast.error(SHARE_URL));
  };

  const { rows: shown, pager } = usePaged(rows, 10, status);

  return (
    <div className="space-y-5">
      <PageHeader title="Testimonials" subtitle="Reviews of Meeticulous from signed-in hosts and guests"
        actions={<Tabs label="Status" options={TABS} value={status} onChange={setStatus} />} />

      <div className="adm-card flex flex-col justify-between gap-3 rounded-md p-4 text-[13px] sm:flex-row sm:items-center">
        <span className="min-w-0 break-words adm-t2">Share this link to collect reviews: <strong className="font-semibold text-maroon">{SHARE_URL}</strong></span>
        <Btn size="sm" variant="outline" icon="copy" onClick={copyLink}>Copy link</Btn>
      </div>

      {loading ? (
        <div role="status" aria-busy="true" className={GRID}>
          <span className="sr-only">Loading…</span>
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="space-y-3"><Skeleton className="h-4 w-40" /><Skeleton className="h-3.5 w-full" /><Skeleton className="h-3.5 w-2/3" /><Skeleton className="ml-auto h-8 w-40" /></Card>
          ))}
        </div>
      ) : failed ? <LoadError onRetry={load}>Could not load the testimonials.</LoadError> : rows.length === 0 ? (
        <AdminEmptyState icon={IC.testimonial}
          title="Nothing here yet"
          description="Reviews submitted at /submit-review land here for approval. Only approved reviews with public consent appear on the Wall of Love." />
      ) : (
        <>
          <div className={GRID}>
            {shown.map(r => (
              <Card key={r.id} className="flex min-w-0 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold adm-t1">{r.author?.name || 'Unknown'}</p>
                    <p className="truncate text-[12px] adm-t3"><span className="capitalize">{r.reviewer_role}</span>{[r.author?.username ? `@${r.author.username}` : r.author?.phone || r.author?.email, fmt(r.updated_at || r.created_at)].filter(Boolean).map((t) => ` · ${t}`)}</p>
                  </div>
                  <Stars n={r.rating} />
                </div>
                {r.title && <p className="mt-3 text-[13px] font-semibold adm-t1">{r.title}</p>}
                <p className={`${r.title ? 'mt-1' : 'mt-3'} flex-1 whitespace-pre-line break-words text-[13px] leading-relaxed adm-t2`}>“{r.body}”</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <Badge tone={TONE[r.status] || 'neutral'}><span className="capitalize">{r.status}</span></Badge>
                  <Badge tone={r.consent_public ? 'ok' : 'neutral'}>{r.consent_public ? 'Public consent' : 'Private only'}</Badge>
                  <div className="ml-auto flex gap-2">
                    {r.status !== 'rejected' && (
                      <Btn size="sm" variant="outline" disabled={busyId === r.id} onClick={() => moderate(r, 'rejected')}>Reject</Btn>
                    )}
                    {r.status !== 'approved' && (
                      <Btn size="sm" icon="check" disabled={busyId === r.id} onClick={() => moderate(r, 'approved')}>Approve</Btn>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <div className="adm-card overflow-hidden rounded-md [&>div]:border-t-0"><Pager {...pager} noun="testimonials" /></div>
        </>
      )}
    </div>
  );
};

export default AdminTestimonials;
