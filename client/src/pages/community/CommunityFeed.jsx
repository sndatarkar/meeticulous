import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CircleHelp, Image, MessagesSquare, SquarePen } from 'lucide-react';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import ErrorPage from '../ErrorPage';
import { useInfiniteScroll } from '../../components/dashboard/ui/useInfiniteScroll';
import { getFeed, getTagThreads, searchPosts } from '../../services/communityApi';
import { analytics, EVENTS } from '../../services/analytics';
import { useAuth } from '../../context/AuthContext';
import { useFeature } from '../../context/FeatureContext';
import { SITE_URL, collectionPageJsonLd } from '../../utils/seo';
import { communityBreadcrumbJsonLd, headlineOf } from '../../utils/communitySeo';
import ItemCard from '../../components/community/ItemCard';
import { Avatar } from '../../components/community/AuthorChip';
import useRequireLogin from '../../components/community/useRequireLogin';
import useHiddenPosts from '../../components/community/useHiddenPosts';
import ReportDialog from '../../components/community/ReportDialog';
import { byAudience, useRailPrefs, useTopics } from '../../components/community/FeedRail';
import CommunityLayout, { EmptyState, ListStatus, SITE_DESC, useCursorList } from './CommunityLayout';
import FeedFinale from '../../components/community/FeedFinale';

const TABS = [
  { key: 'everyone', label: 'Everyone' },
  { key: 'updates', label: 'Updates' },
];

