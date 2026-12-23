// /:username/membership when `membership_storefront_v2` is on. The pass cards are the same ones
// (ProfileMembership); around them: one billing switch for the page, the comparison table, how
// billing works in plain words, and the terms. Everything is read from the tiers, so the page
// cannot promise something the tier editor does not say.
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Minus } from 'lucide-react';
import { ProfileMembership } from './ProfileTabs';
import { BillingToggle } from './MembershipUi';
import { billingView, normBilling } from '../../utils/membershipPricing';
import { compareRows, inOrder } from '../../utils/membershipCompare';
import { MEMBERSHIP_TERMS_PATH } from '../../config/membershipTerms';
import '../../styles/membershipStorefront.css';

const Mark = ({ state }) => {
  if (state === 'coming') return <span className="ms-coming">Coming</span>;
  return state === 'yes'
    ? <><Check size={20} strokeWidth={2} className="ms-yes" aria-hidden="true" /><span className="sr-only">Included</span></>
    : <><Minus size={20} strokeWidth={2} className="ms-no" aria-hidden="true" /><span className="sr-only">Not included</span></>;
};

const RowName = ({ row }) => <>{row.text}{row.note && <small>{row.note}</small>}</>;

function Compare({ tiers, billing }) {
  const ordered = inOrder(tiers);
  const rows = compareRows(tiers);
  // On a phone one tier shows at a time. Start on the first paid one: it is the question.
  const [pick, setPick] = useState(() => Math.max(0, ordered.findIndex((t) => t.type !== 'free')));
  if (!rows.length || ordered.length < 2) return null;
  const price = (t) => billingView(t, billing).short;
  return (
    <section className="ms-block" aria-labelledby="ms-compare">
      <h2 id="ms-compare" className="hp-section-title">What each tier gives you</h2>
      <p className="ms-sub">Each tier includes everything in the ones before it. &ldquo;Coming&rdquo; means it is planned and not ready yet.</p>
      <div className="ms-table-wrap">
        <table className="ms-table">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Benefit</span></th>
              {ordered.map((t) => <th key={t.id} scope="col">{t.name}<small>{price(t)}</small></th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.from}-${r.text}`}>
                <th scope="row"><RowName row={r} /></th>
                {ordered.map((t, i) => <td key={t.id}><Mark state={r.cells[i]} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ms-phone">
        <div className="ms-pick" role="group" aria-label="Tier to look at">
          {ordered.map((t, i) => (
            <button key={t.id} type="button" aria-pressed={i === pick} onClick={() => setPick(i)}>{t.name}</button>
          ))}
        </div>
        <p className="ms-pick-price" aria-live="polite"><b>{ordered[pick].name}</b> · {price(ordered[pick])}</p>
        <ul className="ms-list">
          {rows.map((r) => (
            <li key={`${r.from}-${r.text}`} data-state={r.cells[pick]}>
              <span><RowName row={r} /></span><span className="ms-mark"><Mark state={r.cells[pick]} /></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

const BILLING = [
  ['Cancel', 'No more charges. You keep everything until the end of the period you have paid for.'],
  ['End now', 'After cancelling you can also end it at once. Access stops that day, and the days left are not refunded.'],
  ['Payment failed', 'Razorpay tries again on its own. Your access stays open for 3 days after the period ends while it does.'],
  ['Ended', 'Your paid access is over and nothing more is charged. If there is a free tier, you move to it.'],
  ['Refunds', 'Memberships are not refundable. If you are charged by mistake, such as twice for one period, we return that charge.'],
];

export default function MembershipStorefront({ data, host, updated, onReload }) {
  const [params] = useSearchParams();
  const [billing, setBilling] = useState(normBilling(params.get('billing')));
  const { program, tiers = [] } = data;
  const anyPaid = tiers.some((t) => t.type !== 'free');
  const yearly = tiers.map((t) => billingView(t, billing)).find((v) => v.hasYearly);
  const best = Math.max(0, ...tiers.map((t) => billingView(t, 'yearly').savingsPct || 0));

  return (
    <div className="ms">
      <header className="ms-intro">
        {updated}
        <h1>{program?.name || 'Membership'}</h1>
        {program?.tagline && <p className="ms-tagline">{program.tagline}</p>}
        {program?.blurb && <p className="ms-blurb">{program.blurb}</p>}
        <p className="ms-by">By {host.name}. Powered by Meeticulous.</p>
        {yearly && (
          <div className="ms-switch">
            <BillingToggle view={yearly} onChange={setBilling} label="Billing" />
            {best > 0 && <span>Yearly saves up to {best}%</span>}
          </div>
        )}
      </header>

      <ProfileMembership data={data} onReload={onReload} billing={billing} />
      <Compare tiers={tiers} billing={billing} />

      {anyPaid && (
        <section className="ms-block" aria-labelledby="ms-billing">
          <h2 id="ms-billing" className="hp-section-title">How billing works</h2>
          <p className="ms-sub">Paid tiers renew by themselves through UPI AutoPay or card until you cancel. You can change tier, change how you pay, or cancel from Your memberships.</p>
          <dl className="ms-terms">
            {BILLING.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}
          </dl>
          <p className="ms-links">
            <Link to={MEMBERSHIP_TERMS_PATH}>Membership terms</Link>
            <Link to="/refund">Refunds and cancellation</Link>
            <Link to="/help">Get help</Link>
          </p>
        </section>
      )}
    </div>
  );
}
