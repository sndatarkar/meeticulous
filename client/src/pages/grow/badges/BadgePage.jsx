// /dashboard/grow/badges/:slug (badges_v2) — one badge's own page.
// Hero (medal, what it means, where you stand, the Earn button or the inline
// flow), how to earn it, the host's real profile card showing just this badge,
// and — once earned — the story image to share.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Copy, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../../context/AuthContext';
import { ErrorState, Skeleton } from '../../../components/dashboard/ui';
import { WhatsAppIcon, cn } from '../../../components/dashboard/ui/v2';
import GrowShell, { Sheet, card, useCopyPageLink, useIsDesktop } from '../GrowShell';
import { GROW_BADGES, pageUrl, stepPct, stepText, waShare } from '../growModel';
import Medallion from './Medallion';
import BusinessEmailFlow from './BusinessEmailFlow';
import ProfilePreview from './ProfilePreview';
import StoryShare from './StoryShare';
import useMyBadges from './useMyBadges';
import { earnActionOf, fmtDate, groupOf, progressOf, statusLine } from './badgeModel';
import './badges.css';

const BURST = ['--mt-maroon', '--mt-pink', '--mt-rose', '--mt-blush'];
const Burst = () => (
  <span className="bdg-burst" aria-hidden="true">
    {Array.from({ length: 32 }, (_, i) => {
      const a = (i / 32) * Math.PI * 2;
      const r = 120 + (i % 3) * 45;
      return <i key={i} style={{ background: `var(${BURST[i % 4]})`, '--x': `${Math.round(Math.cos(a) * r)}px`, '--y': `${Math.round(Math.sin(a) * r)}px`, animationDelay: `${(i % 4) * 50}ms` }} />;
    })}
  </span>
);

// The steps the page lists. Business email reads as its two real steps; the
// rest come worded from the server (badgeProgress.js).
const stepsFor = (b) => {
  if (b.warning) return (b.clear || []).map((t) => ({ text: t, met: false }));
  if (b.earn_action === 'business_email') {
    return ['Enter an email on your own business domain', 'Type the 6-character code we send to it']
      .map((t) => ({ text: t, met: b.earned }));
  }
  if (b.manual) return [{ text: 'The Meeticulous team awards this to hosts who stand out.', met: b.earned }];
  const steps = (b.steps || []).map((s) => ({ text: stepText(s), met: b.earned || s.met, pct: b.earned || s.met ? null : stepPct(s) }));
  return steps.length ? steps : [{ text: b.description || 'Earned automatically as you host.', met: b.earned }];
};

const Steps = ({ b }) => (
  <ol className="mb-0 flex list-none flex-col gap-4 p-0">
    {stepsFor(b).map((s, i) => (
      <li key={i} className="grid grid-cols-[24px_minmax(0,1fr)] items-start gap-3">
        <span aria-hidden="true" className={cn('flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold',
          s.met ? 'bg-maroon text-white' : 'border-2 border-maroon-200 text-muted')}>
          {s.met ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : i + 1}
        </span>
        <div className="min-w-0 pt-px">
          <p className={cn('mb-0 text-[14.5px] leading-[22px]', s.met ? 'text-ink' : 'text-muted')}>
            <span className="sr-only">{s.met ? 'Done: ' : 'To do: '}</span>{s.text}
          </p>
          {s.pct != null && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blush" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={s.pct} aria-label={s.text}>
              <div className="h-full rounded-full bg-maroon" style={{ width: `${s.pct}%` }} />
            </div>
          )}
        </div>
      </li>
    ))}
  </ol>
);

// LinkedIn's own approval page (the one host signup uses), then back to this badge.
const ConnectLinkedin = ({ label }) => {
  const { connectLinkedin } = useAuth();
  const { pathname } = useLocation();
  const [busy, setBusy] = useState(false);
  const click = async () => {
    setBusy(true);
    try { await connectLinkedin(pathname); }
    catch { toast.error("Couldn't open LinkedIn. Try again."); }
    // Reset on success too: Back from LinkedIn can restore this page as it was left.
    finally { setBusy(false); }
  };
  return <button type="button" className="bdg-btn" onClick={click} disabled={busy}>{busy ? 'Opening LinkedIn…' : label}</button>;
};

const Actions = ({ b, onStart, username }) => {
  const a = earnActionOf(b);
  const copy = useCopyPageLink(username);
  if (!a) {
    return <p className="mb-0 text-[14px] text-muted">{b.manual ? 'The team picks who gets this one.' : "This one earns itself. We'll tell you the day it lands."}</p>;
  }
  if (a.inline) return <button type="button" className="bdg-btn" onClick={onStart}>{a.label}</button>;
  if (a.connect) return <ConnectLinkedin label={a.label} />;
  if (a.share) {
    const wa = waShare(pageUrl(username));
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="bdg-btn" onClick={copy}><Copy className="h-4 w-4" />Copy booking link</button>
        {wa && <a className="bdg-btn bdg-btn--ghost" href={wa} target="_blank" rel="noreferrer"><WhatsAppIcon className="h-4 w-4" />WhatsApp</a>}
      </div>
    );
  }
  return <Link className="bdg-btn" to={a.to}>{a.label}</Link>;
};

