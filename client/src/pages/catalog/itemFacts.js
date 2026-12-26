// What a Catalog card says: its price lines and its on/off words. One place, so the
// combined Catalog and the five type pages can never word the same item differently.
import { inr } from '../../components/dashboard/ui/v2';

const money = (n) => inr(n, { decimals: n % 1 !== 0 });

/** Price: what the host set, and under it what the server says it comes to. Never worked out here. */
export const priceFacts = (item) => {
  if (item.kind === 'coupon') return { big: item.meta, small: item.minAmount ? `On bookings over ${money(item.minAmount)}` : null };
  if (item.kind === 'membership') return { big: item.price === null ? 'Free' : `${inr(item.price)}/mo`, small: null };
  if (item.priceOnRequest) return { big: 'Price on request', small: 'Guests book, then you agree a price' };
  const g = item.guestTotal;
  if (!item.price) return { big: 'Free', small: g ? `Guests pay a ${money(g)} Platform Fee` : null };
  // A paid service shows what the HOST gets (price less Meeticulous's commission,
  // server-computed host_earnings); products and courses still show the guest total.
  if (item.kind === 'service') {
    const e = item.hostEarnings;
    const x = item.hostExtraTds;
    return {
      big: inr(item.price),
      small: e !== null && e !== undefined ? `You'll get ${money(e)}` : null,
      note: x ? `Extra TDS until you add your PAN: ${money(x)}` : null,
    };
  }
  return { big: inr(item.price), small: g && g > item.price ? `Guests pay ${money(g)}` : null };
};

/** What the switch means: a discount is on or paused, a tier live or draft, the rest on the page or hidden. */
export const stateWord = (it) => {
  if (it.kind === 'coupon') return it.ended ? 'Expired' : it.active ? 'Active' : 'Paused';
  if (it.kind === 'membership') {
    if (it.archived) return 'Archived';
    if (!it.active) return 'Draft';
    return it.programLive === false ? 'Ready, membership not live' : 'Live';
  }
  return it.active ? 'On your page' : 'Hidden';
};

export const switchLabel = (it) => {
  if (it.kind === 'coupon') return `${it.active ? 'Pause' : 'Turn on'} ${it.title}`;
  if (it.kind === 'membership') return it.active ? `Move ${it.title} to draft` : `Publish ${it.title}`;
  return `${it.active ? 'Hide' : 'Show'} ${it.title} on your page`;
};
