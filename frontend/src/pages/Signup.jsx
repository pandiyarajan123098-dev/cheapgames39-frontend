import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import ReCAPTCHA from "react-google-recaptcha";
import {
  Eye,
  EyeSlash as EyeOff,
  Envelope as EnvelopeSimple,
  LockSimple,
  User,
  UserPlus,
  CircleNotch as Loader2,
} from "@phosphor-icons/react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { API_URL as API } from "../utils/apiCache";
import { toast } from "sonner";
import AuthLayout, { AuthCard, AUTH_INPUT_CLASS } from "../components/AuthLayout";

const recaptchaSiteKey =
  process.env.REACT_APP_RECAPTCHA_SITE_KEY ||
  "6LeIxAcTAAAAAJcZVRqyCQupg8m73n3VB13sg8g3";

const Signup = () => {
  const { signup, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const recaptchaRef = useRef(null);

  const [formData, setFormData] = useState({ full_name: "", email: "", password: "" });
  const [loading, setLoading]   = useState(false);
  const [showPassword, setShowPass] = useState(false);
  const [captchaToken, setCaptcha] = useState(null);
  const [error, setError]       = useState("");

  useEffect(() => {
    if (!authLoading && user) {
      navigate("/", { replace: true });
    }
  }, [authLoading, user, navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanName = formData.full_name.trim();
    const cleanEmail = formData.email.trim();
    if (!cleanName || !cleanEmail || !formData.password) {
      setError("Please fill in all fields.");
      return;
    }
    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    if (!captchaToken) {
      setError("Please complete the verification check.");
      toast.error("Please complete the verification check.");
      return;
    }

    setLoading(true);
    try {
      const verifyRes = await axios.post(`${API}/verify-captcha`, { token: captchaToken });
      if (!verifyRes.data?.success) {
        throw new Error("Captcha verification failed. Please try again.");
      }

      await signup(cleanEmail, formData.password, cleanName);
      toast.success("Account created successfully!");
      navigate("/");
    } catch (err) {
      const errMsg = err.response?.data?.error || err.message || "Signup failed";
      setError(err.message?.includes("Captcha") ? errMsg : "Unable to create account. Please check your details and try again.");
      toast.error(errMsg);
      setCaptcha(null);
      recaptchaRef.current?.reset();
      setLoading(false);
    }
  };

  /* ── Password strength (visual only) ─────────────────────── */
  const getStrength = (pw) => {
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 6)  score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    return Math.min(score, 3);
  };
  const strength = getStrength(formData.password);
  const strengthBarColors  = ["", "bg-red-500", "bg-amber-500", "bg-emerald-500"];
  const strengthTextColors = ["", "text-red-600", "text-amber-600", "text-emerald-600"];
  const strengthLabels     = ["", "Weak", "Fair", "Strong"];

  /* ── Render ───────────────────────────────────────────────── */
  return (
    <AuthLayout>
      <AuthCard
        title="Create Account"
        subtitle="Join CG39 to save games, checkout faster, and track deliveries."
        error={error}
      >
        {/* Form */}
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">

          {/* Full Name */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="signup-name"
              className="text-[11px] font-bold uppercase tracking-wider text-[#555555] select-none"
            >
              Full Name
            </label>
            <div className="relative group">
              <User
                weight="duotone"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#555555] group-focus-within:text-[#E00000] transition-colors pointer-events-none"
              />
              <input
                id="signup-name"
                type="text"
                name="full_name"
                required
                autoComplete="name"
                value={formData.full_name}
                onChange={handleChange}
                placeholder="Enter your full name"
                className={AUTH_INPUT_CLASS}
              />
            </div>
          </div>

          {/* Email */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="signup-email"
              className="text-[11px] font-bold uppercase tracking-wider text-[#555555] select-none"
            >
              Email Address
            </label>
            <div className="relative group">
              <EnvelopeSimple
                weight="duotone"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#555555] group-focus-within:text-[#E00000] transition-colors pointer-events-none"
              />
              <input
                id="signup-email"
                type="email"
                name="email"
                required
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="you@example.com"
                className={AUTH_INPUT_CLASS}
              />
            </div>
          </div>

          {/* Password */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="signup-password"
              className="text-[11px] font-bold uppercase tracking-wider text-[#555555] select-none"
            >
              Password
            </label>
            <div className="relative group">
              <LockSimple
                weight="duotone"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#555555] group-focus-within:text-[#E00000] transition-colors pointer-events-none"
              />
              <input
                id="signup-password"
                type={showPassword ? "text" : "password"}
                name="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={formData.password}
                onChange={handleChange}
                placeholder="Minimum 6 characters"
                className={`${AUTH_INPUT_CLASS} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 text-[#777777] hover:text-[#111111] rounded-lg transition flex items-center justify-center"
              >
                {showPassword
                  ? <EyeOff weight="duotone" className="w-4 h-4" />
                  : <Eye weight="duotone" className="w-4 h-4" />}
              </button>
            </div>

            {/* Password strength */}
            {formData.password.length > 0 && (
              <div className="flex items-center gap-2 mt-1 select-none">
                <div className="flex gap-1 flex-1">
                  {[1, 2, 3].map((lvl) => (
                    <div
                      key={lvl}
                      className={`h-1 flex-1 rounded-full transition-colors ${
                        strength >= lvl ? strengthBarColors[strength] : "bg-[#E5E5E5]"
                      }`}
                    />
                  ))}
                </div>
                {strength > 0 && (
                  <span className={`text-[10px] font-extrabold uppercase tracking-wider shrink-0 ${strengthTextColors[strength]}`}>
                    {strengthLabels[strength]}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* reCAPTCHA */}
          <div className="flex justify-center pt-1">
            <ReCAPTCHA
              ref={recaptchaRef}
              sitekey={recaptchaSiteKey}
              onChange={(token) => {
                setCaptcha(token);
                if (error) setError("");
              }}
              onExpired={() => setCaptcha(null)}
            />
          </div>

          {/* Create Account button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 mt-1 bg-[#E00000] hover:bg-[#CC0000] disabled:opacity-60 text-white rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-xs active:scale-[0.99]"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Creating Account…</span>
              </>
            ) : (
              <>
                <UserPlus weight="bold" className="w-4 h-4 shrink-0" />
                <span>Create Account</span>
              </>
            )}
          </button>

          <p className="text-[11px] text-[#777777] text-center leading-relaxed select-none">
            By signing up, you agree to our{" "}
            <Link to="/terms" className="text-[#444444] hover:text-[#111111] underline">Terms</Link>
            {" "}and{" "}
            <Link to="/privacy" className="text-[#444444] hover:text-[#111111] underline">Privacy Policy</Link>.
          </p>

          {/* Google sign-in temporarily disabled */}

        </form>
      </AuthCard>

      {/* Below-card link */}
      <p className="text-xs text-[#666666] mt-5 text-center select-none">
        Already have an account?{" "}
        <Link
          to="/login"
          className="text-[#E00000] hover:text-[#B50000] font-extrabold uppercase tracking-wider transition"
        >
          Sign In
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Signup;