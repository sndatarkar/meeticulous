// /admin/search/listings/service/:id — why one listing has the score it has.
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageHeader, Btn, Badge, Card, StatRow, Skeleton, SkeletonRows } from '../../../components/admin/ui';
import { adminGetSearchListing } from '../../../services/api';
import { stateText } from './SearchListings';
import { HideDialog, PinDialog, Empty, H2, LoadError, SearchTabs, canManageSearch, fmtDate, pinLabel } from './shared';

const ACTIONS = { 'search.hide': 'Hidden from search', 'search.unhide': 'Put back in search', 'search.pin': 'Pinned', 'search.unpin': 'Pin removed' };

export default function SearchListingDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [dialog, setDialog] = useState(null);

  const load = useCallback(() => {
    setFailed(false);
    return adminGetSearchListing(id).then((r) => setData(r.data)).catch(() => setFailed(true));
  }, [id]);
  useEffect(() => { setData(null); load(); }, [load]);

  if (failed) return <LoadError onRetry={load} />;
  if (!data) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-72" />
        <StatRow className="!mb-0" loading cards={[{ label: 'Score' }, { label: 'Place when browsing' }, { label: 'State' }]} />
        <Card><SkeletonRows rows={6} /></Card>
      </div>
    );
  }
  const { listing, score, trust, history } = data;
  const Dialog = dialog === 'pin' ? PinDialog : HideDialog;

  return (
    <>
    <div className="space-y-5">
      <PageHeader title={listing.title} subtitle={`By ${listing.host.name || listing.host.username}`}
        actions={(
          <>
            {listing.url && <a href={listing.url} target="_blank" rel="noreferrer" className="text-sm adm-t2 underline px-2 self-center">Open page</a>}
            {canManageSearch() && listing.state === 'live' && (
              <>
                {!listing.team && <Btn size="sm" variant="outline" icon="bookmark" onClick={() => setDialog('pin')}>Pin</Btn>}
                <Btn size="sm" variant="danger" icon="ban" onClick={() => setDialog('hide')}>Hide</Btn>
              </>
            )}
          </>
        )} />

      <SearchTabs page="/listings" />
      <StatRow className="!mb-0" cards={[
        { label: 'Score', value: score ? score.effective.toFixed(1) : 'Not scored yet', icon: 'star', iconColor: 'amber', info: 'The points below, after any penalties.' },
        { label: 'Place when browsing', value: listing.place ?? 'Not shown', icon: 'list', info: 'Where guests see it when they open Explore without typing.' },
        { label: 'State', value: stateText(listing), sub: listing.blocked || undefined, icon: listing.state === 'live' ? 'checkCircle' : 'ban', iconColor: listing.state === 'live' ? 'green' : 'amber' },
      ]} />
      {listing.team && <p className="text-[13px] adm-t2">This listing belongs to our own team, so it cannot be a team pick.</p>}
      {listing.hidden && <p className="text-[13px] adm-t2">Hidden because: {listing.hidden.reason}</p>}
      {listing.pins.length > 0 && <p className="text-[13px] adm-t2">{listing.pins.map((p) => `${pinLabel(p)}, until ${fmtDate(p.ends_at)}`).join('. ')}</p>}

      {trust && (
        <section>
          <h2 className={H2}>Trust in the new ranking</h2>
          <p className="text-[13px] adm-t3 mb-3">
            {trust.points.toFixed(1)} of {trust.max} points. {trust.live ? 'Guests see this ranking now.' : 'The new ranking is off, so this does not affect guests yet.'}
          </p>
          <Card>
            <ul className="grid md:grid-cols-2 gap-x-8 gap-y-2 text-[13px]">
              {trust.items.map((i) => (
                <li key={i.label} className="flex justify-between gap-4">
                  <span className={i.points ? 'adm-t1' : 'adm-t3'}>{i.label}</span>
                  <span className="tabular-nums adm-t2 whitespace-nowrap">{i.points.toFixed(1)} / {i.max}</span>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      )}

      {score && (
        <section>
          <h2 className={H2}>{trust?.live ? 'Old score, no longer used' : 'Where the points come from'}</h2>
          <p className="text-[13px] adm-t3 mb-3">
            {score.quality} of 100 points
            {score.penalties.map((p) => `, × ${p.factor} (${p.label.toLowerCase()})`).join('')}
            {` = ${score.effective.toFixed(1)}. Worked out ${fmtDate(score.computed_at)}.`}
          </p>
          <div className="grid md:grid-cols-2 gap-4">
            {score.groups.map((g) => (
              <Card key={g.label}>
                <div className="flex justify-between font-semibold adm-t1 mb-3">
                  <h3 className="!mb-0 text-[14px] font-bold adm-t1">{g.label}</h3><span className="tabular-nums whitespace-nowrap">{g.points} / {g.max}</span>
                </div>
                <ul className="space-y-2 text-[13px]">
                  {g.items.map((i) => (
                    <li key={i.label} className="flex justify-between gap-4">
                      <span className={i.points ? 'adm-t1' : 'adm-t3'}>{i.label}</span>
                      {i.tracked ? <span className="tabular-nums adm-t2 whitespace-nowrap">{i.points} / {i.max}</span>
                        : <span className="whitespace-nowrap"><Badge title="Nothing measures this yet, so every listing gets 0">Not measured</Badge></span>}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section>
      <h2 className={`${H2} pb-3`}>History</h2>
      <Card>
        {history.length === 0 ? <Empty title="No changes yet">Hiding and pinning this listing will show up here.</Empty> : (
          <ul className="space-y-2 text-[13px]">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-x-4">
                <span className="adm-t1">{ACTIONS[h.action] || h.action}{h.after?.reason ? `: ${h.after.reason}` : ''}</span>
                <span className="adm-t3">{h.admin_email} · {fmtDate(h.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      </section>
    </div>
    {dialog && <Dialog listing={listing} onClose={() => setDialog(null)} onDone={() => { setDialog(null); load(); }} />}
    </>
  );
}
