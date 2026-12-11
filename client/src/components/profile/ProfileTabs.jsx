// Public host profile tabs — Courses, Membership, bottom SEO/AEO TabAboutSection,
// CatalogSections, UpdatedNote, and ProfileTabFaq.
// Rendered by pages/HostProfile.jsx under /:username/products, /:username/courses,
// /:username/membership, and Community view, beside the same left profile card.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  joinMembership,
  createMembershipSubscription,
  syncMembershipSubscription,
  verifyMembershipUpgrade,
} from '../../services/api';
import loadRazorpay from '../../utils/loadRazorpay';
import { useAuth } from '../../context/AuthContext';
import FaqAccordion from '../FaqAccordion';
import MembershipJoinSheet from './MembershipJoinSheet';
import { coursePath, tierAnchors } from '../../utils/seo';
import { DEFAULT_THEME_COLOR } from '../../utils/themeUtils';
import { toastError } from '../../utils/toastError';
import { relTime } from '../../utils/relTime';
import {
  ExpandCta,
  MetricCount,
  MtArrowRight,
  MtCheck,
  MtClock,
  MtCrown,
  MtLayers,
  MtLearner,
  MtLock,
  MtPlaySolid,
  Price,
  RatingPill,
  formatInrPrice,
} from './ProfileIcons';

const DEFAULT_COURSE_THUMB = '/brand/thumbs/default-course.svg';
const DEFAULT_MEMBERSHIP_THUMB = '/brand/thumbs/default-membership.svg';

const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

// Retained for backwards compatibility if anything imports ProfileTabHeading.
export const ProfileTabHeading = ({ eyebrow, title }) => (
  <div className="mb-5">
    {eyebrow && (
      <div className="font-serif italic text-base" style={{ color: 'var(--mt-rose)' }}>
        {eyebrow}
      </div>
    )}
    <h2 className="hp-section-title text-2xl sm:text-3xl">{title}</h2>
  </div>
);

// Bottom SEO/AEO About section for catalog/community tabs.
// Keeps offering cards flush with the top of the left profile card while serving as
// the tab's single exact-match <h1> (left card host name is demoted to <div> on tabs).
// `extra` = the catalog 'intro' paras (count, price, how it's delivered), clubbed in
// here so the tab has ONE about block instead of an h1 block + a near-identical h2.
export const TabAboutSection = ({ heading, body, extra, updated, updatedTs }) => (
  <section className="hp-section-block" aria-label={heading}>
    <h1 className="hp-section-title" style={{ marginBottom: 8 }}>
      {heading}
    </h1>
    {body && (
      <p
        className="m-0 leading-relaxed"
        style={{ fontSize: 13.5, color: 'var(--neutral-600)', maxWidth: '64ch' }}
      >
        {body}
      </p>
    )}
    {(extra || []).map((t, i) => (
      <p
        key={i}
        className="m-0 mt-2 leading-relaxed"
        style={{ fontSize: 13.5, color: 'var(--neutral-600)', maxWidth: '64ch' }}
      >
        {t}
      </p>
    ))}
    {updated && (
      <p className="m-0 mt-2 text-xs" style={{ color: 'var(--neutral-500)' }}>
        <time dateTime={updatedTs || undefined}>{updated}</time>
      </p>
    )}
  </section>
);

