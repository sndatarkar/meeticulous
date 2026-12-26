import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Link2, Search } from 'lucide-react';
import { AUTHOR, blogAuthor } from '../data/blogPosts';
import { isRetiredPath } from '../data/retiredPosts';
import { POST_LANG } from '../data/postLang';
import { getBlogBySlug } from '../services/api';
import { isNotFoundError } from '../utils/fetchError';
import ErrorPage from './ErrorPage';
import Seo from '../components/common/Seo';
import { SITE_URL, resolveBlogSeo, articleGraphJsonLd } from '../utils/seo';
import RelatedPosts from '../components/blog/RelatedPosts';
import LinkPreview from '../components/blog/LinkPreview';
import { AuthorCard, BlogAd, BlogInlineAd, BlogToc } from '../components/blog/BlogRail';
import BlogComments from '../components/blog/BlogComments';
import ScrollTable from '../components/blog/ScrollTable';
import PaidBookingCostCalculator from '../components/blog/PaidBookingCostCalculator';
import RateCalculator from '../components/blog/RateCalculator';
import MessageCard from '../components/common/MessageCard';
import { BlogReactions, useBlogComments } from '../components/blog/BlogEngagement';
import { headingsOf } from '../components/blog/blogHeadings';
import { ICON_LINKEDIN, ICON_X, linkedinShare, xShare } from '../components/blog/shareIcons';
import { EeStroke } from '../components/loaders/MeeticulousLoader';
import { prerendered } from '../services/prerenderData';
import { DEFAULT_THEME_COLOR } from '../utils/themeUtils';
import { blogImageProps } from '../utils/blogImage';
import '../components/blog/blogPost.css';

// /blog/:slug — the post page (approved design, 2026-12-14). A centred maroon hero
// with the image straddling its lower edge, then three columns on desktop: contents
// list, article, sign-up ad. Smaller screens get BlogInlineAd inside the article instead.

const ACCENT = DEFAULT_THEME_COLOR; // --mt-maroon, links and markers

// Which of the six official illustrations fits the post (slug → name). Lives here,
// not in the DB, because the page renders from the API and `blogs` has no column
// for it. Unlisted posts keep `availability`. Never draw new ones (BRAND_RULES).
const HERO_ILLO = {
  'paid-appointment-booking-apps-india': 'payment',
  'digital-products': 'payment',
  'how-to-sell-digital-products-online': 'payment',
  'best-platform-to-sell-digital-products-india': 'payment',
  'how-to-create-digital-products': 'live',
  'digital-product-ideas-india': 'live',
  'how-to-market-digital-products': 'reminder',
  'how-to-get-clients': 'group',
  'how-to-get-clients-for-digital-marketing': 'group',
  'how-to-get-clients-as-a-freelancer': 'availability',
  'how-to-get-clients-for-web-development': 'availability',
  'how-to-get-clients-for-ca-firm': 'reschedule',
  'how-to-get-coaching-clients': 'group',
  'how-to-get-international-clients': 'payment',
  'how-to-get-interior-design-clients': 'availability',
  'how-to-ask-customers-for-reviews': 'reminder',
  'how-to-thank-customers-for-feedback': 'reminder',
  'how-to-ask-clients-for-feedback': 'reminder',
  'seo-marketing-for-law-firms': 'reschedule',
  'digital-marketing-for-architects': 'group',
  'content-marketing-for-financial-advisors': 'payment',
  'how-to-become-freelance-personal-trainer': 'live',
  'how-to-start-online-yoga-classes': 'live',
};
export const heroIllo = (slug) => `/brand/ds/04-illustrations/mt-illo-${HERO_ILLO[slug] || 'availability'}-light.svg`;

