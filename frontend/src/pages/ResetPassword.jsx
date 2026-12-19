import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { toast } from "sonner";
import {
  Eye,
  EyeSlash as EyeOff,
  LockSimple,
  LockSimpleOpen,
  Warning as AlertCircle,
  ArrowLeft,
} from "@phosphor-icons/react";
import AuthLayout, { AuthCard } from "../components/AuthLayout";

const inputCls =
  "w-full bg-[#F7F7F7] border border-[#E5E5E5] rounded-xl pl-11 pr-12 text-sm text-[#111111] placeholder-[#BBBBBB] focus:outline-none focus:border-[#E00000] transition";

export default function ResetPassword() {
  const [password, setPassword]           = useState("");
  const [confirmPassword, setConfirm]     = useState("");
  const [showPassword, setShowPass]       = useState(false);
  const [showConfirm, setShowConfirm]     = useState(false);
  const [loading, setLoading]             = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [linkError, setLinkError]         = useState("");
  const [error, setError]                 = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const urlErr =
      searchParams.get("error_description") ||
      hashParams.get("error_description") ||
      searchParams.get("error") ||
      hashParams.get("error");

    if (urlErr) {
      setLinkError("This password reset link is invalid, expired, or has already been used. Please request a new one.");
      setCheckingSession(false);
      return () => { active = false; };
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === "PASSWORD_RECOVERY" || (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION"))) {
        setLinkError("");
        setCheckingSession(false);
      }
    });

    const verifySession = async () => {
      const tokenHash = searchParams.get("token_hash");
      const linkType = searchParams.get("type");
      if (tokenHash && linkType === "recovery") {
        await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" }).catch(() => {});
      }

      const hasUrlToken =
        searchParams.has("code") ||
        Boolean(tokenHash) ||
        hashParams.has("access_token") ||
        hashParams.get("type") === "recovery";

      // Allow Supabase URL/hash session detection a moment to finish
      if (hasUrlToken) {
        await new Promise((r) => setTimeout(r, 800));
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!active) return;

      if (!session) {
        setLinkError("This password reset link is invalid, expired, or has already been used. Please request a new one.");
      }
      setCheckingSession(false);
    };

    verifySession();

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      toast.error("Passwords do not match");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      toast.error("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    const { error: supaErr } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (supaErr) {
      const msg = supaErr.message || "Unable to update password. Please try again.";
      if (msg.toLowerCase().includes("session") || msg.toLowerCase().includes("expired")) {
        setLinkError("Your recovery session has expired. Please request a new password reset link.");
      } else {
        setError(msg);
      }
      toast.error(msg);
    } else {
      await supabase.auth.signOut().catch(() => {});
      toast.success("Password updated successfully! Please sign in.");
      navigate("/login");
    }
  };

  if (checkingSession) {
    return (
      <AuthLayout>
        <AuthCard title="Verifying Link" subtitle="Checking your password reset session…">
          <div className="flex justify-center py-6">
            <div className="w-8 h-8 rounded-full border-[3px] border-[#E5E5E5] border-t-[#E00000] animate-spin" />
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  if (linkError) {
    return (
      <AuthLayout>
        <AuthCard title="Invalid or Expired Link" error={linkError}>
          <div className="flex flex-col gap-3">
            <Link
              to="/forgot-password"
              className="w-full h-12 bg-[#E00000] hover:bg-[#CC0000] text-white rounded-xl text-xs font-extrabold uppercase tracking-wider transition flex items-center justify-center"
            >
              Request New Reset Link
            </Link>
            <Link
              to="/login"
              className="w-full h-11 bg-[#F7F7F7] hover:bg-[#EFEFEF] border border-[#E5E5E5] text-[#333333] rounded-xl text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-1.5"
            >
              <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </Link>
          </div>
        </AuthCard>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      {/* Auth card */}
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E7E7E7",
          borderRadius: 20,
          boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
          padding: "36px 36px 32px",
          width: "100%",
          maxWidth: 460,
        }}
        className="sm:px-10 px-6"
      >
        {/* Heading */}
        <div style={{ marginBottom: 24 }}>
          <h1
            style={{
              fontSize: 22,
              fontWeight: 900,
              textTransform: "uppercase",
              letterSpacing: "-0.3px",
              color: "#111111",
              margin: 0,
            }}
          >
            New Password
          </h1>
          <p style={{ fontSize: 12, color: "#888888", marginTop: 6, lineHeight: 1.6 }}>
            Create a strong new password for your CG39 account.
          </p>
        </div>

        {/* Inline error */}
        {error && (
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              background: "#FFF1F1",
              border: "1px solid #FFCCCC",
              borderRadius: 10,
              padding: "10px 14px",
              marginBottom: 20,
              fontSize: 12,
              color: "#CC0000",
              fontWeight: 600,
            }}
          >
            <AlertCircle weight="bold" style={{ width: 15, height: 15, marginTop: 1, flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleUpdate} noValidate style={{ display: "flex", flexDirection: "column", gap: 18 }}>

          {/* New Password */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label
              htmlFor="reset-new-password"
              style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "#888888" }}
            >
              New Password
            </label>
            <div style={{ position: "relative" }}>
              <LockSimple
                weight="regular"
                style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 16, height: 16, color: "#AAAAAA", pointerEvents: "none" }}
              />
              <input
                id="reset-new-password"
                type={showPassword ? "text" : "password"}
                placeholder="Minimum 6 characters"
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ height: 52, paddingLeft: 42, paddingRight: 48 }}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer",
                  color: "#AAAAAA", padding: 6,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  minWidth: 32, minHeight: 32,
                }}
              >
                {showPassword
                  ? <EyeOff weight="regular" style={{ width: 16, height: 16 }} />
                  : <Eye weight="regular" style={{ width: 16, height: 16 }} />}
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <label
              htmlFor="reset-confirm-password"
              style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.1em", color: "#888888" }}
            >
              Confirm Password
            </label>
            <div style={{ position: "relative" }}>
              <LockSimpleOpen
                weight="regular"
                style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", width: 16, height: 16, color: "#AAAAAA", pointerEvents: "none" }}
              />
              <input
                id="reset-confirm-password"
                type={showConfirm ? "text" : "password"}
                placeholder="Re-enter your password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirm(e.target.value)}
                style={{ height: 52, paddingLeft: 42, paddingRight: 48 }}
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                aria-label={showConfirm ? "Hide confirm password" : "Show confirm password"}
                style={{
                  position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                  background: "none", border: "none", cursor: "pointer",
                  color: "#AAAAAA", padding: 6,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  minWidth: 32, minHeight: 32,
                }}
              >
                {showConfirm
                  ? <EyeOff weight="regular" style={{ width: 16, height: 16 }} />
                  : <Eye weight="regular" style={{ width: 16, height: 16 }} />}
              </button>
            </div>
          </div>

          {/* Update button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              height: 52,
              background: loading ? "#CC0000" : "#FF0000",
              color: "#FFFFFF",
              border: "none",
              borderRadius: 12,
              fontSize: 13,
              fontWeight: 800,
              textTransform: "uppercase",
              letterSpacing: "0.08em",
              cursor: loading ? "not-allowed" : "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              opacity: loading ? 0.8 : 1,
              transition: "background 150ms",
              width: "100%",
              marginTop: 4,
            }}
            onMouseEnter={(e) => { if (!loading) e.currentTarget.style.background = "#CC0000"; }}
            onMouseLeave={(e) => { if (!loading) e.currentTarget.style.background = "#FF0000"; }}
          >
            {loading ? (
              <>
                <span
                  style={{
                    width: 16, height: 16,
                    border: "2.5px solid rgba(255,255,255,0.35)",
                    borderTopColor: "#FFFFFF",
                    borderRadius: "50%",
                    animation: "cg39-auth-spin 0.7s linear infinite",
                    flexShrink: 0,
                  }}
                />
                Updating…
              </>
            ) : (
              "Update Password"
            )}
          </button>

        </form>
      </div>

      {/* Back to Sign In */}
      <div style={{ marginTop: 20, textAlign: "center" }}>
        <Link
          to="/login"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            fontSize: 11,
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#888888",
            textDecoration: "none",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = "#111111")}
          onMouseLeave={(e) => (e.currentTarget.style.color = "#888888")}
        >
          <ArrowLeft weight="bold" style={{ width: 13, height: 13, color: "#FF0000" }} />
          Back to Sign In
        </Link>
      </div>

      <style>{`
        @keyframes cg39-auth-spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
      `}</style>
    </AuthLayout>
  );
}