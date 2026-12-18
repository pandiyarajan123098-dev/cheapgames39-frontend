import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { toast } from 'sonner';
import {
  Eye,
  EyeSlash as EyeOff,
  Envelope as EnvelopeSimple,
  LockSimple,
  SignIn as LogIn,
  CircleNotch as Loader2,
} from "@phosphor-icons/react";
import AuthLayout, { AuthCard, AUTH_INPUT_CLASS } from '../components/AuthLayout';

const Login = () => {
  const { login, user, loading: authLoading, authError, clearAuthError } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData]     = useState({ email: '', password: '' });
  const [loading, setLoading]       = useState(false);
  const [showPassword, setShowPass] = useState(false);
  const [error, setError]           = useState('');

  useEffect(() => {
    if (!authLoading && user && !loading) {
      navigate("/", { replace: true });
    }
  }, [authLoading, user, loading, navigate]);

  useEffect(() => {
    if (authError) {
      setError(authError);
      toast.error(authError);
      clearAuthError();
    }
  }, [authError, clearAuthError]);

  /* ── Handlers ─────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanEmail = formData.email.trim();
    if (!cleanEmail || !formData.password) {
      setError('Please enter your email and password.');
      return;
    }

    // reCAPTCHA verification temporarily disabled
    setLoading(true);
    try {
      await login(cleanEmail, formData.password);
      toast.success("Welcome back!");
      setTimeout(() => navigate("/"), 800);
    } catch (err) {
      const errMsg = err.response?.data?.error || err.message || "Invalid email or password";
      setError("Invalid email or password. Please check your details and try again.");
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  /* ── Render ───────────────────────────────────────────────── */
  return (
    <AuthLayout>
      <AuthCard
        title="Sign In"
        subtitle="Welcome back. Sign in to track orders and access your games."
        error={error}
      >
        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-email"
              className="text-[11px] font-bold uppercase tracking-wider text-[#555555] select-none"
            >
              Email Address
            </label>
            <div className="relative">
              <EnvelopeSimple
                weight="regular"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777777] pointer-events-none"
              />
              <input
                id="login-email"
                type="email"
                value={formData.email}
                onChange={(e) => {
                  setFormData({ ...formData, email: e.target.value });
                  if (error) setError('');
                }}
                required
                autoComplete="email"
                placeholder="you@example.com"
                className={AUTH_INPUT_CLASS}
              />
            </div>
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 select-none">
              <label
                htmlFor="login-password"
                className="text-[11px] font-bold uppercase tracking-wider text-[#555555]"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-[11px] font-bold text-[#666666] hover:text-[#E00000] transition"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <LockSimple
                weight="regular"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#777777] pointer-events-none"
              />
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                value={formData.password}
                onChange={(e) => {
                  setFormData({ ...formData, password: e.target.value });
                  if (error) setError('');
                }}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className={`${AUTH_INPUT_CLASS} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 text-[#777777] hover:text-[#111111] rounded-lg transition flex items-center justify-center"
              >
                {showPassword
                  ? <EyeOff weight="regular" className="w-4 h-4" />
                  : <Eye weight="regular" className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* reCAPTCHA temporarily disabled */}

          {/* Sign in button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 mt-1 bg-[#E00000] hover:bg-[#CC0000] disabled:opacity-60 text-white rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-xs active:scale-[0.99]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Signing In…</span>
              </>
            ) : (
              <>
                <LogIn weight="bold" className="w-4 h-4 shrink-0" />
                <span>Sign In</span>
              </>
            )}
          </button>

          {/* Google sign-in temporarily disabled */}

        </form>
      </AuthCard>

      {/* Below-card link */}
      <p className="text-xs text-[#666666] mt-5 text-center select-none">
        Don&apos;t have an account?{" "}
        <Link
          to="/signup"
          className="text-[#E00000] hover:text-[#B50000] font-extrabold uppercase tracking-wider transition"
        >
          Create Account
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;