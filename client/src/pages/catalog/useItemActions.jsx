// Everything a host can do to one Catalog item, for all five types. The combined
// Catalog and each type page call this, so no page can be missing an action again
// (the phone Catalog had no Delete at all until 2026-12-26).
//
//   const actions = useItemActions({ items, onChanged });
//   <ItemCard onOpen={actions.opener(item)} onToggle={() => actions.toggle(item)}
//             busy={actions.busyId === item.id} menu={actions.menu(item)} />
//   {actions.dialogs}
//
// items       every item of the page, normalised (catalogModel)
// onChanged   reload the page's rows, without blanking the page
// onPatch     optional (item, fields): show a change before the server answers
// onReorder   optional (kind, ids): the page saves the new order itself
// canReorder  false while the list is filtered: "up" would jump over hidden items
// from        where the editors' Back and Save return to
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Copy, Ellipsis, ExternalLink, Link2, SquarePen, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  svcToggle, svcDuplicate, svcDelete, updateProduct, deleteProduct, updateCourse, deleteCourse,
  updateHostCoupon, deleteHostCoupon, updateMembershipTier, deleteMembershipTier, reorderCatalog,
} from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import useIsMobile from '../../hooks/useIsMobile';
import MoreMenu from '../../components/community/MoreMenu';
import KeptSheet from '../../components/dashboard/ui/KeptSheet';
import { ConfirmSheet, cn } from '../../components/dashboard/ui';
import { toastError } from '../../utils/toastError';
import { ADD_ROUTE, HOME_OF, REORDERABLE, TYPE_LABEL, byHostOrder, editHref, moveId, publicPath } from './catalogModel';
import { priceFacts, stateWord } from './itemFacts';

// One call per type, all existing endpoints.
const TOGGLE = {
  service: (it) => svcToggle(it.id),
  product: (it) => updateProduct(it.id, { is_active: !it.active }),
  course: (it) => updateCourse(it.id, { is_active: !it.active }),
  coupon: (it) => updateHostCoupon(it.id, { active: !it.active }),
  membership: (it) => updateMembershipTier(it.id, { status: it.active ? 'draft' : 'live' }),
};
const DELETE = {
  service: (it) => svcDelete(it.id),
  product: (it) => deleteProduct(it.id),
  course: (it) => deleteCourse(it.id),
  coupon: (it) => deleteHostCoupon(it.id),
  membership: (it) => deleteMembershipTier(it.id),
};

// What an unfinished product still needs, in the editor's own words.
const PRODUCT_FIELDS = {
  title: 'Title', type: 'Type', price: 'Price', short_description: 'Short Summary',
  long_description: 'Overview', included_items: "What's Included", faqs: 'FAQs', file_url: 'File delivery',
};

const toggledMessage = (it) => {
  if (it.kind === 'coupon') return `${it.title} is ${it.active ? 'paused' : 'active'}`;
  if (it.kind === 'membership') return `${it.title} is ${it.active ? 'a draft' : 'live'}`;
  return it.active ? `${it.title} is hidden from your page` : `${it.title} is on your page`;
};

const plural = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

/** Why an item that people already hold can't go, and what to do instead. */
const keptReason = (it) => {
  const n = it.used;
  if (it.kind === 'service') return `${plural(n, 'booking uses', 'bookings use')} this service, so its records have to stay.${it.active ? ' Hide it and no one new can book it.' : ''}`;
  if (it.kind === 'coupon') return `This code has been used on ${plural(n, 'booking', 'bookings')}.${it.active ? ' Pause it and no one else can use it.' : ''}`;
  return `${plural(n, 'person has', 'people have')} bought this.${it.active ? ' Hide it and they keep their access, but no one new can buy it.' : ' They keep their access.'}`;
};
const VERB = { coupon: 'Pause it', membership: 'Archive it' };
// Nobody holds it, as far as we know. A tier's members aren't in the list, so it says so.
const NOBODY = { service: 'No one has booked it yet.', product: 'No one has bought it yet.', course: 'No one has bought it yet.', coupon: 'No one has used it yet.' };

