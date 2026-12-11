/**
 * CourseCheckout — /:username/courses/:slug/checkout (noindex).
 * Left: order summary (no platform fee on courses). Right: Details → Code → Paid.
 * A guest proves their WhatsApp number with the /login code (sendOtp purpose 'login'
 * → loginWithOtp, the MembershipJoinSheet pattern), which signs them in so the course
 * lands in Your courses. A signed-in buyer skips the code. Free → enroll-free, paid →
 * Razorpay → verify. Already owned (on load, or the order says so) → "It's yours."
 */
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import toast from "react-hot-toast";
import RenamedHostRedirect from "../components/common/RenamedHostRedirect";
import Seo from "../components/common/Seo";
import {
  getCoursePublic, getCourseContent, sendOtp, createCourseOrder, verifyCoursePayment, enrollFreeCourse,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useMinimalFooter } from "../context/ChromeContext";
import loadRazorpay from "../utils/loadRazorpay";
import { toastError } from "../utils/toastError";
import { isValidHex, DEFAULT_THEME_COLOR } from "../utils/themeUtils";
import { SITE_URL, coursePath } from "../utils/seo";

const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;
const digits = (v) => String(v || "").replace(/\D/g, "");
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
const MODE_LABEL = { watch: "Watch on Meeticulous", online: "Online access" };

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
  // Fixed at mount: the guest code step signs them in (user flips), but the dots must not.
  const [guestFlow] = useState(!user);
  const verifying = useRef(false);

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
  const total = Number(course.total ?? course.price ?? 0);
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

  const buy = async (who) => {
    const body = {
      course_id: course.id,
      google_email: online ? form.google.trim() : undefined,
      buyer_name: form.name.trim() || who?.name,
      buyer_email: form.email.trim() || who?.email || undefined,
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

  const steps = guestFlow ? ["Details", "Code", "Paid"] : ["Details", "Paid"];
  const at = step === "done" ? steps.length - 1 : steps.indexOf(step === "code" ? "Code" : "Details");
  const google = form.google.trim() || "your Google email";

  return (
    <div className="min-h-screen bg-cream text-ink">
      <Seo
        title={`Checkout · ${course.title}`}
        description={`Get ${course.title} by ${hostName}.`}
        canonical={`${SITE_URL}${path}`}
        robots="noindex"
      />
      <main className="mx-auto grid max-w-[68rem] items-start gap-6 px-5 py-8 sm:py-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <aside className="mt-card gap-5">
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
              <p className="break-words text-[17px] font-bold text-ink">{course.title}</p>
              <p className="text-[13px] text-muted">By {hostName}</p>
            </div>
          </div>
          <dl className="text-sm">
            <div className="flex justify-between border-b border-neutral-200 py-2.5"><dt>Course</dt><dd>{price}</dd></div>
            <div className="flex justify-between border-b border-neutral-200 py-2.5"><dt>Platform fee</dt><dd className="font-semibold text-success-fg">None</dd></div>
            <div className="flex items-baseline justify-between pt-4"><dt className="font-bold">Total</dt><dd className="font-display text-2xl font-extrabold">{price}</dd></div>
          </dl>
          <p className="text-[12.5px] leading-relaxed text-muted">
            {online
              ? "The Drive folder is shared with your Google email. You can open it from Your courses."
              : "Every part unlocks on the course page the moment you enroll. No new app, no extra login."}
          </p>
        </aside>

        <section className="mt-card gap-6">
          {isHost ? (
            <>
              <h1 className="font-display text-[30px] font-extrabold tracking-[-0.03em] text-maroon">This is your course.</h1>
              <p className="text-[15px] leading-relaxed">Buyers check out here. You already have every part.</p>
              <Link to={path} className="mt-btn mt-btn--block">Back to the course</Link>
            </>
          ) : (
            <>
              <ol className="flex flex-wrap items-center gap-2.5" aria-label="Checkout steps">
                {steps.map((label, i) => (
                  <li key={label} className={`flex items-center gap-2 text-[13px] font-semibold ${i <= at ? "text-maroon" : "text-muted"}`} aria-current={i === at ? "step" : undefined}>
                    <span className={`grid h-7 w-7 place-items-center rounded-full text-xs font-bold ${i <= at ? "bg-maroon text-white" : "bg-neutral-100 text-muted"}`}>{i + 1}</span>
                    {label}
                  </li>
                ))}
              </ol>

              {step === "details" && (
                <form onSubmit={onContinue} noValidate className="flex flex-col gap-5">
                  <h1 className="font-display text-[30px] font-extrabold tracking-[-0.03em] text-maroon">Your details</h1>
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
                  <h1 className="font-display text-[30px] font-extrabold tracking-[-0.03em] text-maroon">Check it's you</h1>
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
                  <h1 className="font-display text-[44px] font-extrabold leading-[1.05] tracking-[-0.03em] text-maroon">
                    It's yours. <span className="font-serif text-[47px] font-normal italic tracking-normal text-rose">See you inside.</span>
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
