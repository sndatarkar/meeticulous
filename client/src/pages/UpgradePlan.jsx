import { useState, useEffect, useCallback, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Wallet, MessageCircle, BellRing, Users, Sparkles, Building2, ArrowRight, ChevronDown } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getPublicPlans, createSubscription, syncSubscription, cancelSubscription } from "../services/api";
import toast from "react-hot-toast";
import BackButton from "../components/common/BackButton";
import { PageHeader, Card, Button, buttonClasses, cn, Sheet, ConfirmSheet, Input, FormField, FieldStyle } from "../components/dashboard/ui";
import KeptSheet from "../components/dashboard/ui/KeptSheet";
import { PageHeading as PageHeadingV2, SubNav } from "../components/dashboard/ui/v2";
import { SETTINGS_NAV } from "./dashboardNav";
import { planLabel, normalizePlan, GIFTED_PRO_LABEL } from "../utils/themeUtils";
import loadRazorpay from "../utils/loadRazorpay";
import { INDIAN_STATES } from "../lib/indianStates";
import { analytics, EVENTS } from "../services/analytics";
import FoundingNote from "../components/pricing/FoundingNote";
import useFoundingSpots from "../hooks/useFoundingSpots";
import UpgradeOffer from "./upgrade/UpgradeOffer";
import { chargeFor } from "./upgrade/offerModel";
import GiftedProCard from "../components/dashboard/GiftedProCard";
import PlanComparison from "../components/pricing/PlanComparison";
import { DEFAULT_THEME_COLOR } from '../utils/themeUtils';
import { validPlan, clearPlanIntent } from '../utils/planIntent';
import { toastError } from '../utils/toastError';

const GST_RATE = 0.18; // display only — server is authoritative
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

// Why-upgrade reasons shown to free-plan hosts (curated benefit copy, true to the
// paid-plan feature set — only perks the server actually gates; Starter already has
// unlimited services and bookings). Kept short so the whole case reads at a glance.
const UPGRADE_REASONS = [
  { Icon: Wallet,        title: "0% platform commission on Pro", body: "Drop to 0% Meeticulous platform commission on paid appointments." },
  { Icon: MessageCircle, title: "WhatsApp reminders, always", body: "Every guest gets a WhatsApp reminder — not just for your first 60 days." },
  { Icon: BellRing,      title: "Guests reschedule themselves", body: "They pick a new time, and you get an alert when a booking moves." },
  { Icon: Users,         title: "Your full client list", body: "Every client with notes and history, plus automatic rebook follow-ups." },
];



// Build a concise, accurate feature list straight from the DB plan record.
const featureLines = (plan) => {
  const L = plan.limits || {};
  const lim = (v, label) => (v === -1 ? `Unlimited ${label}` : `${v ?? 0} ${label}`);
  const lines = [
    lim(L.services, "services"),
    L.bookings_per_year === -1 ? "Unlimited bookings" : `${(L.bookings_per_year ?? 0).toLocaleString("en-IN")} bookings / year`,
    lim(L.digital_products, "digital products"),
    Number(plan.commission_percentage) > 0 ? `${Number(plan.commission_percentage)}% commission` : "0% commission", // only Pro is 0% (plans.js)
  ];
  const cals = plan.integrations?.calendar_apps || [];
  if (cals.length) lines.push(`Calendars: ${cals.map((c) => c.replace(/_/g, " ")).join(", ")}`);
  if (plan.support_type) lines.push(`${plan.support_type.replace(/_/g, " ")} support`);
  return lines;
};

const Check = () => (
  <svg className="h-4 w-4 flex-shrink-0 text-maroon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
);

