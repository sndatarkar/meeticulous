import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { resetPassword } from "../services/api";
import toast from "react-hot-toast";
import OtpSlots, { useOtpAnswer } from "../components/common/OtpSlots";
import { toastError } from "../utils/toastError";
import AuthLayout from "../components/auth/AuthLayout";
import Seo from "../components/common/Seo";

const ResetPassword = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({}); // { newPassword, confirmPassword }: each under its own field
  const answer = useOtpAnswer();

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Mirror the server policy (8–128 chars, 1 uppercase, 1 number) so the form
    // doesn't accept a password the API will reject (audit P2-11).
    if (
      newPassword.length < 8 ||
      newPassword.length > 128 ||
      !/[A-Z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      setErrors({ newPassword: "Password must be 8–128 characters and include an uppercase letter and a number" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrors({ confirmPassword: "Passwords do not match" });
      return;
    }
    setLoading(true);
    try {
      await resetPassword({ email, otp, newPassword });
      await answer.good();
      toast.success("Password reset! Please log in with your new password.");
      navigate("/login");
    } catch (err) {
      // This one call checks the code and saves the password: only the code belongs to the boxes.
      if (err.response?.data?.field === "otp") await answer.bad(err);
      else toastError(err, "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout side="host" features={false}>
      <Seo title="Reset password — Meeticulous" robots="noindex,nofollow" />
      <h1 className="auth-title">Reset password</h1>
      <p className="auth-sub">
        Enter the 6-digit code from your email and choose a new password.
      </p>
      <form onSubmit={handleSubmit} className="auth-body space-y-4">
        <div>
          <label className="mt-label" htmlFor="reset-email">Email</label>
          <div className="mt-input">
            <input
              id="reset-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
        </div>
        <div>
          <label htmlFor="reset-code" className="mt-label">Reset code</label>
          <OtpSlots
            id="reset-code"
            value={otp}
            disabled={loading}
            answer={answer}
            onChange={(e) =>
              setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
          />
        </div>
        <div>
          <label htmlFor="reset-new" className="mt-label">
            New password
          </label>
          <div className="mt-input" data-bad={!!errors.newPassword}>
            <input
              id="reset-new"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setErrors({}); }}
              placeholder="8+ chars, 1 uppercase, 1 number"
              aria-invalid={!!errors.newPassword || undefined}
              aria-describedby="reset-new-error"
            />
          </div>
          {errors.newPassword && <p id="reset-new-error" role="alert" className="mb-0 mt-1.5 text-xs text-error-fg">{errors.newPassword}</p>}
        </div>
        <div>
          <label htmlFor="reset-again" className="mt-label">
            Confirm new password
          </label>
          <div className="mt-input" data-bad={!!errors.confirmPassword}>
            <input
              id="reset-again"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setErrors({}); }}
              placeholder="Repeat new password"
              aria-invalid={!!errors.confirmPassword || undefined}
              aria-describedby="reset-again-error"
            />
          </div>
          {errors.confirmPassword && <p id="reset-again-error" role="alert" className="mb-0 mt-1.5 text-xs text-error-fg">{errors.confirmPassword}</p>}
        </div>
        <button
          type="submit"
          disabled={loading || otp.length !== 6}
          className="auth-btn auth-btn--main"
        >
          {loading ? "Resetting..." : "Reset password"}
        </button>
      </form>
      <p className="auth-foot">
        <Link to="/forgot-password" className="auth-link">
          Request a new code
        </Link>
        {" · "}
        <Link to="/login" className="auth-link">
          Back to login
        </Link>
      </p>
    </AuthLayout>
  );
};

export default ResetPassword;
