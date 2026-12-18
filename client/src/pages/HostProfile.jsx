import { Fragment, useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Navigate, Link } from 'react-router-dom';
import { isVanitySlug, VANITY_TARGET } from '../config/vanityRedirects';
import {
  getHostProfile,
  getHostReviews,
  getHostProducts,
  getHostCourses,
  getMembershipSpace,
  getHostTestimonials,
  getVendorBadges,
  subscribeNewsletter,
  recordProfileView,
} from '../services/api';
import { getAuthorActivity, like as likePost, unlike as unlikePost } from '../services/communityApi';
import { DEMO_PERSONAS, DEMO_USERNAME, personaView } from '../data/demoPersonas';
import { analytics, EVENTS } from '../services/analytics';
import { EeStroke, AgentDuty } from '../components/loaders/MeeticulousLoader';
import { useHideChrome } from '../context/ChromeContext';
import { useAuth } from '../context/AuthContext';
import Footer from '../components/common/Footer';
import Seo from '../components/common/Seo';
import ErrorPage from './ErrorPage';
import TransientError from '../components/error/TransientError';
import { isNotFoundError } from '../utils/fetchError';
import {
  resolveProfileSeo,
  profileTabSeo,
  profileGraphJsonLd,
  profileTabGraphJsonLd,
  membershipGraphJsonLd,
  productPath,
  serviceSummary,
  SITE_URL,
} from '../utils/seo';
import {
  CourseCard,
  ProfileMembership,
  ProfileTabFaq,
  CatalogSections,
  TabAboutSection,
} from '../components/profile/ProfileTabs';
import {
  profileFaqs,
  catalogFaqs,
  catalogSections,
  updatedLabel,
  latestUpdate,
} from '../utils/profileFaqs';
import FaqAccordion from '../components/FaqAccordion';
import { prerendered } from '../services/prerenderData';
import { relTime } from '../utils/relTime';
import {
  DEFAULT_THEME_COLOR,
  isValidHex,
  applyProfileTheme,
} from '../utils/themeUtils';
import ProfileIdentityCard from '../components/profile/ProfileIdentityCard';
import AnkurDock from '../components/profile/AnkurDock';
import {
  CamcalCount,
  ExpandCta,
  MetricCount,
  MtArrowRight,
  MtCal,
  MtCheck,
  MtClock,
  MtComment,
  MtCrown,
  MtDoc,
  MtDownload,
  MtHeart,
  MtLayers,
  MtMap,
  MtMeet,
  MtSheet,
  MtVerified,
  Price,
  RatingPill,
  formatInrPrice,
} from '../components/profile/ProfileIcons';
import {
  ChevronDown,
  Crown,
  LayoutGrid,
  MessageCircle,
  Package,
  PlayCircle,
  User,
  X,
} from 'lucide-react';
import '../styles/profileElevation.css';
import '../styles/membership.css';
import MembershipDetail from '../components/profile/MembershipDetail';
import MembershipCheckout from '../components/profile/MembershipCheckout';
import { findTierBySlug } from '../utils/membershipPricing';
import firstNameOf from '../utils/firstName';

// Production base for canonical/OG (Vercel env overrides the apex default).
const SEO_SITE = import.meta.env?.VITE_PUBLIC_SITE_URL || SITE_URL;

const DEFAULT_PRODUCT_THUMB = '/brand/thumbs/default-product.svg';
const DEFAULT_COMMUNITY_THUMB = '/brand/thumbs/default-community.svg';

// Neutral Loop & Slot token references passed to shared components like FaqAccordion.
const C = {
  bg: 'var(--mt-cream)',
  card: 'var(--mt-white)',
  text: 'var(--mt-ink)',
  secondary: 'var(--neutral-600)',
  muted: 'var(--neutral-500)',
  border: 'var(--neutral-200)',
  btnBg: 'var(--mt-maroon)',
  btnText: 'var(--mt-white)',
};

// Sanitize a vendor-supplied social link before using it as an href.
// social_links are vendor-controlled and rendered on a public page — allow only
// http(s) links (and mailto: for a valid email); anything else collapses to '#'.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const safeUrl = (value, isEmail = false) => {
  const v = String(value || '').trim();
  if (isEmail) return EMAIL_RE.test(v) ? `mailto:${v}` : '#';
  return /^https?:\/\//i.test(v) ? v : '#';
};

const getInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return (parts[0]?.[0] || '?').toUpperCase();
};

const PRODUCT_TYPE_LABELS = {
  pdf: 'PDF Guide',
  template: 'Template',
  ebook: 'E-Book',
  prompt_pack: 'Prompt Pack',
  resource: 'Resource',
  other: 'Digital Product',
};

const ProductTypeIcon = ({ type, size = 15 }) => {
  const t = String(type || '').toLowerCase();
  if (t === 'template') return <MtSheet size={size} />;
  if (t === 'resource') return <MtCal size={size} />;
  return <MtDoc size={size} />;
};

// ─── Service Card (Uniform 2-col Loop & Slot, expanding arrow CTA, zero lift) ─
const ServiceCard = ({ service: s, profileSlug }) => {
  const desc = serviceSummary(s); // never a line that only repeats the title (G-3)
  const detailUrl = s.slug ? `/${profileSlug}/${s.slug}` : null;
  const bookUrl = s.slug ? `/${profileSlug}/booking/${s.slug}` : null;
  const ratingVal = s.avg_rating ?? s.rating ?? null;
  const availHint = s.next_available_label || s.avail_short || '';

  return (
    <article className="hp-card hp-card-interactive hp-offering-card">
      <div className="hp-offering-head">
        <h3 className="hp-offering-title">
          {detailUrl ? <Link to={detailUrl}>{s.title}</Link> : <span>{s.title}</span>}
        </h3>
        <RatingPill rating={ratingVal} />
      </div>

      {desc && <p className="hp-offering-desc">{desc}</p>}

      <div className="hp-offering-meta">
        <span>
          <MtClock size={16} />
          <span>{s.duration} min</span>
        </span>
        <span>
          {s.meeting_mode === 'offline' ? (
            <>
              <MtMap size={16} />
              <span>In-person</span>
            </>
          ) : (
            <>
              <MtMeet size={16} />
              <span>Google Meet</span>
            </>
          )}
        </span>
        <CamcalCount count={s.booking_count} />
      </div>

      <div className="hp-offering-foot">
        <div className="hp-price-display">
          <Price
            label={formatInrPrice(s.price, { priceOnRequest: s.price_on_request })}
          />
        </div>
        <div className="hp-cta-group">
          {availHint && (
            <div className="hp-avail-hint">
              <span className="hp-avail-hint-label">Available</span>
              <span className="hp-avail-hint-time">{availHint}</span>
            </div>
          )}
          {bookUrl && <ExpandCta to={bookUrl} label="Book now" />}
        </div>
      </div>
    </article>
  );
};