// `offer`: the Starter view (UpgradePlanV2) — the Pro offer replaces the plan cards;
// checkout, the billing step and the toasts below are shared.
const UpgradePlan = ({ embedded = false, offer = false } = {}) => {
  const { user, updateUser } = useAuth();
  // Which prompt sent the host here (?src=taste_ending, commission, …) — the
  // conversion funnel's trigger key (docs/host-lifecycle-nurture.md).
  const [params] = useSearchParams();
  const trigger = params.get("src") || "direct";
  // ?plan=premium from a public "Go Pro" CTA: preselect that plan (open its
  // billing step). Selection only — the price still comes from the server.
  const wantedPlan = validPlan(params.get("plan"));
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cadence, setCadence] = useState("annual"); // 'monthly' | 'annual'
  const founding = useFoundingSpots();               // undefined = loading, null = closed
  const [paying, setPaying] = useState(null);        // plan slug
  const [cancelling, setCancelling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showDetails, setShowDetails] = useState(false); // subscription details drawer
  const [pendingPlan, setPendingPlan] = useState(null); // plan awaiting billing details
  // Gifted Pro host about to pay: confirm "charge now, gift ends" first (founder rule).
  const [confirmKeep, setConfirmKeep] = useState(null); // plan
  const [billing, setBilling] = useState({
    name: user?.billing_details?.name || user?.name || "",
    address: user?.billing_details?.address || "",
    state: user?.billing_details?.state || "",
    state_code: user?.billing_details?.state_code || "",
    gstin: user?.billing_details?.gstin || "",
    pan: user?.billing_details?.pan || "",
  });

  // Alias resolution lives in themeUtils — see the note in Products.jsx.
  const currentPlan = normalizePlan(user?.plan);
  const gift = user?.gift || null; // complimentary Pro from the team (session payload)
  // Current tier rank, used to tell upgrades from downgrades. Falls back to 0
  // when the current plan isn't in the public list (e.g. an archived/admin tier)
  // — every paid plan then reads as a higher tier, never a bogus "downgrade".
  const myOrder = plans.find((p) => p.slug === currentPlan)?.sort_order ?? 0;

  useEffect(() => {
    getPublicPlans()
      .then((r) => setPlans(r.data || []))
      .catch(() => toast.error("Failed to load plans"))
      .finally(() => setLoading(false));
  }, []);

  const priceFor = (plan, c) => (c === "monthly" ? Number(plan.monthly_price) || 0 : Number(plan.annual_price) || 0);
  const isPaid = (plan) => priceFor(plan, "monthly") > 0 || priceFor(plan, "annual") > 0;

  // Is the host already on a paid tier? Drives the Enterprise CTA (paid) vs the
  // upgrade-reasons band (free). Derive from the plan row, not the slug alias.
  const myPlanRow = plans.find((p) => p.slug === currentPlan);
  const onPaidPlan = myPlanRow ? isPaid(myPlanRow) : myOrder > 0;
  // Entry paid tier = the strongest upsell target → flagged "Most Popular".
  const recommendedSlug = useMemo(() => {
    const paid = plans
      .filter((p) => (Number(p.monthly_price) || 0) > 0 || (Number(p.annual_price) || 0) > 0)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    return paid.find((p) => p.slug === wantedPlan)?.slug || paid[0]?.slug || null;
  }, [plans, wantedPlan]);

  // The Go Pro intent is consumed once the host is here.
  useEffect(() => { clearPlanIntent(); }, []);
  useEffect(() => {
    if (loading || !wantedPlan || gift) return;
    const plan = plans.find((p) => p.slug === wantedPlan);
    if (plan && isPaid(plan) && plan.slug !== currentPlan) setPendingPlan(plan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  useEffect(() => {
    if (!loading && !onPaidPlan) analytics.track(EVENTS.UPGRADE_PROMPT_VIEWED, { trigger });
  }, [loading, onPaidPlan, trigger]);

  const handleUpgrade = useCallback(async (plan) => {
    const price = priceFor(plan, cadence);
    if (!(price > 0)) {
      toast.error(`No ${cadence} price for this plan.`);
      return;
    }
    const loaded = await loadRazorpay();
    if (!loaded) return toast.error("Payment gateway failed to load");

    analytics.track(EVENTS.UPGRADE_STARTED, { trigger, cadence, plan: plan.slug });
    setPaying(plan.slug);
    try {
      const { data: sub } = await createSubscription({ plan: plan.slug, cadence, billing });
      if (sub.free_days > 0) {
        toast.success(`${sub.free_days} free day${sub.free_days === 1 ? "" : "s"} credited from your current plan${sub.forfeited > 0 ? ` (${inr(sub.forfeited)} excess forfeited)` : ""}.`, { duration: 6000 });
      }
      const options = {
        key: sub.key,
        subscription_id: sub.subscription_id,
        name: "Meeticulous",
        description: `${planLabel(plan.slug, plan.name)} — ${cadence} (auto-renews)`,
        handler: async () => {
          try {
            const { data } = await syncSubscription();
            if (data?.profile) {
              updateUser({
                plan: data.profile.plan,
                plan_expires_at: data.profile.plan_expires_at,
                billing_cadence: data.profile.billing_cadence,
                subscription_status: data.profile.subscription_status,
              });
            }
            analytics.track(EVENTS.UPGRADE_COMPLETED, { trigger, cadence, plan: plan.slug });
            toast.success(`🎉 ${planLabel(plan.slug, plan.name)} active — renews ${cadence}.`);
          } catch {
            toast.success("Mandate set up. Activation may take a moment — refresh shortly.");
          }
        },
        prefill: { name: user?.name, email: user?.email, ...(user?.phone && { contact: user.phone }) },
        theme: { color: DEFAULT_THEME_COLOR },
      };
      new window.Razorpay(options).open();
    } catch (err) {
      toastError(err, "Failed to start subscription");
    } finally {
      setPaying(null);
    }
  }, [cadence, user, updateUser, billing, trigger]);

  const closeBilling = useCallback(() => setPendingPlan(null), []);
  const offerPlan = plans.find((p) => p.slug === recommendedSlug) || null;
  const startOffer = (placement) => {
    analytics.track(EVENTS.UPGRADE_CTA_CLICKED, { trigger, cadence, placement });
    setPendingPlan(offerPlan);
  };

  const doCancel = async () => {
    setConfirmCancel(false);
    setCancelling(true);
    try {
      const { data } = await cancelSubscription();
      updateUser({ subscription_status: "cancelled" });
      toast.success(data.message || "Subscription cancelled");
    } catch (err) {
      toastError(err, "Cancel failed");
    } finally {
      setCancelling(false);
    }
  };

  const expiry = user?.plan_expires_at ? new Date(user.plan_expires_at) : null;
  const daysLeft = expiry ? Math.ceil((expiry - new Date()) / (1000 * 60 * 60 * 24)) : 0;
  const status = user?.subscription_status;
  // Only show the manage panel for a REAL auto-renew mandate. Legacy one-time
  // annual vendors are 'active' but have no mandate — they re-subscribe via the
  // plan cards below (which migrates them onto auto-renew rails).
  const hasActiveSub = user?.has_payment_mandate && (status === "active" || status === "cancelled") && currentPlan !== "starter";

  return (
    <div className={embedded ? '' : 'mx-auto max-w-6xl'}>
      {offer ? (
        <UpgradeOffer plan={offerPlan} loading={loading || founding === undefined} founding={founding}
          cadence={cadence} onCadence={setCadence} src={trigger} busy={!!paying} onUpgrade={startOffer} />
      ) : (
      <>
      {!embedded && <BackButton />}
      {/* Kept (embedded in Settings): the shell gives the title; the plan facts
          sit in one calm card. Same values as the legacy header below. */}
      {embedded ? (
        <section className="mb-5 rounded-[24px] bg-white p-5 lg:p-6">
          <p className="mb-0 text-[13px] text-muted lg:text-[14px]">Your plan</p>
          <p className="mb-0 mt-0.5 font-display text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-ink lg:text-[28px]">
            {gift ? GIFTED_PRO_LABEL : planLabel(currentPlan, currentPlan)}
          </p>
          <p className="mb-0 mt-1 text-[13px] text-muted lg:text-[14px]">
            {gift && expiry && daysLeft > 0 ? `Free until ${expiry.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`
              : !gift && onPaidPlan && expiry && daysLeft > 0 ? `Renews in ${daysLeft} day${daysLeft === 1 ? "" : "s"}${user?.billing_cadence ? `, billed ${user.billing_cadence === "annual" ? "yearly" : "monthly"}` : ""}.`
              : expiry && daysLeft <= 0 ? <span className="font-semibold text-error-fg">Expired. Pick a plan below to keep your Pro tools.</span>
              : onPaidPlan ? "Active." : "Free forever. Upgrade any time."}
          </p>
          {hasActiveSub && (
            <div className="mt-4 flex flex-col gap-3 border-t border-neutral-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="mb-0 text-[13.5px] text-ink lg:text-[14px]">
                {status === "cancelled"
                  ? <>Auto-renew is off. Access ends {expiry ? expiry.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "at the end of this period"}.</>
                  : <>Auto-renew is on. Next charge {expiry ? expiry.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "at the end of this period"}.</>}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => setShowDetails(true)}>View details</Button>
                {status === "active" && (
                  <Button variant="danger-outline" size="sm" onClick={() => setConfirmCancel(true)} disabled={cancelling}>
                    {cancelling ? "Cancelling…" : "Cancel auto-renew"}
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>
      ) : (
      <PageHeader
        title="Upgrade Your Plan"
        subtitle={
          <>
            You're on the <span className="font-semibold text-neutral-700">{gift ? GIFTED_PRO_LABEL : planLabel(currentPlan, currentPlan)}</span> plan
            {gift && expiry && daysLeft > 0 && ` · free until ${expiry.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}`}
            {!gift && onPaidPlan && expiry && daysLeft > 0 && ` · renews in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`}
            {expiry && daysLeft <= 0 && <span className="text-red-500"> · expired</span>}
            {user?.billing_cadence && ` · ${user.billing_cadence}`}
          </>
        }
      />
      )}

      <GiftedProCard onKeepPro={() => setConfirmKeep(plans.find((p) => p.slug === recommendedSlug) || null)} />

      {/* Manage current subscription */}
      {hasActiveSub && !embedded && (
        <Card className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-neutral-600">
            {status === "cancelled" ? (
              <>Auto-renew is <strong className="text-maroon">off</strong>. Access ends {expiry ? expiry.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "at period end"}.</>
            ) : (
              <>Auto-renew is <strong className="text-maroon">on</strong> ({user?.billing_cadence}). Next charge {expiry ? expiry.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "—"}.</>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowDetails(true)}>View details</Button>
            {status === "active" && (
              <Button variant="danger-outline" size="sm" onClick={() => setConfirmCancel(true)} disabled={cancelling}>
                {cancelling ? "Cancelling…" : "Cancel auto-renew"}
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Free-plan hosts: lay out the whole case to upgrade, right away. */}
      {!loading && !onPaidPlan && (
        <div className={embedded ? "mb-5 rounded-[24px] bg-white p-5 lg:p-6" : "mb-7 rounded-2xl border border-maroon/20 bg-maroon/5 p-5 sm:p-6"}>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" strokeWidth={2.25} />
            <h2 className="text-base font-display font-extrabold text-maroon sm:text-lg">Why hosts upgrade</h2>
          </div>
          <p className="mt-1 text-sm text-neutral-600">
            You're on the free plan. Here's what a paid plan unlocks.
          </p>
          <div className={cn("mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2", !embedded && "lg:grid-cols-4")}>
            {UPGRADE_REASONS.map(({ Icon, title, body }) => (
              <div key={title} className={embedded ? "flex gap-3 rounded-[16px] bg-cream p-3" : "flex gap-3 rounded-xl border border-primary/10 bg-white/70 p-3"}>
                <span className={embedded ? "grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-blush text-maroon" : "grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"}>
                  <Icon className="h-5 w-5" strokeWidth={2.25} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-900">{title}</p>
                  <p className={cn("mt-0.5 leading-snug", embedded ? "text-[12.5px] text-muted" : "text-xs text-neutral-500")}>{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Cadence toggle */}
      <div className={cn("flex items-center gap-2", embedded ? "mb-4 justify-start" : "mb-7 justify-center")}>
        {/* Same cadence toggle as the public pricing page (PricingCards). */}
        <div className={embedded ? "inline-flex items-center gap-1 rounded-[14px] bg-white p-1" : "inline-flex items-center gap-1 rounded-full border-2 border-neutral-200 bg-white p-1"}>
          {["monthly", "annual"].map((c) => (
            <button key={c} type="button" onClick={() => setCadence(c)} aria-pressed={cadence === c}
              className={cn("inline-flex items-center gap-1.5 px-5 text-sm font-semibold transition-colors",
                embedded ? cn("min-h-[40px] rounded-[10px]", cadence === c ? "bg-maroon text-white" : "text-muted hover:bg-blush hover:text-maroon")
                  : cn("rounded-full py-1.5", cadence === c ? "bg-ink text-white" : "text-neutral-500 hover:text-ink"))}>
              {c === "monthly" ? "Monthly" : "Annual"}
              {c === "annual" && <span className={cn("px-1.5 py-0.5 font-bold", embedded ? "rounded-[6px] text-[12px]" : "rounded-full text-[10px]", cadence === "annual" ? (embedded ? "bg-white/20 text-white" : "bg-primary text-white") : "bg-primary/10 text-primary")}>save more</span>}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        embedded
          ? <div className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading plans">{[0, 1].map((i) => <span key={i} className="h-[340px] animate-pulse rounded-[24px] bg-white" />)}</div>
          : <p className="py-10 text-center text-sm text-neutral-400">Loading plans…</p>
      ) : (
        <div className={embedded ? "grid grid-cols-1 gap-4 sm:grid-cols-2" : "grid grid-cols-1 gap-6 md:grid-cols-3"}>
          {plans.map((plan) => {
            const isCurrentTier = currentPlan === plan.slug;
            // "Current Plan" only when tier AND cadence match — otherwise the
            // vendor can switch cadence on their current tier.
            const isCurrentExact = isCurrentTier && (!user?.billing_cadence || user.billing_cadence === cadence);
            const isRecommended = plan.slug === recommendedSlug && !isCurrentTier;
            const paid = isPaid(plan);
            const price = priceFor(plan, cadence);
            const cadenceAvailable = price > 0;
            const annualEquivOfMonthly = (Number(plan.monthly_price) || 0) * 12;
            const savings = annualEquivOfMonthly > 0 && Number(plan.annual_price) > 0
              ? annualEquivOfMonthly - Number(plan.annual_price) : 0;

            return (
              <div key={plan.slug} className={embedded
                ? cn("relative flex flex-col rounded-[24px] bg-white p-5 lg:p-6", (isCurrentTier || isRecommended) && "ring-2 ring-inset ring-maroon")
                : cn("relative flex flex-col rounded-2xl border-2 bg-white p-6 dash-elev-1",
                isCurrentTier ? "border-primary ring-2 ring-primary/20"
                  : isRecommended ? "border-primary shadow-lg ring-2 ring-primary/30"
                  : "border-neutral-200")}>
                {isRecommended && (embedded ? (
                  <span className="absolute right-4 top-4 whitespace-nowrap rounded-[8px] bg-maroon px-2 py-0.5 text-[12px] font-semibold text-white">Most popular</span>
                ) : (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-primary px-3 py-0.5 text-[11px] font-bold text-white shadow">
                    Most Popular
                  </span>
                ))}
                <div className="mb-4">
                  <span className={embedded ? "rounded-[8px] bg-blush px-2.5 py-1 text-[13px] font-semibold text-maroon" : "rounded-full bg-sand px-2.5 py-1 text-xs font-semibold text-primary"}>{planLabel(plan.slug, plan.name)}</span>
                  <div className="mt-3">
                    {!paid ? (
                      <p className="font-heading text-4xl font-extrabold text-ink">Free</p>
                    ) : cadenceAvailable ? (
                      <>
                        {/* Lead with the GST-INCLUSIVE amount, matching /pricing.
                            subscription_plans stores the ex-GST base, so showing
                            that as the headline made the dashboard quote a
                            different number than the marketing page. */}
                        <p className="font-heading text-4xl font-extrabold text-ink">
                          {inr(Math.round(price * (1 + GST_RATE)))}
                          <span className="ml-1 text-sm font-normal text-neutral-400">/ {cadence === "monthly" ? "month" : "year"}</span>
                        </p>
                        <p className={cn("mt-1 text-neutral-500", embedded ? "text-[12.5px]" : "text-[11px]")}>incl. GST · {inr(price)} + 18% GST</p>
                        {cadence === "annual" && !onPaidPlan && <FoundingNote className="mt-2" />}
                        {user?.plan === "premium_founding" && isCurrentTier && (
                          <p className="mt-2 text-[11px] font-semibold text-maroon">Founding member — your price is locked for life.</p>
                        )}
                        {cadence === "annual" && savings > 0 && (
                          <p className="mt-0.5 text-[11px] font-semibold text-maroon">Save {inr(Math.round(savings * (1 + GST_RATE)))}/yr vs monthly</p>
                        )}
                      </>
                    ) : (
                      <p className="py-2 text-sm font-semibold text-neutral-400">Annual billing only</p>
                    )}
                  </div>
                </div>

                <ul className="mb-6 flex-1 space-y-2">
                  {featureLines(plan).map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-neutral-600"><Check /> {f}</li>
                  ))}
                </ul>

                {isCurrentExact && !gift ? (
                  <div className={cn("py-2.5 text-center text-sm font-medium text-neutral-500", embedded ? "rounded-[12px] bg-cream" : "rounded-xl bg-neutral-100")}>{embedded ? "Your plan" : "Current Plan"}</div>
                ) : !paid ? (
                  <div className={cn("py-2.5 text-center text-sm", embedded ? "rounded-[12px] bg-cream text-neutral-500" : "rounded-xl border border-neutral-200 text-neutral-400")}>{embedded ? "Free plan" : "Default plan"}</div>
                ) : (
                  <Button full onClick={() => (gift ? setConfirmKeep(plan) : setPendingPlan(plan))} disabled={paying === plan.slug || !cadenceAvailable}>
                    {paying === plan.slug ? "Opening payment…"
                      : !cadenceAvailable ? "Annual billing only"
                      : gift && isCurrentTier ? "Keep Pro after your gift"
                      : isCurrentTier ? `Switch to ${cadence}`
                      : (plan.sort_order ?? 0) < myOrder ? `Downgrade to ${planLabel(plan.slug, plan.name)}`
                      : `Upgrade to ${planLabel(plan.slug, plan.name)}`}
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Full Free vs Pro comparison — free hosts only (paid hosts already have Pro). */}
      {!loading && !onPaidPlan && (
        <div className={embedded ? "mt-5 rounded-[24px] bg-white p-4 sm:p-6" : "mt-10 rounded-2xl border border-maroon/15 bg-white p-4 sm:p-6"}>
          <PlanComparison />
        </div>
      )}

      {/* Paid hosts: route custom / high-volume needs to Enterprise. */}
      {!loading && onPaidPlan && (
        <div className={cn("flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6", embedded ? "mt-5 rounded-[24px] bg-white" : "mt-8 rounded-2xl border border-neutral-200 bg-neutral-50")}>
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="h-6 w-6" strokeWidth={2} />
            </span>
            <div>
              <h3 className="text-base font-display font-extrabold text-maroon">Need more than your current plan?</h3>
              <p className="mt-0.5 text-sm text-neutral-600">
                Custom limits, dedicated support, onboarding and SLAs for teams and high-volume hosts — let's build a plan around you.
              </p>
            </div>
          </div>
          <Link to="/enterprise" className={cn(buttonClasses({ variant: "primary" }), "shrink-0 whitespace-nowrap")}>
            Talk to us <ArrowRight className="ml-1.5 inline h-4 w-4" strokeWidth={2.25} />
          </Link>
        </div>
      )}

      {embedded ? (
        <p className="mb-0 mt-5 px-1 text-[12.5px] text-muted lg:text-[13px]">
          Plans renew {cadence === "annual" ? "yearly" : "monthly"} until you cancel; you keep access until the period ends. Prices include 18% GST. Payments by Razorpay.
        </p>
      ) : (
      <Card className="mt-8 text-center text-sm text-neutral-500">
        Plans auto-renew {cadence}. Cancel anytime — you keep access until the period ends. GST charged on top. · Powered by Razorpay.
      </Card>
      )}
      </>
      )}

      <KeptSheet
        open={!!pendingPlan}
        onClose={closeBilling}
        title="Billing details"
        sub="For your GST invoice."
        footer={
          <Button
            full
            size="lg"
            disabled={!billing.state_code}
            onClick={() => {
              const plan = pendingPlan;
              setPendingPlan(null);
              handleUpgrade(plan);
            }}
          >
            {offer && pendingPlan ? `Pay ${inr(chargeFor(pendingPlan, cadence, !!founding))}` : "Continue to payment"}
          </Button>
        }
      >
        <FieldStyle.Provider value="filled">
          {offer && pendingPlan && (
            <p className="mb-4 flex items-baseline justify-between gap-3 rounded-md bg-cream px-4 py-3 text-[14px] text-ink">
              <span>Pro, billed {cadence === "annual" ? "yearly" : "monthly"}</span>
              <span className="font-semibold">{inr(chargeFor(pendingPlan, cadence, !!founding))} incl. GST</span>
            </p>
          )}
          <FormField label="Name on invoice" htmlFor="bill-name">
            <Input id="bill-name" autoComplete="name" value={billing.name} onChange={(e) => setBilling((b) => ({ ...b, name: e.target.value }))} />
          </FormField>
          <FormField label="State" htmlFor="bill-state" required hint="Decides which GST applies.">
            {/* Native on purpose: 36 states in a bottom sheet. The branded list opened clipped
                under the Pay button; phones get their own picker, desktop gets type-to-find. */}
            <span className="relative block">
              <select
                id="bill-state"
                autoComplete="address-level1"
                value={billing.state_code}
                onChange={(e) => {
                  const code = e.target.value;
                  const name = INDIAN_STATES.find((s) => s.code === code)?.name || "";
                  setBilling((b) => ({ ...b, state_code: code, state: name }));
                }}
                className="block h-11 w-full cursor-pointer appearance-none rounded-sm border-0 bg-cream py-0 pl-3.5 pr-10 text-[14.5px] text-ink focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-rose"
              >
                <option value="">Select your state…</option>
                {INDIAN_STATES.map((s) => (
                  <option key={s.code} value={s.code}>{s.name}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-3 h-5 w-5 text-muted" strokeWidth={2} aria-hidden="true" />
            </span>
          </FormField>
          {/* Optional on purpose: checkout only needs the state. Open when already filled. */}
          <details open={!!(user?.billing_details?.address || user?.billing_details?.gstin || user?.billing_details?.pan)}>
            <summary className="flex min-h-[44px] cursor-pointer items-center rounded-sm text-[14px] font-semibold text-maroon focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
              Add address, GSTIN or PAN (optional)
            </summary>
            <div className="pt-2">
              <FormField label="Billing address" htmlFor="bill-address">
                <Input id="bill-address" autoComplete="street-address" value={billing.address} onChange={(e) => setBilling((b) => ({ ...b, address: e.target.value }))} />
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="GSTIN" htmlFor="bill-gstin">
                  <Input id="bill-gstin" autoCapitalize="characters" value={billing.gstin} onChange={(e) => setBilling((b) => ({ ...b, gstin: e.target.value.toUpperCase() }))} />
                </FormField>
                <FormField label="PAN" htmlFor="bill-pan">
                  <Input id="bill-pan" autoCapitalize="characters" value={billing.pan} onChange={(e) => setBilling((b) => ({ ...b, pan: e.target.value.toUpperCase() }))} />
                </FormField>
              </div>
            </div>
          </details>
        </FieldStyle.Provider>
      </KeptSheet>

      {/* Subscription details drawer — consolidates status, renewal price, billing
          period switch and upgrade path (the retention + upsell surface). All data
          is already loaded; no extra fetch. */}
      <Sheet open={showDetails} onClose={() => setShowDetails(false)} side="right" title="Subscription details">
        {(() => {
          const myPlan = plans.find((p) => p.slug === currentPlan);
          const renewCadence = user?.billing_cadence || cadence;
          const base = myPlan ? priceFor(myPlan, renewCadence) : 0;
          const tax = Math.round(base * GST_RATE * 100) / 100;
          const fmtDay = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
          const otherCadence = renewCadence === "monthly" ? "annual" : "monthly";
          const canSwitch = myPlan && priceFor(myPlan, otherCadence) > 0;
          return (
            <div className="px-2 pb-4">
              <p className="mb-1 text-lg font-semibold text-neutral-900">{planLabel(currentPlan, currentPlan)}</p>

              <div className={cn("mb-5 rounded-xl p-4 text-sm", status === "cancelled" ? "bg-blush" : "bg-pink-50")}>
                <p className="font-semibold text-neutral-800">
                  {status === "cancelled" ? "Auto-renew is off" : "Subscription renews automatically"}
                </p>
                <p className="mt-1 text-neutral-600">
                  {status === "cancelled"
                    ? <>Access ends {expiry ? fmtDay(expiry) : "at period end"}.</>
                    : <>Next charge is {inr(base)} + {inr(tax)} GST {expiry ? `on ${fmtDay(expiry)}` : ""}. Renews {renewCadence === "monthly" ? "monthly" : "for 12 months"}.</>}
                </p>
              </div>

              <dl className="divide-y divide-neutral-100 text-sm">
                <div className="flex items-center justify-between py-3">
                  <dt className="text-neutral-500">Status</dt>
                  <dd className={cn("font-semibold", daysLeft <= 0 ? "text-red-500" : status === "cancelled" ? "text-maroon" : "text-maroon")}>
                    {daysLeft <= 0 ? "Expired" : status === "cancelled" ? "Cancelled" : "Active"}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-neutral-500">Expiration date</dt>
                  <dd className="font-medium text-neutral-800">{expiry ? fmtDay(expiry) : "—"}</dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-neutral-500">Renewal price</dt>
                  <dd className="font-medium text-neutral-800">{inr(base)}</dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-neutral-500">Taxes &amp; fees</dt>
                  <dd className="font-medium text-neutral-800">{inr(tax)}</dd>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <dt className="text-neutral-500">Next billing period</dt>
                  <dd className="flex items-center gap-2">
                    <span className="font-medium text-neutral-800">{renewCadence === "monthly" ? "Monthly" : "12 months"}</span>
                    {canSwitch && (
                      <Button variant="secondary" size="sm" onClick={() => { setCadence(otherCadence); setShowDetails(false); setPendingPlan(myPlan); }}>
                        Change
                      </Button>
                    )}
                  </dd>
                </div>
              </dl>

              <p className="mt-5 text-sm text-neutral-500">
                Need more resources?{" "}
                <button type="button" className="font-semibold text-primary hover:opacity-80" onClick={() => setShowDetails(false)}>
                  Upgrade to a higher plan.
                </button>
              </p>
            </div>
          );
        })()}
      </Sheet>

      <ConfirmSheet
        open={!!confirmKeep}
        title="Start paid Pro now?"
        message={confirmKeep ? `Your gifted Pro ends today and you'll be charged ${inr(chargeFor(confirmKeep, cadence, !!founding))} (${cadence}, incl. GST) now. Pro carries on with no gap.` : ""}
        confirmLabel="Continue"
        cancelLabel="Keep my gift for now"
        onConfirm={() => { const plan = confirmKeep; setConfirmKeep(null); setPendingPlan(plan); }}
        onClose={() => setConfirmKeep(null)}
      />

      <ConfirmSheet
        open={confirmCancel}
        title="Cancel auto-renew?"
        message="You keep full access until the end of your current billing period. Auto-renewal will stop."
        confirmLabel="Cancel auto-renew"
        cancelLabel="Keep plan"
        onConfirm={doCancel}
        onClose={() => setConfirmCancel(false)}
      />
    </div>
  );
};

export default UpgradePlan;
