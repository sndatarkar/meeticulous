// Profile visibility: Listed, Hidden (link only) or Closed (page and new sales off).
// Closing asks first. `value` / `onChange` use the profile fields is_indexable + page_closed.
import { useState } from 'react';
import { Select } from './ui';
import ConfirmSheet from './ui/ConfirmSheet';

const CLOSED_HINT = 'Your page, services, products, courses and memberships close to the public. Buyers and members keep access, existing bookings stay, and memberships keep renewing.';
const HIDDEN_HINT = 'Hidden removes you from Explore, on-site search and search engines (noindex). Your booking link keeps working — anyone you share it with can still book you.';

const LISTED_HINT = 'Guests can find you on Meeticulous and on Google.';

export const visibilityHint = (v) => (v.page_closed ? CLOSED_HINT : v.is_indexable ? LISTED_HINT : HIDDEN_HINT);

export default function ProfileVisibility({ id, value, onChange }) {
  const [asking, setAsking] = useState(false);
  const current = value.page_closed ? 'closed' : value.is_indexable ? 'listed' : 'hidden';

  const pick = (next) => {
    if (next === 'closed') { if (current !== 'closed') setAsking(true); return; }
    onChange({ is_indexable: next === 'listed', page_closed: false });
  };

  return (
    <>
      <Select id={id} aria-label="Profile visibility" value={current} onChange={(e) => pick(e.target.value)}>
        <option value="listed">Listed — discoverable in Explore &amp; search (default)</option>
        <option value="hidden">Hidden — reachable only by direct link</option>
        <option value="closed">Closed — page and new sales off</option>
      </Select>
      <ConfirmSheet open={asking} title="Close your page?" message={CLOSED_HINT}
        confirmLabel="Close my page" cancelLabel="Keep it open"
        onConfirm={() => { onChange({ page_closed: true }); setAsking(false); }}
        onClose={() => setAsking(false)} />
    </>
  );
}
