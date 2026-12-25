import ListingReviews from '../ListingReviews';
import { courseDuration } from '../../utils/courseDuration';
import { overviewHtml, overviewText } from '../../utils/productOverview';
import '../../styles/listing-overview.css';
// Course page v2 sections card: sticky scrollspy nav (ServiceDetail's sd-section-nav)
// + Course content · What you'll learn · This course includes · How access works ·
// Host (+ More from host) · FAQ (pills and sections share one order). Copy comes from catalogSections/catalogFaqs so the
// page and the bot shell say the same thing.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, FolderOpen, ListVideo, Lock, MonitorPlay, Play } from 'lucide-react';
import FaqAccordion from '../FaqAccordion';
import { HostPhoto } from '../common/HostAvatar';
import { SectionNavIcon, MtCheckIcon, getInitials } from '../service/ServiceDetailLoopParts';
import { coursePath } from '../../utils/seo';
import { priceLabel } from './CourseBuyCard';

// FaqAccordion chrome in brand tokens (ink text, cream card, neutral border).
const FAQ_COLORS = { text: 'var(--fg-1)', secondary: 'var(--fg-2)', card: 'var(--bg-page)', border: 'var(--border-1)', muted: 'var(--fg-3)' };
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || '')) ? u : null);
const paragraphs = (t) => String(t || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
const NAV_ICON = { overview: 'overview', includes: 'deliverables', audience: 'host', prerequisites: 'notes', notes: 'notes', learn: 'overview', content: 'deliverables', access: 'notes', host: 'host', faq: 'faq', reviews: 'reviews' };

export const Avatar = ({ host }) => (
  <span className="cd-avatar">
    <HostPhoto src={host?.profile_image} fallback={getInitials(host?.name)} />
  </span>
);

export default function CourseSections({
  course, reviews = course.reviews, host, username, online, partsCount, lessons, owned, active, onPlay, onPreview,
  sections, faqs, summary, moreCourses = [], motionOK = true,
}) {
  const [current, setCurrent] = useState('');
  const navRef = useRef(null);
  const linkRefs = useRef({});
  const pauseUntil = useRef(0);

  const learn = sections.find((s) => s.key === 'learn');
  const access = sections.find((s) => s.key === 'access');
  const details = course.public_details || {};
  const overview = details.overview && overviewText(details.overview).trim() ? overviewHtml(details.overview) : '';
  const extras = [
    { id: 'audience', label: 'Who this course is for', items: details.audience },
    { id: 'prerequisites', label: 'Prerequisites', items: details.prerequisites },
    { id: 'notes', label: 'Important notes', text: details.important_note },
  ].filter(s => s.items?.length || s.text);
  const includes = details.included_items?.length ? details.included_items : online
    ? [`${partsCount} part${partsCount === 1 ? '' : 's'} in a Google Drive folder`, 'Access on phone and laptop', 'Folder shared to your Google account']
    : [`${partsCount} video part${partsCount === 1 ? '' : 's'}`, 'Access on phone and laptop', Number(course.price) > 0 ? 'Instant access after payment' : 'Instant access after enrollment'];

  // One order for the pills AND the DOM sections below (scrollspy follows the DOM).
  const nav = [
    overview && { id: 'overview', label: 'Overview' },
    { id: 'content', label: 'Course content', count: lessons.length },
    learn && { id: 'learn', label: "What you'll learn" },
    { id: 'includes', label: "What's included" },
    ...extras,
    access && { id: 'access', label: 'How you get it' },
    { id: 'host', label: 'Host' },
    faqs.length > 0 && { id: 'faq', label: 'FAQ', count: faqs.length },
    !course.reviews_off && { id: 'reviews', label: 'Reviews', count: reviews?.length || 0 },
  ].filter(Boolean);

  // Height of the sticky stack (site header [+ slim bar] + pill row), read from the CSS
  // scroll-margin-top on the sections so click-scroll and the spy share one number.
  const stickyOffset = () => {
    const el = document.querySelector('[data-cd-section]');
    return (el && parseFloat(getComputedStyle(el).scrollMarginTop)) || 0;
  };

  // Scrollspy: the section whose top reaches the band just under the sticky bars wins.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const els = document.querySelectorAll('[data-cd-section]');
    const top = Math.round(stickyOffset());
    const obs = new IntersectionObserver((entries) => {
      if (Date.now() < pauseUntil.current) return;
      entries.forEach((e) => { if (e.isIntersecting) setCurrent(e.target.id); });
    }, { rootMargin: `-${top}px 0px -60% 0px`, threshold: 0 });
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [nav.length]);

  // Keep the active pill centred inside the horizontally scrolling nav.
  useEffect(() => {
    const el = navRef.current;
    const link = current ? linkRefs.current[current] : null;
    if (!el || !link || typeof el.scrollTo !== 'function') return;
    el.scrollTo({ left: Math.max(0, link.offsetLeft - (el.clientWidth - link.offsetWidth) / 2), behavior: motionOK ? 'smooth' : 'auto' });
  }, [current, motionOK]);

  const go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    pauseUntil.current = Date.now() + 500;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - stickyOffset(), behavior: motionOK ? 'smooth' : 'auto' });
    setCurrent(id);
  };
  const activeId = current || nav[0]?.id;

  return (
    <div className="cd-main">
      <nav ref={navRef} className="sd-section-nav" aria-label="Sections">
        {nav.map((s) => (
          <a
            key={s.id}
            ref={(el) => { if (el) linkRefs.current[s.id] = el; else delete linkRefs.current[s.id]; }}
            href={`#${s.id}`}
            aria-current={activeId === s.id ? 'true' : undefined}
            onClick={(e) => { e.preventDefault(); go(s.id); }}
            className={`sd-section-nav-item${activeId === s.id ? ' is-active' : ''}`}
          >
            <span className="sd-section-nav-ico"><SectionNavIcon id={NAV_ICON[s.id]} /></span>
            <span>{s.label}</span>
            {s.count > 0 && <span className="sd-section-nav-count">{s.count}</span>}
          </a>
        ))}
      </nav>

      {/* Answer-first summary (AEO/GEO): the data-built meta description. */}
      {overview ? (
        <section id="overview" data-cd-section className="cd-sec" aria-labelledby="h-overview">
          <h2 id="h-overview" className="cd-h2">Overview</h2>
          <div className="listing-overview break-words" dangerouslySetInnerHTML={{ __html: overview }} />
        </section>
      ) : summary && <p className="cd-summary">{summary}</p>}

      <section id="content" data-cd-section className="cd-sec" aria-labelledby="h-content">
        <h2 id="h-content" className="cd-h2">Course content <small>{partsCount} part{partsCount === 1 ? '' : 's'}</small></h2>
        <ol className="cd-rows">
          {lessons.map((l, i) => {
            const preview = !owned && l.is_preview && safeUrl(l.video_url);
            return (
              <li key={l.id || i} className={`cd-row${owned && !online && active === i ? ' is-active' : ''}`}>
                <span className="cd-num" aria-hidden="true">{i + 1}</span>
                <span className="cd-row-title">{l.title}</span>
                {details.lesson_minutes?.[i] && <span className="shrink-0 text-xs text-muted">{courseDuration(details.lesson_minutes[i])}</span>}
                {owned ? (!online && (
                  <button type="button" className="cd-link-btn" aria-label={`Play: ${l.title}`} aria-pressed={active === i} onClick={() => onPlay(i)}>
                    <Play size={14} aria-hidden="true" className="inline -mt-0.5 mr-1" />Play
                  </button>
                )) : preview ? (
                  <button type="button" className="cd-link-btn" aria-label={`Preview: ${l.title}`} onClick={() => onPreview(l)}>Preview</button>
                ) : (
                  <span role="img" aria-label="Unlocks after enrolling" className="cd-lock"><Lock size={16} aria-hidden="true" /></span>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {learn && (
        <section id="learn" data-cd-section className="cd-sec" aria-labelledby="h-learn">
          <h2 id="h-learn" className="cd-h2">{learn.heading}</h2>
          {!overview && !details.outcomes?.length && paragraphs(course.description).map((p, i) => <p key={i} className="cd-p">{p}</p>)}
          {learn.steps?.length > 0 && (
            <ul className="cd-checks">
              {learn.steps.map((t, i) => <li key={i}><Check size={18} strokeWidth={2.5} aria-hidden="true" />{t}</li>)}
            </ul>
          )}
        </section>
      )}

      <section id="includes" data-cd-section className="cd-sec" aria-labelledby="h-includes">
        <h2 id="h-includes" className="cd-h2">This course includes</h2>
        <ul className="cd-checks cd-includes">
          {includes.map((t) => <li key={t}><span className="cd-chip"><Check size={16} aria-hidden="true" /></span>{t}</li>)}
        </ul>
      </section>


      {extras.map(({ id, label, text, items }) => (
        <section key={id} id={id} data-cd-section className="cd-sec" aria-labelledby={`h-${id}`}>
          <h2 id={`h-${id}`} className="cd-h2">{label}</h2>
          {text ? <p className="cd-p whitespace-pre-line break-words">{text}</p> : (
            <ul className="cd-checks">{items.map((item, i) => (
              <li key={i}><Check size={18} aria-hidden="true" />{item}</li>
            ))}</ul>
          )}
        </section>
      ))}
      {access && (
        <section id="access" data-cd-section className="cd-sec" aria-labelledby="h-access">
          <h2 id="h-access" className="cd-h2">{access.heading}</h2>
          <ol className="cd-steps">{access.steps.map((t, i) => <li key={i}>{t}</li>)}</ol>
        </section>
      )}

      <section id="host" data-cd-section className="cd-sec" aria-labelledby="h-host">
        <h2 id="h-host" className="cd-h2">Host</h2>
        <div className="sd-host-card cd-host-card">
          <div className="sd-host-top">
            <div className="sd-host-avatar-col">
              <div className="sd-host-avatar-wrap">
                <div className="sd-host-avatar">
                  <HostPhoto src={host?.profile_image} alt={[host.name, host.profession].filter(Boolean).join(', ')} fallback={<span>{getInitials(host?.name)}</span>} />
                </div>
                {host?.is_verified === true && (
                  <span className="sd-host-verified" role="img" aria-label="Verified host" title="Verified host">
                    <MtCheckIcon size={12} />
                  </span>
                )}
              </div>
            </div>
            <div className="sd-host-info">
              <div className="sd-host-name-row"><h3 className="sd-host-name">{host?.name}</h3></div>
              {(host?.profession || host?.tagline) && <p className="sd-host-role">{host.profession || host.tagline}</p>}
              <div className="sd-host-signals">
                <span className="sd-signal-item"><ListVideo size={15} aria-hidden="true" /><span>{partsCount} part{partsCount === 1 ? '' : 's'}</span></span>
                <span className="sd-signal-item">
                  {online ? <FolderOpen size={15} aria-hidden="true" /> : <MonitorPlay size={15} aria-hidden="true" />}
                  <span>{online ? 'Online access' : 'Watch on Meeticulous'}</span>
                </span>
              </div>
            </div>
          </div>
          <div className="sd-host-bottom">
            {(host?.bio || (host?.profession && host?.tagline)) && (
              <div className="sd-host-bio-col"><p className="sd-host-bio">{host.bio || host.tagline}</p></div>
            )}
            <div className={`sd-host-actions${host?.bio || (host?.profession && host?.tagline) ? '' : ' sd-host-actions--no-bio'}`}>
              {!course.page_closed && <Link to={`/${username}`} className="sd-host-btn-outline"><span>Visit profile</span></Link>}
            </div>
          </div>
        </div>
        {moreCourses.length > 0 && (
          <div className="cd-more">
            <h3>More from {host?.name}</h3>
            <ul>
              {moreCourses.map((c) => (
                <li key={c.id}>
                  <Link to={coursePath(username, c.slug || c.id)}>
                    {c.thumbnail_url ? <img src={c.thumbnail_url} alt="" /> : <span className="cd-more-ph" />}
                    <span className="min-w-0">
                      <strong>{c.title}</strong>
                      <span>{Number(c.lesson_count) || 0} parts · {priceLabel(c.price)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {faqs.length > 0 && (
        <section id="faq" data-cd-section className="cd-sec" aria-labelledby="h-faq">
          <h2 id="h-faq" className="cd-h2">Frequently asked questions</h2>
          <FaqAccordion faqs={faqs} colors={FAQ_COLORS} />
        </section>
      )}
      {!course.reviews_off && <section id="reviews" data-cd-section className="cd-sec" aria-labelledby="h-reviews">
        <h2 id="h-reviews" className="cd-h2">Reviews</h2>
        <ListingReviews username={course.page_closed ? null : username} key={course.id} reviews={reviews} />
      </section>}
    </div>
  );
}
