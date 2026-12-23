import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { adminGetBlogComments, adminModerateBlogComment } from '../../services/api';
import { toastError } from '../../utils/toastError';
import { PageHeader, Btn, Skeleton, Table } from '../../components/admin/ui';

// Blog comments (v3.257). Comments go live on their own; ones with a link wait here for
// approval. Reject takes a live comment down, and a rejected one can be approved later. Articles themselves are seeded from the repo.
const TABS = [
  { key: 'pending', label: 'Pending' },
  { key: 'approved', label: 'Live' },
  { key: 'rejected', label: 'Rejected' },
];
const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const PostLink = ({ slug }) => (
  <a href={`/blog/${slug}`} target="_blank" rel="noopener noreferrer" className="font-medium text-maroon break-words">{slug}</a>
);

const AdminBlogs = () => {
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ comments: [], reactions: [], has_more: false });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData((await adminGetBlogComments({ status, page })).data); }
    catch (e) { toastError(e, 'Could not load blog comments'); }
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
        <p className="font-medium">{c.name}</p>
        <p className="text-[12px] capitalize adm-t3">{c.author_kind}</p>
        {c.role && <p className="text-[12px] adm-t3">{c.role}</p>}
        {c.handle && <a href={`/${c.handle}`} target="_blank" rel="noopener noreferrer" className="text-[12px] text-maroon">@{c.handle}</a>}
      </div>
    ) },
    { key: 'body', label: 'Comment', render: (c) => <p className="max-w-[480px] whitespace-pre-line break-words">{c.body}</p> },
    { key: 'blog_slug', label: 'Post', render: (c) => <PostLink slug={c.blog_slug} /> },
    { key: 'created_at', label: 'Sent', className: 'whitespace-nowrap', render: (c) => fmt(c.created_at) },
    { key: 'actions', label: '', render: (c) => (
      <div className="flex justify-end gap-2">
        {c.status !== 'approved' && <Btn size="sm" disabled={busyId === c.id} onClick={() => moderate(c, 'approved')}>Approve</Btn>}
        {c.status !== 'rejected' && <Btn size="sm" variant="outline" disabled={busyId === c.id} onClick={() => moderate(c, 'rejected')}>Reject</Btn>}
      </div>
    ) },
  ];

  const tabs = (
    <div className="flex gap-1 adm-card rounded-xl p-1">
      {TABS.map((t) => (
        <button key={t.key} type="button" aria-pressed={status === t.key} onClick={() => { setStatus(t.key); setPage(1); }}
          className={`rounded-sm px-3 py-1.5 text-[12px] font-medium ${status === t.key ? 'bg-maroon text-white' : 'adm-t2'}`}>
          {t.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="max-w-[1200px]">
      <PageHeader title="Blog comments" subtitle="Comments go live by themselves. Ones with links wait here for you" actions={tabs} />
      {loading ? (
        <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : (
        <Table columns={columns} rows={data.comments} rowKey={(c) => c.id}
          empty={<p className="p-8 text-center text-sm adm-t3">No {status === 'approved' ? 'live' : status} comments.</p>} />
      )}
      {(page > 1 || data.has_more) && (
        <div className="mt-4 flex justify-end gap-2">
          <Btn size="sm" variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Btn>
          <Btn size="sm" variant="outline" disabled={!data.has_more} onClick={() => setPage((p) => p + 1)}>Next</Btn>
        </div>
      )}
      {data.reactions?.length > 0 && (
        <div className="mt-8">
          <h2 className="adm-t1 mb-3 text-base font-semibold">Top reactions</h2>
          <Table rows={data.reactions} rowKey={(r) => `${r.blog_slug}:${r.reaction}`} columns={[
            { key: 'blog_slug', label: 'Post', render: (r) => <PostLink slug={r.blog_slug} /> },
            { key: 'reaction', label: 'Reaction' },
            { key: 'total', label: 'Readers' },
          ]} />
        </div>
      )}
    </div>
  );
};
export default AdminBlogs;
