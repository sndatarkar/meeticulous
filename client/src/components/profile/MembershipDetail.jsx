// /:username/membership/:tierSlug — one tier on one page: the digital member pass,
// what unlocks on day one (real data only; a module with nothing to show is left
// out), and a sticky plan + checkout card. For a member holding this tier it is
// their pass: active state, renewal date, manage link (the Member Hub).
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowUpCircle, CalendarClock, CreditCard, FileText, Image as ImageIcon, Lock, RefreshCw, ShieldCheck, Users, XCircle } from 'lucide-react';
import { billingView, formatInr, normBilling } from '../../utils/membershipPricing';
import { relTime } from '../../utils/relTime';
import { BillingToggle, billingNote, dropsForTier } from './MembershipUi';
import MemberPass from '../membership/MemberPass';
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
  // Desktop: the pass is as tall as the plan card beside it (and as wide as the
  // column). Phones/tablets stack them, so the pass keeps its card ratio there.
  const asideRef = useRef(null);
  const [passH, setPassH] = useState(null);
  useLayoutEffect(() => {
    const aside = asideRef.current;
    if (!aside || typeof ResizeObserver === 'undefined') return undefined;
    const wide = window.matchMedia('(min-width: 1024px)');
    const sync = () => setPassH(wide.matches ? aside.offsetHeight : null);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(aside);
    wide.addEventListener?.('change', sync);
    return () => { ro.disconnect(); wide.removeEventListener?.('change', sync); };
  }, []);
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

      <div className="mp-detail">
        <div className="min-w-0">
          <div className="mp-hero">
            {/* The full pass design, as wide as the column and as tall as the plan card. */}
            <div className="mp-hero-pass" style={passH ? { height: passH } : undefined}>
              <MemberPass view={pass} fill={!!passH} showPrice={false} showPerks byHost />
            </div>
            <div>
              {/* The pass already shows the tier name; the page heading stays for
                  screen readers and search, hidden from view (no second "Friends"). */}
              <h1 className="mp-vh">{tier.name} — {program?.name || 'membership'} by {host.name}</h1>
              {(tier.description || program?.blurb) && (
                <p className="mp-lede">{tier.description || program.blurb}</p>
              )}
            </div>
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
          </div>
        </div>

        <aside className="mp-summary" ref={asideRef} aria-label={`${tier.name} plan`}>
          <div className="mp-summary-host">
            {host.profile_image
              ? <img src={host.profile_image} alt="" width={40} height={40} />
              : <span className="mp-initial">{host.name?.charAt(0)}</span>}
            <div>
              <b>{tier.name}</b>
              <small>by {host.name}</small>
            </div>
          </div>

          {held ? (
            <>
              <dl className="mp-rows">
                <div><dt>Status</dt><dd>{mine.status === 'past_due' ? 'Payment due' : 'Active'}</dd></div>
                <div><dt>Billing</dt><dd>{view.free ? 'Free' : heldBilling}</dd></div>
                {renews && <div><dt>{mine.cancel_at_period_end ? 'Ends' : 'Renews'}</dt><dd>{renews}</dd></div>}
                {mine.pass_id && <div><dt>Pass ID</dt><dd>{mine.pass_id}</dd></div>}
                {pass.seat && <div><dt>Seat</dt><dd>{pass.seat.replace('Seat ', '')}</dd></div>}
              </dl>
              <Link to="/user/memberships" className="mp-btn mp-btn--block mp-btn--outline">Manage membership</Link>
              <p className="mp-trust">Cancel anytime: access stays until the period you have paid for ends.</p>
            </>
          ) : (
            <>
              <BillingToggle view={view} onChange={setBilling} label={`${tier.name} billing`} />
              <div>
                <div className="mp-price">
                  <strong key={view.billing} className="mp-swap">{view.free ? 'Free' : view.label}</strong>
                  <span>{view.unit}</span>
                </div>
                <p className="mp-note">{billingNote(view)}</p>
              </div>
              <button type="button" className="mp-btn mp-btn--block mp-btn--l" onClick={checkout}>
                {view.free ? `Join ${tier.name} — free` : `Join ${tier.name} — ${view.short}`}
              </button>
              <p className="mp-trust">
                {view.free
                  ? 'No card needed · leave anytime'
                  : 'Instant access · UPI, GPay, PhonePe and cards via Razorpay · cancel in one tap'}
              </p>
            </>
          )}
          {/* How paying, renewing and leaving work — facts of the Razorpay flow as built
              (cancel at period end, prorated upgrades, past_due grace). */}
          <div className="mp-howpay">
            <h3 className="mp-howpay-h">{view.free ? 'Good to know' : 'Payments & cancelling'}</h3>
            <ul>
              {(view.free ? [
                [ShieldCheck, 'No card or payment details needed.'],
                [XCircle, 'Leave any time from Your memberships.'],
                [ArrowUpCircle, 'Move up to a paid tier whenever you like.'],
              ] : [
                [CreditCard, 'Paid securely through Razorpay: UPI AutoPay, cards or net banking.'],
                [RefreshCw, `Renews automatically every ${view.billing === 'yearly' ? 'year' : 'month'}; the next date is always in Your memberships.`],
                [XCircle, "Cancel in one tap. You're not charged again, and access stays until the paid period ends."],
                [ArrowUpCircle, 'Move up a tier any time and pay only the difference for the days left.'],
                [ShieldCheck, 'If a payment fails, your access stays on for a short grace period while you fix it.'],
              ]).map(([Icon, text]) => (
                <li key={text}><Icon size={16} aria-hidden="true" /><span>{text}</span></li>
              ))}
            </ul>
          </div>
        </aside>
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
