// /admin/search/listings — every active service, its score and its place in Explore.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader, Btn, Badge, FilterBar, SearchBox, Tabs, Table, Pager, usePaged, openDetail, TableSkeleton } from '../../../components/admin/ui';
import { adminGetSearchListing, adminGetSearchListings } from '../../../services/api';
import { HideDialog, PinDialog, Empty, LoadError, SearchTabs, canManageSearch, pinLabel } from './shared';

const FILTERS = [
  ['all', 'All'], ['live', 'In search'], ['pinned', 'Pinned'], ['hidden', 'Hidden'], ['blocked', 'Cannot be found'],
];
const matches = (l, filter) => filter === 'all' || (filter === 'pinned' ? l.pins.length > 0 : l.state === filter);

// The words in the State column, for the panel and the detail page.
export const stateText = (l) => (l.state === 'hidden' ? 'Hidden' : l.state === 'blocked' ? 'Cannot be found' : l.pins.length ? 'Pinned' : 'In search');
const STATE_TONE = { hidden: 'danger', blocked: 'neutral', live: 'ok' };

function StateBadge({ listing: l }) {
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

  const found = useMemo(() => {
    const t = text.trim().toLowerCase();
    return (listings || []).filter((l) => matches(l, filter)
      && (!t || `${l.title} ${l.host.name} ${l.host.username}`.toLowerCase().includes(t)));
  }, [listings, filter, text]);

  const { rows, pager } = usePaged(found, 10, `${filter}|${text}`);

  const panel = (l) => {
    const known = [
      { label: 'Host', value: l.host.name || l.host.username },
      { label: 'Place when browsing', value: l.place ?? 'Not shown' },
      ...(l.pins.length ? [{ label: 'Pinned at', value: l.pins.map(pinLabel).join(', ') }] : []),
      ...(l.hidden ? [{ label: 'Hidden because', value: l.hidden.reason }] : []),
      ...(l.blocked ? [{ label: 'Why it cannot be found', value: l.blocked }] : []),
    ];
    return {
      title: l.title, subtitle: `By ${l.host.name || l.host.username}${l.team ? ' · our team' : ''}`, icon: 'layers',
      badge: stateText(l), badgeTone: STATE_TONE[l.state], value: l.score == null ? '–' : l.score.toFixed(1), caption: 'Score', fields: known,
      load: async () => {
        const { data } = await adminGetSearchListing(l.id);
        const parts = data.score?.groups || [];
        return {
          fields: [...known, ...parts.map((g) => ({ label: g.label, value: `${g.points} / ${g.max}` })),
            ...(data.trust ? [{ label: 'Trust in the new ranking', value: `${data.trust.points.toFixed(1)} / ${data.trust.max}` }] : [])],
          share: { title: 'Where the points come from', items: parts.map((g) => ({ label: g.label, value: g.points })) },
        };
      },
      actions: [
        ...(manage && l.state === 'live' ? [{ label: 'Hide', variant: 'outline', onClick: () => setDialog({ kind: 'hide', listing: l }) },
          ...(l.team ? [] : [{ label: 'Pin', variant: 'outline', onClick: () => setDialog({ kind: 'pin', listing: l }) }])] : []),
        { label: 'See the full score', to: `/admin/search/listings/service/${l.id}` },
      ],
    };
  };

  const columns = [
    { key: 'place', label: 'Place', className: 'w-16 tabular-nums', render: (l) => l.place ?? '–' },
    { key: 'title', label: 'Listing', render: (l) => (
      <div className="min-w-[180px]">
        <Link to={`/admin/search/listings/service/${l.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold adm-t1 hover:underline">{l.title}</Link>
        <p className="text-[12px] adm-t3">{l.host.name || l.host.username}{l.team ? ' · our team' : ''}</p>
      </div>
    ) },
    { key: 'score', label: 'Score', className: 'w-20 tabular-nums', render: (l) => (l.score == null ? '–' : l.score.toFixed(1)) },
    { key: 'state', label: 'State', render: (l) => <StateBadge listing={l} /> },
    ...(manage ? [{ key: 'actions', label: <span className="sr-only">Actions</span>, className: 'text-right whitespace-nowrap', render: (l) => l.state === 'live' && (
      <span className="inline-flex gap-1" onClick={(e) => e.stopPropagation()}>
        {!l.team && <Btn size="sm" variant="ghost" icon="bookmark" aria-label={`Pin ${l.title}`} onClick={() => setDialog({ kind: 'pin', listing: l })}>Pin</Btn>}
        <Btn size="sm" variant="ghost" icon="ban" aria-label={`Hide ${l.title}`} onClick={() => setDialog({ kind: 'hide', listing: l })}>Hide</Btn>
      </span>
    ) }] : []),
  ];
  const Dialog = dialog?.kind === 'pin' ? PinDialog : HideDialog;

  return (
    <>
      <div className="space-y-5">
        <PageHeader title="Search listings" subtitle="Every active service, in the order guests see when they browse Explore." />
        <SearchTabs page="/listings" />
        {failed ? <LoadError onRetry={load} /> : !listings ? <TableSkeleton rows={10} cols={5} /> : (
          <div>
            <FilterBar>
              <SearchBox value={text} onChange={setText} placeholder="Find a listing or host" className="w-full sm:w-64" />
              <Tabs label="State" className="lg:ml-auto" value={filter} onChange={setFilter} options={FILTERS.map(([key, label]) => [key, label, listings.filter((l) => matches(l, key)).length])} />
            </FilterBar>
            <Table columns={columns} rows={rows} rowKey={(l) => l.id} onRowClick={(l) => openDetail(panel(l))} footer={<Pager {...pager} noun="listings" />}
              empty={<Empty title="No listings here">Try another filter or clear the search box.</Empty>} />
          </div>
        )}
      </div>
      {dialog && <Dialog listing={dialog.listing} onClose={() => setDialog(null)} onDone={() => { setDialog(null); load(); }} />}
    </>
  );
}
