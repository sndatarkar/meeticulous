import MembershipPrice from '../membership/Odometer';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, ArrowUpRight, Clock, CreditCard, FileText, Lock, MessageCircle, RefreshCw, Ticket, Users, XCircle } from 'lucide-react';
import { billingView, formatInr, normBilling } from '../../utils/membershipPricing';
import { relTime } from '../../utils/relTime';
import { BenefitList, BillingToggle, dropsForTier } from './MembershipUi';
import { inOrder } from '../../utils/membershipCompare';
import PassHero from '../membership/PassHero';
import { PASS_FAMILIES, passKey } from '../../utils/passStyles';

// DEV only: ?pass=<family-colourway> previews one style; ?cycle=1 rotates through
// all 12 every 10s. Never active in a production build.
const DEV_KEYS = PASS_FAMILIES.flatMap((f) => f.colourways.map((c) => passKey(f.id, c)));
import { passView } from '../../utils/memberPass';
import firstNameOf from '../../utils/firstName';

const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : null;

// Local layout previews only. Real member posts always take precedence.
function previewPosts(tiers, viewerTierId) {
  const viewer = tiers.find(t => t.id === viewerTierId);
  return [
    ['Founding', 'Your 1:1 checklist', 2],
    ['Premium', 'Design a URL shortener', 6],
    ['Subscriber', 'Interview prep AMA', 18],
    ['Founding', 'Portfolio review notes', 28],
    ['Premium', 'Developer resume kit', 48],
    ['Subscriber', 'Pitch your first project', 72],
  ].flatMap(([name, title, hours]) => {
    const target = tiers.find(t => t.name === name);
    if (!target) return [];
    return [{
      id: `preview-${hours}`,
      title,
      created_at: new Date(Date.now() - hours * 3600000).toISOString(),
      audience: target.type === 'free' ? 'free_subscribers' : 'tier',
      audience_tier_id: target.id,
      locked: !viewer || Number(viewer.price_inr || 0) < Number(target.price_inr || 0),
    }];
  });
}

