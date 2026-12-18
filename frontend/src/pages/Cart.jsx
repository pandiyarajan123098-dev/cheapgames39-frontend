import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { 
  Trash as Trash2, 
  Plus, 
  Minus, 
  CircleNotch as Loader2, 
  ShoppingCart, 
  ArrowRight, 
  ArrowLeft, 
  ShieldCheck 
} from "@phosphor-icons/react";
import { PlatformBadge, getPlatformAccountType } from "../components/PlatformBadge";
import { GameCard } from "../components/GameCard";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { cachedGet } from "../utils/apiCache";

const API = `${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api`;

const Cart = () => {
  const { cart, updateCartItem, removeFromCart } = useCart();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [catalogGames, setCatalogGames] = useState([]);

  // Simulated initial load for smooth skeleton transitions
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 250);
    return () => clearTimeout(timer);
  }, []);

  /* ================= DISCOUNT ================= */
  const calculateDiscount = (steamPrice, salePrice) => {
    if (!steamPrice || steamPrice <= salePrice) {
      return { percentage: 0, hasDiscount: false };
    }

    const percentage = Math.round(
      ((steamPrice - salePrice) / steamPrice) * 100
    );

    return { percentage, hasDiscount: true };
  };

  /* ================= TOTALS ================= */
  const subtotal = cart.reduce(
    (sum, item) => sum + (item.games?.price || 0) * item.quantity,
    0
  );

  const totalSteamValue = cart.reduce(
    (sum, item) =>
      sum + (item.games?.steam_price || 0) * item.quantity,
    0
  );

  const totalSavings = Math.max(totalSteamValue - subtotal, 0);

  /* ================= COMPLETE COLLECTION UPSELL ================= */
  useEffect(() => {
    let active = true;
    cachedGet(`${API}/games`)
      .then((all) => {
        if (active) setCatalogGames(all || []);
      })
      .catch((err) => {
        console.error("Upsell load error:", err);
      });
    return () => { active = false; };
  }, []);

  const upsellGames = useMemo(() => {
    const cartIds = cart.map(item => item.game_id || item.games?.id);
    const filtered = catalogGames.filter(g => !cartIds.includes(g.id) && g.in_stock !== false);
    return filtered
      .map(g => ({ game: g, discount: calculateDiscount(g.steam_price, g.price).percentage }))
      .sort((a, b) => b.discount - a.discount)
      .slice(0, 4)
      .map(item => item.game);
  }, [catalogGames, cart]);

  /* ================= CHECKOUT ================= */
  const handleCheckout = () => {
    navigate("/checkout");
  };

  /* ================= BREADCRUMBS RENDERER ================= */
  const renderBreadcrumbs = () => {
    return <Breadcrumbs paths={[{ label: "Games", path: "/games" }, { label: "Shopping Cart" }]} />;
  };

  /* ================= LOADING SKELETON STATE ================= */
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans select-none">
        <div className="max-w-[1320px] mx-auto flex flex-col gap-6 animate-pulse">
          {/* Breadcrumbs skeleton */}
          <div className="h-4 bg-[#E5E5E5] rounded-lg w-40"></div>
          {/* Title skeleton */}
          <div className="h-9 bg-[#E5E5E5] rounded-lg w-64"></div>
          
          <div className="grid lg:grid-cols-3 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-2 flex flex-col gap-4">
              {[1, 2].map((i) => (
                <div key={i} className="bg-white border border-[#E5E5E5] rounded-2xl p-6 h-36"></div>
              ))}
            </div>
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-6 h-72"></div>
          </div>
        </div>
      </div>
    );
  }

  /* ================= EMPTY STATE ================= */
  if (cart.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans">
        <div className="max-w-[1320px] mx-auto">
          {renderBreadcrumbs()}
          <div className="text-center py-16 sm:py-24 bg-white border border-[#E5E5E5] rounded-2xl sm:rounded-3xl p-6 sm:p-8 max-w-lg mx-auto shadow-sm mt-4 flex flex-col items-center gap-4 select-none">
            <div className="bg-[#FAFAFA] border border-[#E5E5E5] w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-1 shadow-xs">
              <ShoppingCart className="w-8 h-8 text-[#E00000]" />
            </div>
            <h2 className="text-2xl font-bold uppercase tracking-tight text-[#1A1A1A] font-sans">YOUR CART IS EMPTY</h2>
            <p className="text-[#666666] text-xs uppercase tracking-wider leading-relaxed">
              Your next game is waiting.
            </p>
            <Link
              to="/games"
              className="inline-flex items-center justify-center bg-[#E00000] hover:bg-[#F00000] text-white px-8 py-3.5 rounded-xl font-bold uppercase text-xs tracking-wider transition active:scale-[0.98] min-h-[44px]"
            >
              Browse Games
            </Link>
          </div>

          {/* Suggested Games Section */}
          {upsellGames.length > 0 && (
            <div className="flex flex-col gap-6 mt-12">
              <div className="pb-2 border-b border-[#E5E5E5] text-left">
                <h3 className="text-base font-black uppercase tracking-tight text-[#1A1A1A]">
                  Suggested <span className="text-[#E00000]">Games</span>
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 md:gap-5">
                {upsellGames.map(game => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 font-sans">
      <div className="max-w-[1320px] mx-auto">
        
        {/* BREADCRUMB */}
        {renderBreadcrumbs()}

        <h1 className="text-2xl sm:text-[40px] font-black uppercase mb-5 sm:mb-8 text-[#1A1A1A] tracking-tight select-none flex flex-wrap items-center gap-3">
          <span>
            Shopping <span className="text-[#E00000]">Cart</span>
          </span>
          <span className="text-xs bg-[#EFEFEF] border border-[#DFDFDF] text-[#555555] px-2.5 py-0.5 rounded-md font-bold">
            {cart.length} {cart.length === 1 ? "ITEM" : "ITEMS"}
          </span>
        </h1>

        {/* TWO-COLUMN GRID */}
        <div className="grid lg:grid-cols-3 gap-6 lg:gap-8 items-start">
          
          {/* LEFT COLUMN: CART ITEMS */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="flex flex-col gap-4">
              {cart.map((item) => {
                const steamPrice = item.games?.steam_price || 0;
                const salePrice = item.games?.price || 0;
                const { percentage, hasDiscount } = calculateDiscount(steamPrice, salePrice);
                const savings = hasDiscount ? (steamPrice - salePrice) : 0;

                return (
                  <div
                    key={item.id}
                    className="bg-white border border-[#E5E5E5] hover:border-[#CCCCCC] rounded-2xl p-4 sm:p-5 flex gap-3.5 sm:gap-5 transition shadow-sm items-start sm:items-center"
                  >
                    {item.games?.image_url ? (
                      <img 
                        loading="lazy"
                        src={item.games.image_url}
                        alt={item.games?.title || "Game"}
                        className="w-20 h-24 sm:w-24 sm:h-32 object-cover rounded-xl shrink-0 bg-[#F3F3F3]"
                      />
                    ) : (
                      <div className="w-20 h-24 sm:w-24 sm:h-32 rounded-xl shrink-0 bg-[#F3F3F3] border border-[#E5E5E5] flex items-center justify-center px-2 text-center">
                        <span className="text-[10px] font-bold uppercase text-[#777777] line-clamp-2">
                          {item.games?.title || "Game"}
                        </span>
                      </div>
                    )}

                    <div className="flex-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 sm:gap-4 min-w-0 h-full">
                      
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex items-center flex-wrap gap-2 text-[10px] uppercase font-black tracking-widest select-none">
                          <span className="text-[#E00000]">{item.games?.categories?.name || "PC Game"}</span>
                          <span className="text-[#AAAAAA] font-normal">·</span>
                          <PlatformBadge platform={item.games?.platforms || item.games?.platform} showName={true} className="text-[#555555] font-bold uppercase tracking-widest scale-90 origin-left" />
                        </div>
                        <h3 className="text-base sm:text-lg font-extrabold text-[#111111] line-clamp-2 sm:truncate leading-snug">
                          {item.games?.title}
                        </h3>
                        <p className="text-[11px] text-[#666666] font-semibold uppercase tracking-wider">
                          {getPlatformAccountType(item.games?.platforms || item.games?.platform)}
                        </p>

                        {/* Prices row */}
                        <div className="flex items-center flex-wrap gap-2 pt-0.5 select-none">
                          {hasDiscount && (
                            <span className="bg-[#E00000] text-white text-[10px] font-black px-1.5 py-0.5 rounded">
                              -{percentage}%
                            </span>
                          )}
                          <span className="text-base sm:text-lg font-extrabold text-[#111111]">
                            ₹{salePrice.toLocaleString()}
                          </span>
                          {hasDiscount && (
                            <span className="text-[#777777] line-through text-xs">
                              ₹{steamPrice.toLocaleString()}
                            </span>
                          )}
                        </div>
                        
                        {hasDiscount && (
                          <span className="text-xs text-emerald-600 font-bold block select-none">
                            Save ₹{savings.toLocaleString()}
                          </span>
                        )}
                      </div>

                      {/* Quantity & trash controls */}
                      <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-5 shrink-0 border-t border-[#EEEEEE] pt-3 sm:pt-0 sm:border-0 select-none">
                        
                        {/* Quantity selector */}
                        <div className="flex items-center gap-2 bg-[#F8F8F8] border border-[#E5E5E5] rounded-xl px-2.5 py-1.5">
                          <button
                            onClick={() =>
                              item.quantity > 1 &&
                              updateCartItem(item.id, item.quantity - 1)
                            }
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555555] hover:text-[#111111] hover:bg-white transition"
                            aria-label="Decrease quantity"
                          >
                            <Minus size={14} />
                          </button>

                          <span className="text-[#111111] text-xs font-black w-6 text-center">
                            {item.quantity}
                          </span>

                          <button
                            onClick={() =>
                              updateCartItem(item.id, item.quantity + 1)
                            }
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-[#555555] hover:text-[#111111] hover:bg-white transition"
                            aria-label="Increase quantity"
                          >
                            <Plus size={14} />
                          </button>
                        </div>

                        {/* Trash action */}
                        <button
                          disabled={deletingId === item.id}
                          onClick={async () => {
                            setDeletingId(item.id);
                            try {
                              await removeFromCart(item.id);
                            } finally {
                              setDeletingId(null);
                            }
                          }}
                          className="text-[#777777] hover:text-[#E00000] transition disabled:opacity-50 disabled:cursor-not-allowed p-2.5 hover:bg-[#F3F3F3] rounded-xl shrink-0 min-h-[42px] min-w-[42px] flex items-center justify-center"
                          aria-label={`Remove ${item.games?.title || "item"} from cart`}
                        >
                          {deletingId === item.id ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Trash2 size={16} />
                          )}
                        </button>

                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN: STICKY ORDER SUMMARY */}
          <div>
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 sticky top-24 flex flex-col gap-5 shadow-sm">
              
              <h2 className="text-lg font-black uppercase tracking-wider text-[#111111] select-none">
                Order Summary
              </h2>

              <div className="flex flex-col gap-3 text-xs select-none">
                <div className="flex justify-between text-[#555555]">
                  <span className="uppercase font-bold">Steam Value</span>
                  <span className="font-semibold">₹{totalSteamValue.toLocaleString()}</span>
                </div>

                <div className="flex justify-between text-emerald-600">
                  <span className="uppercase font-bold">You Save</span>
                  <span className="font-extrabold">- ₹{totalSavings.toLocaleString()}</span>
                </div>
              </div>

              {/* Value reminder strip */}
              <div className="bg-[#F8F8F8] border border-[#E5E5E5] rounded-xl p-3 text-xs text-[#555555] font-medium select-none flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Digital game credentials are shared securely after payment verification is completed.</span>
              </div>

              <div className="border-t border-[#EEEEEE] pt-4 flex justify-between items-baseline select-none">
                <span className="text-sm font-black uppercase tracking-wider text-[#333333]">Total</span>
                <span className="text-2xl font-black text-[#E00000]">
                  ₹{subtotal.toLocaleString()}
                </span>
              </div>

              {/* CTA and links */}
              <div className="flex flex-col gap-3">
                <button
                  onClick={handleCheckout}
                  className="w-full bg-[#E00000] hover:bg-[#F00000] text-white rounded-xl py-3.5 font-bold transition uppercase text-xs tracking-wider flex items-center justify-center gap-2 min-h-[48px] active:scale-[0.98]"
                  aria-label="Proceed to checkout"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <Link 
                  to="/games"
                  className="flex items-center justify-center gap-2 text-xs font-bold text-[#555555] hover:text-[#E00000] transition uppercase tracking-wider min-h-[44px]"
                  aria-label="Continue shopping"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Continue Shopping</span>
                </Link>
              </div>

            </div>
          </div>

        </div>

        {/* RECOMMENDED GAMES */}
        {upsellGames.length > 0 && (
          <div className="border-t border-[#E5E5E5] pt-8 sm:pt-12 mt-10 sm:mt-14 flex flex-col gap-6 select-none">
            <h3 className="text-xl font-bold uppercase tracking-tight text-[#1A1A1A]">
              You May Also Like
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6 animate-fade-in">
              {upsellGames.map(g => (
                <GameCard key={g.id} game={g} />
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default Cart;
