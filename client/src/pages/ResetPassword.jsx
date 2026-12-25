import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { resetPassword } from "../services/api";
import toast from "react-hot-toast";
import OtpSlots, { useOtpAnswer } from "../components/common/OtpSlots";
import { toastError } from "../utils/toastError";
import AuthBrandPanel from "../components/auth/AuthBrandPanel";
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
    <div className="relative grid h-[100dvh] w-full overflow-hidden lg:grid-cols-[1.05fr_1fr]">
      <Seo title="Reset password — Meeticulous" robots="noindex,nofollow" />
      <AuthBrandPanel
        title={<>Almost there.<br /><span className="text-primary-light">Set a new password.</span></>}
        subtitle="Enter the 6-digit code from your email and choose a new password — then you’re back in."
        points={["Secure reset", "Code expires in 10 min", "8+ chars, 1 upper, 1 number"]}
      />
      <div className="relative z-10 flex flex-col items-center justify-center overflow-y-auto px-5 py-4">
      <div className="w-full max-w-md p-6 sm:p-8">
        <Link to="/" aria-label="Meeticulous — home" className="mb-5 block w-fit lg:hidden"><img src="/brand/ee-rounded-primary.svg" alt="" className="h-11 w-11" /></Link>
        <h1 className="font-display text-maroon text-2xl font-bold mb-2">Reset password</h1>
        <p className="mb-6 text-sm text-muted">
          Enter the 6-digit code from your email and choose a new password.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              type="email"
              required
              className="fb-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <label htmlFor="reset-code" className="block text-sm font-medium mb-1">Reset code</label>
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
            <label htmlFor="reset-new" className="block text-sm font-medium mb-1">
              New password
            </label>
            <input
              id="reset-new"
              type="password"
              required
              minLength={8}
              className="fb-input"
              value={newPassword}
              onChange={(e) => { setNewPassword(e.target.value); setErrors({}); }}
              placeholder="8+ chars, 1 uppercase, 1 number"
              aria-invalid={!!errors.newPassword || undefined}
              aria-describedby="reset-new-error"
            />
            {errors.newPassword && <p id="reset-new-error" role="alert" className="mb-0 mt-1.5 text-xs text-error-fg">{errors.newPassword}</p>}
          </div>
          <div>
            <label htmlFor="reset-again" className="block text-sm font-medium mb-1">
              Confirm new password
            </label>
            <input
              id="reset-again"
              type="password"
              required
              className="fb-input"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setErrors({}); }}
              placeholder="Repeat new password"
              aria-invalid={!!errors.confirmPassword || undefined}
              aria-describedby="reset-again-error"
            />
            {errors.confirmPassword && <p id="reset-again-error" role="alert" className="mb-0 mt-1.5 text-xs text-error-fg">{errors.confirmPassword}</p>}
          </div>
          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="btn w-full bg-primary text-white py-2.5 text-sm font-medium hover:bg-primary-dark disabled:opacity-50"
          >
            {loading ? "Resetting..." : "Reset password"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-muted">
          <Link to="/forgot-password" className="text-primary hover:underline">
            Request a new code
          </Link>
          {" · "}
          <Link to="/login" className="text-primary hover:underline">
            Back to login
          </Link>
        </p>
      </div>
      </div>
    </div>
  );
};

export default ResetPassword;
