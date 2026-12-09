import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getBlogs } from '../services/api';
import Seo from "../components/common/Seo";
import { ogCard } from "../config/ogImages";
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd } from "../utils/seo";
import { heroIllo } from './BlogPost';

// /blog — index of posts. Content now lives in the `blogs` table and is served
// by GET /api/blogs (see server/controllers/blogController.js). Presentation
// Card art reuses the illustration the post hero uses, so index and post agree.
//
// Paging is client-side: GET /api/blogs returns every post in one payload, so
// slicing here costs nothing and needs no API change. Revisit if the post count
// ever outgrows a single response.
// ponytail: 13 = 1 featured + 12 in the 3-col grid (4 rows).
const PER_PAGE = 13;

// Card bits, modelled on a "rest = art + title, hover = summary slides up" card.
const Overline = ({ children }) => (
  <span className="text-[11px] font-bold uppercase tracking-wide text-maroon">{children}</span>
);

const ReadMore = () => (
  <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-maroon">
    Read
    <svg viewBox="0 0 24 24" className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  </span>
);

// Pager. Real <Link>s, not buttons — a page is a URL, so it stays
// middle-clickable, shareable and crawlable.
const PageLink = ({ to, disabled, children, label }) =>
  disabled ? (
    <span aria-disabled="true" className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-300">
      {children}
    </span>
  ) : (
    <Link
      to={to}
      aria-label={label}
      className="rounded-lg px-3 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-black/[0.04] hover:text-ink"
    >
      {children}
    </Link>
  );

const Pager = ({ page, totalPages }) => {
  if (totalPages <= 1) return null;
  const href = (n) => (n === 1 ? '/blog' : `/blog?page=${n}`);
  return (
    <nav aria-label="Blog pages" className="mt-10 flex items-center justify-center gap-1 sm:mt-12">
      <PageLink to={href(page - 1)} disabled={page === 1} label="Previous page">
        ← Prev
      </PageLink>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
        <Link
          key={n}
          to={href(n)}
          aria-label={`Page ${n}`}
          aria-current={n === page ? 'page' : undefined}
          className={
            n === page
              ? 'rounded-lg bg-ink px-3.5 py-2 text-sm font-semibold text-white'
              : 'rounded-lg px-3.5 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-black/[0.04] hover:text-ink'
          }
        >
          {n}
        </Link>
      ))}
      <PageLink to={href(page + 1)} disabled={page === totalPages} label="Next page">
        Next →
      </PageLink>
    </nav>
  );
};

// Card art: the post's own image if it has one, else its official brand
// illustration (same mapping the post hero uses — heroIllo in BlogPost).
const CardVisual = ({ post, className = '' }) => (
  <div className={`relative overflow-hidden bg-blush ${className}`}>
    <img
      src={post.image || heroIllo(post.slug)}
      alt=""
      loading="lazy"
      className={post.image ? 'absolute inset-0 h-full w-full object-cover' : 'absolute inset-0 h-full w-full object-contain p-6'}
    />
  </div>
);

