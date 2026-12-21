// Signup v2 (/start/publish): runs once, right after Google sign-in. Applies the
// page the host built before signing in, through the same endpoints the old
// flow uses (claim link → profession → details → free plan → service → goal),
// then hands over to the existing "You're live" step.
// The draft comes from the server (it rode the Google state, so it survives an
// in-app browser) or this browser's copy. No draft → the old flow takes over.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  activateFreePlan, aiGenerateListing, claimOnboardingSlug, getOnboardingStatus,
  listServiceCategories, saveOnboardingDetails, saveOnboardingGoal, saveOnboardingPersona, svcCreate,
} from '../../../services/api';
import { BOLT_ENABLED } from '../../../config/aiListing';
import { analytics } from '../../../services/analytics';
import { EVENTS } from '../../../services/analytics/events';
import { readDraft, clearDraft } from '../../../utils/onboardingDraft';
import { AgentMarch } from '../../../components/loaders/MeeticulousLoader';

export default function PublishV2() {
  const navigate = useNavigate();
  const ran = useRef(false); // StrictMode runs effects twice in dev: publish once
  const [failed, setFailed] = useState(false);

  const run = async () => {
    setFailed(false);
    const { data: status } = await getOnboardingStatus().catch(() => ({ data: null }));
    if (!status?.slug) { navigate('/dashboard', { replace: true }); return; }
    // A host whose page is already live never gets it rebuilt from a draft.
    if (status.isComplete) { clearDraft(); navigate('/dashboard', { replace: true }); return; }
    const draft = status.draft || readDraft();
    if (!draft?.profession || !draft?.service?.title) {
      navigate(`/vendor-register/${status.slug}/claim`, { replace: true });
      return;
    }
    try {
      if ((status.stepCompleted || 0) < 2) await claimOnboardingSlug(status.slug);
      await saveOnboardingPersona(draft.profession);
      await saveOnboardingDetails({ booking_type: 'online_only' });
      await activateFreePlan();

      // Tithi writes the description; the service category comes from her or
      // the profession's first service category. Both are best-effort.
      const { data: catData } = await listServiceCategories(draft.profession).catch(() => ({ data: {} }));
      const cats = catData?.categories || [];
      let copy = null; let category = cats[0]?.slug || null;
      if (BOLT_ENABLED) {
        const { data } = await aiGenerateListing({ title: draft.service.title, duration: draft.service.duration }).catch(() => ({ data: null }));
        const f = data?.fields || {};
        if (f.short_description || f.long_description) copy = f;
        if (f.category && cats.some((c) => c.slug === f.category)) category = f.category;
      }
      await svcCreate({
        title: draft.service.title,
        short_description: copy?.short_description || draft.service.title,
        description: copy?.long_description || draft.service.title,
        service_type: 'online',
        meeting_mode: 'online',
        price: draft.service.price || 0,
        duration: draft.service.duration,
        category,
      });
      await saveOnboardingGoal({
        ...(draft.goal ? { goal: draft.goal } : {}),
        ...(draft.target ? { target: draft.target } : {}),
        clearDraft: true,
      }).catch(() => {}); // goal is a nice-to-have; the page is live without it
      clearDraft();
      analytics.track(EVENTS.SERVICE_PUBLISHED, { source: 'onboarding_v2' });
      navigate(`/vendor-register/${status.slug}/live`, { replace: true, state: { published: true, title: draft.service.title } });
    } catch {
      // Nothing is lost: the draft stays (server + browser) and a retry is safe,
      // every step above is idempotent server-side.
      setFailed(true);
    }
  };

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    run();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-cream px-6 text-center font-sans text-ink">
      {failed ? (
        <>
          <p className="m-0 font-display text-2xl font-extrabold text-maroon">We couldn't publish your page yet.</p>
          <p className="m-0 max-w-sm text-sm text-ink/80">Your answers are saved. Try again, it only takes a second.</p>
          <button type="button" onClick={run} className="min-h-[52px] rounded-full bg-maroon px-8 font-semibold text-white">Try again</button>
        </>
      ) : (
        <AgentMarch label="Publishing your page…" />
      )}
    </div>
  );
}
