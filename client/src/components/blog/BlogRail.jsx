// The pieces around a blog post: contents list, author card, sign-up ad.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Globe } from 'lucide-react';
import { FOUNDER } from '../../data/pageReviews';
import { TESTIMONIALS } from '../../data/testimonials';
import { cleanSlug, saveHeroSlug } from '../../utils/heroSlug';
import { ICON_LINKEDIN, ICON_X } from './shareIcons';
import { PRICES } from '../../data/plans.js';

// The section being read is the last heading above this line (px from the top).
const READING_LINE = 120;

// Each row in the contents list is one line, cut with an ellipsis; the section being read
// opens to its full title. The row's height moves between the two, so nothing jumps.
const OPEN_MS = 220; // matches --dur-base
const ROW_PX = 30; // a one-line row: 6px + 18px line + 6px, as in blogPost.css .bp-toc a
const still = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const TocRow = ({ open, children }) => {
  const clip = useRef(null);
  const text = useRef(null);
  const first = useRef(true);

  useLayoutEffect(() => {
    const box = clip.current;
    const words = text.current;
    if (!box || !words) return undefined;
    // First paint: no animation, just the right state.
    if (first.current) {
      first.current = false;
      words.classList.toggle('is-cut', !open);
      return undefined;
    }
    const from = box.offsetHeight;
    // The full title has to be laid out to measure it, opening or closing.
    words.classList.remove('is-cut');
    const to = open ? words.offsetHeight : parseFloat(getComputedStyle(words).lineHeight) || from;
    const settle = () => {
      box.style.height = '';
      words.classList.toggle('is-cut', !open);
    };
    if (from === to || still()) { settle(); return undefined; }
    box.style.height = `${from}px`;
    void box.offsetHeight; // start the move from where the row is now
    box.style.height = `${to}px`;
    // A timer, not transitionend: it also fires when the row is off screen or the tab is hidden.
    const done = setTimeout(settle, OPEN_MS + 40);
    return () => clearTimeout(done);
  }, [open]);

  return (
    <span ref={clip} className="bp-toc__clip">
      <span ref={text} className="bp-toc__text">{children}</span>
    </span>
  );
};

