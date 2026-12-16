import { useEffect, useRef, useState } from "react";
import { getContrastColor } from "../../utils/themeUtils";

export function useOtpCooldown() {
  const [resendIn, setResendIn] = useState(0);
  // OTP resend cooldown tick.
  useEffect(() => {
    if (resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  return [resendIn, setResendIn];
}

// 6-box OTP entry. Keeps the parent's joined string in sync (so verify +
// auto-submit are unchanged); auto-advances focus and pops each box on entry.
const OTP_LEN = 6;
const OtpBoxes = ({ value, onChange, tc }) => {
  const refs = useRef([]);
  const [pop, setPop] = useState(-1);
  const focus = (i) => refs.current[Math.max(0, Math.min(OTP_LEN - 1, i))]?.focus();

  const handleChange = (i, e) => {
    const digits = e.target.value.replace(/\D/g, "");
    if (!digits) return;
    if (digits.length === 1) {
      onChange((value.slice(0, i) + digits + value.slice(i + 1)).slice(0, OTP_LEN));
      setPop(i);
      window.setTimeout(() => setPop((p) => (p === i ? -1 : p)), 180);
      if (i < OTP_LEN - 1) focus(i + 1);
    } else {
      const next = (value.slice(0, i) + digits).slice(0, OTP_LEN);
      onChange(next);
      focus(next.length);
    }
  };
  const handleKeyDown = (i, e) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (value[i]) onChange(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) { onChange(value.slice(0, i - 1) + value.slice(i)); focus(i - 1); }
    } else if (e.key === "ArrowLeft") focus(i - 1);
    else if (e.key === "ArrowRight") focus(i + 1);
  };
  const handlePaste = (e) => {
    e.preventDefault();
    const digits = (e.clipboardData.getData("text") || "").replace(/\D/g, "").slice(0, OTP_LEN);
    if (digits) { onChange(digits); focus(digits.length); }
  };

  return (
    <div className="flex justify-center gap-2 sm:gap-2.5" onPaste={handlePaste}>
      {Array.from({ length: OTP_LEN }).map((_, i) => (
        <input
          key={i}
          ref={(el) => (refs.current[i] = el)}
          type="text"
          inputMode="numeric"
          maxLength={1}
          autoComplete={i === 0 ? "one-time-code" : "off"}
          value={value[i] || ""}
          onChange={(e) => handleChange(i, e)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onFocus={(e) => e.target.select()}
          autoFocus={i === 0}
          aria-label={`Digit ${i + 1} of 6`}
          className={`min-w-0 w-11 h-14 sm:w-12 text-center text-2xl font-bold rounded border-2 outline-none transition-colors ${pop === i ? "otp-pop" : ""}`}
          style={{ borderColor: value[i] ? tc : "var(--color-line)", color: "#111827" }}
        />
      ))}
    </div>
  );
};

export default function OtpVerification({
  tc, otpViaWhatsApp, maskedPhone, email, otp, setOtp, verifying,
  otpSending, resendIn, onBack, onVerify, onResend, verifyLabel, emailPrompt = "We sent a 6-digit code to", error = "",
}) {
  const textOnTheme = getContrastColor(tc);
  return (
    <div className="bg-white border-2 border-[color:var(--color-line)] rounded-2xl p-4 sm:p-6">
      <button
        onClick={onBack}
        className="text-sm text-gray-400 hover:text-gray-600 flex items-center gap-1 mb-6"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 19l-7-7 7-7"
          />
        </svg>{" "}
        Back
      </button>
      <div className="max-w-md mx-auto text-center">
      {otpViaWhatsApp ? (<>
      <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
        style={{ background: "#25D3661f" }}>
        <svg className="w-8 h-8" fill="#25D366" viewBox="0 0 24 24">
          <path d="M17.5 14.4c-.3-.15-1.7-.84-2-.94s-.46-.15-.65.15-.75.94-.92 1.13-.34.22-.63.07a8.2 8.2 0 0 1-2.4-1.48 9 9 0 0 1-1.67-2.06c-.17-.3 0-.46.13-.6s.3-.35.44-.53a2 2 0 0 0 .3-.5.55.55 0 0 0 0-.52c-.08-.15-.65-1.56-.9-2.14s-.47-.48-.65-.49h-.56a1.06 1.06 0 0 0-.77.36 3.25 3.25 0 0 0-1 2.4 5.66 5.66 0 0 0 1.18 3 12.9 12.9 0 0 0 4.94 4.37c.69.3 1.23.48 1.65.61a4 4 0 0 0 1.82.11 3 3 0 0 0 2-1.39 2.44 2.44 0 0 0 .17-1.39c-.07-.13-.26-.2-.55-.35zM12 2a10 10 0 0 0-8.6 15.06L2 22l5.06-1.33A10 10 0 1 0 12 2z" />
        </svg>
      </div>
      <h2 className="text-xl font-display font-extrabold mb-2" style={{ color: tc }}>Check WhatsApp</h2>
      <p className="text-sm text-gray-500 mb-6">
        We sent a 6-digit code to <strong>{maskedPhone}</strong> on WhatsApp.
      </p>
      </>) : (<>
      <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
        style={{ background: `${tc}18` }}>
        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: tc }}>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      </div>
      <h2 className="text-xl font-display font-extrabold mb-2" style={{ color: tc }}>Check your email</h2>
      <p className="text-sm text-muted mb-6">
        {emailPrompt} <strong>{email}</strong>. Not there in a minute? Check your spam folder.
      </p>
      </>)}
      <OtpBoxes value={otp} onChange={setOtp} tc={tc} />
      {/* Always mounted so screen readers announce the message when it appears. */}
      <p role="alert" aria-live="assertive" className="mt-3 text-sm text-error-fg empty:hidden">{error}</p>
      <button
        onClick={onVerify}
        disabled={verifying || otpSending || otp.length !== 6}
        className="btn rounded-full mt-6 w-full py-3 font-bold text-sm transition-opacity hover:opacity-85 disabled:!bg-gray-200 disabled:!text-gray-500 disabled:cursor-not-allowed"
        style={{ background: tc, color: textOnTheme }}
      >
        {verifying ? "Verifying..." : verifyLabel}
      </button>
      {resendIn > 0 ? (
        <p className="mt-3 text-xs text-gray-400">
          Resend code in 0:{String(resendIn).padStart(2, "0")}
        </p>
      ) : (
        <button
          onClick={onResend}
          disabled={otpSending || verifying}
          className="mt-3 text-xs font-medium hover:opacity-70"
          style={{ color: tc }}
        >
          Didn't receive it? Resend code
        </button>
      )}
      </div>{/* end max-w-md center wrapper */}
    </div>
  );
}
