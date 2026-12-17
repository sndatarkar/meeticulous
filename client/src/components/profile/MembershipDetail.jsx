// /:username/membership/:tierSlug — one tier on one page: the digital member pass,
// what unlocks on day one (real data only; a module with nothing to show is left
// out), and a sticky plan + checkout card. For a member holding this tier it is
// their pass: active state, renewal date, manage link (the Member Hub).
import Odometer from '../membership/Odometer';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowUpCircle, CreditCard, FileText, Image as ImageIcon, Lock, RefreshCw, ShieldCheck, Users, XCircle } from 'lucide-react';
import { billingView, formatInr, normBilling } from '../../utils/membershipPricing';
import { relTime } from '../../utils/relTime';
import { BillingToggle, dropsForTier } from './MembershipUi';
import PassHero from '../membership/PassHero';
import { PASS_FAMILIES, passKey } from '../../utils/passStyles';

// DEV only: ?pass=<family-colourway> previews one style; ?cycle=1 rotates through
// all 12 every 10s. Never active in a production build.
const DEV_KEYS = PASS_FAMILIES.flatMap((f) => f.colourways.map((c) => passKey(f.id, c)));
import { passView } from '../../utils/memberPass';
import firstNameOf from '../../utils/firstName';

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

export default function MembershipDetail({ host, data, tier, tierSlug, services = [] }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [billing, setBilling] = useState(normBilling(params.get('billing')));
  const { program, tiers = [], posts = [], viewer_membership: mine, member_count: memberCount = 0 } = data;
  const view = billingView(tier, billing);
  const base = `/${host.username}/membership`;
  const held = mine?.tier_id === tier.id;
  // The tier's pass: the viewer's own (active state, numbers) or a preview.
  const pass = passView({
    tier, program, host: { name: host.name, username: host.username, avatar_url: host.profile_image || null },
    membership: held ? mine : null, billing,
  });
  const drops = dropsForTier(posts, tiers, tier);
  const live = services.filter((s) => s.slug).slice(0, 4);
  const checkout = () => navigate(`${base}/${tierSlug}/checkout?billing=${view.billing}`);

  // Landing here straight from a successful checkout (?welcome=1): say so once.
  const welcomed = useRef(false);
  useEffect(() => {
    if (held && params.get('welcome') && !welcomed.current) {
      welcomed.current = true;
      toast.success(`You're in. Your ${tier.name} pass is active.`);
    }
  }, [held, params, tier.name]);

  const renews = held && mine?.current_period_end ? fmtDate(mine.current_period_end) : null;
  const heldBilling = mine?.billing_cadence === 'annual' ? 'Yearly' : 'Monthly';

  const buy = held ? (
    <>
      <p className="ph-buy-note"><b>Your plan</b> · {heldBilling}</p>
      {renews && <p className="ph-buy-note">{mine.cancel_at_period_end ? 'Ends' : 'Renews'} {renews}</p>}
      {mine.pass_id && <p className="ph-buy-note">Pass ID {mine.pass_id}{pass.seat ? ` · ${pass.seat}` : ''}</p>}
      <Link to="/user/memberships" className="ph-join">Manage membership</Link>
    </>
  ) : (
    <>
      {/* Always a monthly rate; yearly says how it is billed. */}
      <div className="ph-buy-price">
        <strong><Odometer value={view.free ? 'Free' : formatInr(view.perMonth)} /></strong>
        <span>{view.free ? '/ forever' : '/ month'}</span>
      </div>
      <p className="ph-buy-note">
        {view.free ? 'No card needed' : view.billing === 'yearly' ? `Billed yearly · ${view.label}` : 'Billed monthly'}
      </p>
      <button type="button" className="ph-join" onClick={checkout}>{view.free ? 'Join free' : 'Subscribe'}</button>
    </>
  );
  const [devKey, setDevKey] = useState(() => (import.meta.env.DEV ? params.get('pass') : null));
  const devCycle = import.meta.env.DEV && !!params.get('cycle');
  useEffect(() => {
    if (!devCycle) return undefined;
    setDevKey((k) => k || DEV_KEYS[0]);
    const id = setInterval(() => setDevKey((k) => DEV_KEYS[(DEV_KEYS.indexOf(k) + 1) % DEV_KEYS.length]), 10000);
    return () => clearInterval(id);
  }, [devCycle]);
  const heroView = devKey && DEV_KEYS.includes(devKey) ? { ...pass, styleKey: devKey } : pass;
  const seats = tier.seats || {};
  // Only facts on the hero (seats left); the host's marketing badge stays on the listing.
  const badges = seats.showLeft ? [`${seats.left} of ${tier.max_members} left`] : [];
  const crumb = (
    <Link to={base} className="ph-crumb-link">
      <ArrowLeft size={16} aria-hidden="true" />
      <span className="mp-crumb-long">All memberships</span>
      <span className="mp-crumb-short">All tiers</span>
      <span aria-hidden="true">/</span>
      <b>{tier.name}</b>
    </Link>
  );

  return (
    <>
    <div className="mp-enter">

      <div className="mp-detail mp-detail--solo">
        <div className="min-w-0">
          {/* The hero: the whole membership in one card, in the tier's pass colours. */}
          <div className="mp-hero">
            {devKey && (
              <p style={{ position: 'fixed', left: 16, bottom: 16, zIndex: 60, margin: 0, padding: '6px 12px', borderRadius: 'var(--radius-pill)', background: 'var(--mt-ink)', color: 'var(--mt-white)', fontSize: 13, fontWeight: 700 }}>
                {DEV_KEYS.indexOf(devKey) + 1}/12 · {devKey}
              </p>
            )}
            <PassHero
              view={heroView}
              description={tier.description || program?.blurb}
              badges={badges}
              buy={buy}
              buyTop={held || view.free ? null : view.hasYearly
                ? <BillingToggle view={view} onChange={setBilling} small label={`${tier.name} billing`} />
                : <span className="ph-cycle">Monthly</span> /* no yearly price: say so where the switch would sit */}
              crumb={crumb}
              headingId={`tier-${tier.id}-title`}
            />
          </div>

          {/* Below the hero: what is inside (drops + community), live sessions, and
              how paying works — one calm column of white cards, no repeated pass colour. */}
          <section className="mp2-sec" aria-labelledby="mp2-inside">
            <div className="mp2-head">
              <h2 id="mp2-inside" className="mp2-h">{held ? 'Unlocked for you' : 'What you unlock on day 1'}</h2>
            </div>
            <div className="mp2-grid">
              <div className="mp2-card mp2-card--drops">
                <div className="mp2-card-head">
                  <span className="mp2-ico" aria-hidden="true"><FileText size={18} /></span>
                  <div>
                    <h3 className="mp2-card-h">{drops.length ? `${drops.length} member ${drops.length === 1 ? 'drop' : 'drops'}` : 'Member drops'}</h3>
                    <p className="mp2-card-sub">{held ? 'Everything posted for members, open now.' : 'The full archive opens the moment you join.'}</p>
                  </div>
                </div>
                {drops.length > 0 ? (
                  <ul className="mp2-list">
                    {drops.slice(0, 4).map((d) => {
                      const Icon = d.media?.length ? ImageIcon : FileText;
                      const row = (
                        <>
                          <Icon size={16} aria-hidden="true" className="mp2-list-ico" />
                          <span className="mp2-list-t">{d.title || d.teaser || d.body || 'Member update'}</span>
                          <span className="mp2-list-m">
                            {d.locked && <Lock size={13} aria-label="Locked" />}
                            {d.created_at ? relTime(d.created_at) : ''}
                          </span>
                        </>
                      );
                      return (
                        <li key={d.id}>
                          {!d.locked && d.url ? <Link to={d.url} className="mp2-list-row">{row}</Link> : <div className="mp2-list-row">{row}</div>}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mp2-empty">New drops land here as {firstNameOf(host.name)} posts them.</p>
                )}
              </div>

              <div className="mp2-card mp2-card--community">
                <span className="mp2-ico" aria-hidden="true"><Users size={18} /></span>
                <h3 className="mp2-card-h">Private community</h3>
                {memberCount > 0 && (
                  <p className="mp2-stat"><b>{Number(memberCount).toLocaleString('en-IN')}</b> members inside</p>
                )}
                <p className="mp2-card-sub">Members-only posts and replies from {host.name}.</p>
              </div>
            </div>
          </section>

          {live.length > 0 && (
            <section className="mp2-sec" aria-labelledby="mp2-live">
              <div className="mp2-head">
                <h2 id="mp2-live" className="mp2-h">Live with {firstNameOf(host.name)}</h2>
                <p className="mp2-sub">Book a one-to-one session when you need it.</p>
              </div>
              <div className="mp-slots mp2-slots">
                {live.map((s) => (
                  <Link key={s.id || s.slug} to={`/${host.username}/${s.slug}`} className="mp-slot">
                    <strong>{s.title}</strong>
                    <span>{s.duration ? `${s.duration} min` : 'Session'}{Number(s.price) > 0 ? ` · ${formatInr(s.price)}` : ' · Free'}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* How paying, renewing and leaving work — facts of the Razorpay flow as built
              (cancel at period end, prorated upgrades, past_due grace). */}
          <section className="mp2-sec" aria-labelledby="mp2-pay">
            <div className="mp2-head">
              <h2 id="mp2-pay" className="mp2-h">{view.free ? 'Good to know' : 'Payments & cancelling'}</h2>
            </div>
            <ul className="mp2-facts">
              {(view.free ? [
                [ShieldCheck, 'No card needed'],
                [XCircle, 'Leave anytime'],
                [ArrowUpCircle, 'Move up to paid anytime'],
              ] : [
                [CreditCard, 'UPI, cards & net banking via Razorpay'],
                [RefreshCw, `Auto-renews ${view.billing === 'yearly' ? 'yearly' : 'monthly'}`],
                [XCircle, 'Cancel anytime, no further charges'],
                [ArrowUpCircle, 'Upgrade: pay only the difference'],
                [ShieldCheck, 'Grace period if a payment fails'],
              ]).map(([Icon, text]) => (
                <li key={text}><span className="mp2-ico" aria-hidden="true"><Icon size={18} /></span><span>{text}</span></li>
              ))}
            </ul>
          </section>
        </div>

      </div>
    </div>

      {/* Outside .mp-enter: its transform would pin this fixed bar to the wrapper. */}
      {!held && (
        <div className="mp-bar">
          <div>
            <b>{view.free ? 'Free' : view.short}</b>{' '}
            <span>· {view.free ? 'no card needed' : 'cancel anytime'}</span>
          </div>
          <button type="button" className="mp-btn" onClick={checkout}>{view.free ? 'Join free' : 'Subscribe'}</button>
        </div>
      )}
    </>
  );
}
