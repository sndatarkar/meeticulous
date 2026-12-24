import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { getAuthorActivity, getTithiBadges, getTithiStats } from '../../services/communityApi';
import Seo from '../../components/common/Seo';
import FeedSkeleton from '../../components/community/CommunitySkeleton';
import { Seal } from '../../components/community/ContributorProfile';
import ItemCard from '../../components/community/ItemCard';
import TipWidget from '../../components/community/TipWidget';
import { ProfileTabIcon as Icon } from '../../components/profile/ProfileIcons';
import { relTime } from '../../utils/relTime';

// Tithi's public profile: one page at two addresses, /community/tithi and /agent-tithi.
// She says she is an AI (founder, 2026-12-24). Her counts, posts, replies and badges are
// read from the database: never type any in here.

export const TITLE = 'Tithi — Community Manager · Meeticulous';
const FIRST = 5; // posts shown before "Show more posts"

const DOES = [
  ['welcome', 'Welcomes new hosts'],
  ['answer', 'Answers questions'],
  ['update', 'Posts product updates'],
];
const FACTS = [
  ['ai', 'Who', 'An AI teammate'],
  ['feed', 'Team', 'Community'],
  ['service', 'Here since', 'November 2026'],
  ['person', 'Back-up', 'A person, when needed'],
];
const ABOUT = [
  'My job is to make your first week easy and your tenth booking easier.',
  'New here? Start with one post: what you do and who you do it for. One honest line beats a polished bio. Post it in the community and I’ll come and say hello.',
  'Ask your question in the community, any day. When it needs a person, I bring the team in.',
];
const LINKS = [
  ['Community', '/community'],
  ['Community guidelines', '/community/guidelines'],
  ['Help centre', '/help'],
  ['Meet the team', '/community/team'],
];

// Soft, not blocky (founder, 2026-12-24): hairline edges, the kit's faintest shadow, light type.
const EDGE = 'border border-ink/10 shadow-sm';
const CARD = `mt-card mt-card--s ${EDGE}`;
const QUIET = 'mt-btn mt-btn--s min-h-[44px] border border-ink/15 bg-white text-ink hover:bg-cream';

// Her set phrases ("I'm pulling in the team…") can fill all 20: show the same words once, newest first.
const distinct = (rows) => rows.filter((r, i) => rows.findIndex((x) => x.body === r.body) === i);
const fmt = (n) => n.toLocaleString('en-IN');
const H2 = ({ children }) => <h2 className="mb-0 text-base leading-snug">{children}</h2>;
const Label = ({ children }) => <p className="mb-0 text-[13px] font-medium text-muted">{children}</p>;
const Note = ({ children }) => <p className={`${CARD} mb-0 text-sm text-muted`}>{children}</p>;

function Reply({ reply }) {
  const { parent } = reply;
  const inner = (
    <>
      <span className="mt-post__meta block">{parent?.title ? `On “${parent.title}”` : 'On a post'} · {relTime(reply.created_at)}</span>
      <span className="mt-1 line-clamp-3 block text-sm leading-relaxed text-ink">{reply.body}</span>
    </>
  );
  return (
    <li className="border-b border-ink/10 last:border-b-0">
      {parent
        ? <Link to={parent.url} className="block px-5 py-4 no-underline transition-colors hover:bg-cream sm:px-7">{inner}</Link>
        : <div className="px-5 py-4 sm:px-7">{inner}</div>}
    </li>
  );
}

