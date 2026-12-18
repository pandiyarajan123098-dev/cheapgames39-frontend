import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import {
  User as UserRound,
  ShoppingBag,
  SignOut as LogOut,
  ArrowRight,
  Calendar,
  Key,
  ShieldCheck,
  TrendUp as TrendingUp,
  Package as PackageOpen,
  CheckCircle as CheckCircle2,
  Package,
  Envelope as Mail,
  CreditCard
} from "@phosphor-icons/react";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { FaWhatsapp } from "react-icons/fa";
import { getWhatsAppOrderUrl, WHATSAPP_SUPPORT_NUMBER } from "../utils/whatsapp";
import { PlatformBadge } from "../components/PlatformBadge";
import { cachedGet, openInNewTab } from "../utils/apiCache";

const API = `${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api`;

/* ─── Status badge helpers ────────────────────────────────────────── */
const getOrderStatusDisplay = (status, paymentStatus) => {
  const s = (status || "").toLowerCase();
  const p = (paymentStatus || "").toLowerCase();

  if (s === "cancelled") {
    return { label: "Cancelled", cls: "bg-red-50 text-red-700 border-red-200" };
  }
  if (s === "refunded") {
    return { label: "Refunded", cls: "bg-purple-50 text-purple-700 border-purple-200" };
  }
  if (s === "completed") {
    return { label: "Completed", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (s === "delivery") {
    return { label: "Digital Delivery", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
  }
  if (s === "processing" || p === "verified") {
    return { label: "Processing", cls: "bg-blue-50 text-blue-700 border-blue-200" };
  }
  if (p === "verification_pending" || p === "submitted") {
    return { label: "Awaiting Verification", cls: "bg-amber-50 text-amber-700 border-amber-200" };
  }
  if (p === "rejected" || p === "failed") {
    return { label: "Payment Rejected", cls: "bg-red-50 text-red-700 border-red-200" };
  }
  return { label: "Payment Pending", cls: "bg-amber-50 text-amber-700 border-amber-200" };
};

/* ─── Skeleton ────────────────────────────────────────────────────── */
const Skeleton = ({ className = "" }) => (
  <div className={`animate-pulse bg-[#E5E5E5] rounded-xl ${className}`} />
);

/* ─── Main component ──────────────────────────────────────────────── */
export default function Dashboard() {
  const { user, accessToken, logout, logoutLoading } = useAuth();
  const navigate = useNavigate();

  const [orders,           setOrders]           = useState([]);
  const [loading,          setLoading]          = useState(true);
  const [recommendedGames, setRecommendedGames] = useState([]);
  const [activeTab,        setActiveTab]        = useState("orders");

  /* ── Redirect guest ── */
  useEffect(() => {
    if (!user && !loading) {
      navigate("/login");
    }
  }, [user, loading, navigate]);

  /* ── Fetch data (existing logic, preserved exactly) ── */
  useEffect(() => {
    const fetchData = async () => {
      if (!user || !accessToken) return;
      try {
        setLoading(true);

        const ordersRes = await axios.get(`${API}/orders/user`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const fetchedOrders = ordersRes.data || [];
        setOrders(fetchedOrders);

        const storageKey = `cg39_recent_${user.id}`;
        let recent = [];
        try {
          const raw = localStorage.getItem(storageKey);
          recent = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(recent)) recent = [];
        } catch (e) {
          console.warn("[Dashboard] localStorage parse error:", e);
        }
        const allGames = (await cachedGet(`${API}/games`)) || [];

        const recentCatIds = recent.map((r) => {
          const match = allGames.find((g) => String(g.id) === String(r.id));
          return match ? match.category_id : null;
        }).filter(Boolean);

        const recentIds = recent.map((r) => String(r.id));
        const scored = allGames
          .filter((g) => g.in_stock !== false && !recentIds.includes(String(g.id)))
          .map((g) => {
            let score = 0;
            if (recentCatIds.includes(g.category_id)) score += 5;
            if (g.is_new) score += 1;
            if (g.is_bundle) score += 2;
            return { game: g, score };
          })
          .filter((item) => item.score > 0);

        scored.sort((a, b) => b.score - a.score);
        setRecommendedGames(scored.slice(0, 4).map((item) => item.game));
      } catch (err) {
        console.error("Dashboard data load error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user, accessToken]);

  /* ── Derived stats from real data ── */
  const stats = useMemo(() => {
    const completed = orders.filter(
      (o) => o.status === "completed" || o.status === "delivered"
    ).length;
    const totalSpent = orders
      .filter((o) => o.status !== "cancelled")
      .reduce((sum, o) => sum + (o.total_price || 0), 0);
    return { total: orders.length, completed, totalSpent };
  }, [orders]);

  /* ── Logout handler ── */
  const handleLogout = async () => {
    try {
      await logout();
      navigate("/");
      toast.success("Logged out successfully");
    } catch {
      toast.error("Logout failed — please try again");
    }
  };

  const displayName = user?.user_metadata?.full_name || user?.email?.split("@")[0] || "Gamer";
  const formatDate = (d) =>
    new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

  const TABS = [
    { id: "orders",  label: "Orders",  icon: Package },
    { id: "account", label: "Account", icon: UserRound },
  ];

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans animate-page-section">
      <div className="max-w-[1200px] mx-auto flex flex-col gap-6">

        {/* ── BREADCRUMB ── */}
        <Breadcrumbs paths={[{ label: "My Account" }]} />

        {/* ── ACCOUNT HEADER ── */}
        <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center shrink-0">
            <UserRound className="w-7 h-7 text-[#111111]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] text-[#777777] uppercase font-bold tracking-widest select-none">My Account</p>
            <h1 className="text-xl sm:text-3xl font-black uppercase tracking-tight text-[#111111] mt-1 leading-tight select-none truncate">
              Welcome back, <span className="text-[#E00000]">{displayName}</span>
            </h1>
            <p className="text-xs text-[#666666] mt-1 select-none">
              {user?.email || "Manage your orders, wishlist, and account details."}
            </p>
          </div>
          <button
            onClick={handleLogout}
            disabled={logoutLoading}
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#444444] hover:text-[#111111] bg-white border border-[#E5E5E5] hover:border-[#CCCCCC] hover:bg-[#F5F5F5] px-4 py-2.5 rounded-xl transition min-h-[42px] shrink-0 disabled:opacity-50"
            aria-label="Log out of your account"
          >
            <LogOut className="w-4 h-4" />
            {logoutLoading ? "Logging out…" : "Log Out"}
          </button>
        </div>

        {/* ── QUICK STATS ── */}
        {!loading && (
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[
              { label: "Orders",    value: stats.total,                    icon: ShoppingBag, color: "text-[#444444]" },
              { label: "Completed", value: stats.completed,                icon: CheckCircle2, color: "text-emerald-600" },
              { label: "Spent",     value: `₹${stats.totalSpent.toLocaleString()}`, icon: Key, color: "text-[#E00000]" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="bg-white border border-[#E5E5E5] rounded-2xl p-3.5 sm:p-5 flex flex-col gap-2 shadow-xs select-none">
                <div className="w-8 h-8 rounded-lg bg-[#F5F5F5] border border-[#EBEBEB] flex items-center justify-center">
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <span className="text-lg sm:text-2xl font-black text-[#111111] leading-none tabular-nums truncate">{value}</span>
                <span className="text-[10px] text-[#777777] uppercase font-bold tracking-wider">{label}</span>
              </div>
            ))}
          </div>
        )}
        {loading && (
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {[0,1,2].map(i => <Skeleton key={i} className="h-24" />)}
          </div>
        )}

        {/* ── ACCOUNT NAVIGATION TABS ── */}
        <div className="grid grid-cols-2 sm:flex gap-1.5 bg-white border border-[#E5E5E5] rounded-2xl p-1.5 shadow-xs">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`min-w-0 flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 px-1.5 sm:px-5 py-2.5 rounded-xl text-[11px] sm:text-xs font-bold uppercase tracking-normal sm:tracking-wider transition whitespace-nowrap min-h-[40px] ${
                activeTab === id
                  ? "bg-[#E00000] text-white shadow-xs"
                  : "text-[#555555] hover:text-[#111111] hover:bg-[#F5F5F5]"
              }`}
              aria-label={`Switch to ${label} tab`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${activeTab === id ? "text-white" : ""}`} />
              <span className={`truncate ${activeTab === id ? "text-white" : ""}`}>{label}</span>
            </button>
          ))}
        </div>

        {/* ── TAB: ORDERS ── */}
        {activeTab === "orders" && (
          <div className="flex flex-col gap-5" id="order-history">
            <div className="flex items-center justify-between gap-2 select-none">
              <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#111111] flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#444444]" />
                <span>Order History</span>
                {!loading && <span className="text-[#777777] font-bold text-sm">({orders.length})</span>}
              </h2>
            </div>

            {/* Loading skeletons */}
            {loading && (
              <div className="flex flex-col gap-4">
                {[0,1,2].map(i => <Skeleton key={i} className="h-36" />)}
              </div>
            )}

            {/* Order cards */}
            {!loading && orders.length > 0 && (
              <div className="flex flex-col gap-4">
                {orders.map((ord) => {
                  const st = getOrderStatusDisplay(ord.status, ord.payment_status);
                  const isDelivered = ord.status === "completed" || ord.status === "delivery";
                  const itemCount = ord.order_items?.length || 0;
                  const firstItem = ord.order_items?.[0];
                  const firstTitle = firstItem?.games?.title || "Game";
                  const firstPlatform = firstItem?.games?.platforms || firstItem?.games?.platform || firstItem?.platform_name;
                  const previewLabel = itemCount > 1
                    ? `${firstTitle} + ${itemCount - 1} more`
                    : firstTitle;

                  return (
                    <div
                      key={ord.id}
                      className="bg-white border border-[#E5E5E5] hover:border-[#CCCCCC] rounded-2xl p-4 sm:p-6 transition shadow-xs select-none"
                    >
                      {/* Order header row */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-[#EEEEEE] mb-4">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs sm:text-sm text-[#111111] font-black select-all">
                              #{ord.id.substring(0, 8).toUpperCase()}
                            </span>
                            <span className="text-[#CCCCCC]">·</span>
                            <span className="inline-flex items-center gap-1 text-xs text-[#666666] font-medium">
                              <Calendar className="w-3.5 h-3.5 text-[#888888]" />
                              {formatDate(ord.created_at)}
                            </span>
                          </div>
                        </div>
                        <span className={`text-[10px] px-2.5 py-1 rounded-full font-extrabold uppercase tracking-wider border shrink-0 ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>

                      {/* Compact item preview */}
                      <div className="flex gap-3.5 items-center mb-4">
                        {firstItem?.games?.image_url && (
                          <img
                            src={firstItem.games.image_url}
                            alt={firstTitle}
                            loading="lazy"
                            decoding="async"
                            className="w-12 h-16 object-cover rounded-xl shrink-0 bg-[#F5F5F5] border border-[#EEEEEE]"
                          />
                        )}
                        <div className="flex-1 min-w-0 flex flex-col gap-1">
                          <h4 className="text-sm font-bold text-[#111111] truncate leading-snug">{previewLabel}</h4>
                          <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-[#666666]">
                            {firstItem && (
                              <PlatformBadge
                                platform={firstPlatform}
                                showName={true}
                                imgSize="w-3.5 h-3.5"
                                className="text-[#555555]"
                              />
                            )}
                            <span className="text-[#CCCCCC]">·</span>
                            <span className="font-medium text-[#666666]">{itemCount} item{itemCount !== 1 ? "s" : ""}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-[#777777] block">Total</span>
                          <span className="text-base font-black text-[#111111]">₹{(ord.total_price || 0).toLocaleString()}</span>
                        </div>
                      </div>

                      {/* Delivered notice */}
                      {isDelivered && (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex gap-2.5 items-start mb-4">
                          <Key className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wider">Delivery Complete</p>
                            <p className="text-xs text-emerald-800/80 mt-0.5">Open Order Details to view your game credentials.</p>
                          </div>
                        </div>
                      )}

                      {/* CTAs */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[#EEEEEE]">
                        <button
                          onClick={() => navigate(`/order-status?id=${ord.id}`)}
                          className="flex items-center justify-center gap-1.5 bg-white hover:bg-[#F5F5F5] border border-[#E5E5E5] hover:border-[#CCCCCC] text-[#111111] rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition min-h-[40px]"
                          aria-label={`Open order details for order ${ord.id}`}
                        >
                          <span>View Details</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </button>

                        {(ord.payment_status === "pending" || ord.payment_status === "rejected") && (
                          <button
                            onClick={() => {
                              sessionStorage.setItem("cg39_checkout_step", "2");
                              sessionStorage.setItem("cg39_checkout_order_id", ord.id);
                              sessionStorage.setItem("cg39_checkout_game_ids", JSON.stringify(ord.order_items?.map(i => i.game_id) || []));
                              navigate(`/checkout?order_id=${ord.id}`);
                            }}
                            className="flex items-center justify-center gap-1.5 bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider transition min-h-[40px]"
                          >
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span>{ord.payment_status === "rejected" ? "Resubmit Payment" : "Complete Payment"}</span>
                          </button>
                        )}

                        <button
                          onClick={() => openInNewTab(getWhatsAppOrderUrl(ord))}
                          className="flex items-center justify-center gap-1.5 bg-white hover:bg-[#F5F5F5] border border-[#E5E5E5] text-[#333333] rounded-xl px-3.5 py-2 text-xs font-bold uppercase tracking-wider transition min-h-[40px]"
                          aria-label="WhatsApp Support for this order"
                          title="Contact support on WhatsApp for this order"
                        >
                          <FaWhatsapp className="w-3.5 h-3.5 text-[#25D366]" />
                          <span>WhatsApp</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Empty state */}
            {!loading && orders.length === 0 && (
              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-10 sm:p-12 text-center flex flex-col items-center gap-4 shadow-xs select-none">
                <div className="w-14 h-14 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center">
                  <PackageOpen className="w-7 h-7 text-[#777777]" />
                </div>
                <div>
                  <h3 className="text-base font-black uppercase tracking-tight text-[#111111] mb-1">No Orders Yet</h3>
                  <p className="text-xs text-[#666666] max-w-xs mx-auto leading-relaxed">
                    Your next game is waiting. Browse the store and grab your first title.
                  </p>
                </div>
                <button
                  onClick={() => navigate("/games")}
                  className="bg-[#E00000] hover:bg-[#F00000] text-white px-6 py-3 rounded-xl font-bold text-xs uppercase tracking-wider transition min-h-[44px]"
                >
                  Browse Games
                </button>
              </div>
            )}

            {/* Recommended section (if data available) */}
            {!loading && recommendedGames.length > 0 && (
              <div className="flex flex-col gap-4 mt-2">
                <h3 className="text-sm font-black uppercase tracking-tight text-[#111111] flex items-center gap-2 select-none">
                  <TrendingUp className="w-4 h-4 text-[#555555]" /> Recommended For You
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                  {recommendedGames.map((g) => (
                    <div
                      key={g.id}
                      onClick={() => navigate(`/games/${g.id}`)}
                      className="cursor-pointer bg-white border border-[#E5E5E5] hover:border-[#CCCCCC] rounded-2xl p-3 flex flex-col gap-2.5 transition shadow-xs hover:-translate-y-0.5"
                    >
                      <img
                        src={g.image_url}
                        alt={g.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full aspect-[3/4] object-cover rounded-xl bg-[#F5F5F5]"
                      />
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-[#111111] truncate leading-tight">{g.title}</h4>
                        <span className="text-xs text-[#E00000] font-black block mt-1">₹{g.price}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── TAB: ACCOUNT ── */}
        {activeTab === "account" && (
          <div className="flex flex-col gap-5">
            <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-[#111111] flex items-center gap-2 select-none">
              <UserRound className="w-5 h-5 text-[#444444]" /> Account Information
            </h2>

            {/* Profile card */}
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4">
              <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="bg-[#F8F8F8] border border-[#EEEEEE] rounded-xl p-3.5 flex flex-col gap-1">
                  <span className="text-[10px] text-[#777777] uppercase font-bold tracking-widest select-none">Display Name</span>
                  <span className="text-[#111111] font-bold">{user?.user_metadata?.full_name || displayName || "—"}</span>
                </div>
                <div className="bg-[#F8F8F8] border border-[#EEEEEE] rounded-xl p-3.5 flex flex-col gap-1">
                  <span className="text-[10px] text-[#777777] uppercase font-bold tracking-widest select-none">Email Address</span>
                  <span className="flex items-center gap-1.5 text-[#111111] font-semibold break-all">
                    <Mail className="w-3.5 h-3.5 text-[#666666] shrink-0" />
                    {user?.email || "—"}
                  </span>
                </div>
              </div>

              <div className="border-t border-[#EEEEEE] pt-3.5 flex items-center gap-2 text-xs text-emerald-700 font-bold select-none">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Secured Account</span>
              </div>
            </div>

            {/* Support card */}
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center gap-4 select-none">
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-black uppercase tracking-tight text-[#111111] mb-1">Need Help?</h3>
                <p className="text-xs text-[#666666] leading-relaxed">
                  Have a question about an order or game? Our support team is available on WhatsApp.
                </p>
              </div>
              <button
                onClick={() => {
                  const msg = `Hi CG39 support, I need help with my account (${user?.email}).`;
                  openInNewTab(`https://wa.me/${WHATSAPP_SUPPORT_NUMBER}?text=${encodeURIComponent(msg)}`);
                }}
                className="flex items-center gap-2 bg-white hover:bg-[#F5F5F5] border border-[#E5E5E5] text-[#111111] rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition shrink-0 min-h-[44px]"
                aria-label="Contact support via WhatsApp"
              >
                <FaWhatsapp className="w-4 h-4 text-[#25D366]" /> Contact Support
              </button>
            </div>

            {/* Logout */}
            <button
              onClick={handleLogout}
              disabled={logoutLoading}
              className="flex items-center justify-center gap-2 w-full bg-white border border-[#E5E5E5] hover:border-[#CCCCCC] hover:bg-[#F5F5F5] text-[#333333] hover:text-[#111111] rounded-xl py-3.5 text-xs font-bold uppercase tracking-wider transition min-h-[48px] disabled:opacity-50"
              aria-label="Log out of your account"
            >
              <LogOut className="w-4 h-4" />
              {logoutLoading ? "Logging out…" : "Log Out"}
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
