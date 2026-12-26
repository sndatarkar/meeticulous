// The one card for everything a host sells: the combined Catalog and the five type
// pages, phone and desktop. Same facts, same order, same actions; only the layout
// changes. Phone: photo beside the words. From `sm`: photo on top.
//
// The body opens the item, the switch turns it on or off, and ⋯ (`menu`, from
// useItemActions) holds the rest. `media` swaps the picture; `children` adds lines.
import { useState } from 'react';
import { CalendarClock, FileDown, BookOpen, Users, TicketPercent } from 'lucide-react';
import { Toggle, cn } from '../../components/dashboard/ui/v2';
import { priceFacts, stateWord, switchLabel } from './itemFacts';

export const TYPE_ICON = { service: CalendarClock, product: FileDown, course: BookOpen, membership: Users, coupon: TicketPercent };

const DOTS = { backgroundImage: 'url(/brand/ds/03-patterns/mt-pattern-dots-on-blush.svg)', backgroundSize: '44px' };

/** The item's photo, or its type on a white disc over the dots pattern (tone on tone). */
const Media = ({ item }) => {
  const Icon = TYPE_ICON[item.kind] || CalendarClock;
  const [broken, setBroken] = useState(false);
  if (item.image && !broken) {
    return <img src={item.image} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover" />;
  }
  return (
    <span aria-hidden="true" className="grid h-full w-full place-items-center bg-blush" style={DOTS}>
      <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-maroon sm:h-16 sm:w-16">
        <Icon className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2} />
      </span>
    </span>
  );
};

export default function ItemCard({ item, eyebrow, media, onOpen, onToggle, busy = false, menu, children, bodyProps }) {
  const { big, small, note } = priceFacts(item);
  const Body = onOpen ? 'button' : 'div';
  return (
    // No overflow-hidden here: it would cut off the desktop ⋯ menu.
    <article className="flex h-full min-w-0 flex-col rounded-xl bg-white">
      <Body {...(onOpen ? { type: 'button', onClick: onOpen } : {})} {...bodyProps}
        className={cn('flex min-w-0 flex-1 items-center gap-3.5 rounded-t-xl p-3.5 text-left sm:flex-col sm:items-stretch sm:gap-0 sm:p-0',
          onOpen && 'transition-colors duration-150 hover:bg-pink-50 active:bg-pink-50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose')}>
        <span className={cn('block h-[92px] w-[92px] shrink-0 overflow-hidden rounded-md sm:aspect-[16/9] sm:h-auto sm:w-full sm:rounded-b-none sm:rounded-t-xl',
          item.kind === 'coupon' && 'sm:hidden')}>
          {media || <Media item={item} />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col sm:px-5 sm:pb-4 sm:pt-4">
          {eyebrow && <span className="hidden text-[13px] font-semibold text-faint sm:block">{eyebrow}</span>}
          <span className="line-clamp-2 font-display text-[17px] font-bold leading-snug text-ink [overflow-wrap:anywhere] sm:text-lg">{item.title}</span>
          {item.detail && <span className="mt-0.5 text-[13px] text-muted">{item.detail}</span>}
          <span className="mt-1 font-display text-xl font-extrabold tabular-nums text-maroon sm:mt-2 sm:text-[22px]">{big}</span>
          {small && <span className="text-[13px] text-faint">{small}</span>}
          {note && <span className="text-[13px] text-muted">{note}</span>}
          {children}
        </span>
      </Body>
      <footer className="flex items-center justify-between gap-2 border-t border-neutral-200 py-1 pl-3.5 pr-2 sm:pl-5">
        <label className="flex min-h-11 min-w-0 items-center gap-2.5 text-sm font-semibold text-muted">
          <Toggle checked={item.active && !item.ended} disabled={busy || item.ended} onChange={onToggle} label={switchLabel(item)} />
          <span aria-hidden="true" className="min-w-0">{stateWord(item)}</span>
        </label>
        {menu}
      </footer>
    </article>
  );
}

/** Cards in a grid: one per row on a phone, then two, then three. */
export const ItemGrid = ({ label, children }) => (
  <ul aria-label={label} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">{children}</ul>
);
