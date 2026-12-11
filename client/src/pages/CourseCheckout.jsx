/**
 * CourseCheckout — /:username/courses/:slug/checkout (noindex).
 * Left: order summary + promo code. Right: details form (service-checkout styling, no boxes).
 * A guest proves their WhatsApp number with the /login code (sendOtp purpose 'login'
 * → loginWithOtp, the MembershipJoinSheet pattern), which signs them in so the course
 * lands in Your courses. A signed-in buyer skips the code. Free → enroll-free, paid →
 * Razorpay → verify. Already owned (on load, or the order says so) → "It's yours."
 */
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Tag } from "lucide-react";
import toast from "react-hot-toast";
import RenamedHostRedirect from "../components/common/RenamedHostRedirect";
import Seo from "../components/common/Seo";
import {
  getCoursePublic, getCourseContent, sendOtp, createCourseOrder, verifyCoursePayment, enrollFreeCourse,
  validateCourseCoupon,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useMinimalFooter } from "../context/ChromeContext";
import loadRazorpay from "../utils/loadRazorpay";
import { toastError } from "../utils/toastError";
import { isValidHex, DEFAULT_THEME_COLOR } from "../utils/themeUtils";
import { SITE_URL, coursePath } from "../utils/seo";

// Server wording for a refused code ("This code has been fully used", "Promo codes aren't available", coupon reasons).
const isCodeError = (err) => err?.response?.status === 400 && /code|promo|coupon/i.test(err.response.data?.message || "");
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const digits = (v) => String(v || "").replace(/\D/g, "");
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
const MODE_LABEL = { watch: "Watch on Meeticulous", online: "Online access" };

// Same borderless, bottom-line fields as the service checkout (ServiceBooking .bk-page .fb-input).
const CHECKOUT_CSS = `
  .cc-page .mt-input { border: 0; border-bottom: 1.5px solid var(--color-line); border-radius: 0; background: transparent; box-shadow: none; min-height: 44px; }
  .cc-page .mt-input:focus-within { border-bottom-color: var(--border-brand); box-shadow: none; }
  .cc-page .mt-input input { background: transparent; }
`;

