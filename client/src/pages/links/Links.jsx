import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowRight, ArrowUpRight, Check, Link2, Share } from 'lucide-react';
import Seo from '../../components/common/Seo';
import Dialog from '../../components/community/Dialog';
import { ogCard } from '../../config/ogImages';
import { subscribeNewsletter } from '../../services/api';
import { SITE_URL, breadcrumbJsonLd, organizationJsonLd } from '../../utils/seo';
import { toastError } from '../../utils/toastError';
import SlotCard from './SlotCard';
import { DEMO, FEEDS, LINKS, SOCIALS, SPOTLIGHT } from './linksData';
import './links.css';

/**
 * /links — Meeticulous's own link-in-bio page, for the Instagram, LinkedIn and YouTube bios.
 * Design: designs/link-in-bio/HANDOFF.md. No hover lift or shadow anywhere on it (founder rule).
 * It carries its own top bar and footer, so App.jsx drops the site's.
 */
const CANONICAL = `${SITE_URL}/links`;

const Go = ({ to, href, children, ...rest }) => (to
  ? <Link to={to} {...rest}>{children}</Link>
  : <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>{children}</a>);

async function copyLink() {
  try {
    await navigator.clipboard.writeText(CANONICAL);
    toast.success('Link copied');
  } catch (err) { toastError(err, 'Could not copy the link'); }
}

async function shareLink() {
  if (!navigator.share) { copyLink(); return; }
  try { await navigator.share({ url: CANONICAL, title: 'Meeticulous' }); } catch { /* share sheet dismissed */ }
}

function Feed() {
  const [tab, setTab] = useState('guides');
  const [openItem, setOpenItem] = useState(null);
  const feed = FEEDS.find((f) => f.key === tab);

  return (
    <section className="lib-feed" aria-label="Posts and guides">
      <div className="lib-tabs" role="group" aria-label="Choose a channel">
        {FEEDS.map((f) => (
          <button key={f.key} type="button" className="lib-tab" aria-pressed={f.key === tab} onClick={() => setTab(f.key)}>{f.label}</button>
        ))}
      </div>
      <div className="lib-tiles">
        {feed.items.map((item) => {
          const inner = (
            <>
              <span className="lib-tile__kicker">{item.kicker}</span>
              <span className="lib-tile__title">{item.title}</span>
              <span className="lib-tile__foot">{item.foot}{item.href ? <ArrowUpRight size={14} aria-hidden="true" /> : <ArrowRight size={14} aria-hidden="true" />}</span>
            </>
          );
          const className = `lib-tile lib-tile--${item.tone}`;
          return item.href
            ? <Go key={item.title} href={item.href} className={className}>{inner}</Go>
            : <button key={item.slug} type="button" className={className} aria-haspopup="dialog" onClick={() => setOpenItem(item)}>{inner}</button>;
        })}
      </div>
      {openItem && (
        <Dialog title={openItem.title} onClose={() => setOpenItem(null)}>
          <p className="mt-dialog__body">{openItem.body}</p>
          <Link className="mt-btn mt-btn--block" to={`/blog/${openItem.slug}`}>Read the guide</Link>
        </Dialog>
      )}
    </section>
  );
}

function Capture() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | done | error
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    if (state === 'sending') return;
    setState('sending');
    try {
      await subscribeNewsletter(email.trim(), { interest: 'links-page' });
      setState('done');
    } catch (err) {
      setError(err?.response?.data?.message || 'Could not subscribe right now. Please try again.');
      setState('error');
    }
  };

  return (
    <section className="lib-card lib-capture" aria-labelledby="lib-capture-title">
      <h2 id="lib-capture-title" className="lib-title">Booking tips, not too often.</h2>
      <p className="lib-meta">Practical notes on pricing, no-shows and turning followers into paid bookings.</p>
      {state === 'done'
        ? <p role="status" className="lib-capture__done">You’re subscribed. Look out for a welcome email from us.</p>
        : (
          <form className="lib-form" onSubmit={submit} noValidate>
            <label className="mt-input">
              <span className="sr-only">Email address</span>
              <input type="email" inputMode="email" autoComplete="email" required placeholder="you@email.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={state === 'error' || undefined} aria-describedby={state === 'error' ? 'lib-capture-error' : undefined} />
            </label>
            <button type="submit" className="mt-btn" disabled={state === 'sending' || !email.trim()}>{state === 'sending' ? 'Subscribing…' : 'Subscribe'}</button>
          </form>
        )}
      {state === 'error' && <p id="lib-capture-error" role="alert" className="text-sm text-error-fg">{error}</p>}
      <Link className="lib-community" to="/community">
        <img src="/icons/links/nav-chat-active.svg" alt="" width="20" height="20" />
        <span>Talk to other hosts in the Community</span>
        <strong>Join <ArrowRight size={14} aria-hidden="true" /></strong>
      </Link>
    </section>
  );
}

