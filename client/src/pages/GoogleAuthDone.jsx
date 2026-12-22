import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { getSupabase } from '../services/supabaseClient';
import Seo from '../components/common/Seo';
import { SlotPeekaboo } from '../components/loaders/MeeticulousLoader';
import { isInternalPath } from '../utils/safePath';
import { readDraft } from '../utils/onboardingDraft';

// /auth/google/done — landing page for the vendor Google OAuth callback.
// Session tokens arrive in the URL FRAGMENT (never sent to any server/logs):
//   #access_token=...&refresh_token=...&new=1|0
const GoogleAuthDone = () => {
  const { adoptSession } = useAuth();
  const navigate = useNavigate();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // StrictMode double-invoke guard
    ran.current = true;

    const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const token = params.get('access_token');
    const refresh = params.get('refresh_token');
    const newFlag = params.get('new'); // '1' new vendor · 'upgrade' customer→host · '0' returning
    const isNew = newFlag === '1';
    const isUpgrade = newFlag === 'upgrade';
    // Signup v2: the host built a page before signing in; publish it next.
    const hasDraft = params.get('draft') === '1' || !!readDraft();

    // Scrub tokens from the address bar immediately
    window.history.replaceState(null, '', '/auth/google/done');

    if (!token || !refresh) {
      navigate('/login-as-vendor?error=auth_failed', { replace: true });
      return;
    }

    // Google returns a server-minted session. Replace any stale browser
    // session before subscribing to auth events or opening the dashboard.
    getSupabase()
      .then(async (sb) => {
        const { data, error } = await sb.auth.setSession({
          access_token: token,
          refresh_token: refresh,
        });
        if (error || !data?.session) throw error || new Error('Missing Google session');
        return adoptSession({
          token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        });
      })
      .then(() => {
        toast.success(
          isNew ? 'Welcome to Meeticulous!'
            : isUpgrade ? "Let's set up your hosting"
            : 'Welcome back!'
        );
        // /dashboard is onboarding-guarded — a new or just-upgraded host is
        // auto-routed into the /vendor-register steps by ProtectedRoute.
        // A returning host who started from a page that asked for sign-in (e.g.
        // /submit-review) goes back there. Internal single-slash paths only.
        let back = null;
        try { back = sessionStorage.getItem('mt_after_host_login'); sessionStorage.removeItem('mt_after_host_login'); } catch { /* storage blocked */ }
        const resume = !isNew && !isUpgrade && isInternalPath(back) ? back : null;
        if ((isNew || isUpgrade) && hasDraft) { navigate('/start/publish', { replace: true }); return; }
        navigate(resume || '/dashboard', { replace: true });
      })
      .catch(() => {
        // Tokens were valid (account exists) — adopting the session failed, so
        // nudge to sign in rather than showing a hard "sign-in failed" dead-end.
        navigate('/login-as-vendor?error=signin_needed', { replace: true });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="h-[calc(100dvh-57px)] overflow-hidden flex items-center justify-center bg-cream">
      <Seo title="Signing you in — Meeticulous" robots="noindex,nofollow" />
      <div className="text-center">
        <div className="mb-3 flex justify-center"><SlotPeekaboo label="Setting up your account" /></div>
        <p className="text-sm text-muted">Setting up your account…</p>
      </div>
    </div>
  );
};

export default GoogleAuthDone;
