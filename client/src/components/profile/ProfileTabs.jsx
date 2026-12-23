// Public host profile tabs — Courses, Membership, bottom SEO/AEO TabAboutSection,
// CatalogSections, UpdatedNote, and ProfileTabFaq.
// Rendered by pages/HostProfile.jsx under /:username/products, /:username/courses,
// /:username/membership, and Community view, beside the same left profile card.
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { startMembershipJoin } from '../../utils/membershipCheckout';
import { billingView, formatInr } from '../../utils/membershipPricing';
import { ArrowRight } from 'lucide-react';
import { BillingToggle, BenefitList, PerkList } from './MembershipUi';
import PassArt from '../membership/PassArt';
import MembershipPrice from '../membership/Odometer';
import { STAMP_ICONS } from '../../utils/braille';

import { passStyleFor } from '../../utils/passStyles';
import '../../styles/pass-tokens.css';
import { useAuth } from '../../context/AuthContext';
import FaqAccordion from '../FaqAccordion';
import { coursePath, tierAnchors } from '../../utils/seo';
import { toastError } from '../../utils/toastError';
import {
  ExpandCta,
  MetricCount,
  MtArrowRight,
  MtClock,
  MtLayers,
  MtLearner,
  MtLock,
  MtPlaySolid,
  Price,
  RatingPill,
  formatInrPrice,
} from './ProfileIcons';

const updateMonth = new Intl.DateTimeFormat('en', { month: 'short' });

// Card note under the switch: only the yearly deal, nothing about cards or AutoPay.
function cardNote(view) {
  if (view.free || !view.hasYearly) return null;
  const save = view.savingsInr > 0 ? ` · save ${formatInr(view.savingsInr)}` : '';
  return view.billing === 'yearly'
    ? `Billed yearly ${view.label}${save}`
    : view.savingsInr > 0 ? `Save ${formatInr(view.savingsInr)} a year on yearly` : null;
}

// Stamp Club band: a few of the pass's two stamps scattered across the band,
// cut off by its top and bottom edges at different depths (decorative).
// [left %, top %, size px, which stamp]
const STAMP_SCATTER = [[40, -38, 40, 1], [47, 46, 34, 0], [55, -14, 30, 1], [62, 60, 42, 0], [70, -44, 38, 0], [76, 36, 30, 1]];
function LipStamps({ colourway }) {
  const [A, B] = STAMP_ICONS[colourway] || STAMP_ICONS.emerald;
  return (
    <span className="mp-lip-stamps" aria-hidden="true">
      {STAMP_SCATTER.map(([left, top, size, on], i) => {
        const Icon = on ? A : B;
        return (
          <span key={i} className={`mpass-stamp ${on ? '' : 'is-alt'}`} style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }}>
            <Icon fill="currentColor" strokeWidth={0} />
          </span>
        );
      })}
    </span>
  );
}

const DEFAULT_COURSE_THUMB = '/brand/thumbs/default-course.svg';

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
// The membership tab's "How membership works": a maroon band of numbered step
// cells, each with a short title. The sentences stay exactly as the SEO model
// writes them (crawlers get the same text); titles are matched from their wording.
const STEP_TITLES = [
  [/^log in/i, 'Pick a tier'],
  [/^free tiers/i, 'Free opens instantly'],
  [/^paid tiers/i, 'Pay with Razorpay'],
  [/^member posts/i, 'Posts unlock'],
  [/^move up/i, 'Upgrade anytime'],
  [/^cancel/i, 'Cancel in one tap'],
];
const stepTitle = (t, i) => (STEP_TITLES.find(([re]) => re.test(t)) || [null, `Step ${i + 1}`])[1];

const HowSteps = ({ s }) => (
  <section className="mp-how" aria-labelledby={`sec-${s.key}`}>
    <div className="mp-how-head">
      <h2 id={`sec-${s.key}`} className="mp-how-title">{s.heading}</h2>
      <p className="mp-how-sub">Join in a minute. <em>Leave in one tap.</em></p>
    </div>
    <ol className="mp-how-steps">
      {s.steps.map((t, i) => (
        <li key={i}>
          <span className="mp-how-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
          <h3 className="mp-how-step-title">{stepTitle(t, i)}</h3>
          <p>{t}</p>
        </li>
      ))}
    </ol>
  </section>
);