// Headed, self-contained sections from utils/profileFaqs catalogSections (real
// data only; the bot shell renders the same blocks): h2 + text + list + steps.
// `C` (colour map) = standalone use outside HostProfile (CoursePage), where
// profileElevation.css is not loaded: keep the legacy self-styled headings.
export const CatalogSections = ({ sections, C }) =>
  (sections || []).map((s) => (
    <section key={s.key} className={C ? 'mt-10' : 'hp-section-block'} aria-labelledby={`sec-${s.key}`}>
      <h2
        id={`sec-${s.key}`}
        className={C ? 'font-display font-bold text-xl mb-3' : 'hp-section-title'}
        style={C ? { color: C.text } : { marginBottom: 14 }}
      >
        {s.heading}
      </h2>
      {(s.paras || []).map((t, i) => (
        <p
          key={i}
          className="text-sm leading-relaxed mb-2"
          style={{ color: C ? C.secondary : 'var(--neutral-600)', maxWidth: C ? undefined : '66ch' }}
        >
          {t}
        </p>
      ))}
      {s.list?.length > 0 && (
        <ul
          className="list-disc pl-5 space-y-1 text-sm leading-relaxed"
          style={{ color: C ? C.secondary : 'var(--neutral-600)' }}
        >
          {s.list.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
      {s.steps?.length > 0 && (
        <ol
          className="list-decimal pl-5 space-y-1 text-sm leading-relaxed"
          style={{ color: C ? C.secondary : 'var(--neutral-600)' }}
        >
          {s.steps.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
      )}
    </section>
  ));

// "Updated 27 Nov 2026" — visible freshness, the same date the JSON-LD carries.
export const UpdatedNote = ({ ts, label }) =>
  label ? (
    <p className="mt-4 mb-0 text-xs" style={{ color: 'var(--neutral-500)' }}>
      <time dateTime={ts}>{label}</time>
    </p>
  ) : null;

// Visible FAQ for a profile tab (and its FAQPage schema — HostProfile emits the
// FAQ only while this renders it). Copy comes from utils/profileFaqs.js.
export const ProfileTabFaq = ({ faqs, C }) =>
  faqs && faqs.length ? (
    <div className="hp-section-block">
      {/* inline: .host-profile h2 { margin: 0 } outranks Tailwind mb-* */}
      <h2 className="hp-section-title" style={{ marginBottom: 20 }}>Frequently asked questions</h2>
      <FaqAccordion faqs={faqs} colors={C} />
    </div>
  ) : null;

// ─── Course Card (16:9 thumbnail, play overlay, rating pill, expanding CTA) ───
export const CourseCard = ({ course: c, profileSlug }) => {
  const url = coursePath(profileSlug, c.slug);
  const lessons = Number(c.lesson_count ?? (Array.isArray(c.lessons) ? c.lessons.length : 0)) || 0;
  const lessonText = `${lessons} ${lessons === 1 ? 'lesson' : 'lessons'}`;
  const durationLabel = c.total_duration || c.duration_label || '';
  const ratingVal = c.avg_rating ?? c.rating ?? null;
  const learners = Number(c.purchase_count ?? c.enrolled_count ?? 0) || 0;
  const desc =
    c.description ||
    (Array.isArray(c.lessons) && c.lessons.length > 0
      ? `Lessons: ${c.lessons.join(', ')}`
      : '');

  return (
    <article className="hp-card hp-card-interactive hp-media-card">
      <Link
        to={url}
        className="hp-media-thumb hp-media-thumb-course"
        aria-label={c.title}
      >
        <img
          src={c.thumbnail_url || DEFAULT_COURSE_THUMB}
          alt={`${c.title} cover`}
          loading="lazy"
          decoding="async"
          className="hp-media-thumb-img"
        />
        <div className="hp-media-pills">
          <span className="hp-pill hp-media-type-pill">
            <MtLayers size={13} />
            <span>Video Course</span>
          </span>
          <RatingPill rating={ratingVal} />
        </div>

        <div className="hp-course-play-overlay" aria-hidden="true">
          <span className="hp-course-play-btn">
            <MtPlaySolid />
          </span>
        </div>

        {(lessons > 0 || durationLabel) && (
          <div className="hp-course-thumb-foot">
            <span className="hp-course-chapter-chip">
              {[lessons > 0 ? lessonText : '', durationLabel].filter(Boolean).join(' · ')}
            </span>
          </div>
        )}
        <div className="hp-course-progress-rail" aria-hidden="true">
          <span className="hp-course-progress-dot" />
        </div>
      </Link>

      <div className="hp-media-body">
        <h3 className="hp-offering-title">
          <Link to={url}>{c.title}</Link>
        </h3>
        {desc && <p className="hp-offering-desc">{desc}</p>}

        <div className="hp-offering-meta">
          <span>
            <MtLayers size={15} />
            <span>{lessonText}</span>
          </span>
          {durationLabel && (
            <span>
              <MtClock size={15} />
              <span>{durationLabel}</span>
            </span>
          )}
          <MetricCount icon={<MtLearner />} count={learners} label="enrolled learners" />
        </div>

        <div className="hp-offering-foot">
          <div className="hp-price-display">
            <Price label={formatInrPrice(c.price)} />
          </div>
          <div className="hp-cta-group">
            {c.has_free_preview && (
              <div className="hp-avail-hint">
                <span className="hp-avail-hint-label">Preview</span>
                <span className="hp-avail-hint-time">Lesson 1 free</span>
              </div>
            )}
            <ExpandCta to={url} label="View Course" />
          </div>
        </div>
      </div>
    </article>
  );
};

// ─── Membership — tiers (16:9 covers, 30px pricing band, circular checks) +
// member updates. Preserves full join/upgrade Razorpay subscription flow. ──────
export const ProfileMembership = ({ data, onReload }) => {
  const { user } = useAuth();
  const [joining, setJoining] = useState(null);
  // Tier whose quick-join sheet is open (guest, or a ?join= deep link from Community).
  const [sheetTier, setSheetTier] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const { program, tiers = [], posts = [], viewer_membership: mine } = data;
  // #<tier-slug> anchors — the membership JSON-LD addresses each tier by them.
  const anchors = tierAnchors(tiers);

  // Highlight the highest-priced paid tier when multiple tiers exist
  const featuredTierId = (() => {
    const paid = tiers.filter((t) => t.type !== 'free' && Number(t.price_inr) > 0);
    if (!paid.length) return null;
    return paid.reduce((best, cur) =>
      Number(cur.price_inr) > Number(best.price_inr) ? cur : best,
    ).id;
  })();

  // `asUser` is the viewer the sheet just signed in: the auth context has not
  // re-rendered with them yet when the sheet hands over.
  const join = async (tier, asUser = user) => {
    if (!asUser) {
      // Guests join in place (phone code, then pay) instead of the /login wall.
      setSheetTier(tier);
      return;
    }
    setJoining(tier.id);
    try {
      if (tier.type === 'free') {
        await joinMembership(tier.id);
        toast.success(`You're in — ${tier.name}`);
        await onReload();
        return;
      }
      // Paid: Razorpay recurring checkout. Webhook grants entitlement; sync is the on-return fallback.
      const loaded = await loadRazorpay();
      if (!loaded) {
        toast.error('Payment gateway failed to load');
        return;
      }
      const { data: sub } = await createMembershipSubscription(tier.id);

      // Moving up from a cheaper paid tier: a one-time order for the prorated
      // difference, not a new mandate. The recurring one starts at the old period end.
      if (sub.upgrade) {
        new window.Razorpay({
          key: sub.key,
          order_id: sub.razorpay_order_id,
          amount: sub.amount,
          currency: sub.currency,
          name: 'Meeticulous',
          description: `${sub.from_tier?.name || 'Current tier'} → ${tier.name}`,
          handler: async (r) => {
            try {
              await verifyMembershipUpgrade({
                razorpay_order_id: r.razorpay_order_id,
                razorpay_payment_id: r.razorpay_payment_id,
                razorpay_signature: r.razorpay_signature,
              });
              toast.success(`You're on ${tier.name}`);
            } catch (err) {
              toastError(err, "Payment taken, but the upgrade did not apply. We're on it.");
            }
            await onReload();
          },
          prefill: { name: asUser?.name, email: asUser?.email, contact: asUser?.phone },
          theme: { color: DEFAULT_THEME_COLOR },
        }).open();
        return;
      }

      new window.Razorpay({
        key: sub.key,
        subscription_id: sub.subscription_id,
        name: 'Meeticulous',
        description: `${program.name} — ${tier.name} (auto-renews)`,
        handler: async () => {
          try {
            await syncMembershipSubscription(sub.subscription_id);
          } catch {
            /* webhook will catch up */
          }
          toast.success(`Membership active — ${tier.name}`);
          await onReload();
        },
        prefill: { name: asUser?.name, email: asUser?.email, contact: asUser?.phone },
        theme: { color: DEFAULT_THEME_COLOR },
      }).open();
    } catch (e) {
      toastError(e, 'Could not join membership');
    } finally {
      setJoining(null);
    }
  };

  // ?join=<tier name> (or ?join=free) — a locked Community post's Join button lands
  // here and opens the sheet for that tier, once. Skipped for a tier already held.
  const joinParam = searchParams.get('join');
  useEffect(() => {
    if (!joinParam || !tiers.length) return;
    const want = joinParam.trim().toLowerCase();
    const tier = want === 'free'
      ? tiers.find((t) => t.type === 'free')
      : tiers.find((t) => String(t.name).trim().toLowerCase() === want);
    const next = new URLSearchParams(searchParams);
    next.delete('join');
    setSearchParams(next, { replace: true });
    if (tier && mine?.tier_id !== tier.id) setSheetTier(tier);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinParam, tiers.length]);

  const scrollToTiers = () => {
    const el = document.getElementById('offerings');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div>
      {/* Cards start flush with the top of the left profile card (no top banner) */}
      <div className="hp-offerings-grid">
        {tiers.map((t, i) => {
          const current = mine?.tier_id === t.id;
          const heldPrice = mine
            ? Number(tiers.find((x) => x.id === mine.tier_id)?.price_inr) || 0
            : 0;
          const isFree = t.type === 'free' || !(Number(t.price_inr) > 0);
          const price = isFree ? 0 : Number(t.price_inr) || 0;
          const isUpgrade = !!mine && !current && price > heldPrice;
          const isDowngrade = !!mine && !current && price <= heldPrice;
          const isFeatured = t.id === featuredTierId;
          const ratingVal = t.avg_rating ?? t.rating ?? null;
          const tierMembers = Number(t.member_count) || 0;

          return (
            <article
              key={t.id}
              id={anchors[i]}
              className={`hp-card hp-media-card hp-membership-card ${isFeatured ? 'is-featured' : ''}`}
              style={{ scrollMarginTop: 90 }}
            >
              <div className="hp-media-thumb hp-media-thumb-membership">
                <img
                  src={t.cover_url || program?.cover_url || DEFAULT_MEMBERSHIP_THUMB}
                  alt={`${t.name} membership cover`}
                  loading="lazy"
                  decoding="async"
                  className="hp-media-thumb-img"
                />
                <div className="hp-media-pills">
                  <span className="hp-pill hp-media-type-pill">
                    <MtCrown size={13} />
                    <span>Membership</span>
                  </span>
                  <RatingPill rating={ratingVal} />
                </div>
              </div>

              <div className="hp-membership-body">
                <h3 className="hp-offering-title">{t.name}</h3>
                {t.description && <p className="hp-offering-desc">{t.description}</p>}

                {/* Dedicated 30px pricing band */}
                <div className="hp-tier-price-row">
                  <div className="hp-tier-price-main">
                    <span className="hp-tier-price-val">
                      {isFree ? 'Free' : <Price label={rupees(t.price_inr)} />}
                    </span>
                    <span className="hp-tier-price-unit">
                      {isFree ? '/ forever' : '/ month'}
                    </span>
                  </div>
                  <div className="hp-tier-price-meta">
                    {tierMembers > 0 && (
                      <span className="hp-avail-hint-label">
                        {tierMembers.toLocaleString('en-IN')}{' '}
                        {tierMembers === 1 ? 'member' : 'members'}
                      </span>
                    )}
                    <span className="hp-avail-hint-time">
                      {isFree ? 'No card needed' : 'Cancel anytime'}
                    </span>
                  </div>
                </div>

                {t.perks?.length > 0 && (
                  <ul className="hp-tier-perks">
                    {t.perks.map((perk, idx) => (
                      <li key={idx}>
                        <span className="hp-tier-check" aria-hidden="true">
                          <MtCheck size={12} />
                        </span>
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="hp-tier-foot">
                  {current ? (
                    <span className="hp-tier-current">
                      <MtCheck size={14} />
                      <span>Current plan</span>
                    </span>
                  ) : isDowngrade ? (
                    <p
                      className="m-0 text-center text-xs leading-relaxed"
                      style={{ color: 'var(--neutral-500)' }}
                    >
                      Cancel your current tier to move here — it stays active until the period you
                      have paid for ends.
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => join(t)}
                      disabled={joining === t.id}
                      className={`hp-tier-btn ${isFeatured || !isFree ? 'hp-tier-btn-primary' : 'hp-tier-btn-outline'} disabled:opacity-60`}
                    >
                      {joining === t.id
                        ? isUpgrade
                          ? 'Upgrading…'
                          : 'Joining…'
                        : isUpgrade
                          ? `Upgrade · ${rupees(t.price_inr)}/month`
                          : isFree
                            ? 'Join Free'
                            : `Join ${t.name}`}
                    </button>
                  )}
                  {isUpgrade && (
                    <p
                      className="m-0 mt-2 text-center text-xs"
                      style={{ color: 'var(--neutral-500)' }}
                    >
                      You pay the difference for the days left on your current tier.
                    </p>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Member updates */}
      {posts.length > 0 && (
        <div className="hp-section-block">
          <h2 className="hp-section-title" style={{ marginBottom: 14 }}>Recent member updates</h2>
          <div className="hp-member-updates-list">
            {posts.map((mp) => {
              const locked = !!mp.locked;
              const tierChip =
                mp.lock?.audience === 'free_subscribers'
                  ? 'Free subscribers'
                  : mp.lock?.tier_name || 'Members only';
              const excerpt = mp.teaser || mp.body || '';
              const dateLabel = mp.created_at ? relTime(mp.created_at) : '';
              return (
                <article
                  key={mp.id}
                  className="hp-card hp-card-interactive hp-member-update-card"
                >
                  <div className="hp-member-update-top">
                    <span className={`hp-pill ${locked ? 'hp-pill-lock' : 'hp-pill-public'}`}>
                      {locked ? (
                        <>
                          <MtLock size={13} />
                          <span>{tierChip}</span>
                        </>
                      ) : (
                        <>
                          <MtCheck size={12} />
                          <span>Public preview</span>
                        </>
                      )}
                    </span>
                    {dateLabel && <span className="hp-member-update-date">{dateLabel}</span>}
                  </div>
                  {mp.title && <h4 className="hp-member-update-title">{mp.title}</h4>}
                  {excerpt && <p className="hp-member-update-excerpt line-clamp-2">{excerpt}</p>}
                  <div className="hp-member-update-foot">
                    {locked ? (
                      <button
                        type="button"
                        onClick={scrollToTiers}
                        className="hp-member-update-cta"
                      >
                        <span>
                          {mp.lock?.tier_name
                            ? `Unlock with ${mp.lock.tier_name}`
                            : 'Unlock with membership'}
                        </span>
                        <MtArrowRight size={14} />
                      </button>
                    ) : mp.url ? (
                      <Link to={mp.url} className="hp-member-update-cta">
                        <span>Read update</span>
                        <MtArrowRight size={14} />
                      </Link>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
      {sheetTier && (
        <MembershipJoinSheet
          tier={sheetTier}
          programName={program?.name}
          onClose={() => setSheetTier(null)}
          onConfirm={async (who) => {
            setSheetTier(null);
            await join(sheetTier, who);
            // A guest who just signed in now sees their own membership state.
            if (!user) await onReload();
          }}
        />
      )}
    </div>
  );
};
