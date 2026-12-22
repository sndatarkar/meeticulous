// /admin/search/listings — every active service, its score and its place in Explore.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, Btn, Badge, Table, SkeletonRows } from '../../../components/admin/ui';
import { adminGetSearchListings } from '../../../services/api';
import { HideDialog, PinDialog, Empty, LoadError, canManageSearch, pinLabel } from './shared';

const FILTERS = [
  ['all', 'All'], ['live', 'In search'], ['pinned', 'Pinned'], ['hidden', 'Hidden'], ['blocked', 'Cannot be found'],
];
const matches = (l, filter) => filter === 'all' || (filter === 'pinned' ? l.pins.length > 0 : l.state === filter);

export function StateBadge({ listing: l }) {
  if (l.state === 'hidden') {
    return <Badge tone="danger" title={l.hidden.reason}>{l.hidden.item_type === 'host' ? 'Host hidden' : 'Hidden'}</Badge>;
  }
  if (l.state === 'blocked') return <Badge tone="neutral">{l.blocked}</Badge>;
  return l.pins.length
    ? <Badge tone="info" title={l.pins.map(pinLabel).join(', ')}>Pinned</Badge>
    : <Badge tone="ok">In search</Badge>;
}

export default function SearchListings() {
  const [listings, setListings] = useState(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('all');
  const [text, setText] = useState('');
  const [dialog, setDialog] = useState(null); // { kind: 'hide' | 'pin', listing }
  const manage = canManageSearch();

  const load = useCallback(() => {
    setFailed(false);
    return adminGetSearchListings().then((r) => setListings(r.data.listings)).catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (listings || []).filter((l) => matches(l, filter)
      && (!t || `${l.title} ${l.host.name} ${l.host.username}`.toLowerCase().includes(t)));
  }, [listings, filter, text]);

  const columns = [
    { key: 'place', label: 'Place', className: 'w-16 tabular-nums', render: (l) => l.place ?? '–' },
    { key: 'title', label: 'Listing', render: (l) => (
      <div className="min-w-[180px]">
        <Link to={`/admin/search/listings/service/${l.id}`} className="font-semibold adm-t1 hover:underline">{l.title}</Link>
        <p className="text-[12px] adm-t3">{l.host.name || l.host.username}{l.team ? ' · our team' : ''}</p>
      </div>
    ) },
    { key: 'score', label: 'Score', className: 'w-20 tabular-nums', render: (l) => (l.score == null ? '–' : l.score.toFixed(1)) },
    { key: 'state', label: 'State', render: (l) => <StateBadge listing={l} /> },
    ...(manage ? [{ key: 'actions', label: <span className="sr-only">Actions</span>, className: 'text-right whitespace-nowrap', render: (l) => l.state === 'live' && (
      <span className="inline-flex gap-1">
        {!l.team && <Btn size="sm" variant="ghost" icon="bookmark" aria-label={`Pin ${l.title}`} onClick={() => setDialog({ kind: 'pin', listing: l })}>Pin</Btn>}
        <Btn size="sm" variant="ghost" icon="ban" aria-label={`Hide ${l.title}`} onClick={() => setDialog({ kind: 'hide', listing: l })}>Hide</Btn>
      </span>
    ) }] : []),
  ];
  const Dialog = dialog?.kind === 'pin' ? PinDialog : HideDialog;

  return (
    <div>
      <PageHeader title="Search listings" subtitle="Every active service, in the order guests see when they browse Explore." />
      {failed ? <LoadError onRetry={load} /> : !listings ? <SkeletonRows rows={6} /> : (
        <>
          <div className="flex flex-wrap items-center gap-2 mb-4">
            {FILTERS.map(([key, label]) => (
              <Btn key={key} size="sm" variant={filter === key ? 'primary' : 'outline'} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label} <span className="tabular-nums">{listings.filter((l) => matches(l, key)).length}</span>
              </Btn>
            ))}
            <input type="search" className="fb-input w-full sm:w-64 sm:ml-auto" placeholder="Find a listing or host"
              aria-label="Find a listing or host" value={text} onChange={(e) => setText(e.target.value)} />
          </div>
          <Table columns={columns} rows={rows} rowKey={(l) => l.id}
            empty={<Empty title="No listings here">Try another filter or clear the search box.</Empty>} />
        </>
      )}
      {dialog && <Dialog listing={dialog.listing} onClose={() => setDialog(null)} onDone={() => { setDialog(null); load(); }} />}
    </div>
  );
}
