import { useId, useState } from 'react';
import { APP_COSTS, ASSUMPTIONS, monthlyCost } from '../../data/bookingAppCosts';
import ScrollTable from './ScrollTable';

// "What will each app cost me a month?" for the paid-booking comparison post.
// Client-side only, nothing stored. The first render (bookings 50 × ₹1,000) is what
// the prerender bakes, so crawlers see a full table too.

const inr = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const GROUPS = [
  { key: 'booking', label: 'Client pays by UPI when booking' },
  { key: 'link', label: 'No UPI at booking: separate payment link' },
];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

const PaidBookingCostCalculator = () => {
  const id = useId();
  const [bookings, setBookings] = useState(50);
  const [price, setPrice] = useState(1000);
  const revenue = bookings * price;
  const groups = GROUPS.map((g) => ({
    ...g,
    rows: APP_COSTS.filter((app) => app.group === g.key)
      .map((app) => ({ app, ...monthlyCost(app, bookings, price) }))
      .sort((a, b) => (a.total ?? Infinity) - (b.total ?? Infinity)),
  }));

  return (
    <section aria-labelledby={`${id}-t`} className="mt-8 rounded-xl border border-neutral-200 bg-white px-5 py-5 sm:px-6">
      <h3 id={`${id}-t`} className="font-display text-lg font-extrabold tracking-tight text-maroon">Cost calculator</h3>
      <p className="mt-1 text-[14px] leading-relaxed text-muted">
        Change the numbers to match your practice. Everything is worked out in your browser; nothing is saved or sent.
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="mt-field" htmlFor={`${id}-b`}>
          <span className="mt-label">Paid bookings a month</span>
          <span className="mt-input">
            <input id={`${id}-b`} type="number" inputMode="numeric" min="1" max="2000" value={bookings}
              onChange={(e) => setBookings(clamp(Math.round(Number(e.target.value)), 1, 2000))} />
          </span>
        </label>
        <label className="mt-field" htmlFor={`${id}-p`}>
          <span className="mt-label">Average fee per booking (₹)</span>
          <span className="mt-input">
            <span className="mt-affix" aria-hidden="true">₹</span>
            <input id={`${id}-p`} type="number" inputMode="numeric" min="50" max="100000" step="50" value={price}
              onChange={(e) => setPrice(clamp(Math.round(Number(e.target.value)), 50, 100000))} />
          </span>
        </label>
      </div>
      <p className="mt-4 text-[14px] text-ink" aria-live="polite">
        Bookings worth <strong>{inr(revenue)}</strong> a month. Cheapest first in each group:
      </p>
      <ScrollTable label="Monthly cost by app">
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="bg-blush">
              <th scope="col" className="px-3 py-2.5 text-left text-[13px] font-semibold text-maroon">App (plan)</th>
              <th scope="col" className="px-3 py-2.5 text-right text-[13px] font-semibold text-maroon">Monthly cost</th>
              <th scope="col" className="px-3 py-2.5 text-right text-[13px] font-semibold text-maroon">% of bookings</th>
              <th scope="col" className="px-3 py-2.5 text-right text-[13px] font-semibold text-maroon">You keep</th>
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.key}>
              <tr><th colSpan={4} scope="colgroup" className="px-3 pb-1.5 pt-4 text-left text-[12px] font-semibold uppercase tracking-wide text-muted">{g.label}</th></tr>
              {g.rows.map(({ app, plan, total }) => (
                <tr key={`${app.name}-${app.tiers[0].plan}`}>
                  <th scope="row" className="px-3 py-2.5 text-left font-medium text-maroon">
                    {app.name} <span className="font-normal text-muted">({plan || app.tiers.at(-1).plan})</span>
                  </th>
                  {total == null
                    ? <td colSpan={3} className="px-3 py-2.5 text-right text-muted">Over this plan's booking limit</td>
                    : (
                      <>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink">{inr(total)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink">{((total / revenue) * 100).toFixed(1)}%</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-ink">{inr(revenue - total)}</td>
                      </>
                    )}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </ScrollTable>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">{ASSUMPTIONS}</p>
    </section>
  );
};

export default PaidBookingCostCalculator;
