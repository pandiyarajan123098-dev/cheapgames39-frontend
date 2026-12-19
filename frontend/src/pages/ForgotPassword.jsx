import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import ReCAPTCHA from "react-google-recaptcha";
import { supabase } from "../lib/supabase";
import { API_URL as API } from "../utils/apiCache";
import { toast } from "sonner";
import {
  Envelope as EnvelopeSimple,
  ArrowLeft,
  CheckCircle,
  CircleNotch as Loader2,
} from "@phosphor-icons/react";
import AuthLayout, { AuthCard, AUTH_INPUT_CLASS } from "../components/AuthLayout";

const recaptchaSiteKey =
  process.env.REACT_APP_RECAPTCHA_SITE_KEY ||
  "6LeIxAcTAAAAAJcZVRqyCQupg8m73n3VB13sg8g3";

export default function ForgotPassword() {
  const recaptchaRef = useRef(null);
  const [email, setEmail]         = useState("");
  const [loading, setLoading]     = useState(false);
  const [sent, setSent]           = useState(false);
  const [captchaToken, setCaptcha] = useState(null);
  const [error, setError]         = useState("");

  const handleReset = async (e) => {
    e?.preventDefault();
    setError("");

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError("Please enter your email address.");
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

      const { error: supaErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (supaErr) {
        setError("Unable to send reset link. Please try again.");
        toast.error("Unable to send reset link. Please try again.");
        setCaptcha(null);
        recaptchaRef.current?.reset();
      } else {
        setSent(true);
        toast.success("Password reset link sent. Check your email.");
      }
    } catch (err) {
      const errMsg = err.response?.data?.error || err.message || "Unable to send reset link. Please try again.";
      setError(errMsg);
      toast.error(errMsg);
      setCaptcha(null);
      recaptchaRef.current?.reset();
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <AuthCard
        title={!sent ? "Reset Password" : undefined}
        subtitle={!sent ? "Enter your account email and we'll send a reset link." : undefined}
        error={!sent ? error : undefined}
      >
        {!sent ? (
          <form onSubmit={handleReset} noValidate className="flex flex-col gap-4">
              {/* Email */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="reset-email"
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
                    id="reset-email"
                    type="email"
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    className={AUTH_INPUT_CLASS}
                  />
                </div>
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

              {/* Send button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full h-12 mt-1 bg-[#E00000] hover:bg-[#CC0000] disabled:opacity-60 text-white rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center gap-2 shadow-xs active:scale-[0.99]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Sending Reset Link…</span>
                  </>
                ) : (
                  <span>Send Reset Link</span>
                )}
              </button>
          </form>
        ) : (
          /* ── Sent state ── */
          <div className="text-center flex flex-col items-center gap-4 py-2 select-none">
            <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <CheckCircle weight="fill" className="w-7 h-7 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#111111]">
                Check Your Email
              </h2>
              <p className="text-xs sm:text-sm text-[#666666] mt-2 leading-relaxed">
                We&apos;ve sent a password reset link to{" "}
                <strong className="text-[#111111] break-all">{email}</strong>.
              </p>
              <p className="text-[11px] text-[#888888] mt-2 font-medium">
                Didn&apos;t see it? Check your spam or promotions folder.
              </p>
            </div>

            <div className="w-full flex flex-col gap-2.5 pt-2">
              <Link
                to="/login"
                className="w-full h-11 bg-[#E00000] hover:bg-[#CC0000] text-white rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center"
              >
                Return to Sign In
              </Link>
              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                className="w-full h-10 bg-white hover:bg-[#F5F5F5] border border-[#E5E5E5] text-[#555555] hover:text-[#111111] rounded-xl text-xs font-bold transition disabled:opacity-50"
              >
                {loading ? "Resending…" : "Resend Reset Link"}
              </button>
            </div>
          </div>
        )}
      </AuthCard>

      {/* Back to Sign In */}
      {!sent && (
        <div className="mt-5 text-center select-none">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#666666] hover:text-[#111111] transition"
          >
            <ArrowLeft weight="bold" className="w-3.5 h-3.5 text-[#E00000]" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