export const CatalogSections = ({ sections, C }) =>
  (sections || []).map((s) => (!C && s.key === 'how' && s.steps?.length ? <HowSteps key={s.key} s={s} /> : (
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
  )));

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

// ─── Membership listing — wide pass cards that stack as you scroll (each card's
// title + price lip stays visible) and tuck into a cardholder pouch. Each card
// carries its own Monthly/Yearly toggle. Paid joins go to the checkout page;
// free joins (and the ?join= deep link from Community) stay in place. ──────────
// `billing` set = the page has one switch for every tier (MembershipStorefront), so the cards
// drop their own.
export const ProfileMembership = ({ data, onReload, billing: pageBilling = null }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { u: routeUser, profileSlug } = useParams();
  const username = data?.host?.username || profileSlug || routeUser;
  const [joining, setJoining] = useState(null);
  // Tier whose quick-join sheet is open (guest, or a ?join= deep link from Community).
  const [billingById, setBillingById] = useState({});
  const [searchParams, setSearchParams] = useSearchParams();
  // DEV only: ?pass=<family>&shift=<n> previews every colourway on this page.
  const devFamily = import.meta.env.DEV ? searchParams.get('pass') : null;
  const devShift = Number(searchParams.get('shift')) || 0;
  const { program, tiers = [], posts = [], viewer_membership: mine } = data;
  // #<tier-slug> anchors — the membership JSON-LD addresses each tier by them,
  // and /:u/membership/<slug> is the tier's own page.
  const anchors = tierAnchors(tiers);
  const base = `/${username}/membership`;
  const heldTier = mine ? tiers.find((x) => x.id === mine.tier_id) : null;
  const heldPrice = heldTier && heldTier.type !== 'free' ? Number(heldTier.price_inr) || 0 : 0;

  // A guest's join goes to the tier's checkout (the shared checkout frame: details,
  // code, then join or pay). A signed-in member's free join stays one tap, here.
  const checkoutOf = (tier) => `${base}/${anchors[tiers.indexOf(tier)] || tier.id}/checkout`;
  const join = async (tier) => {
    // The new page shows the terms at checkout, so everyone goes through it.
    if (!user || data.storefront_v2) {
      navigate(checkoutOf(tier));
      return;
    }
    setJoining(tier.id);
    try {
      const r = await startMembershipJoin({
        tier,
        billing: 'monthly',
        programName: program?.name,
        user,
        onPaid: async ({ pending }) => {
          toast.success(pending ? "Approved. Your membership updates once your bank confirms." : `Membership active — ${tier.name}`);
          await onReload();
        },
      });
      if (r.joined) {
        toast.success(`You're in — ${tier.name}`);
        await onReload();
      }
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
    if (tier && mine?.tier_id !== tier.id) navigate(checkoutOf(tier), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joinParam, tiers.length]);

  const scrollToTiers = () => {
    const el = stackRef.current;
    if (el) el.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'start' });
  };
  // A stacked card's lip brings that card back into full view.
  const reduceMotion = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // Sticky cards let go when the stack's bottom edge passes their own bottom edge,
  // so by default the pouch (lowest) left first and slid off the cards. Each card
  // gets a bottom margin that lines its release up with the pouch's (the next item
  // takes it back with a negative top margin, so the flow does not change): the
  // pouch covers the stacked cards, holds a moment, then the whole wallet scrolls
  // up as one. Re-measured on resize; skipped when stacking is off (reduced motion).
  const stackRef = useRef(null);
  useLayoutEffect(() => {
    const stack = stackRef.current;
    if (!stack || typeof ResizeObserver === 'undefined') return undefined;
    const align = () => {
      const cards = [...stack.querySelectorAll(':scope > .mp-card')];
      const pouch = stack.querySelector(':scope > .mp-pouch');
      if (!pouch) return;
      [...cards, pouch].forEach((el) => { el.style.marginBottom = ''; });
      pouch.style.minHeight = '';
      [...stack.children].forEach((el) => { el.style.marginTop = ''; });
      stack.classList.remove('mp-stack--flow');
      if (getComputedStyle(pouch).position !== 'sticky') return;
      const top = (el) => parseFloat(getComputedStyle(el).top) || 0;
      // If a pinned card would hide its actions behind mobile navigation,
      // let the entire list scroll normally until the cards fit again.
      if (window.innerWidth <= 767 && cards.some(el => top(el) + el.offsetHeight > window.innerHeight - 80)) {
        stack.classList.add('mp-stack--flow');
        return;
      }

      // Each item lets go when the stack's end passes its own bottom edge (stuck
      // top + height + margin). Line every edge up on the lowest one (on a phone a
      // tall card can sit lower than the pouch), so all release on the same scroll;
      // the spacer after the pouch (.mp-stack-hold) is the pause before they do.
      // A card taller than the room above the pouch (phones) would poke out under
      // it once stacked, so the pouch grows deep enough to hold every card.
      // It is also at least as tall as the tallest card, so it reads as the
      // holder the passes slide into rather than a strip under them.
      const cardEnd = Math.max(...cards.map((el) => top(el) + el.offsetHeight));
      const tallest = Math.max(...cards.map((el) => el.offsetHeight));
      const need = Math.max(cardEnd - top(pouch), tallest);
      if (need > pouch.offsetHeight) pouch.style.minHeight = `${need}px`;
      const items = [...cards, pouch];
      const ends = items.map((el) => top(el) + el.offsetHeight);
      const releaseAt = Math.max(...ends);
      items.forEach((el, k) => {
        const extra = releaseAt - ends[k];
        // The margin itself must equal `extra` (it sets the release point); the
        // next item's negative top margin gives back all but the visual gap.
        el.style.marginBottom = `${extra}px`;
        const next = el.nextElementSibling;
        if (next) next.style.marginTop = el === pouch ? `${-extra}px` : `calc(var(--space-5) - ${extra}px)`;
      });
    };
    align();
    const ro = new ResizeObserver(align);
    [...stack.children].forEach((el) => ro.observe(el));
    window.addEventListener('resize', align);
    return () => { ro.disconnect(); window.removeEventListener('resize', align); };
  }, [tiers.length]);

  const showCard = (i) => {
    const el = document.getElementById(anchors[i]);
    if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <div>
      <div className="mp-stack" ref={stackRef} style={{ '--n': tiers.length }}>
        {tiers.map((t, i) => {
          const view = billingView(t, pageBilling || billingById[t.id]);
          const soon = !!t.opening_soon && mine?.tier_id !== t.id;
          const setBilling = (b) => setBillingById((m) => ({ ...m, [t.id]: b }));
          const current = mine?.tier_id === t.id;
          const price = view.free ? 0 : Number(t.price_inr) || 0;
          const isUpgrade = !!mine && !current && price > heldPrice;
          const isDowngrade = !!mine && !current && price <= heldPrice;
          // The card face is the tier's pass colourway in the host's one family.
          const styleKey = devFamily
            ? passStyleFor(devFamily, null, i + devShift)
            : passStyleFor(program?.pass_family, t.pass_colourway, i);
          const [fam, cw] = styleKey.split('-');
          const seats = t.seats || {};
          const full = !!seats.full && !current;
          const detailHref = `${base}/${anchors[i]}${view.billing === 'yearly' ? '?billing=yearly' : ''}`;
          const checkoutHref = `${base}/${anchors[i]}/checkout?billing=${view.billing}`;

          return (
            <Fragment key={t.id}>
              {/* Scroll target for the lip + the JSON-LD #anchor (cards themselves are sticky). */}
              <div id={anchors[i]} style={{ scrollMarginTop: `calc(var(--mp-top) + ${i} * var(--mp-lip))` }} />
              <article
                className={`mp-card mp-card--pass mp-card--${fam}`}
                data-pass={styleKey}
                style={{ '--i': i }}
                aria-label={`${t.name} membership`}
              >
                {/* The pass banner is the lip: it stays visible when the next card stacks
                    over this one. Clicking it brings the card back (mouse shortcut; the
                    card's own controls stay in the normal tab order). */}
                <div className="mp-lip" onClick={() => showCard(i)}>
                  <span className="mp-lip-art" aria-hidden="true"><PassArt family={fam} colourway={cw} hero={fam === 'mascot'} /></span>
                  {fam === 'stamp' && <LipStamps colourway={cw} />}
                  {fam === 'mascot' && <img className="mp-lip-mascot" src={`/about/mascot-${cw}.png`} alt="" decoding="async" />}
                  <h3 className="mp-lip-name">
                    {current && <span className="mp-dot" aria-hidden="true" />}
                    {/* The title is the way to the tier's own page. */}
                    <Link to={detailHref} className="mp-lip-link" onClick={(e) => e.stopPropagation()}>{t.name}</Link>
                    {current && <span className="mp-tag">Your plan</span>}
                    {!current && t.badge && <span className="mp-tag">{t.badge}</span>}
                    {!current && seats.showLeft && <span className="mp-tag">{seats.left} of {t.max_members} left</span>}
                    {full && <span className="mp-tag">Full</span>}
                  </h3>
                  <div className="mp-lip-price">
                    {/* Always the monthly rate; on yearly that is the yearly price ÷ 12. */}
                    <strong><MembershipPrice value={view.free ? 'Free' : formatInr(view.perMonth)} /></strong>
                    <span>{view.free ? view.unit : '/ month'}</span>
                  </div>
                </div>

                <div className="mp-body">
                  <div>
                    {/* Phones: the lip only has room for name + price, so tags move here. */}
                    {(current || t.badge || seats.showLeft || full) && (
                      <div className="mp-tags-sm">
                        {current && <span className="mp-tag">Your plan</span>}
                        {!current && t.badge && <span className="mp-tag">{t.badge}</span>}
                        {!current && seats.showLeft && <span className="mp-tag">{seats.left} of {t.max_members} left</span>}
                        {full && <span className="mp-tag">Full</span>}
                      </div>
                    )}
                    {t.description && <p className="mp-desc">{t.description}</p>}
                    {pageBilling && t.benefits?.length ? <BenefitList benefits={t.benefits} moreHref={detailHref} /> : <PerkList perks={t.perks || []} />}
                    {!t.description && !(t.perks || []).length && (
                      <p className="mp-desc">Member updates from {data.host?.name || 'the host'}, as they post them.</p>
                    )}
                  </div>

                  <div className="mp-side">
                    <div className="mp-side-billing">
                      {!pageBilling && <BillingToggle view={view} onChange={setBilling} label={`${t.name} billing`} />}
                      {cardNote(view) && <p className="mp-note">{cardNote(view)}</p>}
                    </div>
                    {current ? (
                      <>
                        {mine.status === 'past_due' && (
                          <p className="mp-note"><b>Payment due.</b> Fix it in <Link to="/user/memberships">Your memberships</Link> to keep access.</p>
                        )}
                        {mine.cancel_at_period_end && mine.current_period_end && (
                          <p className="mp-note">Cancels on {new Date(mine.current_period_end).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}.</p>
                        )}
                        <div className="mp-actions">
                          <Link to={`${base}/${anchors[i]}`} className="mp-btn mp-btn--pass">Open your pass</Link>
                        </div>
                      </>
                    ) : soon ? (
                      <>
                        <div className="mp-actions"><button type="button" disabled className="mp-btn mp-btn--pass">Opening soon</button></div>
                        <p className="mp-note">You can join once its first benefit is ready.</p>
                      </>
                    ) : isDowngrade && !view.free && heldPrice > 0 ? (
                      <>
                        <div className="mp-actions">
                          <button type="button" disabled={full} onClick={() => navigate(checkoutHref)} className="mp-btn mp-btn--pass">{full ? 'Full' : `Move to ${t.name}`}</button>
                        </div>
                        <p className="mp-note">Nothing to pay today. You keep {heldTier?.name} until the period you have paid for ends.</p>
                      </>
                    ) : isDowngrade ? (
                      <p className="mp-note">Cancel from <Link to="/user/memberships">Your memberships</Link> and you move here when your paid period ends.</p>
                    ) : (
                      <div className="mp-actions">
                        {full ? (
                          <button type="button" disabled className="mp-btn mp-btn--pass">Full</button>
                        ) : view.free ? (
                          <button
                            type="button"
                            onClick={() => join(t)}
                            disabled={joining === t.id}
                            className="mp-btn mp-btn--pass"
                          >
                            {joining === t.id ? 'Joining…' : 'Join free'}
                          </button>
                        ) : (
                          <button type="button" onClick={() => navigate(checkoutHref)} className="mp-btn mp-btn--pass">
                            Subscribe
                          </button>
                        )}
                      </div>
                    )}
                    {isUpgrade && heldPrice > 0 && !full && !soon && (
                      <p className="mp-note">You pay the difference for the days left on your current tier.</p>
                    )}
                    {full && <p className="mp-note">Every seat is taken. Check back when a member leaves.</p>}
                    <Link to={detailHref} className="mp-view-details">View details</Link>
                  </div>
                </div>

              </article>
            </Fragment>
          );
        })}

        {/* The cardholder: stacked passes tuck into it as you scroll. */}
        <div className="mp-pouch">
          <div className="mp-pouch-stitch">
            {/* Brand shapes + illustrations fill the pouch face (decorative). */}
            <div className="mp-pouch-art" aria-hidden="true">
              <span className="mp-pouch-shape mp-pouch-shape--slot" />
              <span className="mp-pouch-shape mp-pouch-shape--dot" />
              <span className="mp-pouch-shape mp-pouch-shape--pill" />
              <img className="mp-pouch-ee" src="/brand/ds/02-ee/mt-ee-thread-pink.svg" alt="" />
              <div className="mp-pouch-illos">
                <img src="/brand/ds/04-illustrations/mt-illo-payment-dark.svg" alt="" loading="lazy" />
                <img src="/brand/ds/04-illustrations/mt-illo-group-dark.svg" alt="" loading="lazy" />
                <img src="/brand/ds/04-illustrations/mt-illo-live-dark.svg" alt="" loading="lazy" />
              </div>
            </div>
            <div className="mp-pouch-id">
              <img src="/brand/ds/01-logo/app/mt-app-rounded-primary.svg" alt="" width={40} height={40} />
              <div>
                <div className="mp-pouch-title">
                  {heldTier ? `Your pass · ${heldTier.name}` : `${data.host?.name || program?.name || 'Membership'} · member passes`}
                </div>
                <div className="mp-pouch-sub">
                  {heldTier
                    ? 'Active · manage or cancel from Your memberships'
                    : 'UPI AutoPay and cards via Razorpay · cancel in one tap'}
                </div>
              </div>
            </div>
            {heldTier ? (
              <Link to={`${base}/${anchors[tiers.indexOf(heldTier)]}`} className="mp-btn mp-btn--onbrand">Open your pass</Link>
            ) : (
              <button type="button" className="mp-btn mp-btn--onbrand-outline" onClick={scrollToTiers}>
                See every pass
              </button>
            )}
          </div>
        </div>
        <div className="mp-stack-hold" aria-hidden="true" />
      </div>

      {/* Member updates */}
      {posts.length > 0 && (
        <section className="hp-section-block" aria-labelledby="member-updates-heading">
          <h2 id="member-updates-heading" className="hp-section-title">Recent member updates</h2>
          <ul className="mp-updates">
            {posts.slice(0, 4).map((post) => {
              const date = post.created_at ? new Date(post.created_at) : null;
              const tier = post.lock?.audience === 'free_subscribers'
                ? 'Free subscribers'
                : post.lock?.tier_name || 'Members only';
              const preview = (post.teaser || post.body || '').trim();
              const excerpt = /^[.\u2026\s]*$/.test(preview) ? '' : preview;
              const title = post.title || excerpt;
              const label = title || (post.locked ? 'View tiers' : post.url ? 'Read update' : 'Member update');
              return (
                <li key={post.id} className="mp-update">
                  {date && !Number.isNaN(date.getTime()) && (
                    <time className="mp-update-date" dateTime={post.created_at}
                      aria-label={date.toLocaleDateString('en', { dateStyle: 'long' })}>
                      <span>{updateMonth.format(date)}</span>
                      <strong>{date.getDate()}</strong>
                    </time>
                  )}
                  <div className="mp-update-copy">
                    {post.locked && <span className="mp-update-tier"><MtLock size={16} />{tier}</span>}
                    {post.locked ? (
                      <button type="button" className="mp-update-action" onClick={scrollToTiers}>
                        <span>{label}</span>
                        <span className="sr-only"> View membership tiers</span>
                        <MtArrowRight size={20} />
                      </button>
                    ) : post.url ? (
                      <Link to={post.url} className="mp-update-action">
                        <span>{label}</span>
                        <MtArrowRight size={20} />
                      </Link>
                    ) : <p className="mp-update-text">{label}</p>}
                    {post.title && excerpt && excerpt !== post.title && (
                      <p className="mp-update-excerpt">{excerpt}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
};
