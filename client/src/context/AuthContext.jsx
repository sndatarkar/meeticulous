import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { clearAllDrafts } from '../utils/formDrafts';
import { analytics, EVENTS } from '../services/analytics';
import { personProps } from '../services/analytics/person';
import { registerUser, loginUser, loginUnified as apiLoginUnified, loginWithPhone as apiLoginWithPhone, verifyOtpLogin as apiVerifyOtpLogin, setUserPassword, getGoogleAuthUrl, getVendorGoogleUrl, recordInviteVisit, getMe, becomeHost as apiBecomeHost, cancelHosting as apiCancelHosting } from '../services/api';
import { readInvite, stashInvite, inviteCodeFromUrl } from '../utils/inviteStash';
import { getSupabase } from '../services/supabaseClient';
import { getAttribution } from '../utils/attribution';

const AuthContext = createContext();

// `|| {}` hardens every consumer against a transient render outside the provider.
// Seen on mobile: in-app translation corrupts the tree (see utils/domTranslateGuard.js),
// React remounts a page detached from AuthProvider, and a bare useContext() returns
// undefined — destructuring it (e.g. Home's `{ startVendorGoogleAuth }`) then throws
// into the RouteErrorBoundary. Empty object degrades that to a harmless no-op.
export const useAuth = () => useContext(AuthContext) || {};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  // Active dashboard mode for dual-capability accounts (Hosting vs Traveling).
  // Persisted so a host returns to the space they last used. First load with no
  // saved pref: hosts default to 'hosting' (so existing hosts aren't dropped into
  // guest space), everyone else 'traveling'. (Unified identity — Phase 1/2.)
  const [mode, setModeState] = useState(() => {
    const saved = localStorage.getItem('bas_active_mode');
    if (saved) return saved;
    try {
      const u = JSON.parse(localStorage.getItem('user') || 'null');
      return u?.is_host ? 'hosting' : 'traveling';
    } catch { return 'traveling'; }
  });
  const setMode = (m) => { setModeState(m); localStorage.setItem('bas_active_mode', m); };
  const wasIdentified = useRef(false);
  const sessionWatch = useRef(null);

  // Mirror Supabase's own session events into localStorage.user (the shape api.js
  // reads for the Bearer header) and React state. Idempotent — registered once per
  // provider: at boot when a stored user exists, else by adoptSession (the
  // /auth/google/done and /auth/linkedin/done tabs start with no stored user, and
  // without this their background token rotations went unmirrored → the 401 path
  // later replayed a rotated refresh token → reuse detection → forced logout).
  // ponytail: not registered at boot for anonymous visitors so supabase-js stays
  // off the logged-out pages (see services/supabaseClient.js).
  const watchSession = (sb) => {
    if (sessionWatch.current) return;
    sessionWatch.current = sb.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem('user');
        setUser(null);
        return;
      }
      // Background/cross-tab refresh landed — mirror the fresh tokens into
      // localStorage.user (the shape api.js reads for the Bearer header) and
      // into React state. Merge onto the LATEST stored profile, not the stale
      // boot-time closure, so a concurrent getMe() write isn't clobbered.
      if ((event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') && session) {
        try {
          const current = JSON.parse(localStorage.getItem('user') || 'null');
          if (!current) return; // logged out meanwhile — don't resurrect
          const merged = {
            ...current,
            token: session.access_token,
            refresh_token: session.refresh_token,
          };
          localStorage.setItem('user', JSON.stringify(merged));
          setUser(merged);
        } catch { /* non-fatal */ }
      }
    }).data.subscription;
  };

  // Link analytics events to the known user via the central bus. One watcher covers
  // every login path (password, phone, OTP, Google, register) plus refresh-rehydrate.
  // The bus fans identity to all active adapters (PostHog gets email + fields; GA4
  // ignores props; Clarity uses name/role/plan). reset() fires ONLY on the logout
  // transition (identified -> null), never for a plain anonymous visitor — otherwise
  // the anon distinct_id would churn on every page load and break anonymous funnels.
  // distinct_id MUST match what the backend sends later (posthog-node) so events
  // join on one person.
  // Re-identifies whenever a person property changes (plan upgrade, KYC, calendar,
  // mode switch) — keyed on the serialized props, not just the id, so cohorts like
  // "Pro hosts" are current within the session instead of after the next login.
  const identityProps = user ? personProps(user, mode) : null;
  const identityKey = identityProps ? JSON.stringify(identityProps) : '';
  useEffect(() => {
    const id = user?.id || user?._id;
    if (id) {
      analytics.identify(String(id), identityProps);
      wasIdentified.current = true;
    } else if (wasIdentified.current) {
      analytics.reset();
      wasIdentified.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?._id, identityKey]);

  useEffect(() => {
    // Refer & Earn: stash a ?ref=<username> from the landing URL so it survives the
    // Google-OAuth signup round-trip. Consumed once the visitor becomes a host
    // (App.jsx useReferralCapture). Only set — never overwrite an existing pending ref.
    try {
      const ref = new URLSearchParams(window.location.search).get('ref');
      if (ref && !localStorage.getItem('bas_ref')) localStorage.setItem('bas_ref', ref.slice(0, 40));
      // Gifted Pro pay-it-forward link (?gift=CODE): same stash pattern, redeemed by
      // App.jsx useGiftRedeem once the visitor is a host who finished onboarding.
      const gift = new URLSearchParams(window.location.search).get('gift');
      if (gift && !localStorage.getItem('bas_gift')) localStorage.setItem('bas_gift', gift.slice(0, 20));
      // Cold-call tracked link (?i=CX12): log the visit on the lead + keep the code for signup.
      const code = inviteCodeFromUrl(window.location.search);
      if (code) { stashInvite(code); recordInviteVisit(code).catch(() => {}); }
    } catch { /* non-fatal */ }

    const stored = localStorage.getItem('user');
    if (!stored) { setLoading(false); return; }

    const parsed = JSON.parse(stored);
    setUser(parsed); // set immediately so routes don't flash to login

    // Refresh from server if we have a token — keeps plan, profile fields, username up to date
    if (parsed?.token) {
      getMe()
        .then(({ data: fresh }) => {
          // Merge onto the LATEST stored value, not the boot snapshot `parsed`:
          // the 401 interceptor / Supabase setSession may have rotated the tokens
          // while /auth/me was in flight, and /auth/me returns no tokens — merging
          // onto `parsed` would write the stale access+refresh token back and force
          // a logout on the next call.
          let current = parsed;
          try { current = JSON.parse(localStorage.getItem('user')) || parsed; } catch { /* keep parsed */ }
          const merged = { ...current, ...fresh };
          localStorage.setItem('user', JSON.stringify(merged));
          setUser(merged);
        })
        .catch(() => { /* token expired or server down — keep cached data */ })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    // Session lifecycle. Supabase is dynamic-imported, so this runs once the
    // client resolves (after first paint). `cancelled` guards against the effect
    // cleanup running before the import settles.
    let cancelled = false;
    getSupabase().then((sb) => {
      if (cancelled) return;

      // Hand our stored tokens to supabase so IT owns the refresh loop: the
      // access token now refreshes silently in the background (~55min) and
      // across tabs, instead of only reactively on a 401. If the access token
      // is already expired but the refresh token is still valid, setSession
      // refreshes immediately and emits TOKEN_REFRESHED below — recovering the
      // "reopened the tab after idling past an hour" case with no logout.
      if (parsed?.token && parsed?.refresh_token) {
        sb.auth.setSession({
          access_token: parsed.token,
          refresh_token: parsed.refresh_token,
        }).catch(() => { /* invalid/expired refresh token — 401 interceptor handles logout */ });
      }

      watchSession(sb);
    });

    return () => {
      cancelled = true;
      sessionWatch.current?.unsubscribe();
      sessionWatch.current = null;
    };
  }, []);

  const login = async (email, password) => {
    const { data } = await loginUser({ email, password });
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  // Unified login door (Phase B): one field accepts email OR phone. Throws on
  // 401/409 (caller inspects err.response to branch to OTP / "set password").
  const loginUnified = async (identifier, password) => {
    const { data } = await apiLoginUnified({ identifier, password });
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  // Phone-primary user login. Throws on 401/404/409 (caller inspects
  // err.response to branch to OTP / "set password").
  const loginWithPhone = async (phone, password) => {
    const { data } = await apiLoginWithPhone({ phone, password });
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  // Phone OTP login. The server returns a fully serialized profile WITH session
  // tokens, so we can persist it directly (no /me round-trip needed).
  const loginWithOtp = (phone, otp) => verifyLogin({ phone, otp });
  const loginWithCourseEmail = (email, otp, name) => verifyLogin({ email, otp, name, purpose: 'course_email' });
  const verifyLogin = async (credentials) => {
    const { data } = await apiVerifyOtpLogin(credentials);
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  // Set a real password for the logged-in user (flips password_set server-side).
  const setPassword = async (password) => {
    await setUserPassword({ password });
    updateUser({ password_set: true });
  };

  const registerAsUser = async (name, email, password) => {
    const { data } = await registerUser({ name, email, password });
    localStorage.setItem('user', JSON.stringify(data));
    setUser(data);
    return data;
  };

  const connectGoogleCalendar = async (returnPath) => {
    // Some callers use this as an onClick handler (event arg) — only a string is a path.
    const { data } = await getGoogleAuthUrl(typeof returnPath === 'string' ? returnPath : undefined);
    window.location.href = data.url;
  };

  // Vendor Google auth: signup/login with one consent screen (identity +
  // calendar). The callback lands on /auth/google/done with session tokens.
  // `draft` (signup v2): the base64url page the host built before sign-in.
  const startVendorGoogleAuth = async (intent = 'login', draft) => {
    // signup_started = the TRUE top of the signup funnel: the host clicked
    // "Continue with Google" to CREATE an account. Fire before the redirect so the
    // drop-off at Google's own screen is captured. Login clicks aren't signups, so
    // only intent==='signup' fires it. (Previously this fired on the slug-claim step,
    // i.e. AFTER OAuth already succeeded — missing every pre-OAuth abandon.)
    if (intent === 'signup') analytics.track(EVENTS.SIGNUP_STARTED, {});
    // A live invite stash rides along; the server stamps it only on a brand-new profile.
    const { data } = await getVendorGoogleUrl(intent, readInvite() || undefined, draft || undefined);
    window.location.href = data.url;
  };

  // Host LinkedIn door: Supabase linkedin_oidc sign-in. Returns on
  // /auth/linkedin/done (LinkedinAuthDone), which calls POST /auth/linkedin/host
  // with the context stashed here (OAuth can't carry it for us).
  const startLinkedinHostAuth = async (intent = 'login') => {
    const sb = await getSupabase();
    // Door-crossing rule: never stack the LinkedIn session on top of another one.
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem('user') || 'null'); } catch { /* corrupt */ }
    const { data } = await sb.auth.getSession();
    if (stored?.token || data?.session) await clearSession();

    if (intent === 'signup') analytics.track(EVENTS.SIGNUP_STARTED, {});
    let tz;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined; } catch { /* old browser */ }
    sessionStorage.setItem('li_host_auth', JSON.stringify({
      intent, invite: readInvite() || undefined, att: getAttribution() || undefined, tz,
    }));
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'linkedin_oidc',
      options: { redirectTo: `${window.location.origin}/auth/linkedin/done` },
    });
    if (error) { sessionStorage.removeItem('li_host_auth'); throw error; }
  };

  // "Connect LinkedIn" for a host who is ALREADY signed in (the LinkedIn Verified
  // badge): links LinkedIn to the current account, so unlike the door above it never
  // clears the session. Returns on the same /auth/linkedin/done page (the only
  // LinkedIn return URL Supabase allows); `link` in the stash tells it which job it is.
  const connectLinkedin = async (back) => {
    const sb = await getSupabase();
    sessionStorage.setItem('li_host_auth', JSON.stringify({ link: true, back }));
    const { error } = await sb.auth.linkIdentity({
      provider: 'linkedin_oidc',
      options: { redirectTo: `${window.location.origin}/auth/linkedin/done` },
    });
    if (error) { sessionStorage.removeItem('li_host_auth'); throw error; }
  };

  // Adopt a session minted server-side (Google vendor auth): store tokens,
  // hydrate the profile via /auth/me, persist the merged shape.
  const adoptSession = async ({ token, refresh_token }) => {
    // Token must be in storage before getMe (api reads it for auth), but if
    // hydration fails we must NOT leave a half-authenticated {token}-only ghost
    // session behind — roll it back so the caller's catch can nudge to sign in.
    localStorage.setItem('user', JSON.stringify({ token, refresh_token }));
    try {
      const { data: fresh } = await getMe();
      const merged = { ...fresh, token, refresh_token };
      localStorage.setItem('user', JSON.stringify(merged));
      setUser(merged);
      // Entering via the vendor Google door as a host → be in hosting mode, so
      // a freshly-onboarded host never lands in guest space.
      if (merged.is_host) setMode('hosting');
      // Start mirroring token rotations now (no stored user at boot = no listener yet).
      getSupabase().then(watchSession).catch(() => { /* non-fatal: next boot registers it */ });
      return merged;
    } catch (e) {
      localStorage.removeItem('user');
      throw e;
    }
  };

  // Unified identity: add hosting capability to the CURRENT account, flip to
  // hosting mode, and return the updated profile (with onboarding seed) so the
  // caller can route into the existing onboarding steps.
  const becomeHost = async () => {
    const { data } = await apiBecomeHost();
    updateUser(data);
    setMode('hosting');
    return data;
  };

  // Reverse an in-progress hosting upgrade (the un-become-host door). Demotes
  // the current account back to a pure guest and drops it into traveling mode,
  // so a guest who backed out of onboarding is no longer forced into
  // /vendor-register on every login. Server refuses this for a completed host.
  const cancelHosting = async () => {
    const { data } = await apiCancelHosting();
    updateUser(data);
    setMode('traveling');
    return data;
  };

  // Clear both session stores (Supabase + localStorage.user) without navigating.
  const clearSession = async () => {
    await (await getSupabase()).auth.signOut();
    localStorage.removeItem('user');
    setUser(null);
  };

  const logout = async (opts = {}) => {
    // Route by capability BEFORE clearing: a host always lands back on the
    // host login door (never the generic guest /login); everyone else → home.
    // `opts.to` overrides this — used by the dual-login switch, where the
    // destination is the door being switched INTO, not the capability of the
    // session being left.
    const wasHost = user?.is_host === true || user?.role === 'host' || user?.role === 'superadmin';
    // Logging out from a public page (community, a profile, blog…) keeps the
    // visitor on that page, so signing in again from it returns them there
    // (its login link carries ?redirect=). Private spaces keep the old doors.
    const { pathname, search } = window.location;
    const isPrivate = /^\/(dashboard|user|admin|super-dashboard|vendor-register|onboarding|kyc|login|login-as-vendor|auth)(\/|$)/.test(pathname);
    // Stop this device's booking pushes for the account being left (while the
    // session can still authenticate the DELETE). Capped so logout never hangs.
    if ('serviceWorker' in navigator) {
      await Promise.race([
        import('../utils/push').then((m) => m.disablePush()).catch(() => {}),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    }
    // The next sign-in is a new session: the booking-alerts prompt may show again.
    try { sessionStorage.removeItem('mt_push_prompt_dismissed'); } catch { /* private mode */ }
    clearAllDrafts(); // half-filled forms don't stay behind on a shared computer
    await clearSession();
    window.location.assign(opts.to || (!isPrivate ? pathname + search : wasHost ? '/login?as=host' : '/'));
  };

  const updateUser = (updatedData) => {
    // Build on the LATEST stored value, not this render's `user` closure — a
    // long-lived async caller (Razorpay handler, gift redeem) holds an old copy,
    // and a token refresh landing in between would otherwise be clobbered back to
    // stale tokens, logging the user out right after a successful action.
    let current = user;
    try { current = JSON.parse(localStorage.getItem('user')) || user; } catch { /* keep closure */ }
    const newUser = { ...current, ...updatedData };
    localStorage.setItem('user', JSON.stringify(newUser));
    setUser(newUser);
  };

  return (
    <AuthContext.Provider value={{
      user, loading, login, loginUnified,
      mode, setMode,
      loginWithPhone, loginWithOtp, loginWithCourseEmail, setPassword,
      registerAsUser,
      connectGoogleCalendar,
      startVendorGoogleAuth, startLinkedinHostAuth, connectLinkedin, adoptSession,
      becomeHost, cancelHosting,
      logout, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
