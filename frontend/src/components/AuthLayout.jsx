import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  CreditCard,
  Headset,
  Warning as AlertCircle,
} from "@phosphor-icons/react";
import logo from "../logo.png";

export const AUTH_INPUT_CLASS =
  "w-full h-12 bg-[#F7F7F7] focus:bg-white border border-[#E5E5E5] rounded-xl pl-11 pr-4 text-sm text-[#111111] placeholder-[#999999] focus:outline-none focus:border-[#E00000] transition";

/**
 * Shared white card shell with header and inline error banner for auth forms.
 */
export function AuthCard({ title, subtitle, error, children }) {
  return (
    <div className="w-full max-w-[440px] bg-white border border-[#E5E5E5] rounded-2xl shadow-sm p-6 sm:p-9">
      {title && (
        <div className="mb-6 pb-4 border-b border-[#EEEEEE] select-none">
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-[#111111]">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#666666] mt-1.5 leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-xl px-3.5 py-3 mb-5 text-xs text-red-700 font-semibold"
        >
          <AlertCircle weight="bold" className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {children}
    </div>
  );
}

/**
 * AuthLayout — shared shell for all authentication pages.
 */
export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col font-sans bg-[#F8F8F8] text-[#111111]">
      {/* ── MINIMAL AUTH HEADER ─────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-white border-b border-[#E5E5E5]">
        <div className="max-w-[1100px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between">
          {/* Logo */}
          <Link
            to="/"
            className="flex items-center gap-2.5 select-none"
            aria-label="CG39 — Go to homepage"
          >
            <img
              src={logo}
              alt="CG39"
              loading="lazy"
              decoding="async"
              className="w-8 h-8 object-contain"
            />
            <div className="leading-none">
              <span className="block text-base font-black uppercase tracking-tight text-[#111111]">
                CG<span className="text-[#E00000]">39</span>
              </span>
            </div>
          </Link>

          {/* Back to Store */}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#555555] hover:text-[#111111] hover:bg-[#F5F5F5] border border-transparent hover:border-[#E5E5E5] px-3 py-2 rounded-xl transition min-h-[38px]"
            aria-label="Return to storefront"
          >
            <ArrowLeft weight="bold" className="w-3.5 h-3.5" />
            <span>Back to Store</span>
          </Link>
        </div>
      </header>

      {/* ── MAIN CONTENT AREA ───────────────────────────────── */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 sm:py-12">
        {/* Page content (the auth card) */}
        <div className="w-full flex flex-col items-center">
          {children}
        </div>

        {/* ── TRUST MICRO-ROW ─────────────────────────────── */}
        <div className="w-full max-w-[440px] grid grid-cols-3 gap-2 sm:gap-2.5 mt-5 select-none">
          {[
            { icon: ShieldCheck, label: "Secure Checkout" },
            { icon: CreditCard, label: "UPI Payment" },
            { icon: Headset, label: "24/7 Support" },
          ].map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="bg-white border border-[#E5E5E5] rounded-xl py-2.5 px-2 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 text-center text-[11px] font-semibold text-[#555555]"
            >
              <Icon weight="regular" className="w-4 h-4 text-[#E00000] shrink-0" />
              <span className="leading-tight">{label}</span>
            </div>
          ))}
        </div>
      </main>

      {/* ── MINIMAL AUTH FOOTER ─────────────────────────────── */}
      <footer className="border-t border-[#E5E5E5] bg-white py-4 px-5">
        <div className="max-w-[1100px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs">
          <span className="text-[#777777] font-medium text-center sm:text-left">
            © 2026 CG39 Game Store. All rights reserved.
          </span>
          <div className="flex items-center gap-5">
            {[
              { label: "Terms & Refunds", to: "/terms" },
              { label: "Privacy Policy", to: "/privacy" },
            ].map(({ label, to }) => (
              <Link
                key={to}
                to={to}
                className="font-semibold text-[#555555] hover:text-[#E00000] transition"
              >
                {label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
