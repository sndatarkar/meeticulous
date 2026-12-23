// /admin/search/listings/service/:id — why one listing has the score it has.
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { PageHeader, Btn, Badge, Card, StatCard, SkeletonRows } from '../../../components/admin/ui';
import { adminGetSearchListing } from '../../../services/api';
import { StateBadge } from './SearchListings';
import { HideDialog, PinDialog, Empty, LoadError, canManageSearch, fmtDate, pinLabel } from './shared';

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
  if (!data) return <SkeletonRows rows={6} />;
  const { listing, score, trust, history } = data;
  const Dialog = dialog === 'pin' ? PinDialog : HideDialog;

  return (
    <div>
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

      <div className="grid sm:grid-cols-3 gap-3 mb-6">
        <StatCard compact label="Score" value={score ? score.effective.toFixed(1) : 'Not scored yet'} />
        <StatCard compact label="Place when browsing" value={listing.place ?? 'Not shown'} />
        <StatCard compact label="State" value={<StateBadge listing={listing} />} />
      </div>
      {listing.team && <p className="text-[13px] adm-t2 mb-6">This listing belongs to our own team, so it cannot be a team pick.</p>}
      {listing.hidden && <p className="text-[13px] adm-t2 mb-6">Hidden because: {listing.hidden.reason}</p>}
      {listing.pins.length > 0 && <p className="text-[13px] adm-t2 mb-6">{listing.pins.map((p) => `${pinLabel(p)}, until ${fmtDate(p.ends_at)}`).join('. ')}</p>}

      {trust && (
        <>
          <h2 className="text-lg font-bold adm-t1 mb-1">Trust in the new ranking</h2>
          <p className="text-[13px] adm-t3 mb-4">
            {trust.points.toFixed(1)} of {trust.max} points. {trust.live ? 'Guests see this ranking now.' : 'The new ranking is off, so this does not affect guests yet.'}
          </p>
          <Card className="rounded-xl p-5 mb-8">
            <ul className="grid md:grid-cols-2 gap-x-8 gap-y-2 text-[13px]">
              {trust.items.map((i) => (
                <li key={i.label} className="flex justify-between gap-4">
                  <span className={i.points ? 'adm-t1' : 'adm-t3'}>{i.label}</span>
                  <span className="tabular-nums adm-t2 whitespace-nowrap">{i.points.toFixed(1)} / {i.max}</span>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      {score && (
        <>
          <h2 className="text-lg font-bold adm-t1 mb-1">{trust?.live ? 'Old score, no longer used' : 'Where the points come from'}</h2>
          <p className="text-[13px] adm-t3 mb-4">
            {score.quality} of 100 points
            {score.penalties.map((p) => `, × ${p.factor} (${p.label.toLowerCase()})`).join('')}
            {` = ${score.effective.toFixed(1)}. Worked out ${fmtDate(score.computed_at)}.`}
          </p>
          <div className="grid md:grid-cols-2 gap-4 mb-8">
            {score.groups.map((g) => (
              <Card key={g.label} className="rounded-xl p-5">
                <div className="flex justify-between font-semibold adm-t1 mb-3">
                  <h3 className="text-[15px] adm-t1">{g.label}</h3><span className="tabular-nums whitespace-nowrap">{g.points} / {g.max}</span>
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
        </>
      )}

      <h2 className="text-lg font-bold adm-t1 mb-3">History</h2>
      <Card className="rounded-xl p-5">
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
      {dialog && <Dialog listing={listing} onClose={() => setDialog(null)} onDone={() => { setDialog(null); load(); }} />}
    </div>
  );
}