const Blog = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const prev = document.title;
    document.title = 'Blog · Meeticulous';
    return () => { document.title = prev; };
  }, []);

  useEffect(() => {
    getBlogs()
      .then((res) => setPosts(res.data.posts || []))
      .catch(() => setPosts([]))
      .finally(() => setLoading(false));
  }, []);

  // Paging swaps the list in place, so without this page 2 opens halfway down.
  const pageParam = searchParams.get('page');
  useEffect(() => { window.scrollTo(0, 0); }, [pageParam]);

  // Page 1 is /blog; later pages are /blog?page=N. Junk or out-of-range values
  // clamp to a real page rather than rendering an empty list.
  const totalPages = Math.max(1, Math.ceil(posts.length / PER_PAGE));
  const page = Math.min(Math.max(1, parseInt(searchParams.get('page'), 10) || 1), totalPages);
  const [featured, ...rest] = posts.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const postItems = posts
    .filter((p) => p && p.slug && p.title)
    .map((p) => ({ name: p.title, url: `/blog/${p.slug}` }));

  return (
    <div className="app-container blog-page py-12 sm:py-16">
      <Seo
        title="Meeticulous Blog — Booking & Business Growth Tips"
        description="Guides on getting booked and paid, reducing no-shows, online payments, and growing your booking business. Practical tips from Meeticulous."
        image={ogCard('blog-index')}
        canonical={page === 1 ? `${SITE_URL}/blog` : `${SITE_URL}/blog?page=${page}`}
        jsonLd={[
          collectionPageJsonLd({
            name: 'Meeticulous Blog — Booking & Business Growth Tips',
            description: 'Guides on getting booked and paid, reducing no-shows, online payments, and growing your booking business. Practical tips from Meeticulous.',
            url: '/blog',
            items: postItems,
          }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog' }] }),
        ]}
      />
      <div className="mx-auto max-w-6xl">
        {/* Header */}
        <header className="text-center">
          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">
            The Meeticulous blog
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-gray-500 sm:text-base">
            Build logs, product thinking and engineering notes as we build a
            booking platform with 0% platform commission on Pro — in the open.
          </p>
        </header>

        {loading ? (
          <div className="mt-12 space-y-6 sm:mt-16">
            <div className="page-card h-40 animate-pulse bg-black/[0.03]" />
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="page-card h-32 animate-pulse bg-black/[0.03]" />
              <div className="page-card h-32 animate-pulse bg-black/[0.03]" />
            </div>
          </div>
        ) : posts.length === 0 ? (
          <p className="mt-16 text-center text-[15px] text-gray-500">
            No posts yet — check back soon.
          </p>
        ) : (
          <>
            {/* Featured post: art left, story right. */}
            <Link
              to={`/blog/${featured.slug}`}
              className="group mt-12 grid overflow-hidden rounded-2xl border border-black/10 bg-white transition-colors duration-150 hover:border-maroon/50 sm:mt-16 md:grid-cols-2"
            >
              <CardVisual post={featured} className="aspect-[16/9] md:aspect-auto md:min-h-[20rem]" />
              <div className="flex flex-col p-6 sm:p-8">
                <Overline>Featured · {featured.category}</Overline>
                <h2 className="mt-3 font-heading text-2xl font-bold leading-snug tracking-tight text-ink sm:text-3xl">
                  {featured.title}
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-gray-600">{featured.excerpt}</p>
                <ReadMore />
              </div>
            </Link>

            {/* Rest: art + title at rest; the summary slides up over the card on
                hover/focus. The panel repeats the title, so it is aria-hidden. */}
            {rest.length > 0 && (
              <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((post) => (
                  <Link
                    key={post.slug}
                    to={`/blog/${post.slug}`}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border border-black/10 bg-white transition-colors duration-150 hover:border-maroon/50"
                  >
                    <CardVisual post={post} className="aspect-[16/9]" />
                    <div className="flex flex-1 flex-col p-5">
                      <Overline>{post.category}</Overline>
                      <h2 className="mt-2 font-heading text-lg font-bold leading-snug tracking-tight text-ink">
                        {post.title}
                      </h2>
                    </div>
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 flex translate-y-full flex-col bg-white p-6 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0 group-focus-visible:translate-y-0 motion-reduce:transition-none"
                    >
                      <Overline>{post.category}</Overline>
                      <p className="mt-2 font-heading text-lg font-bold leading-snug tracking-tight text-ink">{post.title}</p>
                      <p className="mt-3 line-clamp-6 text-sm leading-relaxed text-gray-600">{post.excerpt}</p>
                      <ReadMore />
                    </div>
                  </Link>
                ))}
              </div>
            )}

            <Pager page={page} totalPages={totalPages} />
          </>
        )}

        {/* Footer CTA */}
        <div className="mt-12 rounded-2xl border border-black/5 bg-canvas px-6 py-10 text-center sm:mt-16">
          <h3 className="font-heading text-xl font-bold tracking-tight text-ink sm:text-2xl">
            Want this for your own bookings?
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
            Set up your page, sync your calendar and start getting paid — with 0% platform commission on Pro.
          </p>
          <Link
            to="/become-a-host"
            className="btn mt-5 inline-flex items-center px-5 py-2.5 text-sm font-semibold text-white bg-primary hover:bg-ink transition-colors duration-150 shadow-sm hover:no-underline"
          >
            Become a host
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Blog;