function Field({ label, hint, error, affix, ...input }) {
  return (
    <label className={`mt-field${error ? " mt-field--error" : ""}`}>
      <span className="mt-label">{label}</span>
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
  const { user, loginWithOtp, setMode } = useAuth();
  useMinimalFooter(true);

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState("details"); // details | code | done
  const [paid, setPaid] = useState(false);
  const [me, setMe] = useState(user || null);
  const [form, setForm] = useState({ name: user?.name || "", phone: "", email: user?.email || "", google: "" });
  const [errors, setErrors] = useState({});
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoMsg, setPromoMsg] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [coupon, setCoupon] = useState(null); // { code, discount, total } once the server accepts it
  const verifying = useRef(false);

  const promoReq = useRef(0); // bumped on remove / course change so a late validate reply is ignored

  // Per course only (not per user): a guest who signs in mid-checkout keeps their code.
  useEffect(() => {
    promoReq.current += 1;
    setCoupon(null); setPromoOpen(false); setPromoCode(""); setPromoMsg(""); setPromoBusy(false);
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
            const { data: c } = await getCourseContent(data.id);
            if (live) { setForm((f) => ({ ...f, google: c?.google_email || f.google })); setStep("done"); }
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

  // Verify the moment all six digits land (MembershipJoinSheet). A wrong code clears the box.
  useEffect(() => {
    if (step !== "code" || otp.length !== 6 || verifying.current) return;
    verifying.current = true;
    setBusy(true);
    loginWithOtp(form.phone, otp)
      .then((data) => {
        setMode?.("traveling");
        setMe(data);
      })
      .catch((err) => {
        toastError(err, "That code did not work");
        setOtp("");
      })
      .finally(() => {
        verifying.current = false;
        setBusy(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step]);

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
  const free = total <= 0;
  const price = free ? "Free" : rupees(total);
  const payLabel = free ? "Get it free" : `Pay ${rupees(total)}`;
  const isHost = !!user?.id && user.id === course.host_id;
  const guest = !user;
  const accent = isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Enter your name";
    if (guest && digits(form.phone).length < 10) e.phone = "Enter your WhatsApp number";
    if (form.email.trim() && !isEmail(form.email)) e.email = "Check this email";
    if (online && !isEmail(form.google)) e.google = "Enter the Google email to share the folder with";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const owned = () => { setStep("done"); };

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
  const removePromo = () => { promoReq.current += 1; setCoupon(null); setPromoOpen(false); setPromoCode(""); setPromoMsg(""); setPromoBusy(false); };
  // The server refused the code at order time: drop the discount so the price shown is one it will honour.
  const rejectPromo = (err) => {
    const msg = err?.response?.data?.message || "This code can't be used";
    setCoupon(null); setPromoOpen(true); setPromoMsg(msg);
    toast.error(msg);
  };

  const buy = async (who) => {
    const body = {
      course_id: course.id,
      google_email: online ? form.google.trim() : undefined,
      buyer_name: form.name.trim() || who?.name,
      buyer_email: form.email.trim() || who?.email || undefined,
      coupon_code: coupon?.code,
    };
    setBusy(true);
    try {
      if (free) {
        await enrollFreeCourse(body);
        owned();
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
            });
            setPaid(true);
            owned();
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
        try { await enrollFreeCourse(body); owned(); } catch (e2) {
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
      await sendOtp({ phone: form.phone, purpose: "login" });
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

  const google = form.google.trim() || "your Google email";

  return (
    <div className="cc-page min-h-screen bg-cream text-ink">
      <Seo
        title={`Checkout · ${course.title}`}
        description={`Get ${course.title} by ${hostName}.`}
        canonical={`${SITE_URL}${path}`}
        robots="noindex"
      />
      <style>{CHECKOUT_CSS}</style>
      <main className="mx-auto grid max-w-4xl items-start gap-8 px-5 py-8 sm:py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-12">
        <aside className="flex flex-col gap-5">
          <Link to={path} className="inline-flex items-center gap-1 text-[13px] font-semibold text-maroon hover:underline">
            <ArrowLeft size={16} aria-hidden="true" /> Back to the course
          </Link>
          <div className="flex items-center gap-4">
            {course.thumbnail_url ? (
              <img src={course.thumbnail_url} alt="" width={72} height={72} className="h-[72px] w-[72px] flex-none rounded-lg object-cover" />
            ) : (
              <span aria-hidden="true" className="h-[72px] w-[72px] flex-none rounded-lg bg-maroon" />
            )}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted">Course · {MODE_LABEL[online ? "online" : "watch"]}</p>
              <p className="break-words text-lg font-bold text-ink">{course.title}</p>
              <p className="text-[13px] text-muted">By {hostName}</p>
            </div>
          </div>
          <dl className="border-t border-neutral-200 text-sm">
            <div className="flex justify-between gap-3 border-b border-neutral-200 py-2.5">
              <dt>Course price</dt>
              <dd className="flex items-baseline gap-2">
                {compare && <s className="text-muted">{rupees(compare)}</s>}
                <span>{basePrice <= 0 ? "Free" : rupees(basePrice)}</span>
              </dd>
            </div>
            {coupon && (
              <div className="flex justify-between gap-3 border-b border-neutral-200 py-2.5">
                <dt>Promo ({coupon.code})</dt>
                <dd className="font-semibold text-success-fg">−{rupees(coupon.discount)}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-4">
              <dt className="font-bold">Total</dt>
              <dd className="font-display text-2xl font-extrabold">{price}</dd>
            </div>
            <p className="mt-1 text-xs text-muted">Inclusive of all taxes</p>
          </dl>
          {basePrice > 0 && !isHost && step !== "done" && (
            coupon ? (
              <button type="button" onClick={removePromo} className="self-start text-[13px] font-semibold text-maroon hover:underline">Remove promo code</button>
            ) : !promoOpen ? (
              <button type="button" onClick={() => setPromoOpen(true)} className="inline-flex items-center gap-1.5 self-start text-[13px] font-semibold text-maroon hover:underline">
                <Tag size={14} aria-hidden="true" /> Have a promo code?
              </button>
            ) : (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <Field
                      label="Promo code" value={promoCode} autoComplete="off" className="uppercase"
                      onChange={(e) => { setPromoCode(e.target.value); setPromoMsg(""); }}
                      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyPromo(); } }}
                      error={promoMsg}
                    />
                  </div>
                  <button type="button" onClick={applyPromo} disabled={promoBusy || !promoCode.trim()} className="mt-btn mt-btn--secondary mb-1">
                    {promoBusy ? "…" : "Apply"}
                  </button>
                </div>
              </div>
            )
          )}
          <p className="text-[12.5px] leading-relaxed text-muted">
            {online
              ? "The Drive folder is shared with your Google email. You can open it from Your courses."
              : "Every part unlocks on the course page the moment you enroll. No new app, no extra login."}
          </p>
        </aside>

        <section className="flex flex-col gap-6 md:border-l md:border-neutral-200 md:pl-12">
          {isHost ? (
            <>
              <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-maroon">This is your course.</h1>
              <p className="text-[15px] leading-relaxed">Buyers check out here. You already have every part.</p>
              <Link to={path} className="mt-btn mt-btn--block">Back to the course</Link>
            </>
          ) : (
            <>
              {step === "details" && (
                <form onSubmit={onContinue} noValidate className="flex flex-col gap-5">
                  <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-maroon">Your details</h1>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Name" value={form.name} onChange={set("name")} autoComplete="name" placeholder="Riya Sharma" error={errors.name} />
                    {guest ? (
                      <Field label="WhatsApp number" affix="+91" type="tel" inputMode="tel" autoComplete="tel-national" value={form.phone} onChange={set("phone")} placeholder="98xxx xxxxx" error={errors.phone} />
                    ) : (
                      <p className="self-end text-sm text-ink">Signed in as {user.name || user.phone || user.email}</p>
                    )}
                    <Field label="Email" type="email" autoComplete="email" value={form.email} onChange={set("email")} placeholder="riya@example.com" hint="Your receipt goes here" error={errors.email} />
                  </div>
                  {online && (
                    <Field label="Google email to share the course folder with" type="email" value={form.google} onChange={set("google")} placeholder="riya@gmail.com" hint="The Drive folder opens only for this account" error={errors.google} />
                  )}
                  <button type="submit" disabled={busy} className="mt-btn mt-btn--block">
                    {busy ? "One moment…" : guest ? "Continue" : payLabel}
                  </button>
                </form>
              )}

              {step === "code" && (
                <div className="flex flex-col gap-5">
                  <h1 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-maroon">Check it's you</h1>
                  <p className="text-[15px] leading-relaxed">We'll send a 6-digit code to your WhatsApp. It signs you in, so this course lands in Your courses.</p>
                  {me ? (
                    <>
                      <p className="text-sm">Signed in as {me.name || me.phone || form.phone}</p>
                      <button type="button" disabled={busy} onClick={() => buy(me)} className="mt-btn mt-btn--block">
                        {busy ? "Opening…" : payLabel}
                      </button>
                    </>
                  ) : (
                    <>
                      <Field
                        label="6-digit code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                        value={otp} onChange={(e) => setOtp(digits(e.target.value).slice(0, 6))}
                        className="text-lg font-semibold tracking-[0.4em]" autoFocus
                        hint={busy ? "Checking…" : `Sent to +91 ${form.phone}`}
                      />
                      <div className="flex justify-between text-[13px] font-semibold">
                        <button type="button" className="text-maroon hover:underline" onClick={() => setStep("details")}>Change number</button>
                        <button type="button" className="text-maroon hover:underline" disabled={busy} onClick={sendCode}>Resend code</button>
                      </div>
                    </>
                  )}
                </div>
              )}

              {step === "done" && (
                <div className="flex flex-col gap-5">
                  {paid && <p className="text-[13px] font-semibold text-success-fg">Paid {rupees(total)} · Razorpay</p>}
                  <h1 className="font-display text-5xl font-extrabold leading-[1.05] tracking-[-0.03em] text-maroon">
                    It's yours. <span className="font-serif text-5xl font-normal italic tracking-normal text-rose">See you inside.</span>
                  </h1>
                  <p className="text-[15px] leading-relaxed">
                    {online
                      ? `${hostName} shares the folder with ${google}. Open it any time from Your courses.`
                      : "Every part is unlocked on the course page."}
                  </p>
                  <Link to={path} className="mt-btn mt-btn--block">Start the course</Link>
                  <Link to="/user/courses" className="text-[13px] font-semibold text-maroon hover:underline">Open your library</Link>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
