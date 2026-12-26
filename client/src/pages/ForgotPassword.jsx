import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { forgotPassword } from "../services/api";
import toast from "react-hot-toast";
import AuthLayout from "../components/auth/AuthLayout";
import Seo from "../components/common/Seo";
import { toastError } from '../utils/toastError';

const Shell = ({ children }) => (
  <AuthLayout side="host" features={false}>
    <Seo title="Forgot password — Meeticulous" robots="noindex,nofollow" />
    {children}
  </AuthLayout>
);

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await forgotPassword({ email });
      setSent(true);
      toast.success("Reset code sent — check your email");
    } catch (err) {
      toastError(err, "Failed to send reset code");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <Shell>
        <div className="text-center">
          <div className="w-14 h-14 rounded-full bg-success-bg flex items-center justify-center mx-auto mb-4">
            <svg className="w-7 h-7 text-success-fg" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
          </div>
          <h1 className="auth-title">Check your email</h1>
          <p className="auth-sub">
            If <strong>{email}</strong> has an account, we've sent a 6-digit
            reset code. It expires in 10 minutes.
          </p>
          <button
            onClick={() => navigate("/reset-password", { state: { email } })}
            className="auth-btn auth-btn--main mt-6"
          >
            Enter reset code
          </button>
          <p className="auth-foot">
            Didn't get it?{" "}
            <button type="button" onClick={() => setSent(false)} className="auth-link">
              Try again
            </button>
          </p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className="auth-title">Forgot password?</h1>
      <p className="auth-sub">
        Enter your email and we'll send you a 6-digit code to reset your password.
      </p>
      <form onSubmit={handleSubmit} className="auth-body">
        <div>
          <label className="mt-label" htmlFor="forgot-email">Email</label>
          <div className="mt-input">
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="auth-btn auth-btn--main mt-6"
        >
          {loading ? "Sending..." : "Send reset code"}
        </button>
      </form>
      <p className="auth-foot">
        Remembered it?{" "}
        <Link to="/login" className="auth-link">
          Back to login
        </Link>
      </p>
    </Shell>
  );
};

export default ForgotPassword;
