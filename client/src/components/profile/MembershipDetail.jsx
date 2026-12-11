// /:username/membership/:tierSlug — one tier on one page: the digital member pass,
// what unlocks on day one (real data only; a module with nothing to show is left
// out), and a sticky plan + checkout card. For a member holding this tier it is
// their pass: active state, renewal date, manage link (the Member Hub).
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowUpCircle, CalendarClock, CreditCard, FileText, Image as ImageIcon, Lock, RefreshCw, ShieldCheck, Users, XCircle } from 'lucide-react';
import { billingView, formatInr, normBilling } from '../../utils/membershipPricing';
import { relTime } from '../../utils/relTime';
import { BillingToggle, billingNote, dropsForTier } from './MembershipUi';
import PassHero from '../membership/PassHero';
import { passView } from '../../utils/memberPass';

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
      <BillingToggle view={view} onChange={setBilling} small label={`${tier.name} billing`} />
      <div className="ph-buy-price">
        <strong key={view.billing} className="mp-swap">{view.free ? 'Free' : view.label}</strong>
        <span>{view.unit}</span>
      </div>
      <p className="ph-buy-note">{billingNote(view)}</p>
      <button type="button" className="ph-join" onClick={checkout}>Join {tier.name}</button>
    </>
  );
  const seats = tier.seats || {};
  const badges = [
    ...(tier.badge ? [tier.badge] : []),
    ...(seats.showLeft ? [`${seats.left} of ${tier.max_members} left`] : []),
  ];

  return (
    <>
    <div className="mp-enter">
      <Link to={base} className="mp-crumb">
        <ArrowLeft size={16} aria-hidden="true" />
        <span className="mp-crumb-long">All memberships by {host.name}</span>
        <span className="mp-crumb-short">All tiers</span>
        <span aria-hidden="true">/</span>
        <b>{tier.name}</b>
      </Link>

      <div className="mp-detail mp-detail--solo">
        <div className="min-w-0">
          {/* The hero: the whole membership in one card, in the tier's pass colours. */}
          <div className="mp-hero">
            <PassHero
              view={pass}
              description={tier.description || program?.blurb}
              badges={badges}
              buy={buy}
              headingId={`tier-${tier.id}-title`}
            />
          </div>

          <h2 className="mp-h2">{held ? 'Unlocked for you' : 'Everything unlocked on day 1'}</h2>
          <div className="mp-bento">
            {drops.length > 0 && (
              <section className="mp-tile mp-tile--wide">
                <div className="mp-tile-head">
                  <FileText size={20} aria-hidden="true" />
                  <h3>{drops.length} member {drops.length === 1 ? 'drop' : 'drops'}</h3>
                </div>
                <p>{held ? 'Everything posted for members, open now.' : 'The full archive opens the moment you join.'}</p>
                <div className="mp-drops">
                  {drops.slice(0, 3).map((d) => {
                    const Icon = d.media?.length ? ImageIcon : d.locked ? Lock : FileText;
                    const inner = (
                      <>
                        <Icon size={18} aria-hidden="true" />
                        <span className="min-w-0">
                          <strong>{d.title || d.teaser || d.body || 'Member update'}</strong>
                          {d.created_at && <small>{relTime(d.created_at)}</small>}
                        </span>
                      </>
                    );
                    return !d.locked && d.url ? (
                      <Link key={d.id} to={d.url} className="mp-drop">{inner}</Link>
                    ) : (
                      <div key={d.id} className="mp-drop">{inner}</div>
                    );
                  })}
                </div>
              </section>
            )}

            {live.length > 0 && (
              <section className={`mp-tile ${drops.length ? '' : 'mp-tile--wide'}`}>
                <div className="mp-tile-head">
                  <CalendarClock size={20} aria-hidden="true" />
                  <h3>Live with {host.name.split(' ')[0]}</h3>
                </div>
                <p>Book a session when you need it one to one.</p>
                <div className="mp-slots">
                  {live.map((s) => (
                    <Link key={s.id || s.slug} to={`/${host.username}/${s.slug}`} className="mp-slot">
                      <strong>{s.title}</strong>
                      <span>{s.duration ? `${s.duration} min` : 'Session'}{Number(s.price) > 0 ? ` · ${formatInr(s.price)}` : ' · Free'}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className={`mp-tile ${live.length ? '' : 'mp-tile--wide'}`}>
              <div className="mp-tile-head">
                <Users size={20} aria-hidden="true" />
                <h3>Private member community</h3>
              </div>
              <p>
                Members-only posts and replies from {host.name} in Community
                {memberCount > 0 ? `, with ${Number(memberCount).toLocaleString('en-IN')} members` : ''}.
              </p>
            </section>
          {/* How paying, renewing and leaving work — facts of the Razorpay flow as built
                (cancel at period end, prorated upgrades, past_due grace). */}
            <section className="mp-tile mp-tile--wide mp-howpay">
              <h3 className="mp-howpay-h">{view.free ? 'Good to know' : 'Payments & cancelling'}</h3>
              <ul>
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
                  <li key={text}><Icon size={16} aria-hidden="true" /><span>{text}</span></li>
                ))}
              </ul>
            </section>
          </div>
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
          <button type="button" className="mp-btn" onClick={checkout}>Join now</button>
        </div>
      )}
    </>
  );
}
