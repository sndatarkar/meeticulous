import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { getBlogs } from '../services/api';
import { prerendered } from '../services/prerenderData';
import Seo from '../components/common/Seo';
import { ogCard } from '../config/ogImages';
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, organizationJsonLd } from '../utils/seo';
import { heroIllo } from './BlogPost';
import { blogImageProps } from '../utils/blogImage';
import { searchPosts, wordsOf } from '../utils/blogSearch';
import { BLOG_TOPICS, topicOf, START_HERE, HELPFUL, SEARCH_HINT, BY_PROFESSION, PRODUCT_STEPS, FREE_TOOLS } from '../data/blogIndex';
import './blogList.css';

// /blog — the list page (approved pitch, 2026-12-17). Posts come from GET /api/blogs;
// how they are grouped lives in data/blogIndex.js.
//
// Search and topics filter the one payload in the browser. Both are in the URL
// (?topic=reviews&q=google) so a view can be shared and Back returns to it; every view
// is canonical to /blog.
const ROWS_AT_FIRST = 7;
const WRAP = 'mx-auto w-full max-w-[1160px] px-5';
const H2 = 'm-0 font-display text-[30px] font-extrabold leading-[1.05] tracking-tight text-maroon sm:text-[44px]';

const meta = (post) => [topicOf(post.slug).label, post.readMins && `${post.readMins} min`].filter(Boolean).join(' · ');

// The post's own art, whole. No art → the post's official illustration on blush.
const Art = ({ post, sizes, lead = false, className = '' }) => (
  <img
    {...blogImageProps(post.image || heroIllo(post.slug), sizes)}
    alt=""
    width="1600"
    height="1067"
    loading={lead ? 'eager' : 'lazy'}
    fetchPriority={lead ? 'high' : undefined}
    className={`block aspect-[3/2] bg-blush ${post.image ? 'object-cover' : 'object-contain p-[6%]'} ${className}`}
  />
);

const ToolLink = ({ tool, className = '' }) => (
  <Link to={tool.to} className={`bl-tint bl-press flex w-full items-center justify-between gap-4 rounded-xl p-6 text-maroon ${className}`}>
    <span className="flex flex-col gap-1">
      <span className="font-display text-xl font-extrabold tracking-tight text-ink">{tool.label}</span>
      <span className="text-sm leading-normal text-muted">{tool.text}</span>
    </span>
    <ArrowRight size={20} aria-hidden="true" className="shrink-0" />
  </Link>
);

const PostRow = ({ post, hidden }) => (
  <li hidden={hidden}>
    <Link to={`/blog/${post.slug}`} className="group flex flex-wrap items-baseline gap-x-6 gap-y-1 border-b border-neutral-200 py-[18px]">
      <span className="w-[104px] text-sm text-muted">{post.date}</span>
      <span className="min-w-0 flex-[1_1_300px] font-display text-xl font-extrabold leading-tight tracking-tight text-ink transition-colors duration-150 group-hover:text-maroon">{post.title}</span>
      <span className="w-[190px] text-sm text-muted">{meta(post)}</span>
    </Link>
  </li>
);