// ─── Digital Product Card (16:9 thumbnail, rating pill, expanding CTA) ────────
const ProductCard = ({ product: p, profileSlug }) => {
  const isFree = Number(p.price) === 0;
  const typeKey = String(p.type || 'other').toLowerCase();
  const typeLabel = PRODUCT_TYPE_LABELS[typeKey] || String(p.type || 'Digital Product').replace(/_/g, ' ');
  const buys = Number(p.purchase_count) || 0;
  const ratingVal = p.avg_rating ?? p.rating ?? null;
  // Slug-only public URL (an id would 301 to the slug anyway; every product has one).
  const detailUrl = productPath(profileSlug, p.slug || p.id);

  return (
    <article className="hp-card hp-card-interactive hp-media-card">
      <Link
        to={detailUrl}
        className="hp-media-thumb hp-media-thumb-product"
        aria-label={p.title}
      >
        <img
          src={p.thumbnail_url || DEFAULT_PRODUCT_THUMB}
          alt={`${p.title} cover`}
          loading="lazy"
          decoding="async"
          className="hp-media-thumb-img"
        />
        <div className="hp-media-pills">
          <span className="hp-pill hp-media-type-pill">
            <ProductTypeIcon type={typeKey} size={13} />
            <span>{typeLabel}</span>
          </span>
          <RatingPill rating={ratingVal} />
        </div>
      </Link>

      <div className="hp-media-body">
        <h3 className="hp-offering-title">
          <Link to={detailUrl}>{p.title}</Link>
        </h3>
        {(p.short_description || p.description) && <p className="hp-offering-desc">{p.short_description || p.description}</p>}

        <div className="hp-offering-meta">
          <span>
            <ProductTypeIcon type={typeKey} size={15} />
            <span>{typeLabel}</span>
          </span>
          <MetricCount
            icon={<MtDownload />}
            count={buys}
            label={isFree ? 'downloads' : 'buyers'}
          />
        </div>

        <div className="hp-offering-foot">
          <div className="hp-price-display">
            <Price label={formatInrPrice(p.price)} />
          </div>
          <div className="hp-cta-group">
            <div className="hp-avail-hint">
              <span className="hp-avail-hint-label">Delivery</span>
              <span className="hp-avail-hint-time">Instant</span>
            </div>
            <ExpandCta to={detailUrl} label={isFree ? 'Get Free' : 'Get Guide'} />
          </div>
        </div>
      </div>
    </article>
  );
};