export const BlogToc = ({ headings }) => {
  const [active, setActive] = useState(0);
  const [offset, setOffset] = useState(0);
  // After a click the page glides past other headings; hold the clicked row open until it
  // stops, so the rows in between don't open and close one after another.
  const held = useRef({ until: 0, timer: 0 });

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = 0;
      headings.forEach((h, i) => {
        const el = document.getElementById(h.id);
        if (el && el.getBoundingClientRect().top <= READING_LINE) current = i;
      });
      setActive(current);
    };
    const hold = held.current;
    const onScroll = () => {
      if (hold.until) {
        // Released 150ms after the last scroll event, or after 2s if the page never moves.
        clearTimeout(hold.timer);
        hold.timer = setTimeout(() => { hold.until = 0; update(); }, 150);
        if (Date.now() < hold.until) return;
        hold.until = 0;
      }
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); clearTimeout(hold.timer); };
  }, [headings]);

  // Every row above the open one is a single line, so the marker's place is known before
  // the rows finish moving: it travels with them instead of chasing them.
  useEffect(() => { setOffset(active * ROW_PX); }, [active]);

  return (
    <nav className="bp-toc" aria-label="On this page">
      <p className="mt-overline mb-3 text-maroon">On this page</p>
      <div className="relative">
        <span className="bp-toc__mark" aria-hidden="true" style={{ transform: `translateY(${offset}px)` }} />
        <ol>
          {headings.map((h, i) => (
            <li key={h.id}>
              <a href={`#${h.id}`} onClick={() => { held.current.until = Date.now() + 2000; setActive(i); }} title={i === active ? undefined : h.label} aria-current={i === active ? 'true' : undefined}>
                <TocRow open={i === active}>{i + 1}. {h.label}</TocRow>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
};

const profile = (host) => FOUNDER.sameAs.find((u) => u.includes(host));
const Solid = ({ d, size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={d} /></svg>
);
const AUTHOR_LINKS = [
  { label: 'Meeticulous profile', href: FOUNDER.path, icon: <img src="/brand/ds/02-ee/mt-ee-maroon.svg" alt="" width="18" height="11.5" className="h-[11.5px] w-auto" /> },
  { label: 'LinkedIn', href: profile('linkedin.com'), icon: <Solid d={ICON_LINKEDIN} size={15} /> },
  { label: 'X', href: profile('x.com'), icon: <Solid d={ICON_X} size={14} /> },
  { label: 'Website', href: profile('shubhamdatarkar.com'), icon: <Globe size={16} aria-hidden="true" /> },
];

// Founder-written posts only: nobody else has a portrait or bio on file.
export const AuthorCard = () => (
  <section aria-label="About the author" className="my-8 grid gap-5 rounded-xl border border-neutral-200 bg-white px-5 py-4 sm:grid-cols-[120px_1fr]">
    <img src="/blog/author-shubham-240.webp" alt="Shubham N Datarkar" width="120" height="120" loading="lazy"
      className="mt-0.5 h-[120px] w-[120px] rounded-md object-cover" />
    <div>
      <p className="flex flex-wrap items-baseline gap-1.5">
        <span className="font-display text-[19px] font-extrabold tracking-tight text-maroon">Shubham N Datarkar</span>
        <span className="text-[13px] font-semibold text-muted">· Author</span>
      </p>
      <div className="-ml-1.5 mb-1 flex items-center text-maroon">
        {AUTHOR_LINKS.map((l) => (
          <a key={l.label} href={l.href} aria-label={l.label} title={l.label}
            {...(l.href.startsWith('/') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
            className="grid h-7 min-w-7 place-items-center rounded-full px-1.5 transition-colors hover:text-maroon-dark">
            {l.icon}
          </a>
        ))}
      </div>
      <p className="text-[13px] leading-relaxed text-ink">
        He is Founder and CEO of Meeticulous, building appointment booking with {PRICES.proCut} appointment commission on Pro for
        coaches, clinics, consultants and independent professionals. Writes about Time and Money.
      </p>
    </div>
  </section>
);

// The ad on phones and tablets: inside the article, and the whole card is one link.
export const BlogInlineAd = () => (
  <Link to="/become-a-host" className="bp-inad">
    <span className="bp-inad__text">
      <span className="font-display text-[26px] font-extrabold leading-[1.08] tracking-tight text-white sm:text-[32px]">
        Stop chasing DMs. <span className="whitespace-nowrap text-pink">Get booked.</span>
      </span>
      <span className="mt-2 text-[15px] leading-snug text-blush">One link for your bookings, payments and reminders. Free to start.</span>
      <span className="bp-inad__cta">Get your booking link <ArrowRight size={18} aria-hidden="true" /></span>
    </span>
    <img src="/blog/mascot-pal.webp" alt="" width="368" height="368" loading="lazy" className="bp-inad__pal" />
  </Link>
);

// A real host's words (data/testimonials.js), not a host count or a result we can't show.
const PROOF = TESTIMONIALS.find((t) => t.name === 'Vishal Chaware') || TESTIMONIALS[0];
const TICKS = ['Google Calendar sync', 'Paid before the call, by UPI or card', `${PRICES.proCut} appointment commission on Pro`];

export const BlogAd = () => {
  const [slug, setSlug] = useState('');
  const navigate = useNavigate();
  const clean = cleanSlug(slug);
  // Same path as the homepage "Claim my link": /become-a-host carries the handle on.
  const claim = (e) => {
    e.preventDefault();
    saveHeroSlug(clean);
    navigate('/become-a-host', { state: { desiredUsername: clean } });
  };
  return (
    <aside className="bp-rail overflow-hidden rounded-xl bg-maroon text-white" aria-label="Start with Meeticulous">
      <div className="flex items-center gap-3 bg-blush px-4 py-3.5 text-ink">
        <img src="/blog/mascot-pal.webp" alt="" width="46" height="46" loading="lazy" className="h-[46px] w-[46px] shrink-0" />
        <figure>
          <blockquote className="text-[13px] font-medium leading-snug">“{PROOF.quote}”</blockquote>
          <figcaption className="mt-1 text-xs text-muted">{PROOF.name}, {PROOF.role}</figcaption>
        </figure>
      </div>
      <form onSubmit={claim} className="p-5">
        <img src="/brand/ds/04-illustrations/mt-illo-payment-dark.svg" alt="" className="float-right mb-2 ml-2.5 w-[66px]" />
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold">
          <span className="h-1.5 w-1.5 rounded-full bg-pink" />Free plan
        </span>
        <h2 className="mt-2.5 font-display text-[21px] font-extrabold leading-tight tracking-tight text-white">
          Get booked &amp; paid in 2 taps
        </h2>
        <ul className="my-3.5 space-y-1.5 text-[13px] text-blush">
          {TICKS.map((t) => (
            <li key={t} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{t}</li>
          ))}
        </ul>
        <label className="bp-handle">
          <span className="sr-only">Your booking link</span>
          <span aria-hidden="true">meeticulous.com/</span>
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="your-name" maxLength={60}
            autoComplete="off" autoCapitalize="none" spellCheck="false" />
        </label>
        <p className="mb-3 mt-1.5 text-xs text-blush">Your link: <strong>{`meeticulous.com/${clean || 'your-name'}`}</strong></p>
        <button type="submit" className="mt-btn mt-btn--onbrand mt-btn--block">Claim your free link</button>
        <Link to="/team/book-a-demo-for-meeticulous" className="mt-3 block rounded-full text-center text-[13px] font-semibold text-blush underline hover:text-white">
          Or book a 15-min demo
        </Link>
      </form>
    </aside>
  );
};