const Blog = () => {
  // Build-time copy baked into the prerendered page: content on the first frame.
  const [posts, setPosts] = useState(() => prerendered('/blogs')?.posts || []);
  const [status, setStatus] = useState(posts.length ? 'ready' : 'loading'); // loading | ready | error
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(() => params.get('q') || '');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    let alive = true;
    getBlogs()
      .then((res) => { if (alive) { setPosts(res.data.posts || []); setStatus('ready'); } })
      .catch(() => { if (alive) setStatus((s) => (s === 'ready' ? s : 'error')); });
    return () => { alive = false; };
  }, []);

  const topics = useMemo(() => BLOG_TOPICS
    .map((t) => ({ ...t, count: posts.filter((p) => topicOf(p.slug).key === t.key).length }))
    .filter((t) => t.count), [posts]);
  const topic = topics.find((t) => t.key === params.get('topic'));
  const show = (key, text) => {
    setQuery(text);
    setParams({ ...(key && { topic: key }), ...(text.trim() && { q: text.trim() }) }, { replace: true, state: { keepScroll: true } });
  };
  // Past the router on purpose: every router URL change is counted as a page view, so going
  // through it would log one per letter. Back still reads the real address.
  const type = (text) => {
    setQuery(text);
    const url = new URL(window.location.href);
    if (text.trim()) url.searchParams.set('q', text.trim()); else url.searchParams.delete('q');
    try { window.history.replaceState(window.history.state, '', url); } catch { /* Safari limits how often; the search itself still works */ }
  };

  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const q = query.trim();
  const filtering = Boolean(q || topic);
  const inTopic = topic ? posts.filter((p) => topicOf(p.slug).key === topic.key) : posts;
  const labelOf = (slug) => topicOf(slug).label;
  const hits = q ? searchPosts(inTopic, q, labelOf).hits : inTopic;
  const tools = q ? FREE_TOOLS.filter((t) => wordsOf(q).some((w) => t.words.includes(w))) : [];
  const otherTools = FREE_TOOLS.filter((t) => !tools.includes(t));
  // Nothing matched: offer the closest guides from every topic, or three good first reads.
  let closest = [];
  if (q && !hits.length) {
    const wide = searchPosts(posts, q, labelOf);
    closest = [...wide.hits, ...wide.near].slice(0, 3);
  }
  const suggested = closest.length ? closest : HELPFUL.map((s) => bySlug.get(s)).filter(Boolean);
  const find = (items) => items.map((i) => ({ ...i, post: bySlug.get(i.slug) })).filter((i) => i.post);
  const [lead] = posts;
  const startHere = START_HERE.map((s) => bySlug.get(s)).filter((p) => p && p !== lead);
  const cards = find(BY_PROFESSION.cards);
  const links = find(BY_PROFESSION.links);
  const steps = find(PRODUCT_STEPS);

  const description = 'Guides on getting booked and paid, reducing no-shows, online payments, and growing your booking business. Practical tips from Meeticulous.';
  const name = 'Meeticulous Blog — Booking & Business Growth Tips';

  return (
    <div className="blog-page bg-cream text-ink">
      <Seo
        title={name}
        description={description}
        image={ogCard('blog-index')}
        canonical={`${SITE_URL}/blog`}
        jsonLd={[
          organizationJsonLd(),
          collectionPageJsonLd({
            name, description, url: '/blog',
            items: posts.filter((p) => p.slug && p.title).map((p) => ({ name: p.title, url: `/blog/${p.slug}` })),
          }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Blog', path: '/blog' }] }),
        ]}
      />

      <header className="bl-hero">
        <div className={WRAP}>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
            <div>
              <h1 className="m-0 font-display font-extrabold text-white">
                More clients.{' '}
                <span className="font-serif text-[1.08em] font-normal italic tracking-tight text-pink">Less chasing.</span>
              </h1>
              <p className="mb-0 mt-2 text-blush sm:text-lg">Plain guides for people in India who sell their time.</p>
            </div>
            <label className="mt-input w-full lg:max-w-[420px]" style={{ height: 'var(--control-l)' }}>
              <Search size={20} aria-hidden="true" className="shrink-0 text-faint" />
              <input
                type="search"
                aria-label="Search the guides"
                placeholder={SEARCH_HINT}
                value={query}
                onChange={(e) => type(e.target.value)}
              />
            </label>
          </div>
          {topics.length > 1 && (
            <div role="group" aria-label="Topics" className="bl-topics">
              {[{ key: '', label: 'All', count: posts.length }, ...topics].map((t) => {
                const on = t.key === (topic?.key || '');
                return (
                  <button
                    key={t.key || 'all'}
                    type="button"
                    aria-pressed={on}
                    onClick={() => show(on ? '' : t.key, query)}
                    className={`bl-tint bl-press h-11 shrink-0 rounded-full px-[18px] text-[15px] font-medium ${on ? 'bg-pink text-maroon-800' : 'bg-maroon-dark text-white hover:bg-maroon-800'}`}
                  >
                    {t.label} <span className="font-normal">{t.count}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {!posts.length ? (
        <div className={`relative -mt-[72px] pb-24 ${WRAP}`}>
          <div className="min-h-[420px] rounded-xl bg-white p-8 sm:p-12" aria-busy={status === 'loading'}>
            {status === 'loading' && <div className="h-72 animate-pulse rounded-lg bg-blush motion-reduce:animate-none" />}
            {status === 'error' && <p className="text-muted">The guides did not load. Refresh the page to try again.</p>}
            {status === 'ready' && <p className="text-muted">No guides yet. Check back soon.</p>}
          </div>
        </div>
      ) : filtering ? (
        <section className={`relative -mt-[72px] pb-24 ${WRAP}`}>
          <div className="rounded-xl bg-white px-5 py-8 sm:px-12">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="status"><h2 className="m-0 font-display text-[28px] font-extrabold leading-tight tracking-tight text-maroon">
                {hits.length} {hits.length === 1 ? 'guide' : 'guides'}{topic ? ` · ${topic.label}` : ''}{q ? ` for “${q}”` : ''}
              </h2></div>
              <button type="button" className="mt-btn mt-btn--secondary" onClick={() => show('', '')}>Show everything</button>
            </div>
            {tools.length > 0 && (
              <ul aria-label="Matching tools" className="m-0 mt-5 flex list-none flex-col gap-3 p-0">
                {tools.map((t) => <li key={t.to}><ToolLink tool={t} className="bg-blush hover:bg-pink-100" /></li>)}
              </ul>
            )}
            {!hits.length && (
              <p className="mb-0 mt-5 text-muted">
                {closest.length ? 'No exact match. These guides come closest:' : 'No guide on that yet. These are good places to start:'}
              </p>
            )}
            <ul className="m-0 mt-3 list-none p-0">{(hits.length ? hits : suggested).map((p) => <PostRow key={p.slug} post={p} />)}</ul>
          </div>
        </section>
      ) : (
        <>
          <section className={`relative -mt-[72px] grid gap-6 ${startHere.length ? 'lg:grid-cols-[1.15fr_1fr]' : ''} ${WRAP}`}>
            <Link to={`/blog/${lead.slug}`} className="bl-card bl-press group flex min-w-0 flex-col overflow-hidden rounded-xl bg-white">
              <Art lead post={lead} sizes="(min-width: 1024px) 590px, calc(100vw - 40px)" className="w-full" />
              <div className="flex flex-col gap-3 px-6 pb-8 pt-7 sm:px-8">
                <span className="text-sm font-medium text-muted">New · {meta(lead)}</span>
                <h2 className="m-0 font-display text-[26px] font-extrabold leading-[1.08] tracking-tight text-ink transition-colors duration-150 group-hover:text-maroon sm:text-4xl">{lead.title}</h2>
                <span className="text-muted">{lead.excerpt}</span>
              </div>
            </Link>
            {startHere.length > 0 && (
              <div className="flex min-w-0 flex-col gap-3 rounded-xl bg-white px-5 pb-5 pt-7">
                <h2 className="m-0 px-2 font-display text-[28px] font-extrabold tracking-tight text-maroon">Start here</h2>
                <ul className="m-0 flex flex-1 list-none flex-col justify-between gap-2 p-0">
                  {startHere.map((p) => (
                    <li key={p.slug}>
                      <Link to={`/blog/${p.slug}`} className="bl-tint bl-press group flex items-center gap-4 rounded-lg p-2 hover:bg-pink-50">
                        <Art post={p} sizes="132px" className="w-24 shrink-0 rounded-md sm:w-[132px]" />
                        <span className="flex min-w-0 flex-col gap-1.5">
                          <span className="font-display text-lg font-extrabold leading-tight tracking-tight text-ink transition-colors duration-150 group-hover:text-maroon">{p.title}</span>
                          <span className="text-xs font-medium text-muted">{meta(p)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {cards.length > 0 && (
            <section className={`pt-24 ${WRAP}`}>
              <h2 className={H2}>Guides for your work</h2>
              <ul className="m-0 mt-6 grid list-none gap-3 p-0 sm:mt-8 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
                {cards.map(({ label, post }) => (
                  <li key={post.slug} className="flex">
                    <Link to={`/blog/${post.slug}`} className="bl-card bl-press group flex w-full items-center gap-4 overflow-hidden rounded-xl bg-white p-3 sm:flex-col sm:items-stretch sm:gap-0 sm:p-0">
                      <Art post={post} sizes="(min-width: 1024px) 358px, (min-width: 640px) 50vw, 96px" className="w-24 shrink-0 max-sm:rounded-md sm:w-full" />
                      <span className="flex min-w-0 flex-col gap-1 sm:gap-2 sm:px-6 sm:pb-6 sm:pt-5">
                        <span className="text-sm font-semibold text-maroon">{label}</span>
                        <span className="font-display text-lg font-extrabold leading-tight tracking-tight text-ink transition-colors duration-150 group-hover:text-maroon sm:text-2xl sm:leading-[1.15]">{post.title}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {links.length > 0 && (
                <div className="mt-7 flex flex-wrap items-center gap-2.5">
                  <span className="mr-1.5 text-[15px] text-muted">Also for</span>
                  {links.map(({ label, post }) => (
                    <Link key={post.slug} to={`/blog/${post.slug}`} className="bl-tint bl-press inline-flex h-11 items-center rounded-full border-2 border-neutral-200 px-5 text-[15px] font-medium text-maroon hover:bg-pink-100">{label}</Link>
                  ))}
                </div>
              )}
            </section>
          )}

          {steps.length > 0 && (
            <section className="mt-24 bg-blush py-20">
              <div className={WRAP}>
                <h2 className={H2}>Sell what you know, step by step</h2>
                <p className="mt-3.5 max-w-[560px] text-neutral-700">Turn notes, sheets and batch classes into something that sells while you work. Read them in order.</p>
                <ol className="m-0 mt-8 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
                  {steps.map(({ label, post }, i) => (
                    <li key={post.slug} className="flex">
                      <Link to={`/blog/${post.slug}`} className="bl-tint bl-press flex w-full gap-[18px] rounded-lg bg-white p-[22px] hover:bg-pink-50">
                        <span aria-hidden="true" className="min-w-[26px] font-display text-4xl font-extrabold leading-none text-maroon">{i + 1}</span>
                        <span className="flex flex-col gap-1.5">
                          <span className="font-display text-xl font-extrabold leading-tight tracking-tight text-ink">{label}</span>
                          <span className="text-sm leading-normal text-muted">{post.title}{post.readMins ? ` · ${post.readMins} min` : ''}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}

          {/* Every post is linked here, the folded rows too, so crawlers reach them all. */}
          <section className={`py-24 ${WRAP}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 border-b-2 border-ink pb-5">
              <h2 className={H2}>Newest first</h2>
              <span className="text-[15px] text-muted">{posts.length} {posts.length === 1 ? 'guide' : 'guides'}</span>
            </div>
            <ul className="m-0 list-none p-0">
              {posts.map((p, i) => <PostRow key={p.slug} post={p} hidden={!showAll && i >= ROWS_AT_FIRST} />)}
            </ul>
            {!showAll && posts.length > ROWS_AT_FIRST && (
              <button type="button" className="mt-btn mt-btn--secondary mt-7" onClick={() => setShowAll(true)}>Show all {posts.length} guides</button>
            )}
          </section>
        </>
      )}

      {/* On cream, not maroon: the site footer below opens with a maroon band. */}
      {otherTools.length > 0 && <section className="pb-24">
        <div className={WRAP}>
          <h2 className={H2}>Free tools</h2>
          <ul className="m-0 mt-7 grid list-none gap-4 p-0 md:grid-cols-3">
            {otherTools.map((t) => (
              <li key={t.to} className="flex"><ToolLink tool={t} className="bg-white hover:bg-pink-50" /></li>
            ))}
          </ul>
        </div>
      </section>}
    </div>
  );
};

export default Blog;
