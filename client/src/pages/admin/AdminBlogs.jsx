import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminGetBlogComments, adminModerateBlogComment } from '../../services/api';
import { toastError } from '../../utils/toastError';
import { PageHeader, Badge, Btn, Table, TableSkeleton, Tabs } from '../../components/admin/ui';
import { LoadError, Empty, H2 } from './pageBits';

// Blog comments (v3.257). Comments go live on their own; ones with a link wait here for
// approval. Reject takes a live comment down, and a rejected one can be approved later. Articles themselves are seeded from the repo.
const TABS = [['pending', 'Pending'], ['approved', 'Live'], ['rejected', 'Rejected']];
const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const PostLink = ({ slug }) => (
  <a href={`/blog/${slug}`} target="_blank" rel="noopener noreferrer" className="font-medium text-maroon break-words">{slug}</a>
);

const AdminBlogs = () => {
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ comments: [], reactions: [], has_more: false });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true); setFailed(false);
    try { setData((await adminGetBlogComments({ status, page })).data); }
    catch (e) { toastError(e, 'Could not load blog comments'); setFailed(true); }
    finally { setLoading(false); }
  }, [status, page]);
  useEffect(() => { load(); }, [load]);

  const moderate = async (c, next) => {
    setBusyId(c.id);
    try {
      await adminModerateBlogComment(c.id, next);
      toast.success(next === 'approved' ? 'Comment is live' : 'Comment rejected');
      await load();
    } catch (e) { toastError(e, 'Could not update the comment'); }
    finally { setBusyId(null); }
  };

  const columns = [
    { key: 'name', label: 'From', render: (c) => (
      <div className="min-w-[120px]">
        <p className="font-semibold adm-t1">{c.name}</p>
        <p className="text-[12px] capitalize adm-t3">{c.author_kind}</p>
        {c.role && <p className="text-[12px] adm-t3">{c.role}</p>}
        {c.handle && <a href={`/${c.handle}`} target="_blank" rel="noopener noreferrer" className="text-[12px] text-maroon">@{c.handle}</a>}
      </div>
    ) },
    { key: 'body', label: 'Comment', render: (c) => <p className="min-w-[220px] max-w-[480px] whitespace-pre-line break-words">{c.body}</p> },
    { key: 'blog_slug', label: 'Post', render: (c) => <PostLink slug={c.blog_slug} /> },
    { key: 'created_at', label: 'Sent', className: 'whitespace-nowrap', render: (c) => fmt(c.created_at) },
    { key: 'actions', label: '', render: (c) => (
      <div className="flex justify-end gap-2">
        {c.status !== 'approved' && <Btn size="sm" disabled={busyId === c.id} onClick={() => moderate(c, 'approved')}>Approve</Btn>}
        {c.status !== 'rejected' && <Btn size="sm" variant="outline" disabled={busyId === c.id} onClick={() => moderate(c, 'rejected')}>Reject</Btn>}
      </div>
    ) },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title="Blog comments" subtitle="Comments go live by themselves. Ones with links wait here for you"
        actions={<Tabs label="Status" options={TABS} value={status} onChange={(k) => { setStatus(k); setPage(1); }} />} />
      {loading ? <TableSkeleton rows={5} cols={5} />
        : failed ? <LoadError onRetry={load}>Could not load the blog comments.</LoadError>
          : (
            <Table columns={columns} rows={data.comments} rowKey={(c) => c.id}
              empty={<Empty>No {status === 'approved' ? 'live' : status} comments.</Empty>}
              // The API says only whether there is another page, not how many comments there are.
              footer={(page > 1 || data.has_more) && (
                <div className="flex items-center justify-between gap-2 border-t adm-border adm-th px-4 py-3 text-[12px] adm-t2 sm:px-5">
                  <span>Page {page}</span>
                  <span className="flex gap-2">
                    <Btn size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Btn>
                    <Btn size="sm" variant="outline" disabled={!data.has_more} onClick={() => setPage((p) => p + 1)}>Next</Btn>
                  </span>
                </div>
              )} />
          )}
      {!loading && !failed && data.reactions?.length > 0 && (
        <section className="space-y-3">
          <h2 className={H2}>Top reactions</h2>
          <Table rows={data.reactions} rowKey={(r) => `${r.blog_slug}:${r.reaction}`} columns={[
            { key: 'blog_slug', label: 'Post', render: (r) => <PostLink slug={r.blog_slug} /> },
            { key: 'reaction', label: 'Reaction', render: (r) => <Badge tone="neutral"><span className="capitalize">{r.reaction}</span></Badge> },
            { key: 'total', label: 'Readers', className: 'text-right tabular-nums' },
          ]} />
        </section>
      )}
    </div>
  );
};
export default AdminBlogs;
