import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import AuthBrandPanel from '../components/auth/AuthBrandPanel';
import AuthMobilePattern from '../components/auth/AuthMobilePattern';
import Seo from '../components/common/Seo';
import ContinueWithLinkedIn, { useLinkedinEnabled } from '../components/ContinueWithLinkedIn';
import { ogCard } from '../config/ogImages';
import { SITE_URL, faqJsonLd, marketingEntityJsonLd } from '../utils/seo';
import PageByline from '../components/common/PageByline';
import WholeBill from '../components/pricing/WholeBill';
import { ALL_IN_EXAMPLE_LINE, ALL_IN_LINE, ALL_IN_SHORT, PRO_LINE } from '../data/allIn';
import { getPricingRegion } from '../lib/pricingRegion';
import { PREMIUM_PLAN, STARTER_COMMISSION_PCT, STARTER_GOODS_COMMISSION_PCT, PRO_COMMISSION_PCT, PRO_GOODS_COMMISSION_PCT, PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR } from '../data/plans';
import { peekHeroSlug } from '../utils/heroSlug';
import { savePlanIntent } from '../utils/planIntent';
import useFeatureFlags from '../hooks/useFeatureFlags';

const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0012 23z"/>
    <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 010-4.2V7.06H2.18a11 11 0 000 9.88l3.66-2.84z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0012 1 11 11 0 002.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/>
  </svg>
);

const LinkedInIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true">
    <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.22.79 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/>
  </svg>
);

// ── Brand logo lockup (replaces the old emoji mark) ──────────────────────────────────
// Uses the official manifest icon asset; the wordmark stays in our heading font.
const Logo = ({ className = '' }) => (
  <img
    src="/brand/ee-rounded-primary.svg"
    alt="Meeticulous"
    className={`block object-contain ${className}`}
  />
);

const googleCta =
  'btn mt-5 flex w-full items-center justify-center gap-3 rounded-[16px] bg-ink py-3 text-sm font-semibold text-white shadow-[0_4px_14px_rgba(16,24,40,0.16)] transition-opacity hover:opacity-90';