// The image shows whole, never cropped. No image → the post's illustration on blush.
const HeroImage = ({ post }) => {
  const [peek, setPeek] = useState(true);
  useEffect(() => {
    const onScroll = () => setPeek(window.scrollY <= 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <div className="bp-hero px-5 sm:px-6">
      <div className={`bp-hero__card ${peek ? 'is-peek' : ''}`}>
        {post.image
          ? <div>
              {/* Blog art is 3:2; width/height hold its space until it loads. */}
              <img {...blogImageProps(post.image, '(min-width: 896px) 832px, calc(100vw - 56px)')}
                alt={post.title} width="1600" height="1067" fetchPriority="high" className="h-auto w-full" />
            </div>
          : (
            <div className="grid place-items-center bg-blush px-8 py-10 sm:py-12">
              <img src={heroIllo(post.slug)} alt="" width="320" height="320" className="h-auto w-full max-w-[200px] sm:max-w-[280px]" />
            </div>
          )}
      </div>
    </div>
  );
};

// Inline rich-text: turn [label](href) into links. Internal hrefs ('/x') use
// the SPA router (no full reload); external ('http…') open in a new, safe tab.
// Anything without a link token passes straight through as plain text.
// Bold is <b>…</b> (rendered as <strong>; links inside it still work).
// ponytail: links + <b> only — no italic/other markup, which the copy doesn't need.
// Colour is per-category, so it stays inline; the underline-wipe and the
// +100 weight live in .blog-link (index.css) — a pseudo/background effect
// CSS has to own.
const linkStyle = (accent) => ({ color: accent });
export const rich = (text, accent) => {
  if (typeof text !== 'string' || (text.indexOf('](') === -1 && text.indexOf('<b>') === -1)) return text;
  const re = /<b>(.+?)<\/b>|\[([^\]]+)\]\(([^)\s]+)\)/g;
  const out = [];
  let last = 0;
  let m;
  let k = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [full, bold, label, href] = m;
    const st = linkStyle(accent);
    out.push(
      bold !== undefined ? <strong key={k++}>{rich(bold, accent)}</strong>
      : isRetiredPath(href) ? label // the post it pointed at is gone: keep the words, drop the link
      : href.startsWith('/')
        ? <Link key={k++} to={href} style={st} className="blog-link">{label}</Link>
        : <a key={k++} href={href} target="_blank" rel="noopener noreferrer" style={st} className="blog-link">{label}</a>,
    );
    last = m.index + full.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

// ── Body block renderer ─────────────────────────────────────────────
const copyText = (text, done) => navigator.clipboard?.writeText(text).then(
  () => toast.success(done),
  () => toast.error('Couldn’t copy'),
);

const ShareIcon = ({ href, label, d }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={label}
    className="bp-tip grid h-9 w-9 place-items-center rounded-full border border-neutral-200 bg-white text-maroon transition-colors hover:border-maroon hover:bg-blush">
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true"><path d={d} /></svg>
  </a>
);

const Quote = ({ block, url }) => (
  <figure className="bp-quote my-9 rounded-xl border border-neutral-200 bg-white px-6 py-6 sm:px-9">
    <blockquote className="relative text-lg font-semibold leading-snug text-ink sm:text-xl">{block.quote}</blockquote>
    <figcaption className="mt-4 flex flex-wrap items-center justify-between gap-3 text-[13px] text-muted">
      <span>{block.cite}</span>
      <span className="flex items-center gap-2">
        <button type="button" onClick={() => copyText(block.quote, 'Quote copied')} className="mt-btn mt-btn--ghost mt-btn--s">Copy quote</button>
        <ShareIcon href={linkedinShare(url)} label="Share on LinkedIn" d={ICON_LINKEDIN} />
        <ShareIcon href={xShare(url, block.quote)} label="Share on X" d={ICON_X} />
      </span>
    </figcaption>
  </figure>
);

const DataTable = ({ table }) => {
  const [q, setQ] = useState('');
  const needle = q.trim().toLowerCase();
  const rows = needle ? table.rows.filter((r) => r.join(' ').toLowerCase().includes(needle)) : table.rows;
  return (
    <div className="mt-8">
      {table.rows.length >= 4 && (
        <label className="mt-input mb-3 ml-auto max-w-[260px]">
          <Search size={16} className="text-muted" aria-hidden="true" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter rows" aria-label="Filter table rows" />
        </label>
      )}
      <ScrollTable label={table.head.join(', ')}>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-blush">
              {table.head.map((h, i) => <th key={i} scope="col" className="px-4 py-3 text-left text-[13px] font-semibold text-maroon">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (ci === 0
                  ? <th key={ci} scope="row" className="px-4 py-3 text-left font-medium leading-relaxed text-maroon">{rich(cell, ACCENT)}</th>
                  : <td key={ci} className="px-4 py-3 leading-relaxed text-ink">{rich(cell, ACCENT)}</td>
                ))}
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={table.head.length} className="px-4 py-5 text-muted">No rows match “{q}”.</td></tr>}
          </tbody>
        </table>
      </ScrollTable>
    </div>
  );
};