export default function MembershipDetail({ host, data, tier, tierSlug, services = [] }) {
  const sessions = services.filter(service => service.slug).slice(0, 3);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [billing, setBilling] = useState(normBilling(params.get('billing')));
  const { program, tiers = [], posts = [], viewer_membership: mine } = data;
  const view = billingView(tier, billing);
  const base = `/${host.username}/membership`;
  const held = mine?.tier_id === tier.id;
  const ordered = inOrder(tiers);
  const below = ordered.filter((t) => t.type === 'free' ? tier.type !== 'free' : Number(t.price_inr) < Number(tier.price_inr)).pop();
  // The tier's pass: the viewer's own (active state, numbers) or a preview.
  const pass = passView({
    tier, program, host: { name: host.name, username: host.username, avatar_url: host.profile_image || null },
    membership: held ? mine : null, billing,
  });
  const memberPosts = dropsForTier(posts, tiers, tier);
  const drops = import.meta.env.DEV && host.username === 'aastha-nikhare' && !memberPosts.length
    ? dropsForTier(previewPosts(tiers, mine?.tier_id), tiers, tier)
    : memberPosts;
  const hero = useRef(null);
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    if (held || !hero.current || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      setPastHero(entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(hero.current);
    return () => observer.disconnect();
  }, [held]);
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
      <p className="ph-buy-note"><b>Your plan</b> · {view.free ? 'Free' : heldBilling}</p>
      {renews && <p className="ph-buy-note">{mine.cancel_at_period_end ? 'Ends' : 'Renews'} {renews}</p>}
      {mine.pass_id && <p className="ph-buy-note">Pass ID {mine.pass_id}{pass.seat ? ` · ${pass.seat}` : ''}</p>}
      <Link to="/user/memberships" className="ph-join">Manage membership</Link>
    </>
  ) : (
    <>
      {/* Always a monthly rate; yearly says how it is billed. */}
      <div className="ph-buy-price">
        <strong><MembershipPrice value={view.free ? 'Free' : formatInr(view.perMonth)} /></strong>
        <span>{view.free ? '/ forever' : '/ month'}</span>
      </div>
      <p className="ph-buy-note">
        {view.free ? 'No card needed' : view.billing === 'yearly' ? `Billed yearly · ${view.label}` : 'Billed monthly'}
      </p>
      <button type="button" className="ph-join" disabled={tier.seats?.full || tier.opening_soon} onClick={checkout}>{tier.opening_soon ? 'Opening soon' : tier.seats?.full ? 'Tier full' : view.free ? 'Join free' : 'Subscribe'}</button>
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
          <div className="mp-hero" ref={hero}>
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

          {tier.benefits?.length > 0 && (
            <section className="mp-panel mp-benefits" aria-labelledby="mp-benefits">
              <h2 id="mp-benefits">What you get</h2>
              {below && <p className="mp-benefits-below">Everything in {below.name}, and:</p>}
              <BenefitList benefits={tier.benefits} max={Infinity} />
            </section>
          )}

          <div className="mp-details">
            <section className="mp-panel" aria-labelledby="mp-access">
              <h2 id="mp-access">{held ? 'Your membership' : 'Membership access'}</h2>
              <InfoRow icon={Users} title="Members-only posts">
                Read posts {firstNameOf(host.name)} shares with {tier.name} members{view.free ? '.' : ' and lower tiers.'}
              </InfoRow>
              <InfoRow icon={MessageCircle} title="Community discussions">
                Join the conversation on posts you can access.
              </InfoRow>
              <InfoRow icon={Ticket} title="Digital membership pass">
                {held ? 'This page shows your pass and membership status.' : 'Return to this page after joining to see your active pass.'}
              </InfoRow>
            </section>

            <section className="mp-panel" aria-labelledby="mp-billing">
              <h2 id="mp-billing">{view.free ? 'Your free plan' : 'Billing & cancellation'}</h2>
              {view.free ? (
                <>
                  <InfoRow icon={CreditCard} title="Free to join">No payment details needed.</InfoRow>
                  <InfoRow icon={XCircle} title="Leave anytime">Access ends when you leave the tier.</InfoRow>
                </>
              ) : (
                <>
                  <InfoRow icon={CreditCard} title="Payment via Razorpay">
                    {held ? heldBilling + ' subscription' : view.label + (view.billing === 'yearly' ? ' per year' : ' per month')}
                  </InfoRow>
                  <InfoRow icon={RefreshCw} title={held && mine.cancel_at_period_end ? 'Renewal cancelled' : 'Automatic renewal'}>
                    {renews ? (mine.cancel_at_period_end ? 'Access ends ' : 'Next renewal ') + renews
                      : `Renews ${held ? heldBilling.toLowerCase() : view.billing} until cancelled.`}
                  </InfoRow>
                  <InfoRow icon={XCircle} title="Cancellation">
                    Cancel in My Memberships. Access continues until the paid period ends.
                  </InfoRow>
                </>
              )}
            </section>
          </div>

          {drops.length > 0 && (
            <section className="mp-panel mp-recent" aria-labelledby="mp-posts">
              <h2 id="mp-posts">Recent member posts</h2>
              <ul>
                {drops.slice(0, 4).map(post => {
                  const accessible = !post.locked && post.url;
                  const row = (
                    <>
                      {post.locked ? <Lock size={16} aria-label="Locked" /> : <FileText size={16} aria-hidden="true" />}
                      <strong>{post.title || post.teaser || (!post.locked && post.body) || 'Member update'}</strong>
                      {post.created_at && <time dateTime={post.created_at}>{relTime(post.created_at)}</time>}
                      {accessible && <ArrowRight size={16} aria-hidden="true" />}
                    </>
                  );
                  return <li key={post.id}>{accessible ? <Link to={post.url}>{row}</Link> : <div>{row}</div>}</li>;
                })}
              </ul>
            </section>
          )}
          {sessions.length > 0 && (
            <section className="mp-panel mp-live" aria-labelledby="mp-live-title">
              <div className="mp-live-heading">
                <h2 id="mp-live-title">Live with {firstNameOf(host.name)}</h2>
                <Link to={`/${host.username}`} aria-label="View all services">
                  View all <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
              <p>Book a one-to-one session separately from your membership.</p>
              <div className="mp-slots">
                {sessions.map(service => (
                  <SessionCard key={service.slug} service={service} username={host.username} />
                ))}
              </div>
            </section>
          )}
        </div>

      </div>
    </div>

      {/* Outside .mp-enter: its transform would pin this fixed bar to the wrapper. */}
      {!held && !tier.seats?.full && !tier.opening_soon && pastHero && (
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


function SessionCard({ service, username }) {
  const price = service.price_on_request ? 'On request' : Number(service.price) > 0 ? formatInr(service.price) : 'Free';
  return (
    <Link to={`/${username}/${service.slug}`} className="mp-slot">
      <strong>{service.title}</strong>
      {service.duration > 0 && <span className="mp-slot-duration"><Clock size={16} aria-hidden="true" />{service.duration} min</span>}
      <div className="mp-slot-price">{price}<ArrowUpRight size={24} aria-hidden="true" /></div>
    </Link>
  );
}

function InfoRow({ icon: Icon, title, children }) {
  return (
    <div className="mp-info-row">
      <span><Icon size={20} aria-hidden="true" /></span>
      <div>
        <h3>{title}</h3>
        <p>{children}</p>
      </div>
    </div>
  );
}