// /become-a-host — host signup. Google: one consent screen grants identity
// + calendar access, the account is created automatically in the callback.
// LinkedIn (Supabase linkedin_oidc) is offered too while host_linkedin_login is ON.
const BecomeAHost = () => {
  const { startVendorGoogleAuth, user } = useAuth();
  const [loading, setLoading] = useState(false);
  const linkedinOn = useLinkedinEnabled();
  const { flags, ready: flagsReady } = useFeatureFlags();
  const v2 = flags.onboarding_v2 === true;
  const location = useLocation();
  const navigate = useNavigate();

  // "Go Pro" CTAs link here with ?plan=premium. Stash it (survives OAuth +
  // onboarding); ProtectedRoute forwards /dashboard to the upgrade page.
  // Declared before the redirect below so a signed-in host is stashed first.
  const planParam = new URLSearchParams(location.search).get('plan');
  useEffect(() => { savePlanIntent(planParam); }, [planParam]);

  // A logged-in host has nothing to do here — send them to the dashboard.
  useEffect(() => {
    if (user?.is_host === true || user?.role === 'host' || user?.role === 'superadmin') navigate('/dashboard', { replace: true });
  }, [user, navigate]);

  // Handle typed on the homepage hero — router state, else the hero's sessionStorage
  // stash (utils/heroSlug, consumed by onboarding's PageStep).
  const desiredUsername = location.state?.desiredUsername || peekHeroSlug();

  const handleGoogle = async () => {
    setLoading(true);
    try {
      await startVendorGoogleAuth('signup');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not start Google sign-up');
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
    <div className="relative grid h-[100dvh] w-full overflow-hidden lg:grid-cols-[1.05fr_1fr]">
      <AuthMobilePattern />
      <Seo
        title="Get booked and paid — become a host on Meeticulous"
        description="Start taking bookings in minutes. Create your Meeticulous host page, publish services, and get paid — sign up free with Google."
        canonical={`${SITE_URL}/become-a-host`}
        image={ogCard('become-a-host', 'png')}
        jsonLd={[faqJsonLd({ faqs: HOST_FAQS }), marketingEntityJsonLd('/become-a-host')]}
      />
      {/* ── LEFT · crimson brand-art panel (lg+ only) ──────────────────────────── */}
      <AuthBrandPanel />

      {/* ── RIGHT · signup card ──────────────────────────────────────────────── */}
      <div className="relative z-10 flex flex-col items-center justify-center overflow-y-auto px-5 py-4">
        <div className="w-full max-w-lg p-5 text-center sm:p-7">
          <Link to="/" aria-label="Meeticulous — home" className="inline-block lg:hidden">
            <Logo className="mx-auto h-12 w-12" />
          </Link>

          <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-maroon sm:text-3xl">
            Create your booking page, free.
          </h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
            Sign in, add a service and share your link. Your calendar and Google Meet links are set up for you.
          </p>

          {desiredUsername && (
            <p className="mt-6 inline-block rounded-full bg-primary-light px-3 py-1 text-xs font-medium text-ink">
              Claiming <span className="font-semibold">meeticulous.com/{desiredUsername}</span>
            </p>
          )}

          {flagsReady === false ? (
            // Holds the button's space until flags load, so the wrong button never flashes.
            <span aria-hidden="true" className={`${googleCta} invisible`}>Continue with Google</span>
          ) : v2 ? (
            <Link
              to="/start"
              className={googleCta}
            >
              Get started — it's free
            </Link>
          ) : (
          <button
              onClick={handleGoogle}
              disabled={loading}
              className={`${googleCta} disabled:opacity-50`}
            >
              {loading ? <Spinner /> : <GoogleIcon />}
              {loading ? 'Opening Google…' : 'Continue with Google'}
            </button>
          )}

          {/* Secondary provider. LinkedIn is live behind host_linkedin_login (inert
              "Soon" button while OFF). Email sign-up hidden for now. */}
          {linkedinOn ? (
            <ContinueWithLinkedIn intent="signup" />
          ) : (
          <button
              type="button" disabled aria-disabled="true" title="Coming soon"
              className="btn btn--outline mt-3 flex w-full cursor-not-allowed items-center justify-center gap-3 border-maroon/10 bg-neutral-50 py-2.5 text-sm font-semibold text-muted"
            >
              <LinkedInIcon />
              Sign up with LinkedIn
              <span className="rounded-full bg-maroon/5 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">Soon</span>
            </button>
          )}

          <p className="mt-3 text-xs leading-relaxed text-muted">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="hover:underline">Terms &amp; Conditions</Link> and{' '}
            <Link to="/privacy" className="hover:underline">Privacy Policy</Link>.
          </p>

          <ul className="mt-4 space-y-1.5 text-left text-xs text-muted">
            <li className="flex gap-2">
              <Check />
              <span>No password to remember — your Google account is your login</span>
            </li>
            <li className="flex gap-2">
              <Check />
              <span>Calendar connected instantly — busy times never get booked</span>
            </li>
          </ul>

          <p className="mt-5 text-sm text-muted">
            Already a host?{' '}
            <Link to="/login?as=host" className="font-semibold text-primary hover:underline">Log in</Link>
          </p>
        </div>
      </div>
    </div>
    <HostPitch />
    </div>
  );
};

// ── Below the sign-in: what a host gets, how it works, what it costs, FAQ ─────
// Audit M-4: the page was a 111-word sign-in card. Every number comes from
// data/plans.js (so it moves with pricing) or PaymentsFeature.jsx's payout rule;
// nothing here is a stat or a promise the product doesn't keep. The FAQ is also
// the page's FAQPage JSON-LD, so schema and visible text stay one source.
const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const HOST_GETS = [
  { title: 'Your own booking page', body: 'One link, meeticulous.com/yourname, that lists your services with their duration and price. Guests pick a free slot and book it themselves.' },
  { title: 'Payments that reach your bank', body: 'Guests pay by UPI, card or wallet through Razorpay. Your payout is released about 24 hours after each session.' },
  { title: 'A calendar that stays right', body: 'Google Calendar sync keeps your busy times from being booked, and online sessions get a Google Meet link on their own.' },
  { title: 'Reminders you don’t have to send', body: 'Guests get reminders 24 hours and 1 hour before the session, without you sending a message.' },
  { title: 'More than sessions', body: 'Sell digital products and video courses, and run coupons, from the same page.' },
];

const STEPS = [
  { title: 'Sign up with Google', body: 'No password to create. Your Google account is your login, and your calendar connects in the same step.' },
  { title: 'Add your services', body: 'Give each one a name, a duration and a price, or make it free. Then set the hours you are available.' },
  { title: 'Share your link', body: 'Put your page in your Instagram bio, WhatsApp status or email signature. Guests book and pay, and you get notified.' },
];

export const HOST_FAQS = [
  { q: 'Is it free to become a host?', a: `Yes. The Starter plan costs ₹0 a month. Meeticulous takes a ${STARTER_COMMISSION_PCT}% platform commission on paid appointments, payment charge and tax included, and ${STARTER_GOODS_COMMISSION_PCT}% on products, courses and memberships, so you pay only when you earn. ${ALL_IN_EXAMPLE_LINE}` },
  { q: 'What does Pro cost, and what changes?', a: `Pro is ${inr(PREMIUM_PLAN.monthly)} a month or ${inr(PREMIUM_PLAN.yearly)} a year, GST included. You pay ${PRO_COMMISSION_PCT}% platform commission on appointments on Pro, only the payment charge and tax, and ${PRO_GOODS_COMMISSION_PCT}% on products, courses and memberships, everything included. WhatsApp reminders go out on every booking.` },
  { q: 'When do I get paid?', a: 'The transfer is created when your guest pays and held until about 24 hours after the session ends. It is then released to your bank through Razorpay.' },
  { q: 'Do guests pay anything extra?', a: `On appointments of ${inr(PLATFORM_FEE_FLOOR_INR)} or more, guests pay a ${inr(PLATFORM_FEE_INR)} Platform Fee, GST included. It is shown before they pay.` },
  { q: 'Do I need a password?', a: 'No. You sign up with your Google account, which also connects your Google Calendar so busy times never get booked.' },
  { q: 'Who is Meeticulous for?', a: 'Coaches, consultants, tutors, trainers and other professionals who sell their time, in one-on-one sessions held online or in person.' },
];

const HostPitch = () => {
  const [india] = useState(() => getPricingRegion() !== 'INTL');
  return (
  <div className="bg-cream px-5 py-16 text-ink sm:py-20">
    <div className="mx-auto max-w-5xl">
      <section aria-labelledby="host-gets">
        <h2 id="host-gets" className="font-display text-2xl font-extrabold tracking-tight text-maroon sm:text-3xl">What you get as a host</h2>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-muted">
          Everything you need to take bookings and get paid for your time, without chasing anyone on WhatsApp.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {HOST_GETS.map((g) => (
            <li key={g.title} className="mt-card">
              <h3 className="font-display text-lg font-bold text-ink">{g.title}</h3>
              <p className="text-sm leading-relaxed text-muted">{g.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="host-steps" className="mt-16">
        <h2 id="host-steps" className="font-display text-2xl font-extrabold tracking-tight text-maroon sm:text-3xl">How it works</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-3">
          {STEPS.map((st, i) => (
            <li key={st.title} className="mt-card mt-card--blush">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-maroon font-display text-sm font-bold text-white" aria-hidden="true">{i + 1}</span>
              <h3 className="font-display text-lg font-bold text-ink">{st.title}</h3>
              <p className="text-sm leading-relaxed text-muted">{st.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="host-pricing" className="mt-16">
        <h2 id="host-pricing" className="font-display text-2xl font-extrabold tracking-tight text-maroon sm:text-3xl">{india ? ALL_IN_LINE : 'What it costs'}</h2>
        {india && (
          <>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{ALL_IN_EXAMPLE_LINE} The payment charge, GST, TDS and TCS are already in it.</p>
            <WholeBill className="mt-8" />
          </>
        )}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="mt-card">
            <h3 className="font-display text-lg font-bold text-ink">Starter · ₹0 a month</h3>
            <p className="text-sm leading-relaxed text-muted">{ALL_IN_SHORT} On products, courses and memberships it&rsquo;s {STARTER_GOODS_COMMISSION_PCT}%, everything included. Unlimited paid services and bookings, UPI payments and reminders.</p>
          </div>
          <div className="mt-card mt-card--brand">
            <h3 className="font-display text-lg font-bold">Pro · {inr(PREMIUM_PLAN.monthly)} a month or {inr(PREMIUM_PLAN.yearly)} a year</h3>
            <p className="text-sm leading-relaxed text-white/80">On Pro appointments: {PRO_LINE} On products, courses and memberships it&rsquo;s {PRO_GOODS_COMMISSION_PCT}%, everything included. GST is included in the price.</p>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted">
          Compare every feature on the <Link to="/pricing" className="font-semibold text-maroon hover:underline">pricing page</Link>.
        </p>
      </section>

      <PageByline inline className="mt-16" />

      <section aria-labelledby="host-faq" className="mt-8">
        <h2 id="host-faq" className="font-display text-2xl font-extrabold tracking-tight text-maroon sm:text-3xl">Questions hosts ask</h2>
        <div className="mt-8 space-y-6">
          {HOST_FAQS.map((f) => (
            <div key={f.q}>
              <h3 className="font-display text-base font-bold text-ink">{f.q}</h3>
              <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-muted">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      <nav aria-label="Learn more" className="mt-16 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold">
        <Link to="/appointment-booking-software" className="text-maroon hover:underline">Appointment booking software</Link>
        <Link to="/features/payments" className="text-maroon hover:underline">How payments work</Link>
        <Link to="/features/booking-pages" className="text-maroon hover:underline">Booking pages</Link>
        <Link to="/features/google-calendar" className="text-maroon hover:underline">Google Calendar sync</Link>
        <Link to="/solutions" className="text-maroon hover:underline">Who uses Meeticulous</Link>
        <Link to="/help" className="text-maroon hover:underline">Help centre</Link>
      </nav>
    </div>
  </div>
  );
};

// Instant click feedback — swaps in for the Google mark while the OAuth URL loads.
const Spinner = () => (
  <svg className="h-5 w-5 animate-spin text-white" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.37 0 0 5.37 0 12h4z" />
  </svg>
);

const Check = () => (
  <svg viewBox="0 0 24 24" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success-fg" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export default BecomeAHost;