// ─── Cross-Offering 1:1 Square Bento Shelf ("Also from [FirstName]") ─────────
const CrossOfferingShelf = ({
  firstName,
  products,
  courses,
  membership,
  onGoTab,
}) => {
  const tiles = [];

  if (products.length > 0) {
    const prices = products.map((p) => Number(p.price) || 0);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const range =
      minP === maxP
        ? formatInrPrice(minP)
        : `${formatInrPrice(minP)} – ${formatInrPrice(maxP)}`;
    tiles.push({
      key: 'products',
      stageClass: 'hp-shelf-stage-products',
      icon: <MtDoc />,
      title: 'Digital Products',
      sub: `${products.length} ${products.length === 1 ? 'Guide' : 'Guides'} · ${range}`,
    });
  }

  if (courses.length > 0) {
    const totalLessons = courses.reduce((acc, c) => acc + (Number(c.lesson_count) || 0), 0);
    tiles.push({
      key: 'courses',
      stageClass: 'hp-shelf-stage-courses',
      icon: <MtLayers />,
      title: 'Video Lessons',
      sub: `${courses.length} ${courses.length === 1 ? 'Course' : 'Courses'}${totalLessons > 0 ? ` · ${totalLessons} lessons` : ''}`,
    });
  }

  if ((membership?.tiers?.length || 0) > 0) {
    const members = Number(membership?.member_count) || 0;
    const tierCount = membership.tiers.length;
    tiles.push({
      key: 'membership',
      stageClass: 'hp-shelf-stage-membership',
      icon: <MtCrown />,
      title: membership?.program?.name || 'Membership',
      sub:
        members > 0
          ? `${members.toLocaleString('en-IN')} ${members === 1 ? 'Member' : 'Members'}`
          : `${tierCount} ${tierCount === 1 ? 'Tier' : 'Tiers'}`,
    });
  }

  if (!tiles.length) return null;

  return (
    <div className="hp-studio-shelf">
      <h2 className="hp-section-title" style={{ fontSize: 19, marginBottom: 14 }}>
        Also from {firstName}
      </h2>
      <div className="hp-shelf-cards">
        {tiles.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => onGoTab(t.key)}
            className="hp-card hp-card-interactive hp-shelf-tile"
          >
            <div className={`hp-shelf-stage ${t.stageClass}`}>
              <span className="hp-shelf-icon" aria-hidden="true">
                {t.icon}
              </span>
            </div>
            <div className="hp-shelf-body">
              <div className="hp-shelf-info">
                <div className="hp-shelf-title">{t.title}</div>
                <div className="hp-shelf-sub">{t.sub}</div>
              </div>
              <span className="hp-shelf-arrow" aria-hidden="true">
                <MtArrowRight size={16} />
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

// Prerender-baked /host/:slug payload, or null when it can't be shown as-is.
function bakedProfile(slug) {
  const d = prerendered(`/host/${slug}`);
  if (!d?.host || d.redirect || d.host.username === DEMO_USERNAME) return null;
  return { host: d.host, services: d.services || [] };
}

// ─── Community Feed — uniform 2-col editorial cards with default cover ───────
const ProfileFeed = ({ host, onStatsChange }) => {
  const hostId = host?.id;
  const { user } = useAuth();
  const navigate = useNavigate();
  const [s, setS] = useState({ status: 'loading', posts: [] });
  const [visible, setVisible] = useState(6);
  const [likedMap, setLikedMap] = useState({});
  const [likeDelta, setLikeDelta] = useState({});

  useEffect(() => {
    let alive = true;
    setS({ status: 'loading', posts: [] });
    getAuthorActivity(hostId)
      .then((d) => {
        if (!alive) return;
        const posts = d?.posts || [];
        setS({ status: 'ready', posts });
        const initLiked = {};
        let totalLikes = 0;
        for (const p of posts) {
          if (p.viewer?.liked) initLiked[p.id] = true;
          totalLikes += Number(p.like_count) || 0;
        }
        setLikedMap(initLiked);
        setLikeDelta({});
        onStatsChange?.({
          posts: posts.length,
          likes: totalLikes,
          karma: d?.karma ?? d?.author?.karma ?? null,
        });
      })
      .catch((e) => {
        if (!alive) return;
        setS({
          status: e?.response?.status === 404 ? 'gated' : 'error',
          posts: [],
        });
        onStatsChange?.({ posts: 0, likes: 0, karma: null });
      });
    return () => {
      alive = false;
    };
  }, [hostId]);

  const toggleLike = async (post) => {
    if (!user) {
      navigate('/login');
      return;
    }
    const wasLiked = !!likedMap[post.id];
    const nextLiked = !wasLiked;
    const baseLiked = !!post.viewer?.liked;
    setLikedMap((m) => ({ ...m, [post.id]: nextLiked }));
    setLikeDelta((d) => ({
      ...d,
      [post.id]: (nextLiked ? 1 : 0) - (baseLiked ? 1 : 0),
    }));
    try {
      if (nextLiked) await likePost('post', post.id);
      else await unlikePost('post', post.id);
    } catch {
      // Revert optimistic toggle on failure
      setLikedMap((m) => ({ ...m, [post.id]: wasLiked }));
      setLikeDelta((d) => ({
        ...d,
        [post.id]: (wasLiked ? 1 : 0) - (baseLiked ? 1 : 0),
      }));
    }
  };

  const Empty = ({ title, sub }) => (
    <div
      className="hp-card py-16 px-5 text-center"
      style={{ borderStyle: 'dashed' }}
    >
      <p className="font-display font-bold text-base m-0" style={{ color: 'var(--mt-ink)' }}>
        {title}
      </p>
      {sub && (
        <p className="mt-1.5 text-sm m-0" style={{ color: 'var(--neutral-500)' }}>
          {sub}
        </p>
      )}
    </div>
  );

  const aboutHeading = `Community Posts by ${host?.name || 'this creator'}`;
  const aboutBody = `Public notes, checklists, and Q&A threads shared by ${host?.name || 'this creator'} across Meeticulous Community spaces.`;

  if (s.status === 'loading') {
    return (
      <>
        <div className="py-14 flex justify-center">
          <AgentDuty agent="ankur" message="is opening the feed…" compact />
        </div>
        <TabAboutSection heading={aboutHeading} body={aboutBody} />
      </>
    );
  }
  if (s.status === 'gated') {
    return (
      <>
        <Empty
          title="Community posts are coming soon"
          sub="Posts from this creator will show up here."
        />
        <TabAboutSection heading={aboutHeading} body={aboutBody} />
      </>
    );
  }
  if (s.status === 'error') {
    return (
      <>
        <Empty title="Couldn't load community posts" />
        <TabAboutSection heading={aboutHeading} body={aboutBody} />
      </>
    );
  }
  if (!s.posts.length) {
    return (
      <>
        <Empty title="No community posts yet" />
        <TabAboutSection heading={aboutHeading} body={aboutBody} />
      </>
    );
  }

  const shown = s.posts.slice(0, visible);
  const moreLoaded = s.posts.length > visible;
  const latestTs = latestUpdate(s.posts) || s.posts[0]?.created_at || '';

  return (
    <div>
      {/* Cards start flush with the top of the left profile card (no top banner) */}
      <div className="hp-offerings-grid">
        {shown.map((post) => {
          const liked = !!likedMap[post.id];
          const likeCount = Math.max(0, (Number(post.like_count) || 0) + (likeDelta[post.id] || 0));
          const commentCount = Number(post.comment_count) || 0;
          const spaceName = post.space?.name || 'Community';
          const thumb =
            post.thumbnail_url ||
            post.media?.find((m) => m?.url)?.url ||
            DEFAULT_COMMUNITY_THUMB;
          const postTitle = post.title || (post.body ? post.body.slice(0, 72) : 'Community post');
          const postBody = post.title ? post.body || post.teaser || '' : post.body || '';
          const postUrl = post.url || '/community';
          const dateText = post.created_at ? relTime(post.created_at) : '';

          return (
            <article key={post.id} className="hp-card hp-card-interactive hp-media-card">
              <Link
                to={postUrl}
                className="hp-media-thumb hp-media-thumb-community"
                aria-label={postTitle}
              >
                <img
                  src={thumb}
                  alt={`${postTitle} cover`}
                  loading="lazy"
                  decoding="async"
                  className="hp-media-thumb-img"
                />
              </Link>

              <div className="hp-community-body-wrap">
                <div className="hp-community-author">
                  <span className="hp-avatar-circle" style={{ width: 30, height: 30, fontSize: 11 }}>
                    {host?.profile_image ? (
                      <img src={host.profile_image} alt="" aria-hidden="true" />
                    ) : (
                      getInitials(host?.name)
                    )}
                  </span>
                  {/* One line: name + seal (and each collaborator + seal), time pinned right.
                      Collab posts use first names so both fit: "Shubham ✓ and Aastha ✓". */}
                  <div className="hp-community-author-meta">
                  <div className="hp-community-author-names">
                    {[{ id: 'host', display_name: host?.name, is_verified: host?.is_verified, profile_url: null }, ...(post.collaborators || [])].map((p, i, all) => {
                      const first = firstNameOf(p.display_name);
                      // ALL-CAPS Google names ('AASTHA NIKHARE') read as shouting next to the host's.
                      const nm = all.length > 1
                        ? (first === first.toUpperCase() ? first.charAt(0) + first.slice(1).toLowerCase() : first)
                        : p.display_name;
                      return (
                        <Fragment key={p.id || i}>
                          {i > 0 && <span className="hp-community-author-and">{i === all.length - 1 ? 'and' : ','}</span>}
                          <span className="hp-community-author-name">
                            {p.profile_url ? <Link to={p.profile_url}>{nm}</Link> : nm}
                            {p.is_verified && (
                              <span className="hp-verified-icon" role="img" aria-label="Verified">
                                <MtVerified size={13} />
                              </span>
                            )}
                          </span>
                        </Fragment>
                      );
                    })}
                  </div>
                  {/* Space (category) under the name; it replaced the pill on the cover. */}
                  <span className="hp-community-author-space">{spaceName}</span>
                  </div>
                  {dateText && <span className="hp-community-author-sub">{dateText}</span>}
                </div>

                <h3 className="hp-community-title">
                  <Link to={postUrl}>{postTitle}</Link>
                </h3>
                {postBody && <p className="hp-community-body">{postBody}</p>}

                <div className="hp-community-foot">
                  <div className="hp-community-actions">
                    <button
                      type="button"
                      className={`hp-community-action-btn ${liked ? 'is-liked' : ''}`}
                      onClick={() => toggleLike(post)}
                      aria-pressed={liked}
                      aria-label={liked ? 'Unlike post' : 'Like post'}
                    >
                      <MtHeart size={15} />
                      <span>{likeCount}</span>
                    </button>
                    <Link
                      to={postUrl}
                      className="hp-community-action-btn"
                      aria-label={`${commentCount} ${commentCount === 1 ? 'reply' : 'replies'}`}
                    >
                      <MtComment size={15} />
                      <span>{commentCount}</span>
                    </Link>
                  </div>

                  <Link to={postUrl} className="hp-community-read-link">
                    <span>Read thread</span>
                    <MtArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {(moreLoaded || s.posts.length >= 20) && (
        <div className="mt-6 text-center">
          {moreLoaded ? (
            <button
              type="button"
              onClick={() => setVisible((v) => v + 6)}
              className="hp-tier-btn hp-tier-btn-outline"
              style={{ width: 'auto', padding: '0 24px', height: 42 }}
            >
              Load more
            </button>
          ) : (
            <Link to="/community" className="hp-community-read-link">
              <span>See all in the community</span>
              <MtArrowRight size={14} />
            </Link>
          )}
        </div>
      )}

      <TabAboutSection
        heading={aboutHeading}
        body={aboutBody}
        updated={updatedLabel(latestTs)}
        updatedTs={latestTs}
      />
    </div>
  );
};

// Empty state for an offering section the host hasn't filled yet.
const OfferingEmpty = ({ type, hostName, profileSlug }) => {
  const NOUN = { service: 'sessions', product: 'products', course: 'courses' };
  const noun = NOUN[type] || 'offerings';
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const send = async (e) => {
    e.preventDefault();
    const v = email.trim();
    if (!EMAIL_RE.test(v)) return;
    setBusy(true);
    try {
      await subscribeNewsletter(v, { interest: `request-${type}`, host: profileSlug });
    } catch {
      /* soft — still thank them */
    } finally {
      setBusy(false);
      setSent(true);
    }
  };

  return (
    <div className="hp-card py-12 px-5 text-center" style={{ borderStyle: 'dashed' }}>
      <span
        className="mx-auto flex items-center justify-center rounded-full"
        style={{
          width: 48,
          height: 48,
          background: 'var(--profile-accent-light, var(--mt-blush))',
          color: 'var(--profile-accent-ink, var(--mt-maroon))',
        }}
      >
        <svg
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      </span>
      <p className="font-display font-bold text-base mt-3 mb-0" style={{ color: 'var(--mt-ink)' }}>
        No {noun} here yet
      </p>
      {sent ? (
        <p className="text-sm mt-1.5 mb-0" style={{ color: 'var(--neutral-600)' }}>
          Request noted — {hostName} will hear there's demand.
        </p>
      ) : (
        <>
          <p
            className="text-sm mt-1.5 mx-auto mb-0"
            style={{ color: 'var(--neutral-500)', maxWidth: 360 }}
          >
            Want {hostName} to offer {noun}? Leave your email and we'll pass the request along.
          </p>
          <form
            onSubmit={send}
            className="flex flex-col sm:flex-row gap-2 mx-auto mt-4"
            style={{ maxWidth: 420 }}
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              aria-label="Your email"
              className="flex-1 rounded-md text-sm outline-none"
              style={{
                height: 42,
                padding: '0 14px',
                border: '2px solid var(--neutral-200)',
                background: 'var(--mt-cream)',
                color: 'var(--mt-ink)',
              }}
            />
            <button
              type="submit"
              disabled={busy}
              className="hp-tier-btn hp-tier-btn-primary"
              style={{ width: 'auto', height: 42, padding: '0 20px' }}
            >
              {busy ? 'Sending…' : 'Send request'}
            </button>
          </form>
        </>
      )}
    </div>
  );
};

// ─── Main ─────────────────────────────────────────────────────────────────────
// `tab` = which profile tab this URL shows: services (/:username, default) ·
// products · courses · membership (/:username/<tab>, App.jsx).
// `membershipPage` = 'detail' (/:username/membership/:tierSlug) or 'checkout'
// (…/:tierSlug/checkout): one tier, full width, same header + footer.
const HostProfile = ({ tab = 'services', membershipPage = null } = {}) => {
  const { profileSlug, tierSlug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  // This page owns a host-branded header + its own footer, so drop the global
  // marketing chrome before paint (zero flash, zero CLS).
  useHideChrome();

  // Vanity easter-egg slugs (/69, /founder, …) redirect to one public profile.
  const isVanity = isVanitySlug(profileSlug);
  const pageRef = useRef(null);
  const seed = isVanity ? null : bakedProfile(profileSlug);
  const [rawHost, setHost] = useState(seed?.host ?? null);

  // ── Live preview hook (dashboard "Your page" iframe) ─────────────────────────
  const isPreview =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === '1' &&
    window.parent !== window;
  const [draft, setDraft] = useState(null);
  useEffect(() => {
    if (!isPreview) return undefined;
    const onMessage = (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type !== 'mt:profile-draft' || !event.data.host) return;
      const {
        name,
        bio,
        profession,
        location,
        profile_image,
        cover_image,
        theme_color,
        social_links,
      } = event.data.host;
      const next = {
        name,
        bio,
        profession,
        location,
        profile_image,
        cover_image,
        theme_color,
        social_links,
      };
      Object.keys(next).forEach((k) => next[k] === undefined && delete next[k]);
      setDraft(next);
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ type: 'mt:profile-preview-ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, [isPreview]);
  const host = rawHost && draft ? { ...rawHost, ...draft } : rawHost;
  // ── end live preview hook ────────────────────────────────────────────────────

  const [services, setServices] = useState(seed?.services ?? []);
  const [loading, setLoading] = useState(!seed);
  const [error, setError] = useState('');
  const [isDemo, setIsDemo] = useState(false);
  const [personaKey, setPersonaKey] = useState(null);
  const demoBase = useRef(null);
  const [filter, setFilter] = useState('all'); // services tab: all | feed
  const [navOpen, setNavOpen] = useState(false); // mobile profile sheet
  // Default Dark Loop & Slot ink; the membership page starts light so the pass colours lead.
  const [profileCardDark, setProfileCardDark] = useState(tab !== 'membership');
  useEffect(() => { setProfileCardDark(tab !== 'membership'); }, [tab]);
  const [reviewData, setReviewData] = useState(
    () => (seed && prerendered(`/reviews/${profileSlug}`)) || { reviews: [], count: 0, avg: 0 },
  );
  const [showReviews, setShowReviews] = useState(false);
  const [products, setProducts] = useState(
    () => (seed && prerendered(`/products/host/${profileSlug}`)) || [],
  );
  const [courses, setCourses] = useState(
    () => (seed && prerendered(`/courses/host/${profileSlug}`)) || [],
  );
  const [membership, setMembership] = useState(
    () => (seed && prerendered(`/memberships/space/${profileSlug}`)) || null,
  );
  const [tabsSettled, setTabsSettled] = useState(false);
  // Products, courses and membership load separately. Show the section tabs once all
  // three have answered, so they arrive together instead of popping in one by one.
  // The bars keep their height meanwhile; a prerendered page already has its data.
  const tabsHidden = !tabsSettled && !seed ? 'invisible' : '';
  const [tabFailed, setTabFailed] = useState({});
  const [testimonials, setTestimonials] = useState(
    () => (seed && prerendered(`/host/${profileSlug}/testimonials`)) || [],
  );
  const [badgeList, setBadgeList] = useState(
    () => (seed && prerendered(`/vendors/${profileSlug}/badges`)?.badges) || [],
  );
  const [badgeInfo, setBadgeInfo] = useState(null);
  const [communityStats, setCommunityStats] = useState({ posts: 0, likes: 0, karma: null });

  useEffect(() => {
    if (isVanity) return;
    let alive = true;
    setError('');
    setTabsSettled(false);
    const baked = bakedProfile(profileSlug);
    if (baked) {
      setHost(baked.host);
      setServices(baked.services);
      setLoading(false);
    } else {
      setLoading(true);
    }

    const load = async (attempt = 0) => {
      try {
        const { data } = await getHostProfile(profileSlug);
        if (!alive) return;
        if (data.redirect && data.username) {
          navigate(`/${data.username}${tab !== 'services' ? `/${tab}` : ''}`, { replace: true });
          return;
        }
        if (data.host?.username === DEMO_USERNAME) {
          const base = { host: data.host, services: data.services || [] };
          demoBase.current = base;
          setIsDemo(true);
          const firstKey = DEMO_PERSONAS[0].key;
          const view = personaView(base, firstKey);
          setPersonaKey(firstKey);
          setHost(view.host);
          setServices(view.services);
        } else {
          setHost(data.host);
          setServices(data.services || []);
        }
        if (!isPreview) {
          analytics.track(EVENTS.PROFILE_VIEWED, { host_id: data.host?.id, slug: profileSlug });
          recordProfileView(profileSlug);
        }
        getHostReviews(profileSlug).then((r) => setReviewData(r.data)).catch(() => {});
        Promise.allSettled([
          getHostProducts(profileSlug).then((r) => setProducts(r.data || [])),
          getHostCourses(profileSlug).then((r) => setCourses(r.data || [])),
          getMembershipSpace(profileSlug).then(
            (r) => setMembership(r.data || null),
            (e) => {
              setMembership(null);
              if (!isNotFoundError(e)) throw e;
            },
          ),
        ]).then(([p, c, m]) => {
          if (!alive) return;
          setTabFailed({
            products: p.status === 'rejected',
            courses: c.status === 'rejected',
            membership: m.status === 'rejected',
          });
          setTabsSettled(true);
        });
        getHostTestimonials(profileSlug).then((r) => setTestimonials(r.data || [])).catch(() => {});
        getVendorBadges(profileSlug)
          .then((r) => setBadgeList(r.data?.badges || []))
          .catch(() => {});
        setLoading(false);
      } catch (err) {
        if (!alive) return;
        if (isNotFoundError(err)) {
          setError('notfound');
          setLoading(false);
          return;
        }
        if (attempt < 2) {
          setTimeout(() => {
            if (alive) load(attempt + 1);
          }, 800 * (attempt + 1));
          return;
        }
        if (!baked) setError('transient');
        setLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [profileSlug, isVanity]);

  // Inject --profile-accent, --profile-accent-text, --profile-accent-ink, etc.
  useEffect(() => {
    if (!host || !pageRef.current) return;
    const color = isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR;
    applyProfileTheme(pageRef.current, color);
    try {
      sessionStorage.setItem(`bas_theme:${profileSlug}`, color);
    } catch {
      /* private mode */
    }
  }, [host, profileSlug]);

  // Close mobile profile sheet or badge modal on Escape
  useEffect(() => {
    if (!navOpen && !badgeInfo) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        if (badgeInfo) setBadgeInfo(null);
        else if (navOpen) setNavOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [navOpen, badgeInfo]);

  const applyPersona = (key) => {
    const base = demoBase.current;
    if (!base) return;
    const view = personaView(base, key);
    setPersonaKey(key);
    setHost(view.host);
    setServices(view.services);
  };

  const accountHref = user
    ? user.role === 'superadmin'
      ? '/super-dashboard'
      : user.is_host || user.role === 'host'
        ? '/dashboard'
        : '/user'
    : '/login';
  const accountLabel = user ? 'Account' : 'Sign in';

  const tc = host && isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR;
  const social = host?.social_links || {};
  const badges = badgeList;
  const firstName = firstNameOf(host?.name, 'the host');
  const hostAlt = [host?.name, host?.profession].filter(Boolean).join(', ');

  const SOCIAL_ORDER = [
    'instagram',
    'youtube',
    'linkedin',
    'facebook',
    'twitter',
    'whatsapp',
    'website',
    'github',
    'email',
  ];
  const socialLinks = SOCIAL_ORDER.filter((k) => social[k])
    .map((k) => ({ key: k, href: safeUrl(social[k], k === 'email') }))
    .filter(({ href }) => href !== '#');

  const hasProducts = products.length > 0;
  const hasCourses = courses.length > 0;
  const hasMembership = (membership?.tiers?.length || 0) > 0;
  const tabHasItems =
    { services: true, products: hasProducts, courses: hasCourses, membership: hasMembership }[tab] ??
    true;
  const reloadMembership = () =>
    getMembershipSpace(profileSlug)
      .then((r) => setMembership(r.data || null))
      .catch(() => {});

  // SEO + JSON-LD (100% preserved)
  const rating = { avg: reviewData.avg, count: reviewData.count };
  const tabItems = { products, courses, membership: membership?.tiers || [] }[tab] || [];
  const tabProgram = tab === 'membership' ? membership?.program || null : null;
  const baseSeo = host ? resolveProfileSeo({ host, services, rating, siteUrl: SEO_SITE }) : null;
  const seo =
    baseSeo && tab !== 'services'
      ? {
          ...baseSeo,
          ...profileTabSeo({ tab, host, items: tabItems, program: tabProgram, siteUrl: SEO_SITE }),
        }
      : baseSeo;
  const faqs = host ? profileFaqs({ host, services }) : [];
  const faqsHostSpecific = host && (services.length > 0 || !!host.profession);
  const sections = !host
    ? []
    : tab === 'services'
      ? []
      : catalogSections({ kind: tab, host, items: tabItems });
  const introSec = sections.find((s) => s.key === 'intro');
  const restSections = sections.filter((s) => s.key !== 'intro');
  const tabUpdatedTs =
    tab === 'membership' ? membership?.program?.updated_at : latestUpdate(tabItems);
  const tabUpdated = tab !== 'services' ? updatedLabel(tabUpdatedTs) : '';
  const tabFaqs =
    host && tab !== 'services' && tabItems.length
      ? catalogFaqs({ kind: tab, host, items: tabItems, program: tabProgram })
      : [];
  const jsonLd = !host
    ? null
    : tab === 'membership'
      ? [
          membershipGraphJsonLd({
            host,
            program: tabProgram || {},
            tiers: tabItems,
            siteUrl: SEO_SITE,
            name: seo?.title,
            description: seo?.description,
            faqs: tabFaqs,
          }),
        ]
      : tab !== 'services'
        ? [
            profileTabGraphJsonLd({
              tab,
              host,
              items: tabItems,
              siteUrl: SEO_SITE,
              name: seo?.title,
              description: seo?.description,
              faqs: tabFaqs,
            }),
          ]
        : [
            profileGraphJsonLd({
              host,
              siteUrl: SEO_SITE,
              services,
              name: seo?.title,
              rating,
              faqs: faqsHostSpecific ? faqs : [],
            }),
          ];

  if (isVanity) return <Navigate to={`/${VANITY_TARGET}`} replace />;
  if (error === 'notfound') return <ErrorPage code={404} />;
  if (error === 'transient')
    return <TransientError message="This profile didn’t load. Please try again." />;
  if (host && tabsSettled && !tabHasItems && !tabFailed[tab])
    return <Navigate to={`/${profileSlug}`} replace />;
  const memberTier = membershipPage && membership ? findTierBySlug(membership.tiers, tierSlug) : null;
  if (membershipPage && host && membership && !memberTier)
    return <Navigate to={`/${profileSlug}/membership`} replace />;
  // The tier checkout is the shared checkout frame on its own: no profile header,
  // tabs or footer (App.jsx hides the site bar for it too).
  if (membershipPage === 'checkout' && host && membership && memberTier)
    return (
      <>
        {seo && <Seo {...seo} robots="noindex" />}
        <MembershipCheckout
          host={{ ...host, username: host.username || profileSlug }}
          data={membership}
          tier={memberTier}
          tierSlug={tierSlug}
          onReload={reloadMembership}
        />
      </>
    );

  const toContentTop = () => {
    const el = document.getElementById('offerings');
    if (el && el.getBoundingClientRect().top < 0)
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const goServicesView = (f) => {
    setFilter(f);
    setNavOpen(false);
    if (tab !== 'services') navigate(`/${profileSlug}`);
    else toContentTop();
  };
  const goTab = (key) => {
    setNavOpen(false);
    if (key !== tab) navigate(`/${profileSlug}/${key}`);
    else toContentTop();
  };

  const onServices = tab === 'services';
  const activeKey = onServices ? (filter === 'feed' ? 'feed' : 'services') : tab;

  const SECTIONS = [
    {
      key: 'service',
      label: 'Services',
      icon: LayoutGrid,
      show: true,
      active: activeKey === 'services',
      onClick: () => goServicesView('all'),
    },
    {
      key: 'product',
      label: 'Products',
      icon: Package,
      show: hasProducts || tab === 'products',
      active: activeKey === 'products',
      onClick: () => goTab('products'),
    },
    {
      key: 'course',
      label: 'Courses',
      icon: PlayCircle,
      show: hasCourses || tab === 'courses',
      active: activeKey === 'courses',
      onClick: () => goTab('courses'),
    },
    {
      key: 'membership',
      label: 'Membership',
      icon: Crown,
      show: hasMembership || tab === 'membership',
      active: activeKey === 'membership',
      onClick: () => goTab('membership'),
    },
    {
      key: 'feed',
      label: 'Community',
      icon: MessageCircle,
      show: true,
      active: activeKey === 'feed',
      onClick: () => goServicesView('feed'),
    },
  ].filter((s) => s.show);

  // 3-cell contextual stats strip (zero star icons, zero '/5' text — rating tooltip on hover/focus)
  const hasRealRating = Number(reviewData?.avg) > 0;
  const ratingCell = {
    n: hasRealRating ? Number(reviewData.avg).toFixed(1) : '—',
    l: 'Rating',
    tip: hasRealRating
      ? `${Number(reviewData.avg).toFixed(1)} out of 5 · ${reviewData.count} ${reviewData.count === 1 ? 'review' : 'reviews'}`
      : undefined,
  };
  const totalProductBuyers = products.reduce((sum, p) => sum + (Number(p.purchase_count) || 0), 0);
  const totalCourseLearners = courses.reduce(
    (sum, c) => sum + (Number(c.purchase_count ?? c.enrolled_count) || 0),
    0,
  );
  const STATS = {
    services: [
      { n: services.length, l: 'Services' },
      { n: (host?.booking_count || 0).toLocaleString('en-IN'), l: 'Bookings' },
      ratingCell,
    ],
    products: [
      { n: products.length, l: 'Products' },
      { n: totalProductBuyers.toLocaleString('en-IN'), l: 'Buyers' },
      ratingCell,
    ],
    courses: [
      { n: courses.length, l: 'Courses' },
      { n: totalCourseLearners.toLocaleString('en-IN'), l: 'Learners' },
      ratingCell,
    ],
    membership: [
      { n: membership?.tiers?.length || 0, l: 'Tiers' },
      { n: (membership?.member_count || 0).toLocaleString('en-IN'), l: 'Members' },
      ratingCell,
    ],
    feed: [
      { n: communityStats.posts, l: 'Posts' },
      { n: communityStats.likes.toLocaleString('en-IN'), l: 'Likes' },
      {
        // Host karma (karma flag, server adds host.karma); community figure only as a fallback.
        n: host?.karma ? host.karma.karma.toLocaleString('en-IN') : communityStats.karma != null ? communityStats.karma : '—',
        l: host?.karma ? `Karma · ${host.karma.level.name}` : 'Karma',
        tip: 'Karma · earned from bookings served, reviews and reliability',
      },
    ],
  }[activeKey] || [
    { n: services.length, l: 'Services' },
    { n: (host?.booking_count || 0).toLocaleString('en-IN'), l: 'Bookings' },
    ratingCell,
  ];

  // Role label for bottom About copy on Products tab
  const primaryRole = host?.primary_category_label || host?.profession || '';

  return (
    <>
      {seo && (
        <Seo
          {...seo}
          {...(isPreview || membershipPage ? { robots: 'noindex' } : {})}
          jsonLd={membershipPage ? undefined : jsonLd}
        />
      )}

      {!host ? (
        // Placeholder while host loads: holds viewport height (avoids CLS) and
        // shows the host-themed editorial "ee" stroke loader instead of an overlay.
        <div className="min-h-screen flex items-center justify-center" style={{ background: C.bg }}>
          <EeStroke color={tc} label={`Loading ${profileSlug || 'profile'}`} />
        </div>
      ) : (
        <div ref={pageRef} className="host-profile min-h-screen flex flex-col">
          {/* ══ Top Header — Desktop (lg+) & Mobile Native App Header (<lg) ══
              "Start Your Page — Free" CTA intentionally removed from header;
              acquisition lives in the bottom-right Ankur dock + brand Footer. */}
          <header className="hp-header">
            <div className="hp-header-inner">
              {/* Desktop host identity trigger */}
              <a
                href={`/${host.username}`}
                onClick={(e) => {
                  // Already on the main profile: do nothing (no #top in the URL).
                  // From another tab or the feed, go back to the main view.
                  e.preventDefault();
                  if (!onServices || filter === 'feed') goServicesView('all');
                }}
                className="hidden lg:inline-flex hp-header-identity"
                aria-label={`${host.name} — profile`}
              >
                <span className="hp-avatar-circle" style={{ width: 36, height: 36, fontSize: 14 }}>
                  {host.profile_image ? (
                    <img
                      src={host.profile_image}
                      alt={hostAlt}
                      width={36}
                      height={36}
                      decoding="async"
                    />
                  ) : (
                    getInitials(host.name)
                  )}
                </span>
                <span className="hp-header-name">{host.name}</span>
                {host.is_verified && (
                  <span className="hp-verified-icon" role="img" aria-label="Verified">
                    <MtVerified size={16} />
                  </span>
                )}
              </a>

              {/* Mobile host pill trigger -> opens full Profile Sheet */}
              <button
                type="button"
                onClick={() => setNavOpen(true)}
                aria-label={`${host.name} — profile`}
                aria-expanded={navOpen}
                aria-controls="profile-drawer"
                className="lg:hidden hp-mobile-host-trigger"
              >
                <span className="hp-avatar-circle" style={{ width: 32, height: 32, fontSize: 12 }}>
                  {host.profile_image ? (
                    <img
                      src={host.profile_image}
                      alt={hostAlt}
                      width={32}
                      height={32}
                      decoding="async"
                    />
                  ) : (
                    getInitials(host.name)
                  )}
                </span>
                <span className="hp-header-name" style={{ fontSize: 14 }}>
                  {host.name}
                </span>
                {host.is_verified && (
                  <span className="hp-verified-icon" role="img" aria-label="Verified">
                    <MtVerified size={15} />
                  </span>
                )}
                <ChevronDown size={14} style={{ color: 'var(--neutral-500)', flexShrink: 0 }} />
              </button>

              {/* Desktop centered text-only rail */}
              <nav
                className="hidden lg:flex hp-header-tabs"
                role="tablist"
                aria-label={`${host.name} profile sections`}
              >
                {SECTIONS.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    role="tab"
                    aria-selected={s.active}
                    onClick={s.onClick}
                    className={`hp-header-tab ${s.active ? 'is-active' : ''} ${tabsHidden}`}
                  >
                    {s.label}
                  </button>
                ))}
              </nav>

              {/* Right actions — single clean circular Profile icon button */}
              <div className="hp-header-actions">
                <Link
                  to={accountHref}
                  className="hp-icon-btn"
                  title={accountLabel}
                  aria-label={accountLabel}
                >
                  <User size={16} strokeWidth={2} />
                </Link>
              </div>
            </div>
          </header>

          {/* ══ Mobile fixed 60px bottom tab bar (below lg) ══ */}
          {!membershipPage && (
          <nav className="lg:hidden hp-mobile-bottom-tabs" aria-label="Sections">
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={s.onClick}
                  aria-current={s.active ? 'true' : undefined}
                  className={`hp-mobile-bottom-tab ${s.active ? 'is-active' : ''} ${tabsHidden}`}
                >
                  <Icon className="w-[21px] h-[21px]" strokeWidth={s.active ? 2.3 : 1.9} />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </nav>
          )}

          {/* ══ Mobile Profile Sheet (tapping host chip in mobile header) ══ */}
          {navOpen && (
            <div
              id="profile-drawer"
              className="lg:hidden hp-sheet-backdrop"
              onClick={() => setNavOpen(false)}
            >
              <ProfileIdentityCard
                host={host}
                hostAlt={hostAlt}
                profileSlug={profileSlug}
                stats={STATS}
                socialLinks={socialLinks}
                badges={badges}
                isDark={profileCardDark}
                onToggleDark={setProfileCardDark}
                isMobileSheet
                onCloseMobile={() => setNavOpen(false)}
                onSelectBadge={(b) => {
                  setNavOpen(false);
                  setBadgeInfo(b);
                }}
                onViewSessions={() => goServicesView('all')}
              />
            </div>
          )}

          {host.is_verified === false && (
            <div
              className="px-4 py-2 text-center text-sm font-medium"
              style={{ background: 'var(--marigold-100)', color: 'var(--marigold-800)' }}
            >
              This creator's account is pending admin verification.
            </div>
          )}

          <div id="top" className="hp-main">
            <div className="hp-container">
              {isDemo && (
                <div className="hp-card mb-5 flex flex-wrap items-center gap-2 p-2.5">
                  <span
                    className="px-2 text-xs font-bold uppercase tracking-wide"
                    style={{ color: 'var(--neutral-600)' }}
                  >
                    Demo · view as
                  </span>
                  {[{ key: null, label: 'Default' }, ...DEMO_PERSONAS].map((p) => {
                    const active = personaKey === p.key;
                    return (
                      <button
                        key={p.key || 'base'}
                        type="button"
                        onClick={() => applyPersona(p.key)}
                        className="px-3 py-1.5 rounded-full text-sm font-semibold"
                        style={
                          active
                            ? {
                                background: 'var(--profile-accent, var(--mt-maroon))',
                                color: 'var(--profile-accent-text, var(--mt-white))',
                              }
                            : {
                                background: 'var(--profile-accent-light, var(--mt-blush))',
                                color: 'var(--mt-ink)',
                              }
                        }
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {membershipPage ? (
                memberTier && (membershipPage === 'checkout' ? (
                  <MembershipCheckout
                    host={{ ...host, username: host.username || profileSlug }}
                    data={membership}
                    tier={memberTier}
                    tierSlug={tierSlug}
                    onReload={reloadMembership}
                  />
                ) : (
                  <MembershipDetail
                    key={memberTier.id}
                    host={{ ...host, username: host.username || profileSlug }}
                    data={membership}
                    tier={memberTier}
                    tierSlug={tierSlug}
                    services={services}
                  />
                ))
              ) : (
              <div className="hp-profile-grid">
                {/* ── LEFT: Sticky 320px dark/light Profile Card (desktop) ── */}
                <ProfileIdentityCard
                  host={host}
                  hostAlt={hostAlt}
                  profileSlug={profileSlug}
                  stats={STATS}
                  socialLinks={socialLinks}
                  badges={badges}
                  isDark={profileCardDark}
                  onToggleDark={setProfileCardDark}
                  useH1={activeKey === 'services'}
                  onSelectBadge={setBadgeInfo}
                />

                {/* ── RIGHT: 5 Profile Tabs (cards flush with top on desktop & mobile) ── */}
                <section className="w-full min-w-0">
                  <div id="offerings" style={{ scrollMarginTop: 82 }} />

                  {/* Failed tab fetch retry */}
                  {!onServices && !tabHasItems ? (
                    tabFailed[tab] ? (
                      <div
                        className="hp-card py-16 text-center"
                        style={{ borderStyle: 'dashed' }}
                      >
                        <p className="font-semibold m-0" style={{ color: 'var(--mt-ink)' }}>
                          This didn't load.
                        </p>
                        <button
                          type="button"
                          onClick={() => window.location.reload()}
                          className="mt-3 text-sm font-semibold underline underline-offset-2"
                          style={{ color: 'var(--profile-accent-ink, var(--mt-maroon))' }}
                        >
                          Try again
                        </button>
                      </div>
                    ) : null
                  ) : tab === 'products' ? (
                    /* ── TAB 2: Digital Products (no top banner; bottom SEO H1) ── */
                    <>
                      <div className="hp-offerings-grid">
                        {products.map((p) => (
                          <ProductCard key={p.id} product={p} profileSlug={profileSlug} />
                        ))}
                      </div>
                      <TabAboutSection
                        heading={`Digital Products by ${host.name}`}
                        body={`Downloadable guides, templates, and digital resources created by ${host.name}${primaryRole ? ` (${primaryRole})` : ''}. Delivered immediately after checkout with a backup download link emailed to you.`}
                        updated={tabUpdated}
                        updatedTs={tabUpdatedTs}
                        extra={introSec?.paras}
                      />
                      <CatalogSections sections={restSections} />
                    </>
                  ) : tab === 'courses' ? (
                    /* ── TAB 3: Courses (no top banner; bottom SEO H1) ── */
                    <>
                      <div className="hp-offerings-grid">
                        {courses.map((c) => (
                          <CourseCard key={c.id} course={c} profileSlug={profileSlug} />
                        ))}
                      </div>
                      <TabAboutSection
                        heading={`Courses by ${host.name}`}
                        body={`Self-paced online video courses created by ${host.name}. Pay once for lifetime access across desktop and mobile.`}
                        updated={tabUpdated}
                        updatedTs={tabUpdatedTs}
                        extra={introSec?.paras}
                      />
                      <CatalogSections sections={restSections} />
                    </>
                  ) : tab === 'membership' ? (
                    /* ── TAB 4: Membership (no top banner; bottom SEO H1) ── */
                    membership && (
                      <>
                        <ProfileMembership
                          username={profileSlug}
                          data={membership}
                          onReload={reloadMembership}
                        />
                        <TabAboutSection
                          heading={
                            membership.program?.name
                              ? `${membership.program.name} — Membership by ${host.name}`
                              : `Membership by ${host.name}`
                          }
                          body={
                            membership.program?.blurb ||
                            `Join ${host.name}'s membership for ongoing member updates and perks — cancel or switch tiers anytime.`
                          }
                          updated={tabUpdated}
                          updatedTs={tabUpdatedTs}
                          extra={introSec?.paras}
                        />
                        <CatalogSections sections={restSections} />
                      </>
                    )
                  ) : null}

                  {!onServices && <ProfileTabFaq faqs={tabFaqs} C={C} />}

                  {/* ── TAB 1 (Services) & TAB 5 (Community) on /:username ── */}
                  {onServices &&
                    (filter === 'feed' ? (
                      <ProfileFeed host={host} onStatsChange={setCommunityStats} />
                    ) : (
                      <>
                        {services.length > 0 ? (
                          <div className="hp-offerings-grid">
                            {services.map((s) => (
                              <ServiceCard key={s.id} service={s} profileSlug={profileSlug} />
                            ))}
                          </div>
                        ) : (
                          <OfferingEmpty
                            type="service"
                            hostName={host.name}
                            profileSlug={profileSlug}
                          />
                        )}

                        {/* Cross-Offering 1:1 Square Bento Shelf ("Also from [FirstName]") */}
                        <CrossOfferingShelf
                          firstName={firstName}
                          products={products}
                          courses={courses}
                          membership={membership}
                          onGoTab={goTab}
                        />
                      </>
                    ))}

                  {/* Reviews / Testimonials / FAQ belong to the Services home view */}
                  {activeKey === 'services' && (
                    <>
                      {reviewData.count > 0 && (
                        <div className="hp-section-block">
                          <div className="flex items-center justify-between gap-3 mb-4">
                            <div>
                              <h2 className="hp-section-title">What people say</h2>
                              <div
                                className="text-xs mt-1"
                                style={{ color: 'var(--neutral-500)' }}
                              >
                                {Number(reviewData.avg).toFixed(1)} average across{' '}
                                {reviewData.count}{' '}
                                {reviewData.count === 1 ? 'completed booking' : 'completed bookings'}
                              </div>
                            </div>
                            {reviewData.reviews.length > 2 && (
                              <button
                                type="button"
                                onClick={() => setShowReviews((v) => !v)}
                                className="text-xs font-bold"
                                style={{ color: 'var(--profile-accent-ink, var(--mt-maroon))' }}
                              >
                                {showReviews
                                  ? 'Show less'
                                  : `See all ${reviewData.reviews.length}`}
                              </button>
                            )}
                          </div>
                          {reviewData.reviews.length > 0 && (
                            <div className="hp-offerings-grid">
                              {(showReviews
                                ? reviewData.reviews
                                : reviewData.reviews.slice(0, 2)
                              ).map((r) => (
                                <article key={r.id} className="hp-card hp-review-card">
                                  <div className="flex items-center justify-between gap-2 mb-2.5">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span
                                        className="hp-avatar-circle"
                                        style={{ width: 34, height: 34, fontSize: 13 }}
                                      >
                                        {r.profiles?.name?.charAt(0)?.toUpperCase() || '?'}
                                      </span>
                                      <div className="min-w-0">
                                        <div
                                          className="font-bold truncate"
                                          style={{ fontSize: 13.5, color: 'var(--mt-ink)' }}
                                        >
                                          {r.profiles?.name || 'Anonymous'}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: 11.5,
                                            color: 'var(--neutral-500)',
                                          }}
                                        >
                                          {new Date(r.created_at).toLocaleDateString('en-IN', {
                                            month: 'short',
                                            day: 'numeric',
                                            year: 'numeric',
                                          })}
                                        </div>
                                      </div>
                                    </div>
                                    <span className="hp-pill hp-pill-success">
                                      <MtCheck size={12} />
                                      <span>Verified</span>
                                    </span>
                                  </div>
                                  {r.comment && (
                                    <blockquote
                                      className="m-0 leading-relaxed"
                                      style={{ fontSize: 13.5, color: 'var(--neutral-700)' }}
                                    >
                                      “{r.comment}”
                                    </blockquote>
                                  )}
                                </article>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {testimonials.length > 0 && (
                        <div className="hp-section-block">
                          <div className="hp-testimonials-wrap">
                            <div className="flex items-center gap-2 mb-3.5">
                              <h2 className="hp-section-title" style={{ fontSize: 19 }}>
                                Testimonials
                              </h2>
                              <span
                                className="hp-pill"
                                style={{
                                  background: 'var(--mt-white)',
                                  color: 'var(--profile-accent-ink, var(--mt-maroon))',
                                }}
                              >
                                Host-provided
                              </span>
                            </div>
                            <div className="hp-offerings-grid">
                              {testimonials.map((t) => (
                                <blockquote key={t.id} className="hp-card m-0 p-4">
                                  <p
                                    className="m-0 leading-relaxed"
                                    style={{ fontSize: 13.5, color: 'var(--neutral-700)' }}
                                  >
                                    “{t.quote}”
                                  </p>
                                  <footer className="flex items-center gap-2.5 mt-3 text-xs">
                                    {t.author_image_url ? (
                                      <img
                                        src={t.author_image_url}
                                        alt=""
                                        className="w-7 h-7 rounded-full object-cover flex-shrink-0"
                                      />
                                    ) : (
                                      <span
                                        className="hp-avatar-circle"
                                        style={{ width: 28, height: 28, fontSize: 11 }}
                                      >
                                        {t.author_name?.charAt(0)?.toUpperCase() || '?'}
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <strong style={{ color: 'var(--mt-ink)' }}>
                                        {t.author_name}
                                      </strong>
                                      {t.author_role && (
                                        <span style={{ color: 'var(--neutral-500)' }}>
                                          {' '}
                                          · {t.author_role}
                                        </span>
                                      )}
                                    </div>
                                  </footer>
                                </blockquote>
                              ))}
                            </div>
                          </div>
                        </div>
                      )}

                      {faqs.length > 0 && (
                        <div className="hp-section-block">
                          <h2 className="hp-section-title" style={{ marginBottom: 20 }}>Frequently asked questions</h2>
                          <FaqAccordion faqs={faqs} colors={C} />
                        </div>
                      )}
                    </>
                  )}
                </section>
              </div>
              )}
            </div>
          </div>

          <Footer variant="compact" />

          {/* Floating Bottom-Right macOS Ankur Dock (clamps above Footer, hidden on Pro white-label) */}
          <AnkurDock
            firstName={firstName}
            username={host.username || profileSlug}
            showBranding={host.show_branding}
            isPreview={isPreview}
          />
        </div>
      )}

      {/* Badge detail modal — centered Loop & Slot dialog (no blur/glassmorphism) */}
      {badgeInfo && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          style={{ background: 'var(--bg-overlay)' }}
          onClick={() => setBadgeInfo(null)}
          role="dialog"
          aria-modal="true"
          aria-label={badgeInfo.name || 'Badge'}
        >
          <div
            className="relative w-full max-w-[340px] rounded-3xl p-7 text-center"
            style={{
              background: 'var(--mt-white)',
              border: '2px solid var(--neutral-200)',
              boxShadow: 'var(--shadow-lg)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setBadgeInfo(null)}
              aria-label="Close"
              className="hp-mac-close absolute"
              style={{ top: 14, right: 14, width: 30, height: 30 }}
            >
              <X size={15} />
            </button>
            <div
              className="mx-auto flex items-center justify-center overflow-hidden rounded-lg"
              style={{
                width: 68,
                height: 68,
                background: 'var(--mt-cream)',
                border: '2px solid var(--neutral-200)',
              }}
            >
              {badgeInfo.image_url ? (
                <img
                  src={badgeInfo.image_url}
                  alt=""
                  className="w-full h-full object-contain p-2"
                />
              ) : (
                <span
                  className="font-display font-extrabold text-2xl"
                  style={{ color: 'var(--profile-accent-ink, var(--mt-maroon))' }}
                >
                  {(badgeInfo.name || 'B').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <h3
              className="font-display font-extrabold text-lg mt-4 mb-0"
              style={{ color: 'var(--mt-ink)' }}
            >
              {badgeInfo.name}
            </h3>
            {badgeInfo.description && (
              <p
                className="text-sm leading-relaxed mt-2 mb-0"
                style={{ color: 'var(--neutral-600)' }}
              >
                {badgeInfo.description}
              </p>
            )}
            <button
              type="button"
              onClick={() => setBadgeInfo(null)}
              className="hp-tier-btn hp-tier-btn-primary mt-6"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default HostProfile;