export default function Links() {
  const [status, setStatus] = useState('Free demos, online');

  return (
    <div className="lib">
      <Seo
        title="Meeticulous Links: Book a Demo, Guides & Socials"
        description="Every Meeticulous link in one place: get your booking page, pick a live demo time, read guides on clients and payments, and follow us."
        canonical={CANONICAL}
        image={ogCard('links')}
        jsonLd={[organizationJsonLd(), breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Links', path: '/links' }] })]}
      />
      <div className="lib-thread" aria-hidden="true"><img src="/brand/ds/02-ee/mt-ee-thread-rose.svg" alt="" width="820" height="101" /></div>

      <div className="lib-shell">
        <div className="lib-bar">
          <span className="lib-pill lib-pill--status"><span className="lib-dot" aria-hidden="true" /><span className="lib-pill__text">{status}</span></span>
          <button type="button" className="lib-pill" onClick={copyLink} aria-label="Copy link"><Link2 size={16} aria-hidden="true" /><span>Copy<span className="lib-wide"> link</span></span></button>
          <button type="button" className="lib-pill lib-pill--round" onClick={shareLink} aria-label="Share this page"><Share size={16} aria-hidden="true" /></button>
        </div>

        <header className="lib-head">
          <img src="/brand/ds/01-logo/app/mt-app-rounded-primary.svg" alt="" width="72" height="72" />
          <h1 className="lib-name">
            <img src="/brand/ds/01-logo/wordmark/mt-wordmark-full-color.svg" alt="Meeticulous" className="lib-wordmark" />
            <span className="lib-verified" role="img" aria-label="Verified"><Check size={12} strokeWidth={3} aria-hidden="true" /></span>
          </h1>
          <p className="lib-handle">meeticulous.com/links</p>
          <p className="lib-headline">Get booked. Get paid. <em>Skip asking for anything and everything.</em></p>
          <p className="lib-bio">Booking pages, UPI payments and calendar sync for doctors, coaches and independent experts.</p>
          <nav className="lib-socials" aria-label="Social links">
            {SOCIALS.map(({ label, icon, ...link }) => (
              <Go key={label} {...link} className="lib-social" aria-label={label} title={label}><img src={icon} alt="" width="20" height="20" /></Go>
            ))}
          </nav>
        </header>

        <nav className="lib-links" aria-label="Main links">
          {LINKS.map((l) => (
            <Link key={l.to} to={l.to} className={`lib-link${l.primary ? ' lib-link--primary' : ''}`}>
              <span className="lib-link__icon"><img src={l.icon} alt="" width="18" height="18" /></span>
              <span className="lib-link__copy"><strong>{l.title}</strong><span>{l.sub}</span></span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          ))}
        </nav>

        <section className="lib-card lib-spot" aria-labelledby="lib-spot-title">
          <div>
            <p className="lib-spot__meta"><span className="lib-new">{SPOTLIGHT.badge}</span>{SPOTLIGHT.overline}</p>
            <h2 id="lib-spot-title" className="lib-title">{SPOTLIGHT.title}</h2>
            <p className="lib-meta">{SPOTLIGHT.desc}</p>
            <Link className="mt-btn mt-btn--s mt-btn--onbrand" to={SPOTLIGHT.to}>{SPOTLIGHT.cta}<ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="lib-pass" aria-hidden="true"><img src={SPOTLIGHT.icon} alt="" width="24" height="24" /><span /><span /></div>
        </section>

        <SlotCard {...DEMO} onStatus={setStatus} />

        <hr className="lib-rule" />
        <Feed />
        <Capture />

        <footer className="lib-footer">
          <Link to="/" aria-label="Meeticulous home"><img src="/brand/ds/01-logo/mark/mt-ee-mark-primary.svg" alt="" /></Link>
          <p><Link to="/privacy">Privacy</Link> · <Link to="/terms">Terms</Link></p>
        </footer>
      </div>
    </div>
  );
}