const H2 = 'mt-14 font-display text-2xl font-extrabold tracking-tight text-maroon sm:text-3xl';
const TEXT = 'text-base leading-[1.75] text-ink sm:text-[17px]';

const Block = ({ block, accent, id, url }) => {
  if (block.h2) {
    return <h2 id={id} className={H2}>{block.h2}</h2>;
  }
  if (block.ul) {
    return (
      <ul className="mt-6 space-y-3.5">
        {block.ul.map((item, i) => (
          <li key={i} className={`flex gap-3 ${TEXT}`}>
            <span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
            <span>{rich(item, accent)}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (block.ol) {
    return (
      <ol className="mt-6 space-y-3.5">
        {block.ol.map((item, i) => (
          <li key={i} className={`flex gap-3 ${TEXT}`}>
            <span className="shrink-0 font-semibold tabular-nums" style={{ color: accent }}>{i + 1}.</span>
            <span>{rich(item, accent)}</span>
          </li>
        ))}
      </ol>
    );
  }
  if (block.steps) {
    return (
      <ol className="mt-7 space-y-5">
        {block.steps.map((item, i) => (
          <li key={i} className={`flex gap-4 ${TEXT}`}>
            <span className="shrink-0 font-mono text-xs font-bold leading-[28px] tabular-nums tracking-wider sm:leading-[29.75px]" style={{ color: accent }}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span>{rich(item, accent)}</span>
          </li>
        ))}
      </ol>
    );
  }
  if (block.quote) return <Quote block={block} url={url} />;
  if (block.table) return <DataTable table={block.table} />;
  // Named interactive widgets; an unknown name renders nothing rather than a stray paragraph.
  if (block.calc === 'session-rate') return <RateCalculator preset={block.preset} />;
  if (block.calc) return block.calc === 'paid-booking-cost' ? <PaidBookingCostCalculator /> : null;
  // Ready-to-send messages with a copy button: {messages:[{title,text,lang?}]}.
  if (block.messages) {
    return (
      <ul className="mt-6 space-y-4">
        {block.messages.map((m) => <MessageCard key={m.title} {...m} />)}
      </ul>
    );
  }
  // A visible jump list of what the post compares; the same items feed the ItemList JSON-LD.
  if (block.itemList) {
    return (
      <nav aria-label={block.itemList.name} className="mt-8 rounded-lg border border-neutral-200 bg-white px-5 py-4 sm:px-6">
        <p className="text-sm font-semibold text-maroon">{block.itemList.name}</p>
        <ol className="mt-2 grid gap-x-6 gap-y-1.5 text-[15px] sm:grid-cols-2">
          {block.itemList.items.map((it, i) => (
            <li key={it.name} className="flex gap-2">
              <span className="w-5 shrink-0 text-right font-semibold tabular-nums text-maroon">{i + 1}.</span>
              <a href={`#${it.anchor}`} className="blog-link" style={{ color: accent }}>{it.name}</a>
            </li>
          ))}
        </ol>
      </nav>
    );
  }
  if (block.cta) {
    return (
      <div className="mt-12 rounded-xl bg-maroon px-6 py-7 text-white sm:px-8">
        <p className="font-display text-2xl font-extrabold tracking-tight">{block.cta.title}</p>
        <p className="mt-2 text-[15px] leading-relaxed text-blush">{block.cta.text}</p>
        <Link to={block.cta.href} className="mt-btn mt-btn--onbrand mt-5">{block.cta.label}</Link>
      </div>
    );
  }
  if (block.info) {
    return (
      <div className="mt-8 rounded-lg bg-blush px-5 py-4 sm:px-6 sm:py-5">
        <p className="text-sm font-semibold text-maroon">{block.info.title}</p>
        <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{rich(block.info.text, accent)}</p>
      </div>
    );
  }
  // A visible Q&A list that doubles as the FAQPage JSON-LD source (see faqsFrom).
  // Native <details> gives us the disclosure behaviour for free, and keeps the
  // answer text in the DOM for crawlers even while collapsed.
  if (block.faq) {
    return (
      <div>
        {id && <h2 id={id} className={`${H2} mb-5`}>{block.faqTitle || 'Common questions'}</h2>}
        {block.faq.map((item, i) => (
          <details key={i} className="mt-3 rounded-lg border border-neutral-200 bg-white px-5 py-4">
            <summary className="cursor-pointer rounded-xs text-[15px] font-semibold text-maroon">{item.q}</summary>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">{rich(item.a, accent)}</p>
          </details>
        ))}
      </div>
    );
  }
  // Inline figure: {img:{src,alt,caption}}. Rounded + hairline border (nothing
  // square), lazy-loaded; optional caption in the dim body colour.
  if (block.img) {
    return (
      <figure className="mt-10">
        <img src={block.img.src} alt={block.img.alt || ''} loading="lazy"
          className="w-full rounded-2xl border border-neutral-200" />
        {block.img.caption && (
          <figcaption className="mt-3 text-sm text-muted">{block.img.caption}</figcaption>
        )}
      </figure>
    );
  }
  return <p className={`mt-6 first:mt-0 ${TEXT}`}>{rich(block.p, accent)}</p>;
};

// Flatten every faq block in a post body into the {q,a} pairs faqJsonLd wants.
// One source: edit the block, and the visible list and the structured data move together.
export const faqsFrom = (body) =>
  (Array.isArray(body) ? body : [])
    .filter((b) => b && Array.isArray(b.faq))
    .flatMap((b) => b.faq)
    .filter((f) => f && f.q && f.a);

// ── Share row ───────────────────────────────────────────────────────
// `url` is the canonical (SITE_URL + path), never window.location: at prerender
// time the page runs on localhost:4173, which got baked into every share link.
export const ShareRow = ({ title, url }) => {
  const links = [
    { label: 'Share on LinkedIn', href: linkedinShare(url), d: ICON_LINKEDIN },
    { label: 'Share on X', href: xShare(url, title), d: ICON_X },
    { label: 'Share on Telegram', href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
      d: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z' },
  ];
  return (
    <div className="flex items-center gap-2">
      {links.map((l) => <ShareIcon key={l.label} {...l} />)}
      <button type="button" onClick={() => copyText(url, 'Link copied')} aria-label="Copy link"
        className="bp-tip grid h-9 w-9 place-items-center rounded-full border border-neutral-200 bg-white text-maroon transition-colors hover:border-maroon hover:bg-blush">
        <Link2 size={16} aria-hidden="true" />
      </button>
    </div>
  );
};

// Byline: the founder links to his profile; any other stored author is plain text
// (no borrowed profile link — blogAuthor in data/blogPosts.js, audit B-2).
// Co-authors (an array) render as "A & B", each linked the same way.
const AuthorLink = ({ author, className, style }) => (Array.isArray(author) ? (
  author.map((a, i) => (
    <span key={a.name}>{i > 0 && <span style={style}> &amp; </span>}<AuthorLink author={a} className={className} style={style} /></span>
  ))
) : author?.url ? (
  <a href={author.url} target="_blank" rel="noopener noreferrer" className={className} style={style}>
    {author.name}
  </a>
) : <span style={style}>{author?.name || 'Meeticulous'}</span>);

const isByFounder = (author) => [].concat(author).some((a) => a?.id === AUTHOR.id);

// Key takeaways: shown only when someone wrote them (`summary` on the post).
const CLOSED_PX = 30;
const Summary = ({ points }) => {
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(CLOSED_PX);
  const listRef = useRef(null);
  const toggle = () => {
    setHeight(open ? CLOSED_PX : listRef.current.scrollHeight);
    setOpen(!open);
  };
  // Open, the box follows its content, so a resize can't clip it.
  useEffect(() => {
    if (!open) return undefined;
    const onResize = () => setHeight(listRef.current.scrollHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open]);
  return (
    <section aria-label="Key takeaways" className={`bp-sum mb-9 rounded-xl border border-neutral-200 bg-white px-5 py-5 sm:px-6 ${open ? 'is-open' : ''}`}>
      <h2 className="mb-2.5 inline-flex items-center gap-2 rounded-full bg-blush px-3 py-1 font-sans text-xs font-semibold text-maroon">
        <span className="h-1.5 w-1.5 rounded-full bg-pink" aria-hidden="true" />Key takeaways
      </h2>
      <div id="key-takeaways" className="bp-sum__body" style={{ height }}>
        <ul ref={listRef} className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
          {points.map((p) => <li key={p}>{rich(p, ACCENT)}</li>)}
        </ul>
      </div>
      <div className="mt-2.5 text-right">
        <button type="button" onClick={toggle} aria-expanded={open} aria-controls="key-takeaways"
          className="rounded-full bg-blush px-4 py-1.5 text-[13px] font-semibold text-maroon transition-colors hover:bg-pink-300">
          {open ? 'Show less' : 'Read more'}
        </button>
      </div>
    </section>
  );
};

const ReadingProgress = () => {
  const ref = useRef(null);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const room = h.scrollHeight - h.clientHeight;
      if (ref.current) ref.current.style.transform = `scaleX(${room > 0 ? Math.min(1, h.scrollTop / room) : 0})`;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return <div ref={ref} className="bp-progress" aria-hidden="true" />;
};

// Tone-on-tone calendar slots in the hero corners (the design asks for no ee thread here).
const HeroSlots = () => (
  <svg className="bp-slots hidden lg:block" viewBox="0 0 1440 460" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect x="44" y="48" width="108" height="54" rx="20" fill="var(--mt-maroon-dark)" opacity=".65" />
    <circle cx="132" cy="75" r="5" fill="var(--mt-pink)" opacity=".7" />
    <rect x="44" y="114" width="108" height="54" rx="20" stroke="var(--mt-blush)" strokeOpacity=".14" strokeWidth="2" />
    <rect x="1288" y="274" width="108" height="54" rx="20" fill="var(--mt-maroon-dark)" opacity=".65" />
    <rect x="1288" y="340" width="108" height="54" rx="20" fill="var(--mt-pink)" opacity=".12" />
    <rect x="1168" y="306" width="108" height="54" rx="20" stroke="var(--mt-blush)" strokeOpacity=".12" strokeWidth="2" />
  </svg>
);

const BlogPost = () => {
  const { slug } = useParams();
  // Build-time copy of this post baked into the prerendered HTML → render it on
  // the first frame (no spinner → no footer jump); the fetch below refreshes it.
  const seed = prerendered(`/blogs/${slug}`)?.post;
  const [post, setPost] = useState(seed || null);
  const [status, setStatus] = useState(seed ? 'ready' : 'loading'); // loading | ready | notfound | error

  useEffect(() => {
    let alive = true;
    // Seeded slug (incl. navigating back to it) → show the baked copy at once.
    const baked = prerendered(`/blogs/${slug}`)?.post;
    if (baked) { setPost(baked); setStatus('ready'); } else setStatus('loading');
    window.scrollTo(0, 0);

    // A real 404 means the post is gone → the noindex ErrorPage is correct. Any
    // OTHER failure (network/timeout, 5xx, or a 429/403 from an edge rate-limit or
    // IP guard) is transient: retry with a short backoff, and if it still fails,
    // fall to the 'error' state — NOT the noindex ErrorPage. A JS-rendering crawler
    // that hit a transient API failure would otherwise noindex this live,
    // prerendered post and drop it from search (found via the Rich Results Test).
    const load = (attempt = 0) => {
      getBlogBySlug(slug)
        .then((res) => { if (alive) { setPost(res.data.post); setStatus('ready'); } })
        .catch((err) => {
          if (!alive) return;
          if (isNotFoundError(err)) { setStatus('notfound'); return; }
          if (attempt < 2) { setTimeout(() => { if (alive) load(attempt + 1); }, 800 * (attempt + 1)); return; }
          setStatus(baked ? 'ready' : 'error'); // baked copy stays on a transient failure
        });
    };
    load();
    return () => { alive = false; };
  }, [slug]);

  const headings = useMemo(() => headingsOf(post?.body), [post?.body]);
  const engagement = useBlogComments(slug, status === 'ready' && !!post);

  // Branded 404 (noindex/nofollow via ErrorLayout), NOT a redirect to /blog: a
  // dead post URL redirecting to the index is Google's soft-404 pattern AND made
  // every prerendered post bake the index's canonical (dropping all posts from
  // search). Matches HostProfile/ProfessionLanding. ONLY a genuine 404 lands here.
  if (status === 'notfound') return <ErrorPage code={404} />;

  // Transient load failure — deliberately NOT the noindex ErrorPage: this is a
  // live, prerendered post, so a blip must not drop it from search. No robots meta
  // is emitted (stays indexable), the baked prerendered head tags remain, and the
  // reader gets a retry.
  if (status === 'error') {
    return (
      <div className="blog-page grid min-h-[60vh] place-items-center bg-cream px-6 text-center">
        <Seo canonical={`${SITE_URL}/blog/${slug}`} />
        <div>
          <p className="text-base text-ink">This article didn’t load. Please try again.</p>
          <button type="button" onClick={() => window.location.reload()}
            className="mt-btn mt-5">
            Reload
          </button>
          <p className="mt-4 text-sm"><Link to="/blog" className="text-muted">Back to all posts</Link></p>
        </div>
      </div>
    );
  }
  if (status === 'loading' || !post) {
    return (
      <div className="blog-page grid min-h-[60vh] place-items-center bg-cream">
        <EeStroke label="Loading article" />
      </div>
    );
  }

  const author = blogAuthor(post.author);
  const lang = POST_LANG[post.slug];
  const authorAfter = isByFounder(author) ? post.body.findIndex((b) => b?.p) : -1;
  const adBefore = headings[3]?.index; // the in-article ad sits right before the 4th heading
  const idAt = new Map(headings.map((h) => [h.index, h.id]));
  const canonical = `${SITE_URL}/blog/${post.slug}`;
  // Share card only. Deliberately NOT `post.image` first: `image` is the on-page
  // hero and setting it suppresses the icon thumbnail, so the two must stay
  // separate concerns. Blogs supply their own og:image (post.ogImage), then a real
  // hero photo, then the site-wide card — no auto-generated card.
  const ogImage = post.ogImage || post.image || `${SITE_URL}/og-image.png`;
  // post.ogImage and the site-wide card are both 1200x630; only a raw hero photo
  // (post.image, used when no og card) has unknown dimensions, so we emit
  // width/height only for the cards rather than invent them.
  const cardDims = post.ogImage || !post.image ? { width: 1200, height: 630 } : {};
  const blogSeo = resolveBlogSeo({ post });
  const faqs = faqsFrom(post.body);
  const listBlock = post.body.find((b) => b?.itemList)?.itemList;
  const itemList = listBlock && {
    name: listBlock.name,
    items: listBlock.items.map((it) => ({ name: it.name, url: `${canonical}#${it.anchor}` })),
  };
  // One trail for both the visible breadcrumb and the BreadcrumbList JSON-LD.
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Blog', path: '/blog' },
    { name: post.title, path: `/blog/${post.slug}` },
  ];

  return (
    <div className="blog-page bg-cream">
      <ReadingProgress />
      <Seo
        title={blogSeo.title}
        description={blogSeo.description}
        canonical={canonical}
        image={ogImage}
        siteName="Meeticulous"
        locale={lang ? `${lang}_IN` : 'en_IN'}
        themeColor={ACCENT}
        ogType="article"
        articlePublishedTime={post.published_at}
        articleModifiedTime={post.updated_at}
        jsonLd={articleGraphJsonLd({
          url: canonical,
          type: 'BlogPosting',
          headline: post.title,
          // Same resolved string the meta description uses — one source, so the two match.
          description: blogSeo.description,
          image: ogImage,
          imageWidth: cardDims.width,
          imageHeight: cardDims.height,
          datePublished: post.published_at,
          dateModified: post.updated_at,
          author,
          breadcrumb: crumbs,
          // FAQPage only when the post actually shows the Q&A on the page —
          // structured data for content a reader can't see earns a manual action.
          faqs,
          itemList,
          inLanguage: lang && `${lang}-IN`,
        })}
      />
      <article>
        <header>
          <div className="bp-band">
            <HeroSlots />
            <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
              {/* Same trail as the BreadcrumbList JSON-LD (crumbs). */}
              <nav aria-label="Breadcrumb">
                <ol className="mb-4 flex items-center justify-center gap-2 text-[13px] text-blush">
                  <li><Link to="/" className="text-blush hover:text-white">Home</Link></li>
                  <li aria-hidden="true">/</li>
                  <li><Link to="/blog" className="text-blush hover:text-white">Blog</Link></li>
                  <li aria-hidden="true">/</li>
                  <li aria-current="page" className="max-w-[12rem] truncate text-white sm:max-w-[24rem]">{post.title}</li>
                </ol>
              </nav>
              <h1 lang={lang} className="mx-auto mb-4 font-display font-extrabold text-white">{post.title}</h1>
              <p lang={lang} className="mx-auto mb-6 max-w-[96ch] text-[15px] leading-relaxed text-blush sm:text-[17px]">{post.excerpt}</p>
              <p className="text-sm text-blush">
                By <AuthorLink author={author} className="font-semibold text-white hover:underline" />
                {' · '}<time dateTime={post.published_at || undefined}>{post.date}</time>
                {post.readMins ? ` · ${post.readMins} min read` : ''}
              </p>
            </div>
          </div>
          <HeroImage key={post.slug} post={post} />
        </header>

        <div className="mx-auto max-w-7xl px-5 pb-16 pt-9 sm:px-8 sm:pb-20">
          {post.summary?.length > 0 && <Summary key={post.slug} points={post.summary} />}
          <div className="bp-grid">
            {headings.length > 1 ? <BlogToc headings={headings} /> : <div className="bp-toc" />}

            <div className="min-w-0">
              <LinkPreview className="bp-prose" lang={lang}>
                {post.body.map((block, i) => (
                  <Fragment key={i}>
                    {i === adBefore && <BlogInlineAd />}
                    <Block block={block} accent={ACCENT} id={idAt.get(i)} url={canonical} />
                    {i === authorAfter && <AuthorCard />}
                  </Fragment>
                ))}
                {adBefore === undefined && <BlogInlineAd />}
              </LinkPreview>

              <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-y border-neutral-200 py-5">
                <p className="flex flex-wrap items-center gap-2.5 text-sm text-muted">
                  <span>by <AuthorLink author={author} className="font-semibold text-maroon hover:underline" /></span>
                  <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold">{post.category}</span>
                </p>
                <ShareRow title={post.title} url={canonical} />
              </div>

              <div ref={engagement.ref} />
              {engagement.open && <BlogReactions key={post.slug} slug={post.slug} totals={engagement.reactions} />}
              {/* Cluster-aware internal links (static, prerendered) */}
              <RelatedPosts slug={post.slug} />
              {engagement.open && <BlogComments key={`c-${post.slug}`} slug={post.slug} comments={engagement.comments} />}
            </div>

            <BlogAd />
          </div>
        </div>
      </article>
    </div>
  );
};

export default BlogPost;
