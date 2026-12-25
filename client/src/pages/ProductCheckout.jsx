// Product checkout (/:profileSlug/products/:productSlug/checkout) on the shared checkout
// frame (components/checkout/*), the same as service booking.
//
//   details → code → (paid) Razorpay opens by itself → confirming → done
//
// Money stays on the server: the price shown comes from the product payload, the charge
// from createProductOrder (which checks the code, the coupon and the buyer's state), and
// the download token only from verifyProductPayment / freeDownloadProduct.
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Check, Download, Lock, Mail, ReceiptText } from "lucide-react";
import toast from "react-hot-toast";
import { toastError } from "../utils/toastError";
import { closedReason } from "../utils/fetchError";
import HostPageClosed from "../components/common/HostPageClosed";
import LinkAgain from "../components/common/LinkAgain";
import {
  getProductPublic, sendOtp, createProductOrder, verifyProductPayment,
  freeDownloadProduct, downloadProduct, resendProductLink, validateCoupon,
} from "../services/api";
import { useAuth } from "../context/AuthContext";
import useFeatureFlags from "../hooks/useFeatureFlags";
import { analytics, EVENTS, gaClientId } from "../services/analytics";
import useUtm from "../hooks/useUtm";
import { applyProfileTheme, DEFAULT_THEME_COLOR, isValidHex } from "../utils/themeUtils";
import loadRazorpay from "../utils/loadRazorpay";
import { productPath as productPathFor } from "../utils/seo";
import Seo from "../components/common/Seo";
import OtpSlots, { useOtpAnswer } from "../components/common/OtpSlots";
import { fullPhone as phoneWithCode, isCheckoutPhone } from "../utils/phone";
import BillingStateInput from "../components/ui/BillingStateInput";
import { EeStroke } from "../components/loaders/MeeticulousLoader";
import { hostSeedColor } from "../utils/hostSeed";
import CheckoutFrame, { CheckoutButton, useCheckoutWide } from "../components/checkout/CheckoutFrame";
import CheckoutCrew, { CheckoutField as Field } from "../components/checkout/CheckoutCrew";
import SwipeToPay from "../components/checkout/SwipeToPay";
import { useOtpCooldown } from "../components/ui/OtpVerification";

