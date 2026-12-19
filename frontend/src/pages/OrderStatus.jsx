import React, { useState, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";
import {
  ShoppingBag,
  MagnifyingGlass as Search,
  CheckCircle as CheckCircle2,
  Clock as Clock3,
  Warning as AlertTriangle,
  ArrowLeft,
  Hash,
  Copy,
  Check,
  User,
  Envelope as Mail,
  Phone,
  ShieldCheck,
  Package as PackageCheck,
  Key as KeyRound,
  Eye,
  EyeSlash as EyeOff,
  CreditCard,
  Lock as LockKeyhole,
  ArrowClockwise as RefreshCw,
  CircleNotch as Loader2
} from "@phosphor-icons/react";
import { FaWhatsapp } from "react-icons/fa";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { getWhatsAppOrderUrl } from "../utils/whatsapp";
import { PlatformBadge, getPlatformAccountType } from "../components/PlatformBadge";
import { openInNewTab, API_URL as API } from "../utils/apiCache";

/* ─── Status helpers ─────────────────────────────────────────────── */
const getStatusDisplay = (status, paymentStatus) => {
  const s = (status || "").toLowerCase();
  const p = (paymentStatus || "").toLowerCase();

  if (s === "cancelled") return {
    text: "Order Cancelled", stepIndex: 0,
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    icon: <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />,
  };
  if (s === "refunded") return {
    text: "Order Refunded", stepIndex: 0,
    badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    icon: <AlertTriangle className="w-4 h-4 text-purple-600 shrink-0" />,
  };
  if (s === "completed") return {
    text: "Order Completed", stepIndex: 6,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
  };
  if (s === "delivery") return {
    text: "Digital Delivery Released", stepIndex: 5,
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
  };
  if (s === "processing" || p === "verified") return {
    text: "Processing Order", stepIndex: 4,
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    icon: <Clock3 className="w-4 h-4 text-blue-600 shrink-0" />,
  };
  if (p === "verification_pending" || p === "submitted") return {
    text: "Awaiting Payment Verification", stepIndex: 3,
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    icon: <Clock3 className="w-4 h-4 text-amber-600 shrink-0" />,
  };
  if (p === "rejected" || p === "failed") return {
    text: "Payment Rejected", stepIndex: 2,
    badgeClass: "bg-red-50 text-red-700 border-red-200",
    icon: <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />,
  };
  return {
    text: "Payment Pending", stepIndex: 2,
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    icon: <Clock3 className="w-4 h-4 text-amber-600 shrink-0" />,
  };
};

const TIMELINE_STEPS = [
  { icon: ShoppingBag,  label: "Order Created",     desc: "Order received and registered",             idx: 1 },
  { icon: CreditCard,   label: "Payment Submitted",  desc: "Payment reference received and queued",     idx: 2 },
  { icon: ShieldCheck,  label: "Payment Verified",   desc: "Bank verification completed",               idx: 3 },
  { icon: PackageCheck, label: "Processing",         desc: "Order is being prepared",                   idx: 4 },
  { icon: KeyRound,     label: "Digital Delivery",   desc: "Credentials being configured",              idx: 5 },
  { icon: CheckCircle2, label: "Completed",          desc: "Order complete — credentials available",    idx: 6 },
];

/* ─── Copy button ────────────────────────────────────────────────── */
const CopyButton = ({ text, label = "Copy", className = "" }) => {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      className={`flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border transition-all duration-150 min-h-[32px] shrink-0 ${
        copied
          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
          : "bg-white border-[#E5E5E5] text-[#555555] hover:text-[#111111] hover:border-[#D4D4D4] hover:bg-[#F5F5F5]"
      } ${className}`}
    >
      {copied
        ? <><Check className="w-3 h-3" /><span>Copied</span></>
        : <><Copy className="w-3 h-3" /><span>Copy</span></>
      }
    </button>
  );
};

/* ─── Skeleton ───────────────────────────────────────────────────── */
const Skeleton = ({ className = "" }) => (
  <div className={`animate-pulse bg-[#E5E5E5] rounded-xl ${className}`} />
);

