/**
 * CourseCheckout — /:username/courses/:slug/checkout (noindex), on the shared checkout
 * frame (components/checkout/CheckoutFrame.jsx, founder 2026-12-17).
 *
 *   Guest:      1 your details → 2 the 6-digit email code → Razorpay opens by itself
 *   Signed in:  your details → pay (no code)
 *   Free:       the same, ending in enroll-free instead of Razorpay
 *
 * Guest email verification signs the buyer in so the course lands in My courses.
 * Every success runs the mascot crew (CheckoutCrew) and lands on /enrolled with the
 * receipt in router state; already owned → /enrolled with none.
 * Money: the server prices everything (createCourseOrder / verifyCoursePayment /
 * enrollFreeCourse); the client only shows its numbers.
 */
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ListVideo, Lock } from "lucide-react";
import toast from "react-hot-toast";
import RenamedHostRedirect from "../components/common/RenamedHostRedirect";
import Seo from "../components/common/Seo";
import OtpSlots from "../components/common/OtpSlots";
import { useOtpCooldown } from "../components/ui/OtpVerification";
import BillingStateInput from "../components/ui/BillingStateInput";
import CheckoutFrame, { CheckoutButton, useCheckoutWide } from "../components/checkout/CheckoutFrame";
import CheckoutCrew from "../components/checkout/CheckoutCrew";
import SwipeToPay from "../components/checkout/SwipeToPay";
import {
  getCoursePublic, getCourseContent, sendOtp, createCourseOrder, verifyCoursePayment, enrollFreeCourse,
  validateCourseCoupon, updateMe,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import loadRazorpay from "../utils/loadRazorpay";
import { toastError } from "../utils/toastError";
import { isValidHex, DEFAULT_THEME_COLOR, applyProfileTheme } from "../utils/themeUtils";
import { SITE_URL, coursePath } from "../utils/seo";

// Server wording for a refused code ("This code has been fully used", "Promo codes aren't available", coupon reasons).
const isCodeError = (err) => err?.response?.status === 400 && /code|promo|coupon/i.test(err.response.data?.message || "");
const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const digits = (v) => String(v || "").replace(/\D/g, "");
// Phone-only accounts carry a placeholder address that receives nothing: never show or send it.
const realEmail = (v) => (/@users\.meeticulous\.app$/i.test(String(v || "")) ? "" : String(v || ""));
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const MODE_LABEL = { watch: "Watch on Meeticulous", online: "Google Drive folder" };

// Indian mobile: digits only, a pasted +91 / 0 prefix dropped, capped at 10.
const cleanPhone = (v) => {
  let d = digits(String(v));
  if (d.length > 10 && d.startsWith("91")) d = d.slice(2);
  if (d.length > 10 && d.startsWith("0")) d = d.slice(1);
  return d.slice(0, 10);
};

// One form field: label, an underline that takes the host's colour on focus (never a box), then the hint or the error.
const Field = ({ id, label, error, hint, ok = false, wideRow = false, children }) => (
  <div className={`ck-field${wideRow ? " ck-wide" : ""}${error ? " ck-field--bad" : ok ? " ck-field--ok" : ""}`}>
    <label htmlFor={id}>{label}</label>
    <div className="ck-line">{children}</div>
    {(error || hint) && <p id={`${id}-hint`} className="ck-hint" role={error ? "alert" : undefined}>{error || hint}</p>}
  </div>
);

// The confirming screen: one slot per mascot (BRAND_RULES roles).
const crewJobs = ({ paid, online, parts }) => [
  ...(paid ? [{ agent: "rupy", doing: "Rupy is checking your payment", done: "Payment received" }] : []),
  { agent: "pal", doing: "Pal is adding it to My courses", done: "Added to My courses" },
  { agent: "ankur", doing: "Ankur is sending the course link to your WhatsApp and email", done: "Sent on WhatsApp and email" },
  online
    ? { agent: "tara", doing: "Tara is asking for your Drive folder", done: "Folder request sent" }
    : { agent: "tara", doing: "Tara is unlocking every part", done: parts > 0 ? `${parts} ${parts === 1 ? "part" : "parts"} unlocked` : "Every part unlocked" },
];

export default function CourseCheckout() {
  const { username, slug } = useParams();
  const { user, loginWithCourseEmail, loginWithOtp, setMode } = useAuth();
  const navigate = useNavigate();
  const wide = useCheckoutWide();

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState("details"); // details | code | payment
  const [payState, setPayState] = useState(null); // opening | null (closed / failed)
  const [form, setForm] = useState({ name: user?.name || "", phone: cleanPhone(user?.phone || ""), email: realEmail(user?.email), google: "", gstin: "", address: "" });
  const [showGst, setShowGst] = useState(false);
  const [buyerState, setBuyerState] = useState({ name: "", code: "" });
  const [errors, setErrors] = useState({});
  const [otp, setOtp] = useState("");
  const [via, setVia] = useState("whatsapp"); // where the code went: whatsapp | email
  const [busy, setBusy] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoCode, setPromoCode] = useState("");
  const [promoMsg, setPromoMsg] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [coupon, setCoupon] = useState(null); // { code, discount, total } once the server accepts it
  const [resendIn, setResendIn] = useOtpCooldown();
  const [verifying, setVerifying] = useState(false);
  const [finalize, setFinalize] = useState(null); // { task, receipt } while the crew runs
  const [payError, setPayError] = useState(false);

  const promoReq = useRef(0); // bumped on remove / course change so a late validate reply is ignored
  const autoTried = useRef(""); // last code auto-submitted: a failed code doesn't re-fire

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
        if (user?.id && user.id !== data.host_id && step === "details") {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, slug, user?.id]);

  // The host's colour for the whole flow (--profile-accent*).
  const themeColor = course?.profiles?.theme_color;
  useEffect(() => {
    if (course) applyProfileTheme(document.documentElement, isValidHex(themeColor) ? themeColor : DEFAULT_THEME_COLOR);
  }, [course, themeColor]);

  // The code checks itself the moment all six digits land.
  useEffect(() => {
    if (step === "code" && otp.length === 6 && autoTried.current !== otp) {
      autoTried.current = otp;
      verifyCode();
    }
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
  const coursePrice = Number(course.price ?? basePrice);
  const compare = Number(course.compare_price) > coursePrice ? Number(course.compare_price) : null;
  const total = coupon ? Number(coupon.total) : basePrice;
  const fee = Number(course.platform_fee || 0);
  const feeGst = Number(course.platform_fee_gst || 0);
  const free = total <= 0;
  const price = free ? "Free" : rupees(total);
  const isHost = !!user?.id && user.id === course.host_id;
  const guest = !user;
  const parts = course.lesson_count ?? course.course_lessons?.length;
  const facts = [parts > 0 && `${parts} ${parts === 1 ? "part" : "parts"}`, MODE_LABEL[online ? "online" : "watch"]].filter(Boolean).join(" · ");
  const set = (k) => (e) => {
    const v = k === "phone" ? cleanPhone(e.target.value) : k === "gstin" ? e.target.value.toUpperCase().trim() : e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((er) => (er[k] ? { ...er, [k]: undefined } : er)); // a fixed field drops its error
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Enter your name";
    if (!/^[6-9]\d{9}$/.test(form.phone)) e.phone = form.phone ? "Enter a 10-digit mobile number" : "Enter your mobile number";
    if (!free && !buyerState.code) e.state = "Choose your state";
    if ((guest || form.email.trim()) && !isEmail(form.email)) e.email = form.email ? "Check this email" : "Enter your email";
    if (!free && form.gstin && !GSTIN_RE.test(form.gstin)) e.gstin = "Enter a valid 15-character GSTIN";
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
  const removePromo = () => { promoReq.current += 1; setCoupon(null); setPromoCode(""); setPromoMsg(""); setPromoBusy(false); setPromoOpen(false); };
  // The server refused the code at order time: drop the discount so the price shown is one it will honour.
  const rejectPromo = (err) => {
    const msg = err?.response?.data?.message || "This code can't be used";
    setCoupon(null); setPromoMsg(msg); setPromoOpen(true);
    toast.error(msg);
  };

  const body = (who) => ({
    course_id: course.id,
    google_email: online ? form.google.trim() : undefined,
    buyer_phone: form.phone,
    buyer_state: buyerState.name || undefined,
    ...(!free && form.gstin && { buyer_gstin: form.gstin }),
    buyer_name: form.name.trim() || who?.name,
    buyer_email: form.email.trim() || realEmail(who?.email) || undefined,
    coupon_code: coupon?.code,
  });
  const receipt = (b, amount, discount) => ({
    amount_paid: amount, discount, code: coupon?.code || null,
    paid_at: new Date().toISOString(), receipt_email: b.buyer_email || null,
    receipt_phone: form.phone ? `+91 ${form.phone.slice(0, 5)} ${form.phone.slice(5)}` : null,
  });
  const enrollFree = (b, discount) => setFinalize({
    paid: false, receipt: receipt(b, 0, discount),
    task: enrollFreeCourse(b).then(() => ({ ok: true }), (err) => ({ ok: false, err })),
  });

  const buy = async (who) => {
    const b = body(who);
    setBusy(true);
    try {
      if (free) { enrollFree(b, coupon?.discount || 0); return; }
      setStep("payment"); setPayState("opening");
      if (!(await loadRazorpay())) {
        setPayState(null);
        toast.error("Payment gateway failed to load");
        return;
      }
      const { data: order } = await createCourseOrder(b);
      const rzp = new window.Razorpay({
        key: order.key, amount: order.amount, currency: order.currency,
        name: "Meeticulous", description: course.title, order_id: order.razorpay_order_id,
        handler: (resp) => setFinalize({
          paid: true,
          // Server numbers (the order), not the client's: amount is in paise.
          receipt: receipt(b, Number(order.total ?? order.amount / 100), Number(order.discount ?? coupon?.discount ?? 0)),
          task: verifyCoursePayment({
            course_id: course.id,
            razorpay_payment_id: resp.razorpay_payment_id,
            razorpay_order_id: resp.razorpay_order_id,
            razorpay_signature: resp.razorpay_signature,
            ...(form.address.trim() && { buyer_address: form.address.trim().slice(0, 255) }),
          }).then(() => ({ ok: true }), (err) => ({ ok: false, err })),
        }),
        prefill: { name: b.buyer_name, email: b.buyer_email, contact: form.phone || who?.phone },
        theme: { color: isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR },
        modal: { ondismiss: () => setPayState(null) },
      });
      rzp.on("payment.failed", (r) => { setPayState(null); toast.error(r?.error?.description || "Payment failed."); });
      rzp.open();
    } catch (err) {
      setPayState(null);
      if (err?.response?.data?.already_owned) owned();
      else if (err?.response?.data?.free_with_code) enrollFree(b, basePrice); // the code took the total to 0: no Razorpay
      else {
        setStep("details");
        if (coupon && isCodeError(err)) rejectPromo(err);
        else toastError(err, "Could not start the checkout");
      }
    } finally {
      setBusy(false);
    }
  };

  // The crew has finished and the server has answered.
  const finished = ({ ok, err }) => {
    const f = finalize;
    if (ok) { owned(f.receipt); return; }
    setFinalize(null);
    if (!f.paid) {
      if (err?.response?.data?.already_owned) owned();
      else if (coupon && isCodeError(err)) { setStep("details"); rejectPromo(err); }
      else toastError(err, "Could not enrol you");
      return;
    }
    setPayError(true); // paid but the check failed: never ask to pay again
  };

  async function verifyCode() {
    if (otp.length !== 6 || verifying || busy) return;
    setVerifying(true);
    try {
      // WhatsApp: the code signs in the account of this mobile number (the /login door).
      // Email (when WhatsApp can't deliver): the course-email sign-in, as before.
      let data = via === "whatsapp"
        ? await loginWithOtp(`+91${form.phone}`, otp)
        : await loginWithCourseEmail(form.email.trim(), otp, form.name.trim());
      if (via === "whatsapp" && !data?.name && form.name.trim()) {
        try { await updateMe({ name: form.name.trim() }); data = { ...data, name: form.name.trim() }; } catch { /* keep going */ }
      }
      setMode?.("traveling");
      await buy(data);
    } catch (err) {
      toastError(err, "That code did not work");
    } finally {
      setVerifying(false);
    }
  }

  const sendCode = async () => {
    setBusy(true);
    try {
      // WhatsApp first, like service booking. The server says whether WhatsApp can deliver;
      // when it can't (no live provider), the code goes to the email instead.
      const { data } = await sendOtp({ phone: `+91${form.phone}`, purpose: "login" });
      if (data?.channels?.whatsapp) setVia("whatsapp");
      else {
        await sendOtp({ email: form.email.trim(), purpose: "course_email" });
        setVia("email");
      }
      setResendIn(30);
      setOtp(""); autoTried.current = "";
      setStep("code");
    } catch (err) {
      toastError(err, "Could not send the code");
    } finally {
      setBusy(false);
    }
  };

  const onContinue = () => {
    if (busy || !validate()) return;
    if (guest) sendCode();
    else buy(user);
  };

  // ── The summary: what is being bought and every charge on its own line ──
  const summary = (
    <>
      <div className="ck-what">
        <div className="ck-what__head">
          {wide && (
            <div className="ck-thumb">
              {course.thumbnail_url ? <img src={course.thumbnail_url} alt="" /> : <ListVideo size={26} strokeWidth={2} className="text-[color:var(--ck-ink)]" aria-hidden="true" />}
            </div>
          )}
          <div>
            {wide ? <h1>{course.title}</h1> : <p>{course.title}</p>}
            <p>{facts}</p>
          </div>
        </div>
        {course.description && <p className="ck-desc">{course.description}</p>}
        {step === "details" && <Link to={path} className="ck-link ck-link--plain">Read more</Link>}
      </div>
      <div className="ck-lines">
        {coursePrice > 0 && (
          <>
            <div>
              <span>Course</span>
              <span>{compare && <s className="mr-2 text-[color:var(--fg-3)]">{rupees(compare)}</s>}{rupees(coursePrice)}</span>
            </div>
            {fee > 0 && <div><span>Platform Fee</span><span>{rupees(fee)}</span></div>}
            {feeGst > 0 && <div><span>GST on Platform Fee ({Math.round(Number(course.gst_rate || 0.18) * 100)}%)</span><span>{rupees(feeGst)}</span></div>}
            {coupon && (
              <div className="ck-good"><span>Discount ({coupon.code})</span><span>−{rupees(coupon.discount)}</span></div>
            )}
          </>
        )}
        {coursePrice > 0 && !isHost && !finalize && step !== "payment" && (
          coupon ? (
            <button type="button" className="ck-link ck-link--plain" onClick={removePromo}>Remove promo code</button>
          ) : promoOpen ? (
            <form className={`ck-field${promoMsg ? " ck-field--bad" : ""}`} onSubmit={(e) => { e.preventDefault(); applyPromo(); }}>
              <div className="ck-coupon">
                <div className="ck-line">
                  <input value={promoCode} disabled={promoBusy} aria-label="Promo code" placeholder="Promo code" autoComplete="off" autoFocus
                    aria-invalid={!!promoMsg} aria-describedby={promoMsg ? "promo-error" : undefined}
                    onChange={(e) => { setPromoCode(e.target.value); setPromoMsg(""); }} />
                </div>
                <button type="submit" className="ck-link" disabled={promoBusy || !promoCode.trim()}>{promoBusy ? "Checking…" : "Apply"}</button>
              </div>
              {promoMsg && <p id="promo-error" role="alert" className="ck-hint">{promoMsg}</p>}
            </form>
          ) : (
            <button type="button" className="ck-link ck-link--plain" onClick={() => setPromoOpen(true)}>Add a promo code</button>
          )
        )}
      </div>
      <div className="ck-sumtotal">
        <span>Total{!free && <small>Inclusive of all taxes</small>}</span>
        <b>{price}</b>
      </div>
    </>
  );

  // ── What each step shows, and its one main button ──
  const FLOW = ["details", ...(guest ? ["code"] : [])];
  const stepNo = step === "payment" ? FLOW.length : FLOW.indexOf(step) + 1;
  const count = FLOW.length > 1 && stepNo > 0 && <p className="ck-count">Step {stepNo} of {FLOW.length}</p>;
  const secure = !free && <p className="ck-next"><Lock size={13} strokeWidth={2.2} aria-hidden="true" /> Secure payment via <b>Razorpay</b></p>;
  const swipe = (label, onConfirm, isBusy) => (!wide ? <SwipeToPay label={label} onConfirm={onConfirm} busy={isBusy} /> : null);
  const after = online ? "The host shares the Drive folder with your Google email." : `Watch all ${parts > 0 ? `${parts} parts` : "of it"} here, right after.`;
  let screen, action = null, note = null, dockAction, dockInfo = null;

  if (isHost) {
    screen = (
      <div className="ck-mid">
        <h2>This is your course</h2>
        <p className="ck-sub">Buyers check out here. You already have every part.</p>
      </div>
    );
    action = <Link to={path} className="ck-go">Back to the course</Link>;
  } else if (finalize) {
    screen = <CheckoutCrew title="Getting your course ready" jobs={crewJobs({ paid: finalize.paid, online, parts })} task={finalize.task} onDone={finished} doneText="All done. Opening your course…" />;
  } else if (payError) {
    screen = (
      <div className="ck-mid" role="alert">
        <h2>We couldn&rsquo;t confirm your payment</h2>
        <p className="ck-sub">If money left your account, please <b>don&rsquo;t pay again</b>. Contact us and we&rsquo;ll sort it out right away. Your course will show in My courses once it&rsquo;s confirmed.</p>
      </div>
    );
    action = <a className="ck-go" href="mailto:team@meeticulous.com">Contact support</a>;
  } else if (step === "details") {
    screen = (
      <>
        {count}
        <h2>Your details</h2>
        <p className="ck-sub">{guest ? "We’ll send a code to your WhatsApp to sign you in, so the course stays in My courses." : `Signed in as ${realEmail(user.email) || user.phone || user.name}.`}</p>
        <form className="ck-form" noValidate onSubmit={(e) => { e.preventDefault(); onContinue(); }}>
          <Field id="cc-name" label="Your name" error={errors.name} ok={!!form.name.trim()} wideRow>
            <input id="cc-name" autoComplete="name" placeholder="e.g. Riya Sharma" value={form.name} onChange={set("name")} />
          </Field>
          <Field id="cc-email" label="Email" error={errors.email} hint={errors.email ? null : "Receipt and invoice"} ok={isEmail(form.email)}>
            <input id="cc-email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={set("email")} />
          </Field>
          <Field id="cc-phone" label="WhatsApp number" error={errors.phone} hint={errors.phone ? null : "Your code and course link"} ok={/^[6-9]\d{9}$/.test(form.phone)}>
            <span className="text-[15px] text-[color:var(--fg-2)]">+91</span>
            <input id="cc-phone" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" value={form.phone} onChange={set("phone")} />
          </Field>
          {online && (
            <Field id="cc-google" label="Google email for the course folder" error={errors.google} hint="The Drive folder opens only for this account." ok={isEmail(form.google)} wideRow>
              <input id="cc-google" type="email" inputMode="email" autoComplete="off" placeholder="you@gmail.com" value={form.google} onChange={set("google")} />
            </Field>
          )}
          {/* State = place of supply for the GST invoice. Only a paid course has one. */}
          {!free && (
            <Field id="cc-state" label="State" error={errors.state} hint="Needed for your GST invoice." ok={!!buyerState.code} wideRow>
              <BillingStateInput id="cc-state" value={buyerState.name} required invalid={!!errors.state} describedBy="cc-state-hint"
                onChange={(name, code) => { setBuyerState({ name, code }); if (code) setErrors((er) => ({ ...er, state: undefined })); }} />
            </Field>
          )}
          {!free && (showGst ? (
            <>
              <Field id="cc-gstin" label="GSTIN (optional)" error={errors.gstin}>
                <input id="cc-gstin" autoComplete="off" autoCapitalize="characters" value={form.gstin} onChange={set("gstin")} />
              </Field>
              <Field id="cc-address" label="Billing address (optional)">
                <input id="cc-address" autoComplete="street-address" maxLength={255} value={form.address} onChange={set("address")} />
              </Field>
            </>
          ) : (
            <button type="button" className="ck-link ck-link--plain ck-wide justify-self-start" onClick={() => setShowGst(true)}>+ Add GSTIN for your invoice</button>
          ))}
          {/* Enter in any field submits; the visible button lives in the frame. */}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      </>
    );
    action = (
      <CheckoutButton busy={busy} onClick={onContinue}>
        {busy ? "Please wait…" : guest ? "Send my code" : free ? "Get it free" : `Pay ${price}`}
      </CheckoutButton>
    );
    if (!guest && !free) dockAction = swipe(`Pay ${price}`, onContinue, busy);
    note = guest ? <p className="ck-next">Next: a <b>6-digit code</b> on WhatsApp{free ? "" : ", then payment"}</p> : free ? <p className="ck-next">{after}</p> : secure;
  } else if (step === "code") {
    screen = (
      <div className="ck-mid">
        {count}
        <h2>Enter the code</h2>
        <p className="ck-sub">{via === "whatsapp"
          ? <>Sent on WhatsApp to <b>+91 {form.phone.slice(0, 5)} {form.phone.slice(5)}</b></>
          : <>Sent to <b>{form.email.trim()}</b>. Not there in a minute? Check your spam folder.</>}</p>
        <OtpSlots className="ck-otp" value={otp} autoFocus aria-label="6-digit code" disabled={verifying}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} />
        <p className="ck-sub">Paste the whole code or type it in. It checks itself.</p>
        <button type="button" className="ck-link" disabled={resendIn > 0 || busy || verifying} onClick={sendCode}>
          {resendIn > 0 ? `Send it again in 0:${String(resendIn).padStart(2, "0")}` : "Send it again"}
        </button>
        <button type="button" className="ck-link" disabled={verifying} onClick={() => { setOtp(""); setStep("details"); }}>{via === "whatsapp" ? "Change number" : "Change email"}</button>
      </div>
    );
    action = (
      <CheckoutButton busy={verifying} disabled={otp.length !== 6 || busy} onClick={verifyCode}>
        {verifying ? "Checking…" : free ? "Verify and get it free" : `Verify and pay ${price}`}
      </CheckoutButton>
    );
    note = secure || <p className="ck-next">{after}</p>;
  } else if (step === "payment") {
    // No separate review screen: Razorpay opens by itself over this one. This is what
    // the buyer sees when that window is closed, fails, or can't open.
    const opening = payState === "opening";
    screen = (
      <div className="ck-mid" aria-live="polite">
        {/* Rupy looks after money (BRAND_RULES mascots). */}
        <img className="ck-mascot" src="/about/mascot-rupy.png" alt="" width="96" height="96" />
        {count}
        <h2>{opening ? "Opening payment" : "Payment not finished"}</h2>
        <p className="ck-sub">{opening ? "Razorpay will open in a moment." : "You’re not enrolled until you pay. Your details are saved, so you can pay now."}</p>
      </div>
    );
    action = <CheckoutButton busy={busy || opening} onClick={() => buy(user)}>{opening ? "Opening payment…" : `Pay ${price}`}</CheckoutButton>;
    dockAction = swipe(`Pay ${price}`, () => buy(user), busy || opening);
    note = secure;
  }

  if (!wide && step === "details" && !finalize && !payError && !isHost) {
    dockInfo = <><b>{course.title}</b><span>{price}</span></>;
  }

  const back = finalize ? null
    : step === "code" ? { onClick: () => { if (!verifying) { setOtp(""); setStep("details"); } } }
    : step === "payment" && !payError ? { onClick: () => setStep("details") }
    : { to: path };
  const progress = finalize || payError ? 1 : (FLOW.indexOf(step === "payment" ? FLOW[FLOW.length - 1] : step) + 1) / (FLOW.length + 1);

  return (
    <>
      <Seo title={`Checkout · ${course.title}`} description={`Get ${course.title} by ${hostName}.`} canonical={`${SITE_URL}${path}`} robots="noindex" />
      <CheckoutFrame byline="Courses by" host={{ ...host, name: hostName }} back={back}
        progress={progress} total={price} sheetTitle="Your course"
        stepKey={finalize ? "finalizing" : payError ? "pay-error" : step}
        summary={summary} action={action} dockAction={dockAction} note={note} dockInfo={dockInfo}>
        {screen}
      </CheckoutFrame>
    </>
  );
}
