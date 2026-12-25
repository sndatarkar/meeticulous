// /admin/search/pins and /admin/search/hidden — what is in force now, and how to undo it.
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { toastError } from '../../../utils/toastError';
import { PageHeader, Btn, Badge, Table, Pager, usePaged, openDetail, TableSkeleton, confirmDialog } from '../../../components/admin/ui';
import { adminGetSearchPins, adminDeleteSearchPin, adminGetSearchHidden, adminUnhideFromSearch } from '../../../services/api';
import { Empty, LoadError, SearchTabs, canManageSearch, fmtDate, pinLabel } from './shared';

function ControlPage({ page, panel, title, subtitle, fetch, columns, empty, undo }) {
  const [all, setAll] = useState(null);
  const { rows, pager } = usePaged(all || []);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    return fetch().then(setAll).catch(() => setFailed(true));
  }, [fetch]);
  useEffect(() => { load(); }, [load]);

  const run = async (row) => {
    if (!await confirmDialog(undo.ask(row), { confirmLabel: undo.label, danger: false })) return;
    try { await undo.run(row.id); toast.success(undo.done); } catch (err) { toastError(err, 'That did not save. Please try again.'); }
    load();
  };
  const cols = canManageSearch() ? [...columns, {
    key: 'undo', label: <span className="sr-only">Actions</span>, className: 'text-right',
    render: (r) => <Btn size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); run(r); }}>{undo.label}</Btn>,
  }] : columns;

  return (
    <div className="space-y-5">
      <PageHeader title={title} subtitle={subtitle} />
      <SearchTabs page={page} />
      {failed ? <LoadError onRetry={load} /> : !all ? <TableSkeleton rows={5} cols={columns.length} />
        : (
          <Table columns={cols} rows={rows} rowKey={(r) => r.id} empty={empty} footer={<Pager {...pager} noun="listings" />}
            onRowClick={(r) => openDetail({ ...panel(r), actions: [
              ...(canManageSearch() ? [{ label: undo.label, variant: 'outline', onClick: () => run(r) }] : []), ...(panel(r).actions || [])] })} />
        )}
    </div>
  );
}

const listingLink = (id, name) => (
  <Link to={`/admin/search/listings/service/${id}`} onClick={(e) => e.stopPropagation()} className="font-semibold adm-t1 hover:underline">{name}</Link>
);

const fetchPins = () => adminGetSearchPins().then((r) => r.data.pins);
export const SearchPins = () => (
  <ControlPage page="/pins" title="Pinned listings" subtitle="Listings held at a place you chose. Pins end by themselves."
    fetch={fetchPins}
    panel={(p) => ({
      title: p.title, subtitle: 'Pinned listing', icon: 'bookmark', value: pinLabel(p), caption: `Until ${fmtDate(p.ends_at)}`,
      fields: [{ label: 'Search', value: p.query || 'Browsing, no words typed' }, { label: 'Place', value: p.position }, { label: 'Ends', value: fmtDate(p.ends_at) }, { label: 'Pinned by', value: p.created_by_email || '—' }],
      actions: [{ label: 'Open the listing', to: `/admin/search/listings/service/${p.service_id}` }],
    })}
    empty={<Empty title="Nothing is pinned">Pin a listing from the Listings page to put it first for a search.</Empty>}
    columns={[
      { key: 'title', label: 'Listing', render: (p) => listingLink(p.service_id, p.title) },
      { key: 'where', label: 'Where', render: pinLabel },
      { key: 'ends_at', label: 'Ends', className: 'whitespace-nowrap', render: (p) => fmtDate(p.ends_at) },
      { key: 'created_by_email', label: 'Pinned by' },
    ]}
    undo={{ label: 'Remove pin', ask: (p) => `Remove the pin on “${p.title}”?`, run: adminDeleteSearchPin, done: 'Pin removed' }} />
);

const fetchHidden = () => adminGetSearchHidden().then((r) => r.data.hidden);
export const SearchHidden = () => (
  <ControlPage page="/hidden" title="Hidden from search" subtitle="Guests cannot find these in Explore. Their own pages still work."
    fetch={fetchHidden}
    panel={(h) => ({
      title: h.name, subtitle: h.item_type === 'host' ? 'All of this host’s listings are hidden' : 'Hidden listing', icon: 'ban', badge: 'Hidden', badgeTone: 'danger',
      fields: [{ label: 'Reason', value: h.reason }, { label: 'Hidden by', value: h.created_by_email || '—' }, { label: 'Since', value: fmtDate(h.created_at) }],
      actions: h.item_type === 'service' ? [{ label: 'Open the listing', to: `/admin/search/listings/service/${h.item_id}` }] : [{ label: 'Open Host 360', to: `/admin/host360/${h.item_id}` }],
    })}
    empty={<Empty title="Nothing is hidden">Hide a listing from the Listings page to take it out of search.</Empty>}
    columns={[
      { key: 'name', label: 'Item', render: (h) => (h.item_type === 'service' ? listingLink(h.item_id, h.name)
        : <span className="font-semibold adm-t1">{h.name} <Badge>All their listings</Badge></span>) },
      { key: 'reason', label: 'Reason' },
      { key: 'created_by_email', label: 'Hidden by' },
      { key: 'created_at', label: 'Since', className: 'whitespace-nowrap', render: (h) => fmtDate(h.created_at) },
    ]}
    undo={{ label: 'Unhide', ask: (h) => `Put “${h.name}” back in search?`, run: adminUnhideFromSearch, done: 'Back in search' }} />
);