export default function BadgePage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { badges, businessDomain, reload } = useMyBadges();
  const [flow, setFlow] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const storyRef = useRef(null);
  const [storyOpen, setStoryOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const copy = useCopyPageLink(user?.username);

  useEffect(() => { setFlow(false); setCelebrate(false); setStoryOpen(false); }, [slug]);

  if (badges === undefined) return <GrowShell><Skeleton className="h-[480px] rounded-xl" /></GrowShell>;
  if (badges === null) return <GrowShell><ErrorState message="Couldn't load this badge." onRetry={reload} /></GrowShell>;
  const b = badges.find((x) => x.slug === slug);
  if (!b) return <Navigate to={GROW_BADGES} replace />;

  const progress = progressOf(b);
  const onEarned = async (res) => {
    await reload();
    setFlow(false);
    if (res?.earned) { setCelebrate(true); toast.success(`${b.name} is on your page`); }
    else toast.success('Email verified. The badge lands on your page within the hour.');
  };

  return (
    <GrowShell sub="Earn them as you host. Each one shows on your page.">
      <Link to={GROW_BADGES} className="bdg-link inline-flex h-11 w-fit items-center gap-1.5 text-[14px]">
        <ArrowLeft className="h-4 w-4" />All badges
      </Link>

      {/* Phone: a tighter hero (120px medal) so the badge's one action sits above
          the bottom tab bar on the first screen instead of under it. */}
      <section aria-labelledby="bdg-name" className="bdg-hero relative overflow-hidden p-5 sm:p-11">
        <div className="grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-10">
          <div className="relative mx-auto">
            <Medallion badge={b} size={null} sparkles={6}
              className={cn('h-[120px] w-[120px] sm:h-[208px] sm:w-[208px]', celebrate && 'bdg-pop')} />
            {celebrate && <Burst />}
          </div>
          <div className="min-w-0 text-center sm:text-left">
            <span className="bdg-tag bg-white">{b.warning ? 'Needs attention' : groupOf(b)}</span>
            {celebrate && <p className="mb-0 mt-3 text-[15px] font-semibold text-maroon">Badge earned</p>}
            <h1 id="bdg-name" className="mb-0 mt-2 font-display text-[28px] font-extrabold leading-[1.05] tracking-[-0.03em] text-maroon sm:text-[40px]">{b.name}</h1>
            {b.description && <p className="mx-auto mb-0 mt-2 max-w-[52ch] text-[15px] text-muted sm:mx-0">{b.description}</p>}

            <div className="mt-5">
              {b.earned && !b.warning ? (
                <>
                  <p className="mb-4 text-[14.5px] text-ink">
                    <b>Earned {fmtDate(b.assigned_at)}.</b> It's on your page now
                    {b.slug === 'custom-domain-email' && businessDomain ? <>, verified at <b>{businessDomain}</b>.</> : '.'}
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 sm:justify-start">
                    <button type="button" className="bdg-btn"
                      onClick={() => (isDesktop ? storyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) : setStoryOpen(true))}>
                      <Share2 className="h-4 w-4" />Share as story
                    </button>
                    <button type="button" className="bdg-btn bdg-btn--ghost" onClick={copy}><Copy className="h-4 w-4" />Copy page link</button>
                  </div>
                </>
              ) : b.warning ? (
                <p className="mb-0 text-[14.5px] text-ink">Guests can see this. It clears by itself once the reasons below are fixed.</p>
              ) : flow ? (
                <div className="flex justify-center text-left sm:justify-start"><BusinessEmailFlow onEarned={onEarned} onCancel={() => setFlow(false)} /></div>
              ) : (
                <>
                  {progress > 0 && (
                    <div className="mx-auto mb-4 max-w-[360px] sm:mx-0">
                      <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                        <span className="font-semibold text-ink">{progress}% there</span>
                        <span className="text-muted">{statusLine(b)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Progress to this badge">
                        <div className="h-full rounded-full bg-maroon" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                  )}
                  <div className="flex justify-center sm:justify-start"><Actions b={b} username={user?.username} onStart={() => setFlow(true)} /></div>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="bdg-how" className={cn(card, 'border border-pink-200 p-5 sm:p-6')}>
          <h2 id="bdg-how" className="mb-4 font-display text-[19px] font-extrabold tracking-[-0.02em] text-ink">
            {b.warning ? 'Why it shows, and how it clears' : 'How to earn it'}
          </h2>
          <Steps b={b} />
        </section>
        <section aria-labelledby="bdg-see" className={cn(card, 'border border-pink-200 p-5 sm:p-6')}>
          <h2 id="bdg-see" className="mb-4 font-display text-[19px] font-extrabold tracking-[-0.02em] text-ink">What guests see</h2>
          <ProfilePreview badge={b} businessDomain={businessDomain} />
        </section>
      </div>

      {/* Desktop: the story sits under the page. Phone: it rises as a sheet from
          the share button, the way a phone's own share flow does. */}
      {b.earned && !b.warning && (isDesktop ? (
        <div ref={storyRef}>
          <StoryShare badge={b} hostName={user?.name} username={user?.username} />
        </div>
      ) : (
        <Sheet open={storyOpen} onClose={() => setStoryOpen(false)} title="Share as story">
          <StoryShare bare badge={b} hostName={user?.name} username={user?.username} />
        </Sheet>
      ))}
    </GrowShell>
  );
}