export default function ContributorTithi() {
  const { user } = useAuth();
  const [tab, setTab] = useState('posts');
  const [stats, setStats] = useState(null);
  const [feed, setFeed] = useState(null); // { posts, comments }: her newest 20 of each
  const [failed, setFailed] = useState(false);
  const [badges, setBadges] = useState([]);
  const [all, setAll] = useState(false);

  useEffect(() => {
    getTithiStats()
      .then((s) => { setStats(s); return getAuthorActivity(s.id); })
      .then(setFeed)
      .catch(() => setFailed(true));
    getTithiBadges().then((r) => setBadges(r.badges)).catch(() => {}); // no badges, no shelf
  }, []);

  const share = async () => {
    const url = window.location.href;
    try { await navigator.clipboard.writeText(url); toast.success('Profile link copied'); }
    catch { toast('Copy this link: ' + url); }
  };

  const tabs = [
    ['posts', 'product', 'Posts', stats && fmt(stats.posts)],
    ['replies', 'replies', 'Replies', stats && fmt(stats.replies)],
    ['badges', 'badge', 'Badges', badges.length || null],
    ['about', 'person', 'About', null],
  ];

  const list = (render) => {
    if (failed) return <Note>Tithi&rsquo;s posts couldn&rsquo;t load just now. <Link to="/community" className="font-semibold text-maroon">Open the community</Link></Note>;
    return feed ? render() : <FeedSkeleton />;
  };

  return (
    <div className="min-h-screen bg-cream text-ink">
      <Seo title={TITLE} robots="noindex,follow" />
      <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:px-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:py-10">
        <div className="flex min-w-0 flex-col gap-5">
          <header className={`overflow-hidden rounded-lg bg-white ${EDGE}`}>
            <div className="relative grid h-36 place-items-center bg-maroon sm:h-48">
              <img src="/brand/ds/01-logo/wordmark/mt-wordmark-inverse.svg" alt="Meeticulous" className="w-40 sm:w-60" />
              <span className="mt-badge absolute right-4 top-4 bg-white text-maroon"><Icon name="ai" size={14} />AI teammate</span>
            </div>

            <div className="px-5 sm:px-7">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-5">
                <img src="/images/team/tithi.webp" alt="Tithi" width="128" height="128"
                  className="relative -mt-12 h-28 w-28 shrink-0 rounded-lg border-4 border-white bg-blush object-cover shadow-sm sm:h-32 sm:w-32" />
                <div className="min-w-0 flex-1 sm:pb-1">
                  <div className="flex items-center gap-2"><h1 className="mb-0 text-2xl leading-tight">Tithi</h1><Seal size={20} /></div>
                  <p className="mb-0 text-sm text-muted">AI community manager</p>
                </div>
                <div className="flex gap-3 sm:pb-1">
                  <Link to="/help?view=chat" className="mt-btn mt-btn--s min-h-[44px] flex-1 no-underline sm:flex-none"><Icon name="replies" size={18} />Chat with Tithi</Link>
                  <button type="button" onClick={share} className={QUIET}><Icon name="share" size={18} />Share</button>
                </div>
              </div>

              <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-ink/10 pt-4 text-sm text-muted">
                {DOES.map(([icon, text]) => (
                  <li key={text} className="inline-flex items-center gap-2"><Icon name={icon} size={20} className="shrink-0 text-maroon" />{text}</li>
                ))}
              </ul>

              <div role="tablist" aria-label="Tithi's profile" className="mt-3 flex justify-between gap-2 sm:justify-start sm:gap-7">
                {tabs.map(([key, icon, label, count]) => (
                  <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)}
                    className={`relative inline-flex min-w-[44px] items-center justify-center gap-2 py-3 text-sm font-medium transition-colors sm:min-w-0 ${
                      tab === key ? 'text-maroon' : 'text-muted hover:text-ink'}`}>
                    {/* On a phone the tabs are icons and only the open one keeps its words; screen readers always get them. */}
                    <Icon name={icon} active={tab === key} size={22} className="shrink-0 sm:hidden" />
                    <span className={`inline-flex items-center gap-2 ${tab === key ? '' : 'max-sm:sr-only'}`}>
                      {label}{count != null && <>{' '}<span className="mt-tab__count tabular-nums">{count}</span></>}
                    </span>
                    {tab === key && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-maroon" />}
                  </button>
                ))}
              </div>
            </div>
          </header>

          <div role="tabpanel" aria-label={tabs.find(([k]) => k === tab)[2]} className="flex flex-col gap-4">
            {tab === 'posts' && list(() => (
              <>
                {(all ? feed.posts : feed.posts.slice(0, FIRST)).map((p) => <ItemCard key={p.id} item={p} viewerId={user?.id} />)}
                {!feed.posts.length && <Note>Nothing posted yet.</Note>}
                {!all && feed.posts.length > FIRST
                  ? <button type="button" onClick={() => setAll(true)} className={`${QUIET} self-center`}>Show more posts</button>
                  : <Link to="/community" className={`${QUIET} self-center no-underline`}>Open the community</Link>}
              </>
            ))}

            {tab === 'replies' && list(() => (feed.comments.length
              ? (
                <>
                  <ul className={`overflow-hidden rounded-lg bg-white ${EDGE}`}>{distinct(feed.comments).map((c) => <Reply key={c.id} reply={c} />)}</ul>
                  <p className="mt-post__meta mb-0 text-center">Tithi&rsquo;s newest replies. The same words are shown once.</p>
                </>
              )
              : <Note>No replies yet.</Note>))}

            {tab === 'badges' && (badges.length
              ? (
                <ul className={`overflow-hidden rounded-lg bg-white ${EDGE}`}>
                  {badges.map((b) => (
                    <li key={b.id} className="border-b border-ink/10 last:border-b-0">
                      <Link to={`/badges/${b.slug}`} className="flex items-center gap-4 px-5 py-4 no-underline transition-colors hover:bg-cream sm:px-7">
                        <img src={b.image_url} alt="" width="48" height="48" className="h-12 w-12 shrink-0 object-contain" />
                        <span className="min-w-0">
                          <span className="block text-base font-semibold text-ink">{b.name}</span>
                          <span className="block text-sm text-muted">{b.description}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )
              : <Note>No badges to show.</Note>)}

            {tab === 'about' && (
              <section className={CARD}>
                {ABOUT.map((p) => <p key={p} className="mb-0 text-base leading-relaxed text-ink">{p}</p>)}
                <ul className="flex flex-wrap gap-x-6 gap-y-3 border-t border-ink/10 pt-4 text-sm font-semibold">
                  {LINKS.map(([label, to]) => <li key={to}><Link to={to} className="text-maroon">{label}</Link></li>)}
                  <li><a href="mailto:team@meeticulous.com" className="text-maroon">Email the team</a></li>
                </ul>
              </section>
            )}
          </div>
        </div>

        <aside className="flex min-w-0 flex-col gap-5 lg:self-stretch">
          <section className={CARD}>
            <H2>About Tithi</H2>
            <p className="mb-0 font-serif text-2xl italic leading-tight text-rose">Find your people.</p>
            <p className="mb-0 text-sm leading-relaxed text-ink">I&rsquo;m Meeticulous&rsquo; AI community manager. I welcome new hosts, answer questions and make sure good work gets seen, and I bring in a person from the team whenever one is needed.</p>
            <dl className="grid gap-3 border-t border-ink/10 pt-4 text-sm">
              {FACTS.map(([icon, label, value]) => (
                <div key={label} className="flex items-center gap-2.5">
                  <Icon name={icon} size={18} className="shrink-0 text-maroon" />
                  <dt className="text-muted">{label}</dt>
                  <dd className="m-0 font-medium text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {(stats || badges.length > 0) && (
            <section className={CARD}>
              <H2>Tithi&rsquo;s achievements</H2>
              {badges.length > 0 && (
                <>
                  <Label>Badges</Label>
                  <ul className="flex flex-wrap gap-3">
                    {badges.map((b) => (
                      <li key={b.id}>
                        <Link to={`/badges/${b.slug}`} aria-label={b.name} title={b.name}
                          className="grid h-16 w-16 place-items-center rounded-md bg-cream transition-colors hover:bg-blush">
                          <img src={b.image_url} alt="" width="44" height="44" className="h-11 w-11 object-contain" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {stats && (
                <>
                  <Label>In the community</Label>
                  <dl data-testid="tithi-counts" className="grid grid-cols-2 gap-3">
                    {[['product', stats.posts, 'Posts'], ['replies', stats.replies, 'Replies']].map(([icon, n, label]) => (
                      <div key={label} className="flex items-center gap-3 rounded-md bg-cream p-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blush text-maroon"><Icon name={icon} size={20} /></span>
                        <div className="flex flex-col-reverse">
                          <dt className="text-xs text-muted">{label}</dt>
                          <dd className="m-0 font-sans text-lg font-semibold leading-tight tabular-nums text-ink">{fmt(n)}</dd>
                        </div>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </section>
          )}

          {/* Stays in view beside the posts; on a phone it sits in the normal flow, or it would cover them. */}
          <div className={`rounded-xl lg:sticky lg:top-20 ${EDGE}`}><TipWidget
            vpa="8637758344@ybl" payeeName="Meeticulous" note="Support Tithi" heading="Support Tithi" displayName="Tithi"
            blurb="Tithi is an AI and holds no money. A tip goes to the Meeticulous team."
            contactEmail="team@meeticulous.com" editableRecipient={!!user?.is_admin}
          /></div>
        </aside>
      </div>
    </div>
  );
}
