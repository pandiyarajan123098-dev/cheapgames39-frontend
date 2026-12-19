import React, { useState, useMemo, useRef, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { toast } from "sonner";
import { 
  ShoppingBag, 
  CreditCard, 
  Clock, 
  ArrowRight, 
  ArrowLeft, 
  CaretRight as ChevronRight, 
  CaretDown as ChevronDown,
  Lock, 
  Copy, 
  Check, 
  User,
  Envelope as Mail,
  CircleNotch as Loader2
} from "@phosphor-icons/react";
import OrderProcessingLoader from "../components/OrderProcessingLoader";
import { FaWhatsapp } from "react-icons/fa";
import { getWhatsAppOrderUrl } from "../utils/whatsapp";
import { PlatformBadge, getPlatformAccountType } from "../components/PlatformBadge";
import { clearCg39SessionStorage, openInNewTab, API_URL as API_BASE } from "../utils/apiCache";

// Safe UUID Generator
const generateUUID = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
  );
};

const Checkout = () => {
  const { user, accessToken } = useAuth();
  const { cart, removeItemsByGameIds, refreshCart } = useCart();
  const navigate = useNavigate();

  // Step state: 1 = Review, 2 = Payment, 3 = Pending Confirmation
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  // Truck loader: true ONLY during the order-creation API call
  const [orderCreating, setOrderCreating] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [serverOrder, setServerOrder] = useState(null);
  const [transactionId, setTransactionId] = useState("");
  const [purchasedGameIds, setPurchasedGameIds] = useState([]);
  const [copied, setCopied] = useState(false);
  const [utrError, setUtrError] = useState("");
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [showUtrHelp, setShowUtrHelp] = useState(false);
  const [orderIdCopied, setOrderIdCopied] = useState(false);
 
  // Store Settings state
  const [storeSettings, setStoreSettings] = useState({
    store_name: "CG39 Game Store",
    whatsapp_support: "+91 6379490178",
    upi_id: "pandiyarajan39@ptyes",
    upi_qr_url: null
  });

  // Prefill form from user profile with safe fallback
  const [formData, setFormData] = useState({
    billing_name: user?.user_metadata?.full_name || (user?.email ? user.email.split("@")[0] : ""),
    billing_email: user?.email || "",
    billing_phone: "",
  });

  const getIdempotencyKey = () => {
    let key = sessionStorage.getItem("cg39_checkout_idempotency_key");
    if (!key) {
      key = generateUUID();
      sessionStorage.setItem("cg39_checkout_idempotency_key", key);
    }
    return key;
  };
  const idempotencyKey = useRef(getIdempotencyKey());
  const isSubmittingOrder = useRef(false);
  const isConfirmingPayment = useRef(false);

  // Restore state from sessionStorage or URL query params on mount (Refresh Safety)
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const queryOrderId = searchParams.get("order_id");
    const savedOrderId = queryOrderId || sessionStorage.getItem("cg39_checkout_order_id");
    const savedStep = queryOrderId ? "2" : sessionStorage.getItem("cg39_checkout_step");
    const savedFormData = sessionStorage.getItem("cg39_checkout_form_data");
    const savedGameIds = sessionStorage.getItem("cg39_checkout_game_ids");

    if (savedFormData) {
      try {
        setFormData(prev => ({ ...prev, ...JSON.parse(savedFormData) }));
      } catch (e) {}
    }
    if (savedGameIds) {
      try {
        setPurchasedGameIds(JSON.parse(savedGameIds));
      } catch (e) {}
    }

    if (savedOrderId) {
      const fetchOrderDetails = async () => {
        try {
          setLoading(true);
          const res = await axios.get(`${API_BASE}/orders/${savedOrderId}`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          setOrderId(savedOrderId);
          setServerOrder(res.data);
          
          if (queryOrderId) {
            sessionStorage.setItem("cg39_checkout_order_id", savedOrderId);
          }

          // Determine the correct step based on the retrieved order's status and payment_status
          const orderStatus = res.data.status?.toLowerCase();
          const paymentStatus = res.data.payment_status?.toLowerCase();
          if (paymentStatus === "verification_pending" || paymentStatus === "verified" || orderStatus === "completed" || orderStatus === "delivery" || orderStatus === "processing") {
            setStep(3);
            sessionStorage.setItem("cg39_checkout_step", "3");
          } else {
            // pending or rejected
            setStep(2);
            sessionStorage.setItem("cg39_checkout_step", "2");
          }
        } catch (err) {
          console.error("Order recovery error:", err);
          // If 404 or expired, reset checkout
          sessionStorage.removeItem("cg39_checkout_step");
          sessionStorage.removeItem("cg39_checkout_order_id");
          setStep(1);
        } finally {
          setLoading(false);
        }
      };

      if (accessToken) {
        fetchOrderDetails();
      }
    }
  }, [accessToken]);
 
  // Load dynamic store settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await axios.get(`${API_BASE}/settings`);
        if (res.data) {
          setStoreSettings(res.data);
        }
      } catch (err) {
        console.error("Failed to load store settings:", err);
      }
    };
    fetchSettings();
  }, []);

  // Keep form in sync when user data loads asynchronously
  useEffect(() => {
    if (user) {
      setFormData(prev => ({
        ...prev,
        billing_name: prev.billing_name || user.user_metadata?.full_name || (user.email ? user.email.split("@")[0] : ""),
        billing_email: prev.billing_email || user.email || "",
      }));
    }
  }, [user]);

  /* =========================================
     TOTAL CALCULATION
  ========================================= */
  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.games?.price || 0) * item.quantity, 0);
  }, [cart]);

  const cartSteamTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.games?.steam_price || 0) * item.quantity, 0);
  }, [cart]);

  const cartSavings = cartSteamTotal - cartSubtotal;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const updated = { ...prev, [name]: value };
      sessionStorage.setItem("cg39_checkout_form_data", JSON.stringify(updated));
      return updated;
    });
  };

  /* =========================================
     STEP 1: CREATE ORDER
  ========================================= */
  const handleCreateOrder = async (e) => {
    e.preventDefault();
    if (isSubmittingOrder.current) return;
    isSubmittingOrder.current = true;

    if (!user || !accessToken) {
      toast.error("Please login first to proceed");
      navigate("/login");
      return;
    }

    if (cart.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    const nameToSubmit = formData.billing_name?.trim() || user?.user_metadata?.full_name || (user?.email ? user.email.split("@")[0] : "Customer");
    const emailToSubmit = formData.billing_email?.trim() || user?.email || "";

    if (!nameToSubmit || nameToSubmit.length < 2) {
      toast.error("Please enter your Full Name");
      return;
    }

    if (!emailToSubmit || !emailToSubmit.includes("@")) {
      toast.error("Please enter a valid Email address");
      return;
    }

    if (!formData.billing_phone || formData.billing_phone.trim().length < 8) {
      toast.error("Please enter a valid Phone/WhatsApp number");
      return;
    }

    // Minimum loader display: 5 seconds
    const MIN_LOADER_MS = 5000;

    try {
      setLoading(true);
      setOrderCreating(true); // ← show truck loader

      const items = cart
        .map((item) => ({
          game_id: item.games?.id || item.game_id || item.id,
          quantity: Number(item.quantity) || 1,
        }))
        .filter((item) => Boolean(item.game_id));

      if (items.length === 0) {
        toast.error("Your cart items are missing valid game information. Please refresh your cart.");
        return;
      }

      // Cache game IDs to selectively remove later
      const gameIds = items.map((item) => item.game_id).filter(Boolean);
      setPurchasedGameIds(gameIds);
      sessionStorage.setItem("cg39_checkout_game_ids", JSON.stringify(gameIds));

      // Run API call + 5-second minimum delay in parallel
      const [res] = await Promise.all([
        axios.post(
          `${API_BASE}/orders`,
          {
            billing_name: formData.billing_name,
            billing_email: formData.billing_email,
            billing_phone: formData.billing_phone,
            items,
            idempotency_key: idempotencyKey.current,
          },
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        ),
        new Promise((resolve) => setTimeout(resolve, MIN_LOADER_MS)),
      ]);

      const createdOrder = res.data;

      setOrderId(createdOrder.id);
      setServerOrder(createdOrder);

      // Save progress to sessionStorage for refresh safety
      sessionStorage.setItem("cg39_checkout_step", "2");
      sessionStorage.setItem("cg39_checkout_order_id", createdOrder.id);

      // Selectively remove purchased games from cart database
      await removeItemsByGameIds(gameIds);

      setOrderCreating(false); // ← hide truck loader, show step 2
      setStep(2);
      toast.success("Order created! Proceed to UPI payment.");
    } catch (error) {
      console.error("ORDER CREATION DEBUG FAILURE", {
        userId: user?.id,
        apiStatus: error.response?.status,
        response: error.response?.data,
        error: error.message
      });
      const errMsg = error.response?.data?.error || error.message || "Failed to initiate order";
      toast.error(errMsg);
    } finally {
      setLoading(false);
      setOrderCreating(false); // ← always stop loader on error too
      isSubmittingOrder.current = false;
    }
  };

  /* =========================================
     STEP 2: SUBMIT PAYMENT
  ========================================= */
  const handleConfirmPayment = async () => {
    setUtrError("");
    const normalized = transactionId.trim();
    const regex = /^[a-zA-Z0-9]{8,35}$/;
    if (!transactionId || !regex.test(normalized)) {
      setUtrError("Please enter a valid alphanumeric transaction ID (8 to 35 characters)");
      toast.error("Please enter a valid payment reference.");
      return;
    }

    if (isConfirmingPayment.current) return;
    isConfirmingPayment.current = true;

    try {
      setLoading(true);

      await axios.put(
        `${API_BASE}/orders/${orderId}`,
        { transaction_id: normalized },
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      toast.success("Payment reference submitted successfully.");

      // Re-fetch order details from backend to ensure state consistency
      const refreshRes = await axios.get(`${API_BASE}/orders/${orderId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      setServerOrder(refreshRes.data);
      setStep(3);
      sessionStorage.setItem("cg39_checkout_step", "3");

      // WhatsApp notification with complete order details
      const orderPayload = {
        ...(serverOrder || {}),
        ...(refreshRes.data || {}),
        id: orderId,
        total_price: refreshRes.data?.total_price || serverOrder?.total_price || payableAmount,
        transaction_id: normalized,
        billing_name: refreshRes.data?.billing_name || serverOrder?.billing_name || formData.billing_name,
        billing_email: refreshRes.data?.billing_email || serverOrder?.billing_email || formData.billing_email,
        billing_phone: refreshRes.data?.billing_phone || serverOrder?.billing_phone || formData.billing_phone,
        order_items: (refreshRes.data?.order_items && refreshRes.data.order_items.length > 0)
          ? refreshRes.data.order_items
          : (serverOrder?.order_items && serverOrder.order_items.length > 0)
          ? serverOrder.order_items
          : []
      };

      const waUrl = getWhatsAppOrderUrl(orderPayload);
      openInNewTab(waUrl);
    } catch (error) {
      const errResponse = error.response?.data;
      let errMsg = "Unable to submit your payment reference right now. Please try again.";
      if (errResponse) {
        if (errResponse.code === "DUPLICATE_TRANSACTION_ID") {
          errMsg = "This payment reference has already been submitted.";
          setUtrError("This payment reference has already been submitted.");
        } else if (errResponse.code === "INVALID_TRANSACTION_ID") {
          errMsg = "Please enter a valid payment reference.";
          setUtrError("Please enter a valid alphanumeric transaction ID (8 to 35 characters)");
        } else if (errResponse.message) {
          errMsg = errResponse.message;
          setUtrError(errResponse.message);
        }
      } else if (error.message) {
        errMsg = error.message;
      }
      toast.error(errMsg);
    } finally {
      setLoading(false);
      isConfirmingPayment.current = false;
    }
  };

  // Reset checkout session to start a new order
  const handleResetCheckout = () => {
    sessionStorage.removeItem("cg39_checkout_step");
    sessionStorage.removeItem("cg39_checkout_order_id");
    sessionStorage.removeItem("cg39_checkout_game_ids");
    sessionStorage.removeItem("cg39_checkout_idempotency_key");
    idempotencyKey.current = getIdempotencyKey();
    setStep(1);
    setOrderId(null);
    setServerOrder(null);
    setTransactionId("");
    refreshCart();
  };

  const handleGoBack = () => {
    if (step === 2) {
      setStep(1);
      sessionStorage.setItem("cg39_checkout_step", "1");
    }
  };

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(storeSettings.upi_id);
    setCopied(true);
    toast.success("UPI ID Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  /* =========================================
     RENDER HELPERS
  ========================================= */
  const payableAmount = serverOrder?.total_price || cartSubtotal;

  const renderBreadcrumbs = () => {
    return (
      <nav className="flex items-center gap-1.5 text-[11px] font-semibold text-[#777777] mb-4 sm:mb-5 select-none uppercase tracking-wider">
        <Link to="/" className="hover:text-[#E00000] transition">Home</Link>
        <ChevronRight className="w-3 h-3 text-[#BBBBBB]" />
        <Link to="/cart" className="hover:text-[#E00000] transition">Cart</Link>
        <ChevronRight className="w-3 h-3 text-[#BBBBBB]" />
        <span className="text-[#111111] font-bold">Checkout</span>
      </nav>
    );
  };

  const renderStepper = () => {
    const steps = [
      { id: 1, num: "1", label: "Review" },
      { id: 2, num: "2", label: "Payment" },
      { id: 3, num: "3", label: "Confirm" },
    ];

    return (
      <div className="flex items-center justify-between bg-white border border-[#E5E5E5] rounded-2xl px-4 py-3.5 sm:px-6 sm:py-4 mb-6 shadow-xs select-none">
        {steps.map((s, idx) => {
          const isCompleted = step > s.id;
          const isActive = step === s.id;

          return (
            <React.Fragment key={s.id}>
              <div className="flex items-center gap-2 shrink-0">
                {isCompleted ? (
                  <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                    <Check className="w-3.5 h-3.5" />
                  </span>
                ) : (
                  <span
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center font-extrabold text-xs transition-colors ${
                      isActive
                        ? "bg-[#E00000] text-white"
                        : "bg-[#F3F3F3] border border-[#E5E5E5] text-[#777777]"
                    }`}
                  >
                    {s.num}
                  </span>
                )}
                <span
                  className={`text-[11px] sm:text-xs font-bold uppercase tracking-wider ${
                    isActive
                      ? "text-[#111111]"
                      : isCompleted
                      ? "text-emerald-700"
                      : "text-[#888888]"
                  }`}
                >
                  {s.label}
                </span>
              </div>

              {idx < steps.length - 1 && (
                <div
                  className={`flex-1 h-[1.5px] mx-2.5 sm:mx-5 rounded-full transition-colors ${
                    step > s.id ? "bg-emerald-500" : "bg-[#E5E5E5]"
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const renderOrderSummary = (isPaymentStep = false) => {
    const itemsList = isPaymentStep && serverOrder?.order_items?.length ? serverOrder.order_items : cart;
    const totalCount = itemsList.reduce((sum, item) => sum + (item.quantity || 1), 0);
    const summaryTotal = isPaymentStep ? payableAmount : cartSubtotal;
    const computedSteamTotal = itemsList.reduce(
      (sum, item) => sum + (item.games?.steam_price || 0) * (item.quantity || 1),
      0
    );
    const effectiveSteamTotal = computedSteamTotal > 0 ? computedSteamTotal : cartSteamTotal;
    const effectiveSavings = effectiveSteamTotal > summaryTotal ? effectiveSteamTotal - summaryTotal : 0;

    return (
      <div className="order-1 md:order-2 md:col-span-5 w-full md:sticky md:top-24 flex flex-col gap-4">
        <div className="bg-white border border-[#E5E5E5] rounded-2xl shadow-sm overflow-hidden">
          {/* Mobile collapsible summary toggle */}
          <button
            type="button"
            onClick={() => setMobileSummaryOpen((prev) => !prev)}
            className="w-full md:hidden flex items-center justify-between gap-3 px-4 py-3.5 bg-white hover:bg-[#FAFAFA] transition text-left select-none"
            aria-expanded={mobileSummaryOpen}
          >
            <div className="flex items-center gap-2 min-w-0">
              <ShoppingBag className="w-4 h-4 text-[#111111] shrink-0" />
              <span className="text-sm font-bold text-[#111111] whitespace-nowrap">
                Order Summary
              </span>
              <span className="text-xs font-medium text-[#777777] whitespace-nowrap">
                ({totalCount})
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#666666] shrink-0 transition-transform duration-200 ${
                  mobileSummaryOpen ? "rotate-180" : ""
                }`}
              />
            </div>
            <span className="text-base font-black text-[#111111] tabular-nums shrink-0">
              ₹{summaryTotal.toLocaleString()}
            </span>
          </button>

          {/* Desktop sticky body + Mobile expanded body */}
          <div className={`${mobileSummaryOpen ? "flex border-t border-[#EEEEEE] md:border-t-0" : "hidden md:flex"} p-5 sm:p-6 flex-col gap-4`}>
            <div className="hidden md:flex items-center justify-between gap-3 pb-3.5 border-b border-[#EEEEEE] select-none">
              <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-[#111111] flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#111111]" />
                <span>Order Summary</span>
              </h3>
              <span className="text-[11px] font-semibold text-[#666666] bg-[#F5F5F5] border border-[#E5E5E5] px-2.5 py-0.5 rounded-full">
                {totalCount} {totalCount === 1 ? "item" : "items"}
              </span>
            </div>

            <div className="divide-y divide-[#EEEEEE] max-h-72 overflow-y-auto pr-1">
              {itemsList.map((item) => {
                const plat = item.platform_name || item.games?.platforms || item.games?.platform;
                const qty = item.quantity || 1;
                const linePrice = (item.games?.price || 0) * qty;
                const lineSteam = (item.games?.steam_price || 0) * qty;

                return (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center gap-3.5">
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
                      <h4 className="text-sm font-bold truncate text-[#111111] leading-snug">
                        {item.games?.title}
                      </h4>
                      <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-[#666666] select-none">
                        <PlatformBadge platform={plat} showName={false} imgSize="w-3.5 h-3.5" className="text-[#444444]" />
                        <span>{getPlatformAccountType(plat)}</span>
                        <span className="text-[#CCCCCC]">·</span>
                        <span className="font-semibold text-[#555555]">Qty {qty}</span>
                      </div>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-0.5 tabular-nums select-none">
                      <span className="text-sm font-extrabold text-[#111111]">
                        ₹{linePrice.toLocaleString()}
                      </span>
                      {lineSteam > linePrice && (
                        <span className="text-[11px] text-[#999999] line-through">
                          ₹{lineSteam.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-[#EEEEEE] pt-4 flex flex-col gap-2.5 text-xs select-none">
              {effectiveSavings > 0 ? (
                <>
                  <div className="flex justify-between text-[#666666] font-medium tabular-nums">
                    <span>Steam Value</span>
                    <span>₹{effectiveSteamTotal.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-bold tabular-nums">
                    <span>Store Discount</span>
                    <span>- ₹{effectiveSavings.toLocaleString()}</span>
                  </div>
                </>
              ) : (
                <div className="flex justify-between text-[#666666] font-medium tabular-nums">
                  <span>Subtotal</span>
                  <span>₹{summaryTotal.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-[#666666] font-medium">
                <span>Digital Delivery</span>
                <span className="text-emerald-600 font-bold">Free</span>
              </div>

              <div className="border-t border-[#EEEEEE] pt-3.5 mt-0.5 flex justify-between items-baseline">
                <div>
                  <span className="text-sm font-black uppercase tracking-wider text-[#111111]">
                    {isPaymentStep ? "Payable Amount" : "Total Amount"}
                  </span>
                  {effectiveSavings > 0 && (
                    <span className="text-[11px] font-semibold text-emerald-600 block mt-0.5">
                      You save ₹{effectiveSavings.toLocaleString()}
                    </span>
                  )}
                </div>
                <span className="text-2xl font-black text-[#111111] tabular-nums">
                  ₹{summaryTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="bg-[#F8F8F8] border border-[#EEEEEE] rounded-xl px-3.5 py-2.5 flex items-center gap-2 text-[11px] text-[#666666] font-medium select-none">
              <Lock className="w-3.5 h-3.5 text-[#555555] shrink-0" />
              <span>Encrypted checkout · Credentials delivered after payment check</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ================= TRUCK LOADER — order creation in progress ================= */
  if (orderCreating) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] pt-5 sm:pt-7 pb-28 lg:pb-20">
        <OrderProcessingLoader />
      </div>
    );
  }

  /* ================= SKELETON LOAD — page hydrating from sessionStorage ================= */
  if (loading && !serverOrder && step === 1) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans select-none">
        <div className="max-w-[1320px] mx-auto flex flex-col gap-6 animate-pulse">
          <div className="h-4 bg-[#E5E5E5] rounded w-40"></div>
          <div className="h-9 bg-[#E5E5E5] rounded w-64"></div>
          <div className="h-14 bg-white border border-[#E5E5E5] rounded-2xl w-full"></div>
          <div className="grid md:grid-cols-12 gap-6 lg:gap-8">
            <div className="md:col-span-7 h-96 bg-white border border-[#E5E5E5] rounded-2xl"></div>
            <div className="md:col-span-5 h-80 bg-white border border-[#E5E5E5] rounded-2xl"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans">
      <div className="max-w-[1320px] mx-auto animate-page-section">
        
        {/* BREADCRUMB */}
        {renderBreadcrumbs()}

        <h1 className="text-2xl sm:text-[40px] font-black uppercase mb-5 sm:mb-7 text-[#1A1A1A] tracking-tight select-none">
          Secure <span className="text-[#E00000]">Checkout</span>
        </h1>

        {/* STEPPER */}
        {renderStepper()}

        {/* REQ USER AUTH CHECK */}
        {!user ? (
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 sm:p-8 text-center max-w-xl mx-auto shadow-sm flex flex-col items-center gap-4 my-6 select-none">
            <div className="bg-[#F8F8F8] w-16 h-16 rounded-full flex items-center justify-center mx-auto border border-[#E5E5E5]">
              <Lock className="w-8 h-8 text-[#E00000]" />
            </div>
            <h2 className="text-2xl font-bold uppercase tracking-tight text-[#111111]">Login Required</h2>
            <p className="text-[#666666] text-xs uppercase tracking-wider leading-relaxed max-w-xs mx-auto">
              An active account is required to securely deliver digital credentials to your profile dashboard.
            </p>
            <button
              onClick={() => {
                sessionStorage.setItem("cg39_checkout_step", "1");
                navigate("/login");
              }}
              className="bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl px-8 py-3.5 font-bold text-xs uppercase tracking-wider transition min-h-[44px] active:scale-[0.98]"
            >
              Sign In to Checkout
            </button>
          </div>
        ) : step === 1 ? (
          /* ================= STEP 1: REVIEW ORDER ================= */
          cart.length === 0 ? (
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 sm:p-10 text-center max-w-lg mx-auto shadow-sm flex flex-col items-center gap-4 my-6 select-none">
              <div className="bg-[#F8F8F8] w-14 h-14 rounded-full flex items-center justify-center border border-[#E5E5E5]">
                <ShoppingBag className="w-6 h-6 text-[#E00000]" />
              </div>
              <h2 className="text-xl font-black uppercase tracking-tight text-[#111111]">Your Cart Is Empty</h2>
              <p className="text-xs text-[#666666] max-w-xs leading-relaxed">
                Add at least one game to your cart before starting checkout.
              </p>
              <Link
                to="/games"
                className="bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl px-7 py-3 font-bold text-xs uppercase tracking-wider transition min-h-[44px] inline-flex items-center justify-center"
              >
                Browse Games
              </Link>
            </div>
          ) : (
          <div className="flex flex-col md:grid md:grid-cols-12 gap-5 lg:gap-8 items-start">
            
            {/* Form Input Details Column */}
            <div className="order-2 md:order-1 md:col-span-7 w-full flex flex-col gap-5">
              <form onSubmit={handleCreateOrder} className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-7 flex flex-col gap-5 shadow-sm">
                <div className="pb-3.5 border-b border-[#EEEEEE]">
                  <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-2 mb-1 text-[#111111] select-none">
                    <User className="w-5 h-5 text-[#E00000]" /> Contact & Delivery Details
                  </h2>
                  <p className="text-xs text-[#666666] select-none">Enter your contact details for order tracking and delivery.</p>
                </div>

                <div className="flex flex-col gap-4">
                  {/* Full Name */}
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-[#555555] font-bold mb-2 select-none">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-4 top-3.5 w-4 h-4 text-[#777777]" />
                      <input
                        type="text"
                        name="billing_name"
                        autoComplete="name"
                        placeholder="Enter your full name"
                        required
                        value={formData.billing_name}
                        onChange={handleChange}
                        className="w-full bg-[#F7F7F7] border border-[#E5E5E5] rounded-xl pl-11 pr-4 py-3 text-sm text-[#111111] placeholder:text-[#999999] focus:bg-white focus:border-[#E00000] outline-none transition"
                        style={{ height: "48px" }}
                      />
                    </div>
                  </div>

                  {/* Email */}
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-[#555555] font-bold mb-2 select-none">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-3.5 w-4 h-4 text-[#777777]" />
                      <input
                        type="email"
                        name="billing_email"
                        autoComplete="email"
                        placeholder="you@example.com"
                        required
                        value={formData.billing_email}
                        onChange={handleChange}
                        className="w-full bg-[#F7F7F7] border border-[#E5E5E5] rounded-xl pl-11 pr-4 py-3 text-sm text-[#111111] placeholder:text-[#999999] focus:bg-white focus:border-[#E00000] outline-none transition"
                        style={{ height: "48px" }}
                      />
                    </div>
                    <p className="text-[11px] text-[#777777] mt-1.5 select-none">Order updates and receipts are linked to this email.</p>
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-[#555555] font-bold mb-2 select-none">WhatsApp Number</label>
                    <div className="relative">
                      <FaWhatsapp className="absolute left-4 top-3.5 w-4 h-4 text-[#25D366]" />
                      <input
                        type="tel"
                        inputMode="tel"
                        name="billing_phone"
                        autoComplete="tel"
                        placeholder="e.g. 919876543210"
                        required
                        value={formData.billing_phone}
                        onChange={handleChange}
                        className="w-full bg-[#F7F7F7] border border-[#E5E5E5] rounded-xl pl-11 pr-4 py-3 text-sm text-[#111111] placeholder:text-[#999999] focus:bg-white focus:border-[#E00000] outline-none transition"
                        style={{ height: "48px" }}
                      />
                    </div>
                    <p className="text-[11px] text-[#777777] mt-1.5 select-none">Used only for delivery coordination and fast support.</p>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#EEEEEE] flex flex-col gap-3">
                  <button
                    type="submit"
                    disabled={loading || cart.length === 0}
                    className="w-full bg-[#E00000] hover:bg-[#F00000] disabled:opacity-50 text-white rounded-xl py-3.5 font-bold transition flex items-center justify-center gap-2 uppercase tracking-wider active:scale-[0.98] hover:shadow-md min-h-[48px]"
                    aria-label="Continue to Payment"
                  >
                    {loading ? "Creating Order..." : (
                      <>
                        <span>Continue to Payment · ₹{cartSubtotal.toLocaleString()}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      </>
                    )}
                  </button>
                  <Link
                    to="/cart"
                    className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#666666] hover:text-[#111111] transition uppercase tracking-wider py-2"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Cart</span>
                  </Link>
                </div>
              </form>
            </div>

            {/* Right: Cart Summary Column */}
            {renderOrderSummary(false)}

          </div>
          )
        ) : null}

        {/* STEP 2: UPI PAYMENT */}
        {step === 2 && (
          <div className="flex flex-col md:grid md:grid-cols-12 gap-5 lg:gap-8 items-start">
            
            {/* Left: Guided UPI Payment & UTR Verification Card */}
            <div className="order-2 md:order-1 md:col-span-7 w-full flex flex-col gap-5">
              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-7 flex flex-col gap-6 shadow-sm">
                
                {/* Card Header */}
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#EEEEEE]">
                  <div>
                    <div className="inline-flex items-center gap-1.5 bg-red-50 text-[#E00000] border border-red-200 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider mb-1.5 select-none">
                      <Lock className="w-3 h-3" />
                      <span>Instant UPI Checkout</span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight flex items-center gap-2 text-[#111111] select-none">
                      <CreditCard className="w-5 h-5 text-[#E00000] shrink-0" />
                      <span>UPI Payment</span>
                    </h2>
                    <p className="text-xs text-[#666666] mt-0.5 select-none">
                      Order #{orderId?.substring(0, 8).toUpperCase()}
                    </p>
                  </div>
                  <div className="bg-[#FAFAFA] border border-[#E5E5E5] rounded-xl px-4 py-2.5 text-right select-none shrink-0">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#666666] block">
                      Total to Pay
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-[#E00000] tabular-nums">
                      ₹{payableAmount.toLocaleString()}
                    </span>
                  </div>
                </div>

                {serverOrder?.payment_status === "rejected" && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-xs font-semibold leading-relaxed select-none">
                    Your previous payment reference could not be verified. Please pay again and enter a valid 12-digit UTR number.
                  </div>
                )}

                {/* STEP 2A: Pay via QR or UPI App */}
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 select-none">
                    <div className="flex items-center gap-2.5">
                      <span className="w-6 h-6 rounded-full bg-[#E00000] text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                        1
                      </span>
                      <h3 className="text-sm font-extrabold text-[#111111]">
                        Scan QR or Pay via UPI
                      </h3>
                    </div>
                    <span className="text-[11px] font-medium text-[#777777]">
                      GPay · PhonePe · Paytm · BHIM
                    </span>
                  </div>

                  <div className="bg-[#FAFAFA] border border-[#E5E5E5] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-5">
                    {/* QR Box */}
                    <div className="flex flex-col items-center gap-2 shrink-0 select-none">
                      <div className="bg-white border-2 border-[#E5E5E5] rounded-2xl p-3 w-40 h-40 sm:w-44 sm:h-44 flex items-center justify-center shadow-xs">
                        <img
                          loading="eager"
                          decoding="async"
                          src={storeSettings.upi_qr_url || "/upi-qr.png"}
                          alt="UPI QR Code"
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#777777]">
                        Scan with any UPI app
                      </span>
                    </div>

                    {/* UPI Details & Direct Pay */}
                    <div className="flex-1 w-full flex flex-col gap-3 min-w-0">
                      <div className="bg-white border border-[#E5E5E5] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 select-none">
                        <div className="min-w-0">
                          <span className="text-[10px] text-[#777777] block uppercase font-bold tracking-wider">
                            Merchant UPI ID
                          </span>
                          <span className="font-mono text-xs sm:text-sm truncate text-[#111111] font-bold block mt-0.5 select-all">
                            {storeSettings.upi_id}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={handleCopyUPI}
                          className="flex items-center gap-1.5 bg-[#F8F8F8] hover:bg-[#EFEFEF] border border-[#E5E5E5] text-[#333333] text-xs font-bold px-3 py-2 rounded-lg transition shrink-0 min-h-[38px]"
                          aria-label="Copy UPI Address ID"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                              <span className="text-emerald-600">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>

                      <a
                        href={`upi://pay?pa=${encodeURIComponent(storeSettings.upi_id)}&pn=${encodeURIComponent(storeSettings.store_name || "CG39 Game Store")}&am=${payableAmount}&cu=INR&tn=${encodeURIComponent(`Order ${orderId?.substring(0, 8).toUpperCase() || ""}`)}`}
                        className="md:hidden w-full bg-[#E00000] hover:bg-[#C80500] text-white rounded-xl py-3.5 px-4 font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-sm active:scale-[0.98]"
                      >
                        <CreditCard className="w-4 h-4 text-white shrink-0" />
                        <span>Open UPI App · Pay ₹{payableAmount.toLocaleString()}</span>
                      </a>

                      <p className="text-xs text-[#555555] leading-relaxed select-none text-center sm:text-left">
                        Pay exact <strong className="text-[#111111]">₹{payableAmount.toLocaleString()}</strong>, then paste the 12-digit UTR number from your payment receipt below.
                      </p>
                    </div>
                  </div>
                </div>

                {/* STEP 2B: Enter UTR & Confirm */}
                <div className="flex flex-col gap-3.5 pt-2 border-t border-[#EEEEEE]">
                  <div className="flex items-center justify-between gap-2 select-none">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-[#E00000] text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                        2
                      </span>
                      <h3 className="text-sm font-extrabold text-[#111111] truncate">
                        Enter UTR / Ref No.
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowUtrHelp((prev) => !prev)}
                      className="text-xs font-semibold text-[#666666] hover:text-[#111111] underline underline-offset-2 whitespace-nowrap shrink-0"
                    >
                      {showUtrHelp ? "Hide help" : "Where is UTR?"}
                    </button>
                  </div>

                  {showUtrHelp && (
                    <div className="bg-[#F8F8F8] border border-[#E5E5E5] rounded-xl p-3.5 text-xs text-[#555555] leading-relaxed select-none">
                      Open your UPI app&apos;s payment receipt and look for <strong className="text-[#111111]">UPI Transaction ID</strong> (GPay), <strong className="text-[#111111]">UTR</strong> (PhonePe), or <strong className="text-[#111111]">UPI Ref No.</strong> (Paytm) — usually 12 digits.
                    </div>
                  )}

                  <div>
                    <div className="relative">
                      <input
                        type="text"
                        autoComplete="off"
                        maxLength={35}
                        placeholder="e.g. 412345678901 (12-digit UTR)"
                        value={transactionId}
                        onChange={(e) => {
                          setTransactionId(e.target.value);
                          if (utrError) setUtrError("");
                        }}
                        className={`w-full rounded-xl pl-4 pr-20 py-3.5 text-sm font-mono tracking-wider uppercase outline-none text-[#111111] transition placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder-[#999999] border ${
                          utrError
                            ? "bg-red-50/40 border-red-400 focus:border-red-500"
                            : /^[a-zA-Z0-9]{8,35}$/.test(transactionId.trim())
                              ? "bg-emerald-50/30 border-emerald-500 focus:border-emerald-600"
                              : "bg-[#F7F7F7] border-[#E5E5E5] focus:bg-white focus:border-[#E00000]"
                        }`}
                        style={{ height: "50px" }}
                        aria-label="Transaction or UTR number"
                      />
                      {transactionId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setTransactionId("");
                            if (utrError) setUtrError("");
                          }}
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
                                setTransactionId(clip.trim().replace(/\s+/g, "").slice(0, 35));
                                if (utrError) setUtrError("");
                              } else {
                                toast.error("Clipboard is empty. Paste your UTR manually.");
                              }
                            } catch {
                              toast.error("Clipboard access blocked. Paste your UTR manually.");
                            }
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-white border border-[#E5E5E5] text-[#444444] hover:border-[#111111] transition"
                        >
                          Paste
                        </button>
                      )}
                    </div>
                    {utrError ? (
                      <p className="text-xs text-red-600 font-semibold mt-2 select-none text-center">
                        {utrError}
                      </p>
                    ) : /^[a-zA-Z0-9]{8,35}$/.test(transactionId.trim()) ? (
                      <p className="text-[11px] text-emerald-700 font-semibold mt-2 select-none flex items-center justify-center gap-1">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>Valid reference format — ready to submit</span>
                      </p>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={handleConfirmPayment}
                    disabled={loading}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl py-3.5 font-bold uppercase text-xs sm:text-sm tracking-wider transition shadow-sm min-h-[50px] flex items-center justify-center gap-2 active:scale-[0.99]"
                    aria-label="Verify and submit payment reference"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>Submitting Payment...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 shrink-0" />
                        <span>Verify &amp; Submit Payment</span>
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-[#777777] text-center select-none flex items-center justify-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#E00000] shrink-0" />
                    <span>Verified in 5–15 mins · Access delivered to My Orders</span>
                  </p>

                  <div className="flex items-center justify-between gap-4 pt-2 pr-14 sm:pr-0 border-t border-[#EEEEEE] select-none">
                    <button
                      type="button"
                      onClick={handleGoBack}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555555] hover:text-[#111111] transition py-1.5"
                      aria-label="Go back to contact details"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                      <span>Edit Contact Details</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetCheckout}
                      className="text-xs font-semibold text-[#777777] hover:text-[#E00000] transition py-1.5"
                    >
                      Cancel Order
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Cart Summary Column */}
            {renderOrderSummary(true)}

          </div>
        )}

        {/* STEP 3: PENDING CONFIRMATION */}
        {step === 3 && (
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-8 max-w-2xl mx-auto shadow-sm flex flex-col gap-6">
            
            {/* Hero Status Header */}
            <div className="text-center flex flex-col items-center gap-3 pb-5 border-b border-[#EEEEEE]">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center select-none">
                <Check className="w-7 h-7 text-emerald-600" />
              </div>
              <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 border border-amber-200 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider select-none">
                <Clock className="w-3.5 h-3.5" />
                <span>Awaiting Payment Verification</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#111111] select-none">
                Payment Details Received
              </h2>
              <p className="text-xs sm:text-sm text-[#666666] leading-relaxed max-w-md mx-auto select-none">
                Thank you for your order! Our team is verifying your UTR reference—usually completed within <strong className="text-[#111111]">5–15 minutes</strong>.
              </p>
            </div>

            {/* Digital Payment Receipt */}
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 text-xs select-none">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E5E5E5]">
                <span className="text-[11px] font-black uppercase tracking-wider text-[#666666]">
                  Order Receipt
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const shortId = `#${orderId?.substring(0, 8).toUpperCase() || ""}`;
                    navigator.clipboard.writeText(orderId || shortId);
                    setOrderIdCopied(true);
                    toast.success("Order ID copied");
                    setTimeout(() => setOrderIdCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 bg-white hover:bg-[#F5F5F5] border border-[#E5E5E5] px-2.5 py-1 rounded-lg font-mono text-xs font-bold text-[#111111] transition"
                  aria-label="Copy Order ID"
                >
                  <span>#{orderId?.substring(0, 8).toUpperCase()}</span>
                  {orderIdCopied ? (
                    <Check className="w-3 h-3 text-emerald-600" />
                  ) : (
                    <Copy className="w-3 h-3 text-[#666666]" />
                  )}
                </button>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-[#666666] font-medium">Amount Paid</span>
                <span className="text-base font-black text-[#111111] tabular-nums">
                  ₹{(payableAmount || serverOrder?.total_price || 0).toLocaleString()}
                </span>
              </div>

              <div className="flex justify-between items-center gap-3">
                <span className="text-[#666666] font-medium shrink-0">UTR / Reference No.</span>
                <span className="font-mono text-[#111111] font-bold truncate select-all">
                  {transactionId || serverOrder?.transaction_id || "N/A"}
                </span>
              </div>

              {(serverOrder?.billing_email || formData.billing_email) && (
                <div className="flex justify-between items-center gap-3">
                  <span className="text-[#666666] font-medium shrink-0">Delivery Email</span>
                  <span className="text-[#333333] font-semibold truncate">
                    {serverOrder?.billing_email || formData.billing_email}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center pt-3 border-t border-[#EEEEEE]">
                <span className="text-[#666666] font-medium">Verification Status</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  Pending Check
                </span>
              </div>
            </div>

            {/* Connected Next-Steps Timeline */}
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 select-none">
              <span className="text-[11px] text-[#666666] uppercase font-black tracking-wider block">
                What Happens Next
              </span>
              <div className="flex flex-col gap-3.5">
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5">
                    1
                  </span>
                  <div>
                    <span className="text-xs font-bold text-[#111111] block">Payment Verification</span>
                    <span className="text-xs text-[#666666]">
                      Your UTR reference is matched against our UPI statement.
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] text-[#666666] flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5">
                    2
                  </span>
                  <div>
                    <span className="text-xs font-bold text-[#333333] block">Credentials Prepared</span>
                    <span className="text-xs text-[#777777]">
                      Your game account details &amp; activation steps are assigned to your order.
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] text-[#666666] flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5">
                    3
                  </span>
                  <div>
                    <span className="text-xs font-bold text-[#333333] block">Ready in Order Status</span>
                    <span className="text-xs text-[#777777]">
                      Track live updates and access your game details anytime in Order Status.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 select-none">
              <button
                type="button"
                onClick={() => {
                  clearCg39SessionStorage();
                  navigate(`/order-status?id=${orderId}`);
                }}
                className="flex-[1.3] bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl py-3.5 px-5 font-bold uppercase text-xs tracking-wider transition shadow-xs min-h-[48px] flex items-center justify-center gap-2 active:scale-[0.98]"
                aria-label="Track Order Status details"
              >
                <span>View Order Status</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const orderPayload = {
                    ...(serverOrder || {}),
                    id: orderId,
                    total_price: serverOrder?.total_price || payableAmount,
                    transaction_id: transactionId ? transactionId.trim() : (serverOrder?.transaction_id || "Awaiting UTR"),
                    billing_name: serverOrder?.billing_name || formData.billing_name,
                    billing_email: serverOrder?.billing_email || formData.billing_email,
                    billing_phone: serverOrder?.billing_phone || formData.billing_phone,
                    order_items: (serverOrder?.order_items && serverOrder.order_items.length > 0)
                      ? serverOrder.order_items
                      : (purchasedGameIds && purchasedGameIds.length > 0)
                      ? purchasedGameIds.map(id => ({ game_id: id, quantity: 1 }))
                      : []
                  };
                  openInNewTab(getWhatsAppOrderUrl(orderPayload));
                }}
                className="flex-1 bg-white hover:bg-[#F5F5F5] border border-[#E5E5E5] text-[#111111] rounded-xl py-3.5 px-5 font-bold uppercase text-xs tracking-wider transition min-h-[48px] flex items-center justify-center gap-2 active:scale-[0.98]"
                aria-label="Contact support on WhatsApp"
              >
                <FaWhatsapp className="w-4 h-4 text-[#25D366] shrink-0" />
                <span>WhatsApp Support</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-6 pt-2 border-t border-[#EEEEEE] select-none">
              <button
                type="button"
                onClick={() => {
                  clearCg39SessionStorage();
                  navigate("/games");
                }}
                className="text-xs font-semibold text-[#555555] hover:text-[#111111] transition"
              >
                Browse More Games
              </button>
              <button
                type="button"
                onClick={handleResetCheckout}
                className="text-xs font-semibold text-[#777777] hover:text-[#E00000] transition"
              >
                Start New Checkout
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default Checkout;