const TYPE_LABELS = { pdf: "PDF", template: "Template", ebook: "eBook", prompt_pack: "Prompt Pack", resource: "Resource", other: "Digital product" };
const EMAIL_OK = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const DIAL_CODES = ["+91", "+1", "+44", "+971"];
const rupees = (n) => `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const fileSize = (b) => (!b ? "" : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
const safeUrl = (url) => (/^https?:\/\//i.test(String(url || "")) ? url : null);

const JOBS = [
  { agent: "rupy", doing: "Rupy is checking your payment", done: "Payment received", paidOnly: true },
  { agent: "pal", doing: "Pal is getting your file ready", done: "File ready" },
  { agent: "ankur", doing: "Ankur is emailing your link", done: "Link sent" },
  { agent: "tara", doing: "Tara is saving your receipt", done: "Receipt saved" },
];

export default function ProductCheckout() {
  const { profileSlug: username, productSlug: key } = useParams();
  const { user } = useAuth();
  const { flags } = useFeatureFlags();
  const couponsEnabled = flags.coupons === true;
  const wide = useCheckoutWide();
  const utm = useUtm();

  const [product, setProduct] = useState(null);
  const [closed, setClosed] = useState(null); // { code, id }: only the lost link is offered
  const [loading, setLoading] = useState(true);
  // 'details' | 'otp' | 'payment' | 'done'; mode 'resend' = getting a lost link again
  const [step, setStep] = useState("details");
  const [mode, setMode] = useState("buy");
  const [name, setName] = useState(user?.name || "");
  const [email, setEmail] = useState(user?.email || "");
  const [dialCode, setDialCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [billing, setBilling] = useState({ state: "", state_code: "" });
  const [errors, setErrors] = useState({});
  const clearError = (k) => setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [resendIn, setResendIn] = useOtpCooldown();
  const answer = useOtpAnswer();
  const [busy, setBusy] = useState(false);
  const [viaWhatsApp, setViaWhatsApp] = useState(false); // where the code went (server says)
  const [order, setOrder] = useState(null);
  const [payState, setPayState] = useState("opening"); // 'opening' | 'closed' | 'review'
  const [finalizing, setFinalizing] = useState(false);
  const [payError, setPayError] = useState(null);
  const taskRef = useRef(null);
  const autoTried = useRef("");
  const [downloadToken, setDownloadToken] = useState("");
  const [downloadInfo, setDownloadInfo] = useState(null);
  const [downloading, setDownloading] = useState(false);
  // Coupon: previewed here, charged only by the server when the order is made.
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState(null); // { code, discount }
  const [couponMsg, setCouponMsg] = useState("");

  useEffect(() => {
    getProductPublic(username, key)
      .then(({ data }) => setProduct(data))
      .catch((err) => { setProduct(null); const code = closedReason(err); if (code) setClosed({ code, id: err.response.data.product_id }); })
      .finally(() => setLoading(false));
  }, [username, key]);

  const host = product?.profiles;
  useEffect(() => {
    if (host) applyProfileTheme(document.documentElement, isValidHex(host.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR);
  }, [host]);

  // The code checks itself once all six digits are in.
  useEffect(() => {
    if (step === "otp" && otp.length === 6 && autoTried.current !== otp) {
      autoTried.current = otp;
      handleVerify();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp, step]);

  if (loading) return <div className="grid min-h-dvh place-items-center"><EeStroke color={hostSeedColor(username)} label="Opening checkout" /></div>;
  const shut = closed || (product?.page_closed && { code: product.closed_code, id: product.id });
  if (shut) return (
    <HostPageClosed code={shut.code}>
      {shut.id && <LinkAgain productId={shut.id} productPath={productPathFor(username, product?.slug || key)} />}
    </HostPageClosed>
  );
  if (!product) return <div className="py-20 text-center text-muted">Product not found</div>;
  if (product.slug && product.slug !== key) return <Navigate to={`${productPathFor(username, product.slug)}/checkout`} replace />;

  const isFree = Number(product.price) === 0;
  const fee = Number(product.platform_fee || 0);
  const feeGst = Number(product.platform_fee_gst || 0);
  const discount = coupon?.discount || 0;
  const total = Math.round((Number(product.price) - discount + fee + feeGst) * 100) / 100;
  const totalText = isFree ? "Free" : rupees(total);
  const fullPhone = phoneWithCode(dialCode, phone);
  const phoneOk = isCheckoutPhone(dialCode, phone);
  const type = TYPE_LABELS[product.type] || TYPE_LABELS.other;
  const facts = [type, fileSize(product.file_size_bytes)].filter(Boolean).join(" · ");
  const productUrl = productPathFor(username, product.slug || key);
  const resend = mode === "resend";
  const signedIn = !!user && !resend;

  // ── Actions ──
  const sendCode = async () => {
    const bad = {};
    if (!resend && !name.trim()) bad.name = "Enter your name.";
    if (!EMAIL_OK.test(email.trim())) bad.email = "Enter a full email, like riya@example.com.";
    if (!resend && !phoneOk) bad.phone = "Enter a valid mobile number.";
    if (!resend && !isFree && !billing.state_code) bad.state = "Type 3 letters and pick your state.";
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) { document.getElementById(`pc-${first}`)?.focus(); return; }
    // Signed in: the session proves who they are (the server skips the code), as in booking.
    if (signedIn) { await handleVerify(""); return; }
    setBusy(true);
    try {
      // Like booking: the code goes to WhatsApp and email, keyed on the phone. The lost-link
      // flow has no phone, so its code is keyed on the email the purchase was made with.
      const { data } = await sendOtp({ email: email.trim().toLowerCase(), name: name.trim(), ...(resend ? {} : { phone: fullPhone }) });
      setViaWhatsApp(!resend && !!data?.channels?.whatsapp);
      if (step === "otp") toast.success("New code sent");
      setOtp(""); setOtpError(""); answer.clear(); autoTried.current = "";
      setResendIn(30);
      setStep("otp");
    } catch (err) {
      toastError(err, "Failed to send code");
    } finally { setBusy(false); }
  };

  const handleVerify = async (code = otp) => {
    if (busy) return;
    setBusy(true); setOtpError("");
    const buyer = { product_id: product.id, buyer_name: name.trim(), buyer_email: email.trim().toLowerCase(), buyer_phone: fullPhone, buyer_state: billing.state, otp: code };
    try {
      if (resend) {
        const { data } = await resendProductLink({ product_id: product.id, buyer_email: buyer.buyer_email, otp: code });
        await answer.good();
        if (data.download_token) { setDownloadToken(data.download_token); setStep("done"); }
        else { toast.success(data.message || "If you bought it, a new link is on its way."); setMode("buy"); setStep("details"); }
      } else if (isFree) {
        const { data } = await freeDownloadProduct(buyer);
        if (code) await answer.good();
        setDownloadToken(data.download_token);
        startFinalize(null);
      } else {
        const { data } = await createProductOrder({
          ...buyer,
          coupon_code: coupon?.code || undefined,
        });
        if (code) await answer.good(); // signed in: there was no code to answer
        setOrder(data);
        setStep("payment");
        // Razorpay opens by itself when the server's total is the one shown.
        if (Number(data.total) === total) await openRazorpay(data);
        else setPayState("review");
      }
    } catch (err) {
      const msg = err.response?.data?.message || "That code didn't work.";
      const field = err.response?.data?.field;
      // A field the server refused goes back to that field, under it.
      // The server tags any billing refusal buyer_gstin; with no GSTIN sent it is the state.
      const at = { buyer_gstin: "state", buyer_state: "state" }[field];
      // A free product claimed before, on a page closed since: no new claim, but the link can be sent again.
      if (isFree && closedReason(err)) { toast.error(msg); setMode("resend"); setStep("details"); }
      else if (field === "coupon_code") { setCoupon(null); setCouponMsg(msg); setStep("details"); toast.error(msg); }
      else if (at) { setErrors({ [at]: msg }); setStep("details"); }
      else if (signedIn && step === "details") toast.error(msg);
      else {
        setOtpError(msg);
        // This one call checks the code and the product: shake only when the code was the problem.
        if (field === "otp") await answer.bad(err);
      }
    } finally { setBusy(false); }
  };

  const openRazorpay = async (o = order) => {
    setPayState("opening"); setBusy(true);
    if (!(await loadRazorpay())) { toast.error("Payment gateway failed to load"); setPayState("closed"); setBusy(false); return; }
    const rzp = new window.Razorpay({
      key: o.key, amount: o.amount, currency: o.currency, name: "Meeticulous",
      description: product.title, order_id: o.razorpay_order_id,
      prefill: { name: name.trim(), email: email.trim().toLowerCase(), contact: fullPhone },
      theme: { color: isValidHex(host?.theme_color) ? host.theme_color : DEFAULT_THEME_COLOR },
      handler: (r) => {
        analytics.track(EVENTS.PRODUCT_PURCHASED, {
          product_id: product.id, value: Number(o.total) || 0, currency: "INR",
          event_id: r.razorpay_payment_id, transaction_id: r.razorpay_payment_id, ...utm,
        });
        startFinalize(verifyProductPayment({
          product_id: product.id, razorpay_payment_id: r.razorpay_payment_id,
          razorpay_order_id: r.razorpay_order_id, razorpay_signature: r.razorpay_signature, ga_client_id: gaClientId(),
        }).then(({ data }) => { setDownloadToken(data.download_token); return { ok: true }; })
          .catch((error) => ({ ok: false, error })));
      },
      modal: { ondismiss: () => { setBusy(false); setPayState("closed"); } },
    });
    rzp.on("payment.failed", (resp) => { setBusy(false); setPayState("closed"); toast.error(resp?.error?.description || "Payment failed. Please try again."); });
    rzp.open();
  };

  const startFinalize = (task) => { taskRef.current = task; setPayError(null); setFinalizing(true); };
  const doneFinalize = (result) => {
    setFinalizing(false); taskRef.current = null;
    if (result?.ok === false) { setPayError({ type: result.error?.response ? "server" : "network" }); return; }
    setStep("done");
  };

  const applyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) return;
    setCouponMsg("");
    try {
      const { data } = await validateCoupon({ code, product_id: product.id });
      if (data.ok) { setCoupon({ code: code.toUpperCase(), discount: Number(data.discount) || 0 }); setCouponOpen(false); }
      else setCouponMsg(data.reason || "Invalid coupon code.");
    } catch (err) { setCouponMsg(err.response?.data?.message || "Couldn't check that code."); }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const { data } = await downloadProduct(downloadToken);
      setDownloadInfo(data);
      const url = safeUrl(data.file_url);
      if (url) window.open(url, "_blank", "noopener,noreferrer");
      else toast.error("Download link is invalid. Contact the seller.");
    } catch (err) {
      toastError(err, "Download failed");
    } finally { setDownloading(false); }
  };

  // ── Summary: beside the step on desktop, in the price sheet on a phone ──
  const canEdit = step === "details" || step === "otp";
  const summary = (
    <>
      <div className="ck-what">
        <div className="ck-what__head">
          {wide && (
            <div className="ck-thumb">
              {product.thumbnail_url ? <img src={product.thumbnail_url} alt="" /> : <img className="ck-thumb__mark" src="/brand/ds/04-illustrations/mt-camcal-maroon.svg" alt="" />}
            </div>
          )}
          <div>
            {wide ? <h1>{product.title}</h1> : <p>{product.title}</p>}
            <p>{facts}{Number(product.purchase_count) > 0 ? ` · ${product.purchase_count} ${isFree ? "downloads" : "sold"}` : ""}</p>
          </div>
        </div>
        {product.short_description && <p className="ck-desc">{product.short_description}</p>}
        {step === "details" && <Link to={productUrl} className="ck-link ck-link--plain">Read more</Link>}
      </div>
      <div className="ck-when">
        <Download size={20} strokeWidth={2} aria-hidden="true" />
        <div>
          <b>Instant download</b>
          <span>Link on WhatsApp and email, 3 downloads within 24 hours</span>
        </div>
      </div>
      <div className="ck-lines">
        {!isFree && (
          <>
            <div><span>{product.title}</span><span>{rupees(product.price)}</span></div>
            {fee > 0 && <div><span>Platform Fee</span><span>{rupees(fee)}</span></div>}
            {feeGst > 0 && <div><span>GST on Platform Fee</span><span>{rupees(feeGst)}</span></div>}
            {coupon && <div className="ck-good"><span>Discount ({coupon.code})</span><span>−{rupees(discount)}</span></div>}
          </>
        )}
        {canEdit && !isFree && couponsEnabled && (
          coupon ? <button type="button" className="ck-link ck-link--plain" onClick={() => { setCoupon(null); setCouponCode(""); }}>Remove coupon</button>
            : couponOpen ? (
              <form className="ck-field" onSubmit={(e) => { e.preventDefault(); applyCoupon(); }}>
                <div className="ck-coupon">
                  <div className="ck-line">
                    <input value={couponCode} onChange={(e) => { setCouponCode(e.target.value); setCouponMsg(""); }} placeholder="Coupon code" aria-label="Coupon code" autoComplete="off" autoFocus />
                  </div>
                  <button type="submit" className="ck-link" disabled={!couponCode.trim()}>Apply</button>
                </div>
                {couponMsg && <p role="alert" className="mt-1 text-sm text-error-fg">{couponMsg}</p>}
              </form>
            ) : <button type="button" className="ck-link ck-link--plain" onClick={() => setCouponOpen(true)}>Add a coupon</button>
        )}
      </div>
      <div className="ck-sumtotal">
        <span>{step === "done" && !isFree ? "Paid" : "Total"}{!isFree && <small>Inclusive of all taxes</small>}</span>
        <b>{totalText}</b>
      </div>
    </>
  );
  const policy = <p className="ck-note">{isFree ? "Free. We'll never spam you." : <>No refunds once the download link is sent. <Link to="/refund" target="_blank">Refund policy</Link></>}</p>;

  // ── Each step and its one main button ──
  let screen, action = null, note = null, dockAction;
  const swipe = (label, fn) => (!wide ? <SwipeToPay label={label} onConfirm={fn} busy={busy} /> : null);
  const secure = <p className="ck-next"><Lock size={13} strokeWidth={2.2} aria-hidden="true" /> Secure payment via <b>Razorpay</b></p>;
  // "Step 1 of 2": a signed-in buyer has no code step, so their checkout is one step.
  const steps = signedIn ? 1 : 2;
  const count = (n) => steps > 1 && <p className="ck-count">Step {n} of {steps}</p>;

  if (finalizing) {
    screen = <CheckoutCrew title={isFree ? "Getting your download ready" : "Wrapping up your order"} doneText="All done. Opening your download…"
      jobs={JOBS.filter((j) => !isFree || !j.paidOnly)} task={taskRef.current} onDone={doneFinalize} />;
  } else if (payError) {
    screen = (
      <div className="ck-mid" role="alert">
        <h2>{payError.type === "server" ? "We couldn't verify your payment" : "Still confirming your payment"}</h2>
        <p className="ck-sub">{payError.type === "server"
          ? <>If money left your account, please <b>don&rsquo;t pay again</b>. Contact us and we&rsquo;ll sort it out right away.</>
          : <>This can take a moment. Your download link will reach <b>{email}</b> shortly. Please <b>don&rsquo;t pay again</b>.</>}</p>
      </div>
    );
    action = <a className="ck-go" href="mailto:team@meeticulous.com">Contact support</a>;
  } else if (step === "details") {
    screen = resend ? (
      <>
        <h2>Get your link again</h2>
        <p className="ck-sub">Use the email you bought with. We&rsquo;ll send a code, then a fresh download link.</p>
        <form className="ck-form" noValidate onSubmit={(e) => { e.preventDefault(); sendCode(); }}>
          <Field id="pc-email" label="Email" error={errors.email} ok={EMAIL_OK.test(email.trim())} wideRow>
            <input id="pc-email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email}
              onChange={(e) => { setEmail(e.target.value); clearError("email"); }} />
          </Field>
          <button type="button" className="ck-link ck-link--plain ck-wide justify-self-start" onClick={() => setMode("buy")}>Back to buying</button>
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      </>
    ) : (
      <>
        {count(1)}
        <h2>Where should we send it?</h2>
        <p className="ck-sub">Your download link and receipt come to your WhatsApp and email.</p>
        <form className="ck-form" noValidate onSubmit={(e) => { e.preventDefault(); sendCode(); }}>
          <Field id="pc-name" label="Your name" error={errors.name} ok={!!name.trim()} wideRow>
            <input id="pc-name" autoComplete="name" placeholder="e.g. Riya Sharma" value={name} onChange={(e) => { setName(e.target.value); clearError("name"); }} />
          </Field>
          <Field id="pc-email" label="Email" error={errors.email} ok={EMAIL_OK.test(email.trim())}>
            <input id="pc-email" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => { setEmail(e.target.value); clearError("email"); }} />
          </Field>
          <Field id="pc-phone" label="Mobile number" error={errors.phone} ok={phoneOk}>
            <select aria-label="Country code" value={dialCode} onChange={(e) => setDialCode(e.target.value)}>
              {DIAL_CODES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input id="pc-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" value={phone} onChange={(e) => { setPhone(e.target.value); clearError("phone"); }} />
          </Field>
          {!isFree && (
            <Field id="pc-state" label="State" error={errors.state} hint="For tax records." ok={!!billing.state_code} wideRow>
              <BillingStateInput id="pc-state" value={billing.state} required invalid={!!errors.state} describedBy="pc-state-hint"
                onChange={(state, state_code) => { setBilling((b) => ({ ...b, state, state_code })); clearError("state"); }} />
            </Field>
          )}
          <button type="button" className={`ck-link ck-link--plain ${isFree ? "ck-wide " : ""}justify-self-start`} onClick={() => { setMode("resend"); setErrors({}); }}>Already bought it? Get your link again</button>
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>
      </>
    );
    const label = signedIn ? (isFree ? "Get my download" : `Continue to pay ${totalText}`) : "Send my code";
    action = <CheckoutButton busy={busy} onClick={sendCode}>{busy ? "Please wait…" : label}</CheckoutButton>;
    if (signedIn && !isFree) dockAction = swipe(`Pay ${totalText}`, sendCode);
    note = signedIn
      ? <>{!isFree && secure}{policy}</>
      : <><p className="ck-next">Next: a <b>6-digit code</b> to your {resend ? "email" : "WhatsApp and email"}{!isFree && !resend ? ", then pay" : ""}</p>{!resend && policy}</>;
  } else if (step === "otp") {
    screen = (
      <div className="ck-mid">
        {!resend && count(2)}
        <h2>Enter the code</h2>
        <p className="ck-sub">{viaWhatsApp ? <>Sent on WhatsApp to <b>{dialCode} {phone}</b> and to <b>{email}</b></> : <>Sent to <b>{email}</b>. Not there in a minute? Check your spam folder.</>}</p>
        <OtpSlots className="ck-otp" value={otp} autoFocus aria-label="6-digit code" disabled={busy} status={answer.status}
          onChange={(e) => { setOtp(e.target.value.replace(/\D/g, "").slice(0, 6)); setOtpError(""); }} />
        {otpError ? <p className="ck-sub" role="alert" style={{ color: "var(--danger)" }}>{otpError}</p>
          : <p className="ck-sub">Paste the whole code or type it in. It checks itself.</p>}
        <button type="button" className="ck-link" disabled={resendIn > 0 || busy} onClick={sendCode}>
          {resendIn > 0 ? `Send it again in 0:${String(resendIn).padStart(2, "0")}` : "Send it again"}
        </button>
        <button type="button" className="ck-link" disabled={busy} onClick={() => setStep("details")}>{viaWhatsApp ? "Change number" : "Change email"}</button>
      </div>
    );
    action = (
      <CheckoutButton busy={busy} disabled={otp.length !== 6} onClick={handleVerify}>
        {busy ? "Checking…" : resend ? "Verify and get my link" : isFree ? "Verify and download" : `Verify and pay ${totalText}`}
      </CheckoutButton>
    );
    note = !isFree && !resend ? <>{secure}{policy}</> : null;
  } else if (step === "payment") {
    screen = (
      <div className="ck-mid" aria-live="polite">
        <img className="ck-mascot" src="/about/mascot-rupy.png" alt="" width="96" height="96" />
        {count(steps)}
        <h2>{{ opening: "Opening payment", review: "Check the new total" }[payState] || "Payment not finished"}</h2>
        <p className="ck-sub">
          {{ opening: "Razorpay will open in a moment.", review: <>The total is now <b>{rupees(order?.total)}</b>. Nothing has been charged.</> }[payState]
            || "Nothing has been charged. Your details are saved, so you can pay now."}
        </p>
      </div>
    );
    const payText = `Pay ${rupees(order?.total ?? total)}`;
    action = <CheckoutButton busy={busy} onClick={() => openRazorpay()}>{busy ? "Opening payment…" : payText}</CheckoutButton>;
    dockAction = swipe(payText, () => openRazorpay());
    note = <>{secure}{policy}</>;
  } else if (step === "done") {
    const left = downloadInfo?.downloads_remaining;
    screen = (
      <>
        <div className="ck-donehead">
          <span className="ck-tick" aria-hidden="true"><Check size={22} strokeWidth={3} /></span>
          <h2 className="ck-done">It&rsquo;s yours.</h2>
        </div>
        <p className="ck-see">Enjoy it{name.trim() ? `, ${name.trim().split(/\s+/)[0]}` : ""}.</p>
        <div className="ck-ticket">
          <div className="ck-ticket__top">
            <span className="ck-dot">{isFree ? "Ready" : "Paid"}</span>
            <span>{facts}</span>
          </div>
          <div className="ck-ticket__when">
            <div><small>Downloads</small><b>{left ?? 3} left</b></div>
            <div><small>Link works for</small><b>24 hours</b></div>
          </div>
          <p className="ck-ticket__what">{product.title} by {host?.name}</p>
        </div>
        <div className="ck-boxes">
          <div className="ck-box">
            <Mail size={20} strokeWidth={2} aria-hidden="true" />
            <b>Sent to</b>
            <span>{email || "your email"}{phone ? <><br />WhatsApp {dialCode} {phone}</> : null}</span>
          </div>
          <div className="ck-box">
            <ReceiptText size={20} strokeWidth={2} aria-hidden="true" />
            <b>{isFree ? "Price" : "Receipt"}</b>
            <span>{isFree ? "Free, no payment" : `${rupees(order?.total ?? total)} paid`}</span>
          </div>
        </div>
        <ul className="ck-after">
          <li><b>Now:</b> download it here. The same link is on your WhatsApp and in your email.</li>
          <li><b>Lost it later?</b> Open this page and choose &ldquo;Get your link again&rdquo;.</li>
        </ul>
        <div className="ck-links">
          <Link className="ck-link" to={`/${username}`}>More from {host?.name?.split(/\s+/)[0] || "this host"}</Link>
        </div>
      </>
    );
    action = <CheckoutButton busy={downloading} onClick={handleDownload}><Download size={18} aria-hidden="true" />{downloading ? "Opening…" : "Download now"}</CheckoutButton>;
  }

  const back = finalizing ? null
    : step === "done" ? { to: `/${username}`, label: "Close", close: true }
    : step === "otp" ? { onClick: () => { if (!busy) setStep("details"); } }
    : resend ? { onClick: () => setMode("buy") }
    : { to: productUrl };
  const order_ = ["details", ...(signedIn ? [] : ["otp"]), ...(isFree ? [] : ["payment"]), "done"];

  return (
    <>
      <Seo title={`Checkout · ${product.title}`} robots="noindex" />
      <CheckoutFrame byline="Products by" host={host} offeringTitle={product.title} back={back}
        progress={(order_.indexOf(step) + 1) / order_.length} total={totalText}
        stepKey={finalizing ? "finalizing" : payError ? "pay-error" : `${mode}-${step}`} sheetTitle="Your order"
        summary={summary} action={action} dockAction={dockAction} note={note} sheetNote={policy}>
        {screen}
      </CheckoutFrame>
    </>
  );
}
