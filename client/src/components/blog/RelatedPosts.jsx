// client/src/components/blog/RelatedPosts.jsx
// Cluster-aware "Read next" list shown at the foot of every post.
// Static (no fetch) → prerendered into the post HTML → the internal links are crawlable.
import { Link } from 'react-router-dom';
import { BLOG_POSTS } from '../../data/blogPosts';
import { selectRelated } from '../../lib/relatedPosts';

const BY_SLUG = new Map(BLOG_POSTS.map((p) => [p.slug, p]));

export default function RelatedPosts({ slug }) {
  // Skip scheduled posts (future `date`): the API hides them until they go live,
  // so linking them early sends readers to a 404. The orphan test still counts
  // them as linked; they appear here from the first build after their date.
  const now = Date.now();
  const posts = selectRelated(slug).map((s) => BY_SLUG.get(s))
    .filter((p) => p && !(new Date(p.date).getTime() > now));
  if (posts.length === 0) return null;

  return (
    <nav aria-label="Read next" className="border-b border-neutral-200 py-7">
      <h2 className="mt-overline font-sans text-muted">Read next</h2>
      <ul className="mt-4 space-y-3.5">
        {posts.map((p) => (
          <li key={p.slug}>
            <Link to={`/blog/${p.slug}`} className="text-[17px] leading-snug">
              <strong className="font-display font-bold text-ink transition-colors hover:text-maroon">{p.title}</strong>
              <span className="whitespace-nowrap text-[15px] text-muted"> / {p.date}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