export default function CommunityFeed() {
  const { user } = useAuth();
  const v2 = useFeature('community_v2');
  const navigate = useNavigate();
  const requireLogin = useRequireLogin();
  const [params, setParams] = useSearchParams();
  const { hide, isHidden } = useHiddenPosts();
  // v2: search (?q=), topic (?topic=<tag>) and audience are picked in CommunityNavbar.
  // Updates left the feed tabs (founder, 2026-12-19); the old layout keeps its Everyone/Updates pair.
  const [{ audience }] = useRailPrefs();
  const topics = useTopics(v2);
  const query = v2 ? (params.get('q') || '').trim() : '';
  const topic = v2 && !query ? params.get('topic') : null;
  const topicName = topics.find((t) => t.tag === topic)?.name || topic;
  const tab = !v2 && params.get('tab') === 'updates' ? 'updates' : 'everyone';
  const listKey = query ? `search:${query}` : topic ? `topic:${topic}` : tab;
  const list = useCursorList((cursor) => (query ? searchPosts({ q: query, cursor }) : topic ? getTagThreads({ tag: topic, cursor }) : getFeed({ tab, cursor })), listKey);
  // ponytail: audience filters the loaded pages client-side, so a page can come back
  // short; move it into the feed query if Hosts/Guests pages start feeling thin.
  const shown = list.items.filter((it) => !isHidden(it.id) && (!v2 || byAudience(audience)(it)));
  const sentinel = useInfiniteScroll(list.loadMore, { hasMore: list.hasMore, loading: list.loading });
  const [reportTarget, setReportTarget] = useState(null);

  const tracked = useRef(null);
  useEffect(() => {
    if (list.status === 200 && tracked.current !== listKey) {
      tracked.current = listKey;
      // What people type stays out of analytics.
      analytics.track(EVENTS.COMMUNITY_VIEWED, { tab: listKey.startsWith('search:') ? 'search' : listKey });
    }
  }, [list.status, listKey]);

  const compose = (kind = 'post') => {
    if (requireLogin()) navigate(`/community/new${kind && kind !== 'post' ? `?kind=${kind}` : ''}`);
  };

  if (list.status === 404) return <ErrorPage code={404} />;

  const title = 'Meeticulous Community';
  const showFinale = v2 && list.status === 200 && !list.hasMore && !list.loading && list.items.length > 0;
  return (
    <CommunityLayout
      active="feed"
      onCompose={compose}
      footer={showFinale ? <FeedFinale onCompose={() => compose('post')} /> : null}
    >
      <Seo
        title={title}
        description={SITE_DESC}
        canonical={`${SITE_URL}/community`}
        image={ogCard('community-default')}
        robots={query ? 'noindex,follow' : 'index,follow'}
        jsonLd={[
          collectionPageJsonLd({
            name: title, description: SITE_DESC, url: '/community',
            items: list.items.map((it) => ({ url: it.url, name: headlineOf(it) })),
          }),
          communityBreadcrumbJsonLd(null, null, SITE_URL),
        ]}
      />

      {/* v2: audience, topics and search live in the navbar, so the feed opens at the post box. */}
      {v2 ? (
        query || topic ? (
          <div className="flex items-center justify-between gap-3 px-1">
            <h1 className="m-0 min-w-0 truncate font-sans text-[15px] font-semibold !text-ink">{query ? `Results for “${query}”` : topicName}</h1>
            <Link to="/community" className="shrink-0 text-[13px] font-semibold text-maroon">{query ? 'Clear search' : 'Back to For you'}</Link>
          </div>
        ) : <h1 className="sr-only">Meeticulous Community: hosts and guests talking about sessions, pricing and the craft</h1>
      ) : (
        <div className="flex flex-col gap-5 py-1">
          <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-maroon sm:text-4xl">
            Ask, share, learn. <span className="font-serif font-normal italic text-rose">Find your people.</span>
          </h1>
          <p className="text-sm text-muted">Hosts and guests talking about sessions, pricing and the craft.</p>
          <div role="tablist" aria-label="Feed" className="mt-tabs flex">
            {TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={t.key === tab}
                aria-disabled={t.soon || undefined}
                title={t.soon ? 'Following arrives soon' : undefined}
                onClick={() => { if (!t.soon && t.key !== tab) setParams(t.key === 'everyone' ? {} : { tab: t.key }); }}
                className="mt-tab flex-1 justify-center px-3 sm:px-6"
              >
                {t.label}{t.soon && <span className="mt-tab__count">soon</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Topics used to sit here, costing every reader a band of chrome before the first
          post. Narrow screens now reach them in the spaces sheet (bottom bar → Spaces),
          next to the spaces they belong with; xl still shows them in the rail. */}

      {/* Desktop post box. Takes the feed card's density so it sits flush with the posts
          below it instead of in a roomier card of its own. */}
      <div className="mt-card mt-card--feed">
        <div className="flex items-center gap-3">
          {user && <Avatar author={{ display_name: user.name || user.first_name, avatar_url: user.profile_image, role: user.is_host ? 'host' : 'guest' }} />}
          <button type="button" onClick={() => compose('post')} className="mt-input min-w-0 flex-1 cursor-text rounded-full text-left text-sm text-muted">
            Share something with the community
          </button>
        </div>
        <div className={`flex flex-wrap gap-1 ${v2 ? "justify-start" : "justify-end"}`}>
          <button type="button" onClick={() => compose('photo')} className="mt-btn mt-btn--ghost mt-btn--s gap-2"><Image size={16} aria-hidden="true" />Photo</button>
          <button type="button" onClick={() => compose('question')} className="mt-btn mt-btn--ghost mt-btn--s gap-2"><CircleHelp size={16} aria-hidden="true" />Ask a question</button>
          <button type="button" onClick={() => compose('thread')} className="mt-btn mt-btn--ghost mt-btn--s gap-2"><MessagesSquare size={16} aria-hidden="true" />Start a thread</button>
        </div>
      </div>

      {shown.map((it) => (
        <ItemCard
          key={it.id}
          item={it}
          viewerId={user?.id}
          canPin={!!user?.is_admin}
          onHide={hide}
          onReport={(p) => setReportTarget({ type: 'post', id: p.id })}
        />
      ))}
      {reportTarget && <ReportDialog target={reportTarget} onClose={() => setReportTarget(null)} />}
      <ListStatus list={list} />
      {list.status === 200 && !shown.length && !list.hasMore && (query || (v2 && list.items.length > 0) ? (
        <EmptyState
          illo="mt-illo-group-light.svg"
          title={query ? 'No posts match that yet.' : `Nothing from ${audience} here yet.`}
          text={query ? 'Try fewer or different words, or ask the community yourself.' : 'Switch back to Everyone to see all posts.'}
          action={query ? <button type="button" onClick={() => compose('question')} className="mt-btn"><CircleHelp size={20} aria-hidden="true" />Ask a question</button> : null}
        />
      ) : (
        // The page header already carries this layout's one serif phrase.
        <EmptyState
          illo="mt-illo-group-light.svg"
          title="It's quiet in here. Say hello first."
          text="Share a win, ask a question or tell people what you teach."
          action={<button type="button" onClick={() => compose('post')} className="mt-btn"><SquarePen size={20} aria-hidden="true" />Write the first post</button>}
        />
      ))}
      <div ref={sentinel} aria-hidden="true" />
    </CommunityLayout>
  );
}
