import OtpVerification, { useOtpCooldown } from "../components/ui/OtpVerification";
import GstInvoiceDetails, { billingAddressText } from "../components/ui/GstInvoiceDetails";
/**
 * CourseCheckout — /:username/courses/:slug/checkout (noindex).
 * Left: order summary + promo code. Right: details form (service-checkout styling, no boxes).
 * Guest email verification signs the buyer in so the course
 * lands in Your courses. A signed-in buyer skips the code. Free → enroll-free, paid →
 * Razorpay → verify. Every success (and already owned) → /enrolled with the receipt in router state.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, ListVideo, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import RenamedHostRedirect from "../components/common/RenamedHostRedirect";
import { HostPhoto } from "../components/common/HostAvatar";
import Seo from "../components/common/Seo";
import {
  getCoursePublic, getCourseContent, sendOtp, createCourseOrder, verifyCoursePayment, enrollFreeCourse,
  validateCourseCoupon,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useMinimalFooter } from "../context/ChromeContext";
import BillingStateInput from "../components/ui/BillingStateInput";
import loadRazorpay from "../utils/loadRazorpay";
import { toastError } from "../utils/toastError";
import { isValidHex, DEFAULT_THEME_COLOR, shadeHex, getContrastRatio } from "../utils/themeUtils";
import { SITE_URL, coursePath } from "../utils/seo";

// Server wording for a refused code ("This code has been fully used", "Promo codes aren't available", coupon reasons).
const isCodeError = (err) => err?.response?.status === 400 && /code|promo|coupon/i.test(err.response.data?.message || "");
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const digits = (v) => String(v || "").replace(/\D/g, "");
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
const MODE_LABEL = { watch: "Watch on Meeticulous", online: "Online access" };

// Same borderless, bottom-line fields as the service checkout (ServiceBooking .bk-page .fb-input).
const CHECKOUT_CSS = `
  .cc-page #course-state { width: 100%; padding: 0; color: inherit; }
  .cc-page .fb-input { width: 100%; padding: 0.5rem 0.125rem; }
  .cc-page .fb-input, .cc-page .mt-input { border: 0; border-bottom: 1.5px solid var(--color-line); border-radius: 0; background: transparent; box-shadow: none; min-height: 44px; }
  .cc-page .fb-input:focus, .cc-page .mt-input:focus-within { border-bottom-color: var(--border-brand); box-shadow: none; }
  .cc-page .mt-input input { background: transparent; }
`;

// Indian mobile: digits only, a pasted +91 / 0 prefix dropped, capped at 10.
const cleanPhone = (v) => {
  let d = digits(String(v));
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
};

function Field({ label, hint, error, affix, ...input }) {
  return (
    <label className={`mt-field${error ? " mt-field--error" : ""}`}>
      <span className="mt-label">{label}{input.required && <span aria-hidden="true" className="text-red-500"> *</span>}</span>
      <span className="mt-input">
        {affix && <span className="mt-affix">{affix}</span>}
        <input aria-label={label} aria-invalid={error ? true : undefined} {...input} />
      </span>
      {(error || hint) && <span className="mt-hint">{error || hint}</span>}
    </label>
  );
}

export default function CourseCheckout() {
  const { username, slug } = useParams();
  const { user, loginWithCourseEmail, setMode } = useAuth();
  const navigate = useNavigate();
  useMinimalFooter(true);

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState("details"); // details | code
  const [me, setMe] = useState(user || null);
  const [form, setForm] = useState({ name: user?.name || "", phone: cleanPhone(user?.phone || ""), email: user?.email || "", google: "", gstin: "" });
  const [buyerAddress, setBuyerAddress] = useState({});
  const [showGst, setShowGst] = useState(false);
  const [buyerState, setBuyerState] = useState({ name: "", code: "" });
  const [errors, setErrors] = useState({});
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoMsg, setPromoMsg] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [coupon, setCoupon] = useState(null); // { code, discount, total } once the server accepts it
  const [resendIn, setResendIn] = useOtpCooldown();
  const [verifying, setVerifying] = useState(false);

  const promoReq = useRef(0); // bumped on remove / course change so a late validate reply is ignored

  // Per course only (not per user): a guest who signs in mid-checkout keeps their code.
  useEffect(() => {
    promoReq.current += 1;
    setCoupon(null); setPromoCode(""); setPromoMsg(""); setPromoBusy(false);
  }, [username, slug]);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const { data } = await getCoursePublic(username, slug);
        if (!live) return;
        setCourse(data);
        // A buyer who already owns it never sees the form (the host is handled below).
        if (user?.id && user.id !== data.host_id) {
          try {
            await getCourseContent(data.id);
            if (live) navigate(`${coursePath(username, data.slug || slug)}/enrolled`, { replace: true });
            return; // owned: leave loading on while the route changes
          } catch { /* not owned: checkout as normal */ }
        }
      } catch {
        if (live) setCourse(null);
      } finally {
        if (live) setLoading(false);
      }
    })();
    return () => { live = false; };
  }, [username, slug, user?.id]);

  const verifyEmail = async () => {
    if (otp.length !== 6 || verifying || busy) return;
    setVerifying(true);
    try {
      const data = await loginWithCourseEmail(form.email.trim(), otp, form.name.trim());
      setMode?.("traveling");
      setMe(data);
    } catch (err) {
      toastError(err, "That code did not work");
      setOtp("");
    } finally {
      setVerifying(false);
    }
  };

  if (loading) return <div className="py-20 text-center text-muted">Loading…</div>;
  if (!course) {
    return (
      <RenamedHostRedirect username={username}>
        <div className="py-20 text-center text-muted">Course not found</div>
      </RenamedHostRedirect>
    );
  }

  const host = course.profiles || {};
  const hostName = host.name || username;
  const path = coursePath(username, course.slug || slug);
  const online = course.delivery_mode === "online";
  const basePrice = Number(course.total ?? course.price ?? 0);
  const compare = Number(course.compare_price) > basePrice ? Number(course.compare_price) : null;
  const total = coupon ? Number(coupon.total) : basePrice;
  const coursePrice = Number(course.price ?? basePrice);
  const discountedPrice = Math.max(0, coursePrice - (coupon?.discount || 0));
  const feeWithGst = Math.max(0, Math.round((total - discountedPrice) * 100) / 100);
  const free = total <= 0;
  const collectGst = !free && showGst;
  const price = free ? "Free" : rupees(total);
  const payLabel = free ? "Get it free" : `Pay ${rupees(total)}`;
  const isHost = !!user?.id && user.id === course.host_id;
  const guest = !user;
  const accent = isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR;
  const tint = shadeHex(accent, 0.88);
  const ink = getContrastRatio(accent, tint) >= 4.5 ? accent : shadeHex(accent, -0.6);
  const parts = course.lesson_count ?? course.course_lessons?.length;
  const set = (k) => (e) => {
    const v = k === "phone" ? cleanPhone(e.target.value) : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((er) => (er[k] ? { ...er, [k]: undefined } : er)); // a fixed field drops its error
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Enter your name";
    if (!/^[6-9]\d{9}$/.test(form.phone)) e.phone = form.phone ? "Enter a 10-digit mobile number" : "Enter your mobile number";
    if (!buyerState.code) e.state = "Select your state";
    if ((guest || form.email.trim()) && !isEmail(form.email)) e.email = "Check this email";
    if (collectGst && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(form.gstin)) {
      e.gstin = "Enter a valid 15-character GSTIN";
    }
    if (online && !isEmail(form.google)) e.google = "Enter the Google email to share the folder with";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  // receipt = { amount_paid, discount, code, paid_at, receipt_email }; none for "you already own it".
  const owned = (receipt) => navigate(`${path}/enrolled`, { replace: true, state: receipt });

  const applyPromo = async () => {
    const code = promoCode.trim();
    if (!code || promoBusy) return;
    const req = ++promoReq.current;
    setPromoBusy(true);
    setPromoMsg("");
    try {
      const { data } = await validateCourseCoupon({ course_id: course.id, code });
      if (req !== promoReq.current) return;
      const t = Number(data.total);
      setCoupon({ code: data.code || code, discount: Number(data.discount || 0), total: Number.isFinite(t) ? t : basePrice });
    } catch (err) {
      if (req === promoReq.current) setPromoMsg(err?.response?.data?.message || "Could not apply this code");
    } finally {
      if (req === promoReq.current) setPromoBusy(false);
    }
  };
  const removePromo = () => { promoReq.current += 1; setCoupon(null); setPromoCode(""); setPromoMsg(""); setPromoBusy(false); };
  // The server refused the code at order time: drop the discount so the price shown is one it will honour.
  const rejectPromo = (err) => {
    const msg = err?.response?.data?.message || "This code can't be used";
    setCoupon(null); setPromoMsg(msg);
    toast.error(msg);
  };

  const buy = async (who) => {
    const body = {
      course_id: course.id,
      google_email: online ? form.google.trim() : undefined,
      buyer_phone: form.phone,
      buyer_state: buyerState.name,
      ...(collectGst && { buyer_gstin: form.gstin }),
      buyer_name: form.name.trim() || who?.name,
      buyer_email: form.email.trim() || who?.email || undefined,
      coupon_code: coupon?.code,
    };
    const receipt = (amount, discount) => ({
      amount_paid: amount, discount, code: coupon?.code || null,
      paid_at: new Date().toISOString(), receipt_email: body.buyer_email || null,
    });
    setBusy(true);
    try {
      if (free) {
        await enrollFreeCourse(body);
        owned(receipt(0, coupon?.discount || 0));
        return;
      }
      if (!(await loadRazorpay())) {
        toast.error("Payment gateway failed to load");
        return;
      }
      const { data: order } = await createCourseOrder(body);
      const rzp = new window.Razorpay({
        key: order.key, amount: order.amount, currency: order.currency,
        name: "Meeticulous", description: course.title, order_id: order.razorpay_order_id,
        handler: async (resp) => {
          try {
            await verifyCoursePayment({
              course_id: course.id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_signature: resp.razorpay_signature,
              ...(collectGst && { buyer_address: billingAddressText(buyerAddress) }),
            });
            // Server numbers (the order), not the client's: amount is in paise.
            owned(receipt(Number(order.total ?? order.amount / 100), Number(order.discount ?? coupon?.discount ?? 0)));
          } catch {
            toast.error("Payment verification failed. Contact support.");
          }
        },
        prefill: { name: body.buyer_name, email: body.buyer_email, contact: form.phone || who?.phone },
        theme: { color: accent },
        modal: { ondismiss: () => toast("Payment cancelled.") },
      });
      rzp.on("payment.failed", (r) => toast.error(r?.error?.description || "Payment failed."));
      rzp.open();
    } catch (err) {
      if (err?.response?.data?.already_owned) owned();
      else if (err?.response?.data?.free_with_code) {
        // The code took the total to 0: no Razorpay, enroll straight away.
        try { await enrollFreeCourse(body); owned(receipt(0, basePrice)); } catch (e2) {
          if (coupon && isCodeError(e2)) rejectPromo(e2);
          else toastError(e2, "Could not start the checkout");
        }
      } else if (coupon && isCodeError(err)) rejectPromo(err);
      else toastError(err, "Could not start the checkout");
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    setBusy(true);
    try {
      await sendOtp({ email: form.email.trim(), purpose: "course_email" });
      setResendIn(30);
      setOtp("");
      setStep("code");
    } catch (err) {
      toastError(err, "Could not send the code");
    } finally {
      setBusy(false);
    }
  };

  const onContinue = (e) => {
    e.preventDefault();
    if (busy || !validate()) return;
    if (guest) sendCode();
    else buy(user);
  };

  return (
    <div className="cc-page min-h-screen bg-cream px-4 py-6 text-ink sm:py-9" style={{ "--course-ink": ink, "--course-tint": tint }}>
      <Seo
        title={`Checkout · ${course.title}`}
        description={`Get ${course.title} by ${hostName}.`}
        canonical={`${SITE_URL}${path}`}
        robots="noindex"
      />
      <style>{CHECKOUT_CSS}</style>
      <main className="mx-auto grid max-w-[65rem] items-start gap-4 md:grid-cols-[minmax(14rem,32%)_minmax(0,1fr)]">
        <aside className="min-w-0 overflow-hidden rounded-2xl border border-maroon-200 bg-white">
          <div className="relative aspect-video max-h-40 w-full md:max-h-32 bg-[var(--course-tint)]">
            <img src={course.thumbnail_url || "/service-og-default.jpg"} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <Link to={path} aria-label="Back to the course" className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-neutral-700 shadow-sm hover:bg-white hover:no-underline">
              <ArrowLeft size={15} aria-hidden="true" /> Back
            </Link>
          </div>
          <div className="flex flex-col gap-2 p-4 md:gap-1.5 md:py-3">
            <h2 className="break-words font-heading text-lg font-bold !text-[color:var(--course-ink)]">{course.title}</h2>
            <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
              <ListVideo size={15} aria-hidden="true" />
              {parts > 0 && <span>{parts} {parts === 1 ? "part" : "parts"} · </span>}
              {MODE_LABEL[online ? "online" : "watch"]}
            </p>
            {course.description && (
              <div>
                <p className="line-clamp-2 break-words text-xs leading-snug text-muted">{course.description}</p>
                <Link to={path} className="inline-flex items-center gap-1 text-xs font-semibold text-[color:var(--course-ink)]">
                  Read more <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            )}
            <Link to={`/${username}`} className="flex items-center gap-2 border-t border-maroon-100 pt-2 text-xs text-neutral-700">
              <HostPhoto src={host.profile_image} className="h-6 w-6 rounded-full object-cover" fallback={<UserRound size={17} aria-hidden="true" />} />
              <span className="break-words">By <strong>{hostName}</strong></span>
            </Link>
            <dl className="space-y-1.5 rounded-xl bg-[var(--course-tint)] p-2.5 text-[13px] tabular-nums">
              <div className="flex flex-wrap justify-between gap-1">
                <dt>Course price</dt>
                <dd className="flex items-baseline gap-2">
                  {compare && <s className="text-muted">{rupees(compare)}</s>}
                  <span>{coursePrice <= 0 ? "Free" : rupees(coursePrice)}</span>
                </dd>
              </div>
              {coupon && (
                <div className="flex flex-wrap justify-between gap-1 break-all">
                  <dt>Promo ({coupon.code})</dt>
                  <dd className="font-semibold text-success-fg">−{rupees(coupon.discount)}</dd>
                </div>
              )}
              <div className="flex items-baseline justify-between border-t border-maroon-200 pt-2 text-[color:var(--course-ink)]">
                <dt className="font-bold">Total</dt>
                <dd className="font-bold">{price}</dd>
              </div>
            </dl>
            {!free && (
              <p className="text-xs leading-relaxed text-muted">
                {rupees(discountedPrice)} course + {rupees(feeWithGst)} Platform Fee (incl. GST)
              </p>
            )}
            {basePrice > 0 && !isHost && (
              coupon ? (
                <button type="button" onClick={removePromo} className="self-start text-[13px] font-semibold text-maroon hover:underline">Remove promo code</button>
              ) : (
                <form className="border-t border-maroon-100 pt-2" onSubmit={e => { e.preventDefault(); applyPromo(); }}>
                  <div className="flex items-center gap-2">
                    <input
                      aria-label="Coupon code" placeholder="Coupon code" autoComplete="off"
                      value={promoCode} disabled={promoBusy} aria-invalid={!!promoMsg}
                      aria-describedby={promoMsg ? "coupon-error" : undefined}
                      onChange={e => { setPromoCode(e.target.value); setPromoMsg(""); }}
                      className="h-11 min-w-0 flex-1 rounded-2xl border-2 border-maroon-100 bg-white px-3 text-sm text-ink placeholder:text-neutral-400 focus:border-maroon focus:outline-none"
                    />
                    <button type="submit" disabled={promoBusy || !promoCode.trim()}
                      className="h-11 shrink-0 rounded-full border-2 border-maroon bg-white px-4 text-sm font-semibold text-maroon transition-colors enabled:hover:bg-blush disabled:cursor-not-allowed disabled:opacity-40">
                      {promoBusy ? "…" : "Apply"}
                    </button>
                  </div>
                  {promoMsg && <p id="coupon-error" role="alert" className="mt-1 text-xs text-error-fg">{promoMsg}</p>}
                </form>
              )
            )}
            <p className="text-xs leading-snug text-muted">
              {online
                ? "The Drive folder is shared with your Google email. You can open it from Your courses."
                : "Watch all parts here after enrollment."}
            </p>
          </div>
        </aside>

        <section className={step === "code" && !me ? "min-w-0" : "flex min-w-0 flex-col gap-6 rounded-3xl border border-maroon-200 bg-white p-5 sm:p-6"}>
          {isHost ? (
            <>
              <h1 className="font-heading text-2xl font-bold !text-[color:var(--course-ink)]">This is your course.</h1>
              <p className="text-[15px] leading-relaxed">Buyers check out here. You already have every part.</p>
              <Link to={path} className="mt-btn mt-btn--block">Back to the course</Link>
            </>
          ) : (
            <>
              {step === "details" && (
                <form onSubmit={onContinue} noValidate className="flex flex-col gap-5">
                  <h1 className="font-heading text-2xl font-bold !text-[color:var(--course-ink)]">Your details</h1>
                  <p className="-mt-3 text-sm leading-relaxed text-muted">
                    {guest ? "Verify your email to enroll" : "Confirm your details to enroll"}{free ? " for free." : " and continue to payment."}
                  </p>
                  <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                    <Field label="Name" required value={form.name} onChange={set("name")} autoComplete="name" placeholder="Riya Sharma" error={errors.name} />
                    <Field label="Email" required={guest} type="email" autoComplete="email" value={form.email} onChange={set("email")} placeholder="riya@example.com" hint={guest ? "We’ll email your OTP here" : "Your receipt goes here"} error={errors.email} />
                    <Field label="Mobile number" required affix="+91" type="tel" inputMode="numeric" autoComplete="tel-national" value={form.phone} onChange={set("phone")} placeholder="98765 43210" error={errors.phone} />
                    <div className="mt-field">
                      <label className="mt-label" htmlFor="course-state">State <span aria-hidden="true" className="text-red-500">*</span></label>
                      <BillingStateInput id="course-state" required value={buyerState.name} onChange={(name, code) => {
                        setBuyerState({ name, code });
                        if (code) setErrors(prev => ({ ...prev, state: undefined }));
                      }} />
                      {errors.state && <span role="alert" className="mt-hint text-error-fg">{errors.state}</span>}
                    </div>
                  </div>
                  {online && (
                    <Field label="Google email to share the course folder with" required type="email" value={form.google} onChange={set("google")} placeholder="riya@gmail.com" hint="The Drive folder opens only for this account" error={errors.google} />
                  )}
                  {!free && (
                    <GstInvoiceDetails prefix="course" showGstDetails={showGst} setShowGstDetails={setShowGst}
                      accent={accent} ink={ink} gstin={form.gstin} error={errors.gstin}
                      setGstin={gstin => {
                        setForm(prev => ({ ...prev, gstin: gstin.trim() }));
                        setErrors(prev => ({ ...prev, gstin: undefined }));
                      }}
                      buyerAddress={buyerAddress} setBuyerAddress={setBuyerAddress} />
                  )}
                  <button type="submit" disabled={busy} className="mt-btn mt-btn--block">
                    {busy ? "One moment…" : guest ? "Send OTP" : payLabel}
                  </button>
                </form>
              )}

              {step === "code" && (me ? (
                <div className="flex flex-col gap-5">
                  <h1 className="font-heading text-2xl font-bold">Email verified</h1>
                  <p className="break-words text-sm">Signed in as {me.email || form.email}</p>
                  <button type="button" disabled={busy} onClick={() => buy(me)} className="mt-btn mt-btn--block">
                    {busy ? "Opening…" : payLabel}
                  </button>
                </div>
              ) : (
                <OtpVerification emailPrompt="Enter the 6-digit OTP we sent to" tc={ink} email={form.email.trim()} otp={otp} setOtp={setOtp}
                  verifying={verifying} otpSending={busy} resendIn={resendIn}
                  onBack={() => { if (!verifying && !busy) { setOtp(""); setStep("details"); } }}
                  onVerify={verifyEmail} onResend={sendCode} verifyLabel="Verify email OTP" />
              ))}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