export default function useItemActions({ items, onChanged, onPatch, onReorder, canReorder = true, from }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const phone = useIsMobile('(max-width: 1023px)'); // KeptSheet's own line between sheet and dialog
  const [busyId, setBusyId] = useState(null);
  const [menuId, setMenuId] = useState(null);
  const [deleting, setDeleting] = useState(null); // { item, reason } — reason: why it can't be deleted
  const nav = from ? { state: { from } } : undefined;

  const toggle = async (it) => {
    setBusyId(it.id);
    onPatch?.(it, { active: !it.active });
    try {
      await TOGGLE[it.kind](it);
      toast.success(toggledMessage(it));
      await onChanged();
    } catch (err) {
      onPatch?.(it, { active: it.active });
      const errors = err.response?.status === 422 && err.response?.data?.errors;
      if (it.kind === 'product' && !it.active && errors?.length) {
        const fields = errors.map((e) => PRODUCT_FIELDS[e.field?.split('[')[0]] || e.message);
        navigate(editHref(it), { state: { ...nav?.state, enableFields: [...new Set(fields)] } });
        return;
      }
      toastError(err, 'Could not change that. Try again.'); // a plan limit links to Pro
    } finally { setBusyId(null); }
  };

  const duplicate = async (it) => {
    // Products and courses open as an unsaved copy; a service is copied on the server.
    if (it.kind !== 'service') { navigate(ADD_ROUTE[it.kind], { state: { ...nav?.state, duplicateId: it.id } }); return; }
    setBusyId(it.id);
    try {
      await svcDuplicate(it.id);
      toast.success(`Copied ${it.title}. The copy starts hidden.`);
      await onChanged();
    } catch (err) {
      toastError(err, 'Could not duplicate that service.'); // a plan limit links to Pro
    } finally { setBusyId(null); }
  };

  const copy = async (text, done) => {
    try { await navigator.clipboard.writeText(text); toast.success(done); }
    catch { toast.error('Could not copy. Try again.'); }
  };

  const remove = async (it) => {
    try {
      const { data } = (await DELETE[it.kind](it)) || {};
      // A service with bookings is hidden, not deleted, and the server says so.
      toast.success(data?.deactivated ? data.message : `${TYPE_LABEL[it.kind]} deleted`);
      setDeleting(null);
      await onChanged();
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 409 && data?.message) { setDeleting({ item: it, reason: data.message }); return; }
      setDeleting(null);
      toastError(err, 'Could not delete that. Try again.');
    }
  };

  // The way out when it can't be deleted: hide, pause or archive.
  const retire = async (it) => {
    if (it.kind !== 'membership') { setDeleting(null); await toggle(it); return; }
    try {
      await updateMembershipTier(it.id, { status: 'archived' });
      toast.success(`${it.title} is archived`);
      setDeleting(null);
      await onChanged();
    } catch (err) {
      setDeleting(null);
      toastError(err, 'Could not archive that. Try again.');
    }
  };

  const orderOf = (kind) => items.filter((i) => i.kind === kind).sort(byHostOrder).map((i) => i.id);
  const move = async (it, by) => {
    const ids = orderOf(it.kind);
    const at = ids.indexOf(it.id);
    const next = moveId(ids, at, at + by);
    if (next.join() === ids.join()) return;
    if (onReorder) { onReorder(it.kind, next); return; }
    setBusyId(it.id);
    try { await reorderCatalog(it.kind, next); await onChanged(); }
    catch (err) { toastError(err, 'Could not save the new order.'); }
    finally { setBusyId(null); }
  };

  const listOf = (it) => {
    const href = publicPath(it, user?.username);
    return [
      it.kind !== 'coupon' && { label: 'Edit', icon: SquarePen, onSelect: () => navigate(editHref(it), nav) },
      href && { label: 'View on your page', icon: ExternalLink, href },
      href && { label: 'Copy link', icon: Link2, onSelect: () => copy(`${window.location.origin}${href}`, 'Link copied') },
      it.kind === 'coupon' && { label: 'Copy code', icon: Copy, onSelect: () => copy(it.title, 'Code copied') },
      ADD_ROUTE[it.kind] && REORDERABLE.includes(it.kind) && { label: 'Duplicate', icon: Copy, onSelect: () => duplicate(it) },
      { label: 'Delete', icon: Trash2, danger: true, onSelect: () => setDeleting({ item: it, reason: it.used > 0 ? keptReason(it) : null }) },
    ].filter(Boolean);
  };

  const menu = (it) => (phone ? (
    <button type="button" aria-label={`More actions for ${it.title}`} aria-haspopup="dialog" onClick={() => setMenuId(it.id)}
      className="mt-btn mt-btn--ghost mt-iconbtn shrink-0"><Ellipsis size={24} aria-hidden="true" /></button>
  ) : <MoreMenu label={`More actions for ${it.title}`} items={listOf(it)} size="m" />);

  // A discount has no editor: on a phone its card opens the menu, elsewhere the Discounts page.
  const opener = (it) => {
    if (it.kind !== 'coupon') return () => navigate(editHref(it), nav);
    if (phone) return () => setMenuId(it.id);
    return from ? () => navigate(HOME_OF.coupon) : undefined;
  };

  const open = items.find((i) => i.id === menuId);
  const ids = open && canReorder && REORDERABLE.includes(open.kind) ? orderOf(open.kind) : [];
  const row = 'flex min-h-12 w-full items-center gap-3.5 rounded-sm px-2 text-left text-base font-medium text-ink transition-colors active:bg-pink-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';
  const step = 'flex h-11 items-center justify-center gap-2 rounded-sm bg-cream text-sm font-semibold text-maroon transition-colors active:bg-blush disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose';

  const target = deleting?.item;
  const one = target ? (target.kind === 'membership' ? 'tier' : TYPE_LABEL[target.kind].toLowerCase()) : '';
  const blocked = !!deleting?.reason;
  // Already hidden, paused or archived: nothing left to offer, so it is a notice.
  const canRetire = blocked && (target.kind === 'membership' ? !target.archived : target.active && !target.ended);

  const dialogs = (
    <>
      <KeptSheet open={phone && !!open} onClose={() => setMenuId(null)} title={open?.title}
        sub={open && [priceFacts(open).big, stateWord(open)].join(' · ')}>
        {open && listOf(open).map(({ label, icon: Icon, href, danger, onSelect }) => {
          const body = <><Icon className="h-[22px] w-[22px] shrink-0 text-maroon" strokeWidth={2} aria-hidden="true" />{label}</>;
          const close = () => setMenuId(null);
          if (href) return <a key={label} href={href} target="_blank" rel="noreferrer" onClick={close} className={cn(row, 'no-underline')}>{body}</a>;
          return (
            <div key={label}>
              {danger && ids.length > 1 && (
                <div className="grid grid-cols-2 gap-2 py-2">
                  <button type="button" disabled={ids[0] === open.id || busyId === open.id} onClick={() => move(open, -1)} className={step}><ArrowUp size={18} aria-hidden="true" /> Move up</button>
                  <button type="button" disabled={ids[ids.length - 1] === open.id || busyId === open.id} onClick={() => move(open, 1)} className={step}><ArrowDown size={18} aria-hidden="true" /> Move down</button>
                </div>
              )}
              <div className={cn(danger && 'mt-1 border-t border-neutral-200 pt-1')}>
                <button type="button" onClick={() => { close(); onSelect(); }} className={cn(row, danger && 'font-semibold text-maroon')}>{body}</button>
              </div>
            </div>
          );
        })}
      </KeptSheet>

      <ConfirmSheet open={!!deleting} danger
        title={blocked ? `This ${one} can't be deleted` : `Delete ${one}?`}
        message={blocked ? deleting.reason : target && `“${target.title}” will be gone for good. ${NOBODY[target.kind] || 'If anyone has ever joined it, you can archive it instead.'}`}
        confirmLabel={!blocked ? 'Delete' : canRetire ? VERB[target.kind] || 'Hide it' : 'Got it'}
        cancelLabel={blocked && !canRetire ? null : 'Cancel'}
        onConfirm={() => (!blocked ? remove(target) : canRetire ? retire(target) : setDeleting(null))}
        onClose={() => setDeleting(null)} />
    </>
  );

  return { toggle, menu, opener, dialogs, busyId };
}