/* ─── OrderStatus component ─────────────────────────────────────── */
const OrderStatus = () => {
  const { accessToken }  = useAuth();
  const location         = useLocation();
  const navigate         = useNavigate();

  const queryParams  = new URLSearchParams(location.search);
  const urlOrderId   = queryParams.get("id") || "";

  const [orderId,          setOrderId]          = useState(urlOrderId);
  const [order,            setOrder]            = useState(null);
  const [loading,          setLoading]          = useState(false);
  const [searched,         setSearched]         = useState(false);
  const [error,            setError]            = useState(null);
  const [showCredentials,  setShowCredentials]  = useState(false);

  const fetchOrderDetails = useCallback(async (idToFetch) => {
    if (!idToFetch.trim()) {
      toast.error("Please enter a valid Order ID");
      return;
    }
    setLoading(true);
    setSearched(true);
    setError(null);
    try {
      const res = await axios.get(`${API}/orders/${idToFetch.trim()}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      setOrder(res.data);
      setOrderId(idToFetch.trim());
    } catch (err) {
      console.error("Fetch order details error:", err);
      const status = err.response?.status;
      if (status === 404) {
        setError("not_found");
        toast.error("Order not found or access denied.");
      } else if (status === 401) {
        toast.error("Please log in to view this order.");
        navigate("/login");
      } else {
        setError("generic");
        toast.error("Failed to load order details");
      }
      setOrder(null);
    } finally {
      setLoading(false);
    }
  }, [accessToken, navigate]);

  useEffect(() => {
    if (urlOrderId && accessToken) {
      fetchOrderDetails(urlOrderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlOrderId, accessToken]);

  /* ── Computed ── */
  const statusInfo  = order ? getStatusDisplay(order.status, order.payment_status) : null;
  const isDelivered = order && (order.status === "delivery" || order.status === "completed");
  const steamTotal  = order?.order_items?.reduce(
    (sum, i) => sum + (i.games?.steam_price || 0) * i.quantity, 0
  ) || 0;
  const savings = steamTotal - (order?.total_price || 0);

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit", month: "short", year: "numeric",
    });
  };

  /* ── Loading skeleton ── */
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-6">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-24 w-full" />
          <div className="grid md:grid-cols-12 gap-6">
            <div className="md:col-span-7 flex flex-col gap-6">
              <Skeleton className="h-64" />
              <Skeleton className="h-48" />
            </div>
            <div className="md:col-span-5 flex flex-col gap-6">
              <Skeleton className="h-48" />
              <Skeleton className="h-32" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── Search / empty state ── */
  const showSearch = !order && !searched;
  const showNotFound = searched && !order && error === "not_found";
  const showError = searched && !order && error === "generic";

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans">
      <div className="max-w-[1200px] mx-auto">

        {/* BREADCRUMB */}
        <Breadcrumbs paths={[
          { label: "Dashboard", path: "/dashboard" },
          { label: "Order Status" }
        ]} />

        {/* ── SEARCH / LANDING ── */}
        {showSearch && (
          <div className="max-w-lg mx-auto text-center py-8 sm:py-14">
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-6">
              <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto">
                <PackageCheck weight="duotone" className="w-7 h-7 text-[#E00000]" />
              </div>
              <div>
                <h1 className="text-2xl font-black uppercase tracking-tight text-[#111111] mb-2 select-none">
                  Track Order <span className="text-[#E00000]">Status</span>
                </h1>
                <p className="text-xs text-[#666666] leading-relaxed select-none max-w-xs mx-auto">
                  Enter your Order ID to view live verification progress and access your game credentials.
                </p>
              </div>
              <div className="flex flex-col gap-4">
                <div className="relative group">
                  <Hash weight="bold" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#555555] group-focus-within:text-[#E00000] transition-colors pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Enter Order ID (e.g. a94106a1-...)"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && fetchOrderDetails(orderId)}
                    className="w-full bg-[#F7F7F7] border border-[#E5E5E5] rounded-xl pl-10 pr-20 py-3.5 focus:bg-white focus:border-[#E00000] outline-none transition text-sm font-mono placeholder-[#999999] text-[#111111]"
                    style={{ height: "48px" }}
                  />
                  {orderId ? (
                    <button
                      type="button"
                      onClick={() => setOrderId("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-white border border-[#E5E5E5] text-[#666666] hover:text-[#111111] transition"
                    >
                      Clear
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const clip = await navigator.clipboard?.readText?.();
                          if (clip && clip.trim()) {
                            setOrderId(clip.trim().replace(/^#/, ""));
                          } else {
                            toast.error("Clipboard is empty. Paste your Order ID manually.");
                          }
                        } catch {
                          toast.error("Clipboard access blocked. Paste your Order ID manually.");
                        }
                      }}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-white border border-[#E5E5E5] text-[#444444] hover:border-[#111111] transition"
                    >
                      Paste
                    </button>
                  )}
                </div>
                <button
                  onClick={() => fetchOrderDetails(orderId)}
                  disabled={loading}
                  className="w-full bg-[#E00000] hover:bg-[#C80500] disabled:opacity-50 text-white py-3.5 rounded-xl font-bold transition flex items-center justify-center gap-2 text-xs uppercase tracking-wider min-h-[48px] shadow-sm active:scale-[0.99]"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Search weight="bold" className="w-4 h-4" /> Track Order Status</>}
                </button>
              </div>
              <button
                onClick={() => navigate("/dashboard")}
                className="flex items-center gap-1.5 text-xs text-[#555555] hover:text-[#111111] transition uppercase tracking-wider font-bold justify-center"
                aria-label="Back to Dashboard"
              >
                <ArrowLeft weight="bold" className="w-3.5 h-3.5 text-[#E00000]" /> Back to Dashboard
              </button>
            </div>
          </div>
        )}

        {/* ── NOT FOUND STATE ── */}
        {showNotFound && (
          <div className="max-w-md mx-auto text-center py-8 sm:py-14">
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
              <div className="w-14 h-14 rounded-full bg-red-50 border border-red-200 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-7 h-7 text-red-600" />
              </div>
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight text-[#111111] mb-2 select-none">Order Not Found</h2>
                <p className="text-xs text-[#666666] leading-relaxed select-none">
                  We couldn&apos;t find this order. Please check the Order ID or log in with the account used to place it.
                </p>
              </div>
              <div className="flex flex-col gap-3">
                <button
                  onClick={() => { setSearched(false); setError(null); setOrderId(""); }}
                  className="w-full bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl py-3 font-bold text-xs uppercase tracking-wider transition min-h-[44px]"
                >Try Again</button>
                <button
                  onClick={() => navigate("/dashboard")}
                  className="w-full bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] text-[#555555] hover:text-[#111111] hover:bg-[#F5F5F5] rounded-xl py-3 font-bold text-xs uppercase tracking-wider transition min-h-[44px]"
                >Go to Dashboard</button>
              </div>
            </div>
          </div>
        )}

        {/* ── GENERIC ERROR STATE ── */}
        {showError && (
          <div className="max-w-md mx-auto text-center py-8 sm:py-14">
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col gap-5">
              <div className="w-14 h-14 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center mx-auto">
                <AlertTriangle className="w-7 h-7 text-[#666666]" />
              </div>
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight text-[#111111] mb-2 select-none">Unable to Load Order</h2>
                <p className="text-xs text-[#666666] leading-relaxed select-none">
                  Something went wrong while loading your order details. Please try again.
                </p>
              </div>
              <button
                onClick={() => fetchOrderDetails(orderId)}
                className="w-full bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl py-3 font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-2 min-h-[44px]"
              >
                <RefreshCw className="w-4 h-4" /> Try Again
              </button>
            </div>
          </div>
        )}

        {/* ── ORDER LOADED ── */}
        {order && statusInfo && searched && (
          <>
            {/* ORDER HEADER */}
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 mb-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none">
              <div className="flex-1 min-w-0">
                <span className="text-[11px] text-[#777777] uppercase font-bold tracking-wider block">
                  Order Details
                </span>
                <div className="flex items-center gap-2.5 mt-1 flex-wrap">
                  <span className="font-mono text-base sm:text-lg text-[#111111] font-black">
                    #{order.id.substring(0, 8).toUpperCase()}
                  </span>
                  <CopyButton text={order.id} label="Order ID" />
                </div>
                <span className="text-xs text-[#666666] mt-1.5 block">
                  Placed on {formatDate(order.created_at)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <span className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider px-3 py-1.5 rounded-full border ${statusInfo.badgeClass}`}>
                  {statusInfo.icon}
                  <span>{statusInfo.text}</span>
                </span>
                <button
                  type="button"
                  onClick={() => fetchOrderDetails(order.id)}
                  className="inline-flex items-center gap-1.5 bg-[#F8F8F8] hover:bg-[#EFEFEF] border border-[#E5E5E5] text-[#444444] hover:text-[#111111] text-xs font-bold px-3 py-1.5 rounded-full transition"
                  aria-label="Refresh order status"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* TWO-COLUMN GRID */}
            <div className="grid md:grid-cols-12 gap-6 items-start">

              {/* ── LEFT: Timeline + Items ── */}
              <div className="md:col-span-7 flex flex-col gap-6">

                {/* VERTICAL TIMELINE */}
                <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-sm">
                  <h2 className="text-xs font-black uppercase tracking-widest text-[#666666] mb-5 pb-3 border-b border-[#EEEEEE] select-none">
                    Order Timeline
                  </h2>
                  <div className="flex flex-col">
                    {TIMELINE_STEPS.map((step, i) => {
                      const StepIcon = step.icon;
                      const isDone   = statusInfo.stepIndex > step.idx || (statusInfo.stepIndex >= 6 && step.idx === 6);
                      const isActive = statusInfo.stepIndex === step.idx && !(statusInfo.stepIndex >= 6 && step.idx === 6);
                      const isLast   = i === TIMELINE_STEPS.length - 1;
                      return (
                        <div key={step.idx} className="flex gap-3.5 relative">
                          <div className="flex flex-col items-center shrink-0">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                              isDone   ? "bg-emerald-50 border-emerald-500 text-emerald-600"
                              : isActive ? "bg-red-50 border-[#E00000] text-[#E00000]"
                              : "bg-[#F5F5F5] border-[#DFDFDF] text-[#888888]"
                            }`}>
                              {isDone
                                ? <Check className="w-4 h-4" />
                                : <StepIcon className="w-4 h-4" />
                              }
                            </div>
                            {!isLast && (
                              <div className={`w-[1.5px] flex-1 min-h-[24px] my-1 ${isDone ? "bg-emerald-300" : "bg-[#E5E5E5]"}`} />
                            )}
                          </div>
                          <div className={`pb-5 flex-1 min-w-0 ${isLast ? "pb-0" : ""}`}>
                            <span className={`text-xs font-extrabold uppercase tracking-wide block leading-tight ${
                              isDone ? "text-emerald-700" : isActive ? "text-[#111111]" : "text-[#777777]"
                            }`}>{step.label}</span>
                            <span className={`text-xs mt-0.5 block ${
                              isDone ? "text-[#666666]" : isActive ? "text-[#555555]" : "text-[#999999]"
                            }`}>{step.desc}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ORDER ITEMS */}
                <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EEEEEE] select-none">
                    <h2 className="text-xs font-black uppercase tracking-widest text-[#666666]">
                      Products
                    </h2>
                    <span className="text-[11px] font-semibold text-[#666666]">
                      {order.order_items?.length || 0} {(order.order_items?.length || 0) === 1 ? "item" : "items"}
                    </span>
                  </div>

                  <div className="divide-y divide-[#EEEEEE]">
                    {order.order_items?.map((item) => {
                      const platObj = item.games?.platforms || item.games?.platform || item.platform_name;
                      const platName = item.platform_name || item.games?.platforms?.name || item.games?.platform;
                      return (
                        <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex gap-3.5 items-center">
                          {item.games?.image_url && (
                            <img
                              src={item.games.image_url}
                              alt={item.games.title}
                              loading="lazy"
                              decoding="async"
                              className="w-12 h-16 object-cover rounded-xl shrink-0 bg-[#F5F5F5] border border-[#EEEEEE]"
                            />
                          )}
                          <div className="flex-1 min-w-0 flex flex-col gap-1">
                            <h4 className="text-sm font-bold text-[#111111] truncate leading-snug">
                              {item.games?.title}
                            </h4>
                            <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-[#666666] select-none">
                              <PlatformBadge platform={platObj} showName={false} imgSize="w-3.5 h-3.5" className="text-[#444444]" />
                              <span>{item.product_type || getPlatformAccountType(platName || platObj)}</span>
                              <span className="text-[#CCCCCC]">·</span>
                              <span className="font-semibold text-[#555555]">Qty {item.quantity}</span>
                            </div>
                          </div>
                          <div className="text-right select-none shrink-0 tabular-nums">
                            <span className="text-sm font-extrabold text-[#111111] block">
                              ₹{((item.price || 0) * item.quantity).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Financial summary */}
                  <div className="border-t border-[#EEEEEE] pt-4 flex flex-col gap-2 text-xs select-none">
                    {steamTotal > 0 && (
                      <div className="flex justify-between text-[#666666] font-medium tabular-nums">
                        <span>Steam Value</span>
                        <span>₹{steamTotal.toLocaleString()}</span>
                      </div>
                    )}
                    {savings > 0 && (
                      <div className="flex justify-between text-emerald-600 font-bold tabular-nums">
                        <span>Store Discount</span>
                        <span>- ₹{savings.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center font-black text-sm border-t border-[#EEEEEE] pt-3 mt-1">
                      <span className="text-[#111111] uppercase tracking-wider">Order Total</span>
                      <span className="text-[#111111] text-lg tabular-nums">₹{(order.total_price || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>

              </div>

              {/* ── RIGHT: Summary + Payment + Delivery + Support ── */}
              <div className="md:col-span-5 flex flex-col gap-6 md:sticky md:top-24">

                {/* PAYMENT DETAILS */}
                <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
                  <h2 className="text-xs font-black uppercase tracking-widest text-[#666666] pb-3 border-b border-[#EEEEEE] select-none">
                    Payment &amp; Recipient
                  </h2>
                  <div className="flex flex-col gap-3 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-[#666666] font-medium">Method</span>
                      <span className="font-bold text-[#111111]">UPI</span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-[#666666] font-medium shrink-0">UTR / Reference</span>
                      {order.transaction_id ? (
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[#111111] font-bold truncate text-xs">{order.transaction_id}</span>
                          <CopyButton text={order.transaction_id} label="Transaction ID" />
                        </div>
                      ) : (
                        <span className="text-amber-700 font-bold text-xs">Not submitted</span>
                      )}
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-[#666666] font-medium">Status</span>
                      <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full border ${statusInfo.badgeClass}`}>
                        {statusInfo.text}
                      </span>
                    </div>
                  </div>

                  {/* CONTINUE PAYMENT BUTTON */}
                  {order && (order.payment_status === "pending" || order.payment_status === "rejected") && (
                    <button
                      onClick={() => {
                        sessionStorage.setItem("cg39_checkout_step", "2");
                        sessionStorage.setItem("cg39_checkout_order_id", order.id);
                        sessionStorage.setItem("cg39_checkout_game_ids", JSON.stringify(order.order_items?.map(i => i.game_id) || []));
                        navigate(`/checkout?order_id=${order.id}`);
                      }}
                      className="w-full mt-1 bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl py-3 font-bold text-xs uppercase tracking-wider transition flex items-center justify-center gap-2 min-h-[44px]"
                    >
                      <CreditCard className="w-4 h-4 shrink-0" />
                      <span>{order.payment_status === "rejected" ? "Resubmit Payment" : "Complete Payment"}</span>
                    </button>
                  )}

                  {/* Customer info */}
                  <div className="border-t border-[#EEEEEE] pt-4 flex flex-col gap-2.5 text-xs">
                    <h3 className="text-[10px] font-black uppercase tracking-widest text-[#777777] select-none">Recipient</h3>
                    {order.billing_name && (
                      <div className="flex items-center gap-2 text-[#333333] font-semibold">
                        <User className="w-3.5 h-3.5 text-[#777777] shrink-0" />
                        <span className="truncate">{order.billing_name}</span>
                      </div>
                    )}
                    {order.billing_email && (
                      <div className="flex items-center gap-2 text-[#333333] font-semibold">
                        <Mail className="w-3.5 h-3.5 text-[#777777] shrink-0" />
                        <span className="truncate">{order.billing_email}</span>
                      </div>
                    )}
                    {order.billing_phone && (
                      <div className="flex items-center gap-2 text-[#333333] font-semibold">
                        <Phone className="w-3.5 h-3.5 text-[#777777] shrink-0" />
                        <span>{order.billing_phone}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* DELIVERY SECTION */}
                <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-4">
                  <h2 className="text-xs font-black uppercase tracking-widest text-[#666666] pb-3 border-b border-[#EEEEEE] select-none">
                    Digital Delivery
                  </h2>

                  {!isDelivered || !order.delivery_details ? (
                    /* Locked state */
                    <div className="bg-[#F8F8F8] border border-[#EEEEEE] rounded-xl p-5 text-center flex flex-col gap-3 select-none">
                      <div className="w-10 h-10 rounded-full bg-white border border-[#E5E5E5] flex items-center justify-center mx-auto">
                        <LockKeyhole className="w-5 h-5 text-[#777777]" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#111111] block">Delivery Details Locked</span>
                        <span className="text-xs text-[#666666] mt-1 block leading-relaxed">
                          Your game credentials will unlock here once payment verification is complete.
                        </span>
                      </div>
                    </div>
                  ) : (
                    /* Unlocked state — existing delivery security logic preserved */
                    <div className="flex flex-col gap-3">
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 font-semibold leading-relaxed select-none">
                        Keep these details private. Do not share your game credentials with anyone else.
                      </div>
                      <div className="bg-[#F8F8F8] border border-[#E5E5E5] rounded-xl p-4 relative">
                        <pre className="whitespace-pre-wrap font-mono text-xs text-[#111111] break-all pr-20 select-all leading-relaxed">
                          {showCredentials
                            ? order.delivery_details
                            : order.delivery_details.replace(/./g, "•").substring(0, 40) + "\n(Details Masked)"
                          }
                        </pre>
                        <div className="absolute right-3 top-3 flex flex-row gap-1.5">
                          <button
                            onClick={() => setShowCredentials(!showCredentials)}
                            className="bg-white hover:bg-[#EFEFEF] border border-[#E5E5E5] p-2 rounded-lg transition"
                            aria-label={showCredentials ? "Hide credentials" : "Show credentials"}
                          >
                            {showCredentials
                              ? <EyeOff className="w-4 h-4 text-[#444444]" />
                              : <Eye    className="w-4 h-4 text-[#444444]" />
                            }
                          </button>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(order.delivery_details);
                              toast.success("Delivery details copied");
                            }}
                            className="bg-white hover:bg-[#EFEFEF] border border-[#E5E5E5] p-2 rounded-lg transition"
                            aria-label="Copy delivery details"
                          >
                            <Copy className="w-4 h-4 text-[#444444]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* SUPPORT + CTAs */}
                <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col gap-3">
                  <button
                    onClick={() => {
                      openInNewTab(getWhatsAppOrderUrl(order));
                    }}
                    className="w-full flex items-center justify-center gap-2 bg-white hover:bg-[#F5F5F5] border border-[#E5E5E5] text-[#111111] rounded-xl py-3 text-xs font-bold uppercase tracking-wider transition min-h-[44px]"
                    aria-label="Contact support on WhatsApp"
                  >
                    <FaWhatsapp className="w-4 h-4 text-[#25D366]" />
                    <span>Contact Support via WhatsApp</span>
                  </button>

                  <div className="text-center pt-1">
                    <button
                      onClick={() => {
                        setOrder(null);
                        setSearched(false);
                        setOrderId("");
                        navigate("/order-status");
                      }}
                      className="text-xs text-[#666666] hover:text-[#111111] underline uppercase tracking-wider font-semibold transition"
                    >
                      Track A Different Order
                    </button>
                  </div>
                </div>

              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
};

export default OrderStatus;
