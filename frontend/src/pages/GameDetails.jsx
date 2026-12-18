import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { 
  ShoppingCart, 
  Heart, 
  Star, 
  Info,
  Clock,
  Check,
  CheckCircle,
  XCircle,
  Lock,
  MagnifyingGlass,
  Package
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { PlatformBadge, getPlatformAccountType, PlatformIcon } from "../components/PlatformBadge";
import { GameCard } from "../components/GameCard";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { StoreLoader } from "../components/StoreLoader";
import { cachedGet } from "../utils/apiCache";

const API = `${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api`;

const getDiscountPercent = (steamPrice, price) => {
  if (!steamPrice || steamPrice <= price) return 0;
  return Math.round(((steamPrice - price) / steamPrice) * 100);
};

const getPlainDescription = (desc) => {
  if (desc && desc.trim().startsWith("{")) {
    try {
      const parsed = JSON.parse(desc);
      if (parsed.overview) return parsed.overview;
    } catch (e) {
      // ignore
    }
  }
  return desc || "";
};

const GameDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, accessToken } = useAuth();
  const { cart, addToCart } = useCart();
  const { toggleWishlist, isGameInWishlist, loading: wishlistLoading } = useWishlist();

  const [game, setGame] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cartLoading, setCartLoading] = useState(false);
  const [buyNowLoading, setBuyNowLoading] = useState(false);
  const [includedSearch, setIncludedSearch] = useState("");
  const [activeIncludedTier, setActiveIncludedTier] = useState("ALL");
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [showDesktopStickyBar, setShowDesktopStickyBar] = useState(false);
  const purchaseCardRef = useRef(null);

  // Recommendations state
  const [recommendedLike, setRecommendedLike] = useState([]);
  const [recommendedCategory, setRecommendedCategory] = useState([]);
  const [recommendedViewed, setRecommendedViewed] = useState([]);
  const [recommendedDeals, setRecommendedDeals] = useState([]);

  // Review states
  const [reviewLoading, setReviewLoading] = useState(false);
  const [comment, setComment] = useState("");
  const [rating, setRating] = useState(5);
  const [dbReviews, setDbReviews] = useState([]);
  const [eligibility, setEligibility] = useState({
    eligible: false,
    hasPurchased: false,
    alreadyReviewed: false,
    existingReview: null
  });

  const inWishlist = isGameInWishlist(id);

  const isInCart = useMemo(() => {
    if (!game || !cart) return false;
    return cart.some(item => item.game_id === game.id);
  }, [game, cart]);

  /* ================= RATING STATS ================= */
  const reviewsStats = useMemo(() => {
    if (dbReviews.length === 0) return { avg: 0, count: 0, dist: [0, 0, 0, 0, 0] };
    const count = dbReviews.length;
    const total = dbReviews.reduce((sum, r) => sum + r.rating, 0);
    const avg = (total / count).toFixed(1);
    
    const dist = [0, 0, 0, 0, 0];
    dbReviews.forEach(r => {
      const idx = Math.max(1, Math.min(5, r.rating)) - 1;
      dist[idx] += 1;
    });

    return { avg, count, dist };
  }, [dbReviews]);

  /* ================= DATA LOADING ================= */
  const fetchGame = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/games/${id}`);
      if (res.data?.is_platform_locked) {
        setGame(res.data);
        setError("PLATFORM_LOCKED");
        setLoading(false);
        return;
      }
      if (res.data.in_stock === false) {
        toast.error("This game is out of stock");
        navigate("/games");
        return;
      }
      setGame(res.data);
      setError("");
    } catch (err) {
      console.error("Fetch game error:", err);
      setError("GAME NOT FOUND");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  const fetchReviews = useCallback(async () => {
    try {
      const headers = {};
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
      const res = await axios.get(`${API}/reviews/${id}`, { headers });
      setDbReviews(res.data || []);
    } catch (err) {
      console.error("Fetch reviews error:", err);
    }
  }, [id, accessToken]);

  const checkEligibility = useCallback(async () => {
    if (!user || !accessToken) return;
    try {
      const res = await axios.get(`${API}/reviews/eligible/${id}`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      });
      setEligibility(res.data);
    } catch (err) {
      console.error("Check review eligibility error:", err);
    }
  }, [id, user, accessToken]);

  // Generate deterministic scored recommendations
  const generateRecommendations = useCallback(async (currentGame) => {
    try {
      const gamesPayload = await cachedGet(`${API}/games`);
      const allGames = (gamesPayload || []).filter(g => {
        const isBanner = g.categories?.name?.toLowerCase() === "banners" || g.categories?.name?.toLowerCase() === "promo banners";
        return g.id !== currentGame.id && g.in_stock !== false && !isBanner;
      });
      
      const storageKey = user ? `cg39_recent_${user.id}` : "cg39_guest_recent";
      let recent = [];
      try {
        const raw = localStorage.getItem(storageKey);
        recent = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(recent)) recent = [];
      } catch (e) {
        console.warn("[GameDetails] localStorage parse error:", e);
      }
      const recentIds = recent.map(r => String(r.id));

      // Calculate score for all products
      const scoredGames = allGames.map(g => {
        let score = 0;
        if (g.category_id === currentGame.category_id) score += 5;
        
        // Price proximity (within 30% of current game price)
        const priceDiff = Math.abs(g.price - currentGame.price);
        if (priceDiff <= currentGame.price * 0.3) {
          score += 2;
        }

        // Recently viewed
        if (recentIds.includes(String(g.id))) {
          score += 3;
        }

        if (g.is_new) score += 1;
        if (g.is_bundle) score += 1;

        // Discount points
        const disc = getDiscountPercent(g.steam_price, g.price);
        score += (disc / 20); // +0.5 for every 10% discount

        return { game: g, score };
      });

      scoredGames.sort((a, b) => b.score - a.score);

      const selectedIds = new Set();

      // 1. You May Also Like (top scored)
      const like = [];
      for (const item of scoredGames) {
        if (like.length >= 4) break;
        like.push(item.game);
        selectedIds.add(item.game.id);
      }
      setRecommendedLike(like);

      // 2. More from this Category (same category, not in like)
      const cat = [];
      const sameCatGames = allGames.filter(g => g.category_id === currentGame.category_id && !selectedIds.has(g.id));
      sameCatGames.slice(0, 4).forEach(g => {
        cat.push(g);
        selectedIds.add(g.id);
      });
      setRecommendedCategory(cat);

      // 3. Players Also Viewed (next highest scored)
      const viewed = [];
      const remainingScored = scoredGames.filter(item => !selectedIds.has(item.game.id));
      for (const item of remainingScored) {
        if (viewed.length >= 4) break;
        viewed.push(item.game);
        selectedIds.add(item.game.id);
      }
      setRecommendedViewed(viewed);

      // 4. More Great Deals (highest discount %, not selected)
      const deals = allGames
        .filter(g => !selectedIds.has(g.id))
        .map(g => ({ game: g, discount: getDiscountPercent(g.steam_price, g.price) }))
        .sort((a, b) => b.discount - a.discount)
        .slice(0, 4)
        .map(item => item.game);
      setRecommendedDeals(deals);

    } catch (err) {
      console.error("Error generating recommendations:", err);
    }
  }, [user]);

  // Main load lifecycle
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      await Promise.all([
        fetchGame(),
        fetchReviews()
      ]);
      setLoading(false);
    };
    load();
  }, [fetchGame, fetchReviews]);

  // Dependency loads
  useEffect(() => {
    if (game) {
      generateRecommendations(game);
    }
  }, [game, generateRecommendations]);

  useEffect(() => {
    if (user && accessToken) {
      checkEligibility();
    }
  }, [user, accessToken, id, checkEligibility]);

  // Show desktop sticky bottom bar when the hero Purchase Card scrolls past the header
  useEffect(() => {
    setShowDesktopStickyBar(false);
    const el = purchaseCardRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.top < 120;
        setShowDesktopStickyBar(scrolledPast);
      },
      { rootMargin: "-72px 0px 0px 0px", threshold: 0.1 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [game, id]);

  // Page title and meta tags SEO setting
  useEffect(() => {
    const updateMetaTag = (name, value, isProperty = false) => {
      const attribute = isProperty ? "property" : "name";
      let element = document.querySelector(`meta[${attribute}="${name}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, name);
        document.head.appendChild(element);
      }
      element.setAttribute("content", value);
    };

    if (game?.title) {
      document.title = `${game.title} | CheapGames39`;
      const plainDesc = getPlainDescription(game.description);
      updateMetaTag("description", plainDesc || `Buy ${game.title} at CheapGames39 at a massive discount compared to Steam.`);
      updateMetaTag("og:title", `${game.title} | CheapGames39`, true);
      updateMetaTag("og:description", plainDesc || `Buy ${game.title} at CheapGames39 at a massive discount compared to Steam.`, true);
      updateMetaTag("og:image", game.image_url || "", true);

      // Update canonical link
      let canonical = document.querySelector("link[rel='canonical']");
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.setAttribute("rel", "canonical");
        document.head.appendChild(canonical);
      }
      canonical.setAttribute("href", window.location.href);
    }
    return () => {
      document.title = "CheapGames39 — Affordable PC Games & Digital Game Deals";
      updateMetaTag("description", "Buy premium PC games at up to 98% discount on CheapGames39. Enjoy secure UPI checkouts and fast digital account delivery.");
    };
  }, [game]);

  // Dynamic structured data schema markup
  useEffect(() => {
    if (!game) return;

    const priceVal = typeof game.price === "number" ? game.price : 0;
    const schemaData = {
      "@context": "https://schema.org",
      "@type": "Product",
      "name": game.title,
      "image": game.image_url,
      "description": getPlainDescription(game.description),
      "offers": {
        "@type": "Offer",
        "priceCurrency": "INR",
        "price": priceVal,
        "itemCondition": "https://schema.org/NewCondition",
        "availability": game.in_stock !== false ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        "url": window.location.href
      }
    };

    if (reviewsStats.count > 0 && reviewsStats.avg > 0) {
      schemaData.aggregateRating = {
        "@type": "AggregateRating",
        "ratingValue": reviewsStats.avg,
        "reviewCount": reviewsStats.count,
        "bestRating": "5",
        "worstRating": "1"
      };
    }

    let script = document.getElementById("structured-data-jsonld");
    if (!script) {
      script = document.createElement("script");
      script.id = "structured-data-jsonld";
      script.type = "application/ld+json";
      document.body.appendChild(script);
    }
    script.text = JSON.stringify(schemaData);

    return () => {
      const existing = document.getElementById("structured-data-jsonld");
      if (existing) {
        existing.remove();
      }
    };
  }, [game, reviewsStats]);

  // Update Recently Viewed storage with timestamp (up to 10 entries)
  useEffect(() => {
    if (!game?.id) return;
    const storageKey = user ? `cg39_recent_${user.id}` : "cg39_guest_recent";
    let recent = [];
    try {
      const raw = localStorage.getItem(storageKey);
      recent = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(recent)) recent = [];
    } catch (e) {
      console.warn("[GameDetails recent] localStorage parse error:", e);
    }
    const updated = [
      {
        id: String(game.id),
        title: game.title,
        image: game.image_url,
        price: game.price,
        steam_price: game.steam_price,
        timestamp: new Date().toISOString()
      },
      ...recent.filter(g => String(g.id) !== String(game.id)),
    ].slice(0, 10);
    localStorage.setItem(storageKey, JSON.stringify(updated));
  }, [game, user]);

  /* ================= PRICING CALCULATIONS ================= */
  const steamPrice = typeof game?.steam_price === "number" ? game.steam_price : 0;
  const salePrice = typeof game?.price === "number" ? game.price : 0;
  const hasDiscount = steamPrice > 0 && steamPrice > salePrice;
  const discountPercentage = hasDiscount ? Math.round(((steamPrice - salePrice) / steamPrice) * 100) : 0;
  const savings = hasDiscount ? steamPrice - salePrice : 0;

  /* ================= ACTION HANDLERS ================= */
  const handleAddToCart = async () => {
    try {
      setCartLoading(true);
      await addToCart(game.id, 1, game);
    } catch (err) {
      toast.error(err.message || "Failed to add to cart");
    } finally {
      setCartLoading(false);
    }
  };

  const handleBuyNow = async () => {
    try {
      setBuyNowLoading(true);
      await addToCart(game.id, 1, game);
      navigate("/checkout");
    } catch (err) {
      toast.error(err.message || "Failed to purchase game");
    } finally {
      setBuyNowLoading(false);
    }
  };

  const handleToggleWishlist = async () => {
    if (!user) {
      toast.error("Please login to manage your wishlist");
      navigate("/login");
      return;
    }
    const wasInWishlist = inWishlist;
    await toggleWishlist(game.id, game);
    if (wasInWishlist) {
      toast.info(`"${game.title}" removed from wishlist.`);
    } else {
      toast.success(`"${game.title}" saved to wishlist.`);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment.trim() || comment.trim().length < 5 || comment.trim().length > 1000) {
      toast.error("Comment must be between 5 and 1000 characters");
      return;
    }

    try {
      setReviewLoading(true);
      await axios.post(
        `${API}/reviews`,
        { game_id: id, rating: parseInt(rating, 10), comment: comment.trim() },
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      toast.success("Verified review submitted!");
      setComment("");
      fetchReviews();
      checkEligibility();
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to submit review");
    } finally {
      setReviewLoading(false);
    }
  };

  /* ================= BREADCRUMBS RENDERER ================= */
  const renderBreadcrumbs = () => {
    if (!game) return null;
    const paths = [{ label: "Games", path: "/games" }];
    if (game.categories?.name) {
      paths.push({
        label: game.categories.name,
        path: `/games?category=${game.category_id}`
      });
    }
    paths.push({ label: game.title });
    return <Breadcrumbs paths={paths} />;
  };

  /* ================= FULL-PAGE LOADING STATE ================= */
  if (loading) {
    return <StoreLoader label="Loading Game Details" />;
  }

  /* ================= LOCKED PLATFORM STATE ================= */
  if (error === "PLATFORM_LOCKED" || (game && game.is_platform_locked)) {
    const platName = game?.locked_platform_name || game?.platforms?.name || game?.platform || "Platform";
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-8 pb-24 px-4 sm:px-6 font-sans flex items-center justify-center">
        <div className="max-w-md w-full bg-white border border-[#E5E5E5] rounded-2xl p-8 sm:p-10 text-center shadow-xs flex flex-col items-center gap-5 select-none animate-page-section">
          <div className="w-14 h-14 rounded-2xl bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-[#E00000]">
            <Lock className="w-7 h-7" weight="bold" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] text-[#555555] text-xs font-semibold">
              Platform Unavailable
            </span>
            <h1 className="text-xl sm:text-2xl font-bold text-[#111111] tracking-tight">
              {platName} is currently unavailable
            </h1>
            <p className="text-sm text-[#666666] leading-relaxed">
              This platform is temporarily unavailable. Please check back later or explore other games in our catalog.
            </p>
          </div>
          <Link
            to="/games"
            className="w-full flex items-center justify-center bg-[#E00000] hover:bg-[#C80000] text-white py-3 rounded-xl text-sm font-bold transition min-h-[44px]"
          >
            Browse Available Games
          </Link>
        </div>
      </div>
    );
  }

  /* ================= ERROR STATE ================= */
  if (error || !game) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] flex flex-col items-center justify-center px-4 py-16 font-sans">
        <div className="bg-white border border-[#E5E5E5] rounded-2xl p-8 sm:p-10 text-center max-w-md w-full space-y-4 shadow-xs select-none">
          <div className="bg-[#F5F5F5] border border-[#E5E5E5] w-14 h-14 rounded-full flex items-center justify-center mx-auto">
            <Info className="w-7 h-7 text-[#E00000]" />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
            Game Not Found
          </h2>
          <p className="text-sm text-[#666666] leading-relaxed">
            The game you are looking for is currently unavailable or has been removed.
          </p>
          <Link
            to="/games"
            className="inline-flex items-center justify-center bg-[#E00000] hover:bg-[#C80000] text-white px-6 py-3 rounded-xl font-bold text-sm transition active:scale-[0.98] min-h-[44px]"
          >
            Browse Games
          </Link>
        </div>
      </div>
    );
  }

  const gameRating = game?.game_rating || game?.rating;
  const platformSource = game.platforms || game.platform;
  const platformName = game.platforms?.name || game.platform || "Steam";
  const launcherName = game.platforms?.launcher_name || platformName;
  const accountTypeLabel = game.platforms?.account_type_label || getPlatformAccountType(platformSource);

  const getGameRatingStars = (ratingVal) => {
    const val = parseFloat(ratingVal);
    if (isNaN(val)) return 5;
    if (val > 5) return Math.round(val / 2);
    return Math.round(val);
  };

  let aboutData = null;
  if (game && game.description && game.description.trim().startsWith("{")) {
    try {
      aboutData = JSON.parse(game.description);
    } catch (e) {
      // ignore
    }
  }

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] pt-5 sm:pt-7 pb-40 lg:pb-24 px-4 sm:px-6 font-sans">
      <div className="max-w-[1320px] mx-auto animate-page-section">
        
        {/* BREADCRUMB */}
        {renderBreadcrumbs()}

        <div className="flex flex-col gap-8 sm:gap-10">

        {/* TWO-COLUMN PRODUCT HERO */}
        <section className="grid md:grid-cols-12 gap-6 lg:gap-10 items-start">
          {/* Left Column: Cover Image + Quick Specs */}
          <div className="md:col-span-5 flex flex-col gap-4">
            <div className="relative aspect-[16/10] bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden group shadow-xs">
              {game.image_url && !heroImgFailed ? (
                <img 
                  src={game.image_url} 
                  alt={game.title}
                  decoding="async"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full bg-[#F3F3F3] flex items-center justify-center px-6 text-center">
                  <span className="text-sm font-bold text-[#666666]">
                    {game.title}
                  </span>
                </div>
              )}
              {hasDiscount && (
                <span className="absolute top-3.5 left-3.5 bg-[#E00000] text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow-xs">
                  Save {discountPercentage}%
                </span>
              )}
              {!hasDiscount && game.is_bundle && (
                <span className="absolute top-3.5 left-3.5 bg-[#E00000] text-white text-xs font-bold px-2.5 py-1 rounded-lg shadow-xs">
                  Bundle Pack · All-in-1 Account
                </span>
              )}
            </div>
            
            {/* Delivery & Format Summary Card */}
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-4 sm:p-5 shadow-xs flex flex-col gap-3.5 select-none">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center shrink-0">
                    <PlatformIcon platform={platformSource} size={18} className="text-[#1A1A1A]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-[#777777]">Platform &amp; Access</p>
                    <p className="text-sm font-bold text-[#111111] truncate">
                      {platformName} · {accountTypeLabel}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  In Stock
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-[#F0F0F0] text-xs">
                <div className="bg-[#F8F8F8] border border-[#EEEEEE] rounded-xl px-3 py-2.5">
                  <span className="text-[11px] text-[#777777] block">Delivery Time</span>
                  <span className="font-semibold text-[#111111]">5–30 mins digital</span>
                </div>
                <div className="bg-[#F8F8F8] border border-[#EEEEEE] rounded-xl px-3 py-2.5">
                  <span className="text-[11px] text-[#777777] block">Play Mode</span>
                  <span className="font-semibold text-[#111111]">Offline supported</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Title, Pricing, Actions & Guarantees */}
          <div className="md:col-span-7 flex flex-col gap-5">
            <div className="border-b border-[#E5E5E5] pb-4 flex flex-col gap-2.5">
              <div className="flex items-center flex-wrap gap-2">
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#F5F5F5] border border-[#E5E5E5] text-[#111111] text-xs font-semibold">
                  {game.categories?.name || "PC Game"}
                </span>
                <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-white border border-[#E5E5E5] text-[#555555] text-xs font-medium">
                  PC / {accountTypeLabel}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight leading-[1.15] text-[#111111]">
                {game.title}
              </h1>

              {/* Ratings Row */}
              <div className="flex items-center flex-wrap gap-x-5 gap-y-2 pt-0.5 select-none">
                {gameRating && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-[#777777] font-medium">Game Rating:</span>
                    <div className="flex text-amber-500 gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          weight={i < getGameRatingStars(gameRating) ? "fill" : "regular"}
                          className={`w-3.5 h-3.5 ${i < getGameRatingStars(gameRating) ? "text-amber-500" : "text-[#D4D4D8]"}`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-bold text-[#111111]">
                      {gameRating}{String(gameRating).includes("/10") ? "" : "/10"}
                    </span>
                  </div>
                )}

                {reviewsStats.count > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <div className="flex text-amber-500 gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          weight={i < Math.round(reviewsStats.avg) ? "fill" : "regular"}
                          className={`w-3.5 h-3.5 ${i < Math.round(reviewsStats.avg) ? "text-amber-500" : "text-[#D4D4D8]"}`}
                        />
                      ))}
                    </div>
                    <span className="text-xs font-bold text-[#111111]">{reviewsStats.avg}</span>
                    <span className="text-xs text-[#666666]">
                      ({reviewsStats.count} verified {reviewsStats.count === 1 ? "review" : "reviews"})
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-[#777777] font-medium">
                    No customer reviews yet
                  </span>
                )}
              </div>
            </div>

            {/* Description intro */}
            <p className="text-[#4B5563] text-sm sm:text-[15px] leading-relaxed max-w-2xl">
              {aboutData ? aboutData.overview : game.description}
            </p>

            {/* UNIFIED PURCHASE CARD (Desktop inline; mobile uses fixed bottom quick purchase bar) */}
            <div ref={purchaseCardRef} className="hidden lg:flex flex-col gap-4 bg-white border border-[#E5E5E5] rounded-2xl p-6 select-none shadow-xs">
              <div className="flex items-center justify-between flex-wrap gap-3 border-b border-[#F0F0F0] pb-4">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-extrabold text-[#111111] tracking-tight">
                    ₹{salePrice.toLocaleString()}
                  </span>
                  {hasDiscount && (
                    <span className="text-[#888888] line-through text-sm font-medium">
                      ₹{steamPrice.toLocaleString()}
                    </span>
                  )}
                </div>
                {hasDiscount && (
                  <span className="bg-[#E00000] text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                    -{discountPercentage}% OFF
                  </span>
                )}
              </div>

              {hasDiscount && (
                <div className="inline-flex items-center w-fit text-xs text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                  <span>Save ₹{savings.toLocaleString()} compared to Steam</span>
                </div>
              )}

              {/* ACTION BUTTONS ROW */}
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  onClick={handleBuyNow}
                  disabled={buyNowLoading}
                  className="flex-1 bg-[#E00000] hover:bg-[#C80000] text-white rounded-xl h-12 font-bold text-sm transition flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
                  aria-label={`Buy ${game.title} now`}
                >
                  <span>{buyNowLoading ? "Processing..." : "Buy Now"}</span>
                </button>

                <button
                  onClick={handleAddToCart}
                  disabled={cartLoading}
                  className="h-12 px-5 rounded-xl flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 shrink-0 bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#FAFAFA] text-[#1A1A1A] text-sm font-semibold"
                  aria-label={isInCart ? "Added to Cart" : "Add to Cart"}
                  title={isInCart ? "Added to Cart" : "Add to Cart"}
                >
                  {isInCart ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" weight="bold" />
                      <span className="text-emerald-700">In Cart</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="w-4 h-4 text-[#333333]" />
                      <span>Add to Cart</span>
                    </>
                  )}
                </button>

                <button
                  onClick={handleToggleWishlist}
                  disabled={wishlistLoading}
                  className="w-12 h-12 rounded-xl flex items-center justify-center transition active:scale-[0.98] shrink-0 bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#FAFAFA] text-[#1A1A1A]"
                  aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
                  title={inWishlist ? "Saved to Wishlist" : "Save to Wishlist"}
                >
                  <Heart
                    weight={inWishlist ? "fill" : "regular"}
                    className={`w-5 h-5 ${inWishlist ? "text-[#E00000]" : "text-[#555555]"}`}
                  />
                </button>
              </div>
            </div>

            {/* Store Guarantees — Clean normal card without decorative icons */}
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-4 select-none">
              <h2 className="text-sm font-bold text-[#111111] pb-3 border-b border-[#F0F0F0]">
                Store Guarantees
              </h2>
              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">
                <div className="flex flex-col gap-1">
                  <h3 className="text-xs font-bold text-[#111111]">Secure UPI Payment</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Pay via Google Pay, PhonePe, Paytm, or any UPI app with zero hidden fees.
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <h3 className="text-xs font-bold text-[#111111]">Fast Digital Delivery</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Delivered digitally within 5–30 minutes via WhatsApp and email.
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <h3 className="text-xs font-bold text-[#111111]">{platformName} Access</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Verified {accountTypeLabel} credentials with a clear setup guide.
                  </p>
                </div>

                <div className="flex flex-col gap-1">
                  <h3 className="text-xs font-bold text-[#111111]">WhatsApp Support</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Quick assistance for login, offline setup, and eligible replacements.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SPECS AND ABOUT THE GAME */}
        <section className="flex flex-col md:grid md:grid-cols-12 gap-6 lg:gap-8 items-start border-t border-[#E5E5E5] pt-8 sm:pt-10">
          {/* About section */}
          <div className="order-2 md:order-1 md:col-span-8 w-full bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-7 shadow-xs flex flex-col gap-5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111] pb-4 border-b border-[#F0F0F0] select-none">
              About This Game
            </h2>
            {aboutData ? (
              <div className="flex flex-col gap-5 text-[#4B5563] text-sm leading-[1.7]">
                {aboutData.overview && (
                  <p className="text-[#222222]">
                    {aboutData.overview}
                  </p>
                )}
                
                {aboutData.story && (
                  <div className="border-t border-[#F3F4F6] pt-5 flex flex-col gap-2">
                    <h3 className="text-[15px] font-bold text-[#111111]">
                      Story &amp; Setting
                    </h3>
                    <p>{aboutData.story}</p>
                  </div>
                )}

                {aboutData.gameplay && (
                  <div className="border-t border-[#F3F4F6] pt-5 flex flex-col gap-2">
                    <h3 className="text-[15px] font-bold text-[#111111]">
                      Gameplay Experience
                    </h3>
                    <p>{aboutData.gameplay}</p>
                  </div>
                )}

                {aboutData.account_note && (
                  <div className="bg-[#F8F8F8] border border-[#E5E5E5] rounded-xl p-4 flex flex-col gap-1">
                    <p className="text-xs font-bold text-[#111111]">
                      One Single Steam Account Delivery
                    </p>
                    <p className="text-xs sm:text-[13px] font-medium text-[#4B5563] leading-relaxed">
                      {aboutData.account_note}
                    </p>
                  </div>
                )}

                {aboutData.features && aboutData.features.length > 0 && (
                  <div className="border-t border-[#F3F4F6] pt-5 flex flex-col gap-3">
                    <h3 className="text-[15px] font-bold text-[#111111]">
                      Key Features
                    </h3>
                    <ul className="flex flex-col gap-2.5">
                      {aboutData.features.map((feature, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-[#4B5563]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF] shrink-0 mt-2.5" />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-[#4B5563] text-sm leading-[1.7] whitespace-pre-line">
                {game.description}
              </p>
            )}
          </div>

          {/* Specs panel */}
          <div className="order-1 md:order-2 md:col-span-4 w-full bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col gap-3 select-none">
            <h2 className="text-base font-bold tracking-tight text-[#111111] border-b border-[#F0F0F0] pb-3.5">
              Game Information
            </h2>
            
            <div className="divide-y divide-[#F5F5F5] text-xs">
              <div className="flex justify-between items-center py-3 first:pt-1 gap-3">
                <span className="text-[#777777] font-medium">Platform</span>
                <PlatformBadge platform={platformSource} showName={true} className="text-[#111111] font-semibold" />
              </div>
              <div className="flex justify-between items-center py-3 gap-3">
                <span className="text-[#777777] font-medium">Access Type</span>
                <span className="font-semibold text-[#C80500] text-right">{accountTypeLabel}</span>
              </div>
              {game.categories?.name && (
                <div className="flex justify-between items-center py-3 gap-3">
                  <span className="text-[#777777] font-medium">Genre</span>
                  <span className="text-[#111111] font-semibold text-right">{game.categories.name}</span>
                </div>
              )}
              <div className="flex justify-between items-center py-3 gap-3">
                <span className="text-[#777777] font-medium">Delivery Format</span>
                <span className="text-[#111111] font-semibold text-right">Digital Account Credentials</span>
              </div>
              <div className="flex justify-between items-center pt-3 gap-3">
                <span className="text-[#777777] font-medium">Availability</span>
                <span className="text-emerald-700 font-semibold">In Stock</span>
              </div>
            </div>
          </div>
        </section>

        {/* INCLUDED GAMES IN COMBO PACK */}
        {(() => {
          const rawGroups = Array.isArray(aboutData?.included_games) ? aboutData.included_games : [];
          if (rawGroups.length === 0) return null;

          // Normalize either [{ tier, games: [] }] or flat ["Game 1", ...]
          const normalizedGroups = typeof rawGroups[0] === "string"
            ? [{ tier: "Included Titles", games: rawGroups }]
            : rawGroups.filter(g => g && Array.isArray(g.games) && g.games.length > 0);

          if (normalizedGroups.length === 0) return null;

          const totalIncludedCount = normalizedGroups.reduce((acc, g) => acc + g.games.length, 0);
          const needle = includedSearch.trim().toLowerCase();

          const filteredGroups = normalizedGroups
            .filter(g => activeIncludedTier === "ALL" || g.tier === activeIncludedTier)
            .map(g => ({
              tier: g.tier,
              games: needle
                ? g.games.filter(title => String(title).toLowerCase().includes(needle))
                : g.games
            }))
            .filter(g => g.games.length > 0);

          const matchedCount = filteredGroups.reduce((acc, g) => acc + g.games.length, 0);

          return (
            <section className="border-t border-[#E5E5E5] pt-8 sm:pt-10">
              <div className="bg-white border border-[#E5E5E5] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs flex flex-col gap-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-5 border-b border-[#E5E5E5]">
                <div className="flex flex-col gap-2">
                  <div className="inline-flex items-center gap-2 w-fit bg-[#F5F5F5] border border-[#E5E5E5] text-[#111111] text-xs font-semibold px-3 py-1 rounded-full">
                    <Package className="w-3.5 h-3.5 text-[#555555]" weight="bold" />
                    <span>All {totalIncludedCount} Games in 1 Steam Account</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                    Included Games <span className="text-[#E00000]">Library</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#555555] max-w-2xl leading-relaxed">
                    All titles listed below are bundled inside <span className="text-[#111111] font-semibold">one single Steam account</span> for ₹{Number(game.price || 499)}. Use the search bar or tier tabs to browse every included game.
                  </p>
                </div>

                {/* Live Search */}
                <div className="relative w-full lg:w-80 shrink-0">
                  <MagnifyingGlass className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={includedSearch}
                    onChange={(e) => setIncludedSearch(e.target.value)}
                    placeholder={`Search ${totalIncludedCount} included games...`}
                    className="w-full h-11 bg-[#F8F8F8] focus:bg-white border border-[#E5E5E5] focus:border-[#E00000] rounded-xl pl-10 pr-4 text-xs font-medium text-[#111111] placeholder-[#777777] outline-none transition"
                  />
                </div>
              </div>

              {/* Tier Tabs */}
              {normalizedGroups.length > 1 && (
                <div className="flex flex-wrap gap-2 select-none">
                  <button
                    type="button"
                    onClick={() => setActiveIncludedTier("ALL")}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      activeIncludedTier === "ALL"
                        ? "bg-[#E00000] border-[#E00000] text-white shadow-xs"
                        : "bg-[#F5F5F5] border-[#E5E5E5] text-[#444444] hover:bg-[#ECECEC] hover:text-[#111111]"
                    }`}
                  >
                    All ({totalIncludedCount})
                  </button>
                  {normalizedGroups.map((group) => (
                    <button
                      type="button"
                      key={group.tier}
                      onClick={() => setActiveIncludedTier(group.tier)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                        activeIncludedTier === group.tier
                          ? "bg-[#E00000] border-[#E00000] text-white shadow-xs"
                          : "bg-[#F5F5F5] border-[#E5E5E5] text-[#444444] hover:bg-[#ECECEC] hover:text-[#111111]"
                      }`}
                    >
                      {group.tier.split("–")[0].trim()} ({group.games.length})
                    </button>
                  ))}
                </div>
              )}

              {/* Games List by Tier */}
              {filteredGroups.length === 0 ? (
                <div className="text-center py-12 bg-[#F8F8F8] border border-[#E5E5E5] rounded-2xl">
                  <p className="text-sm font-semibold text-[#555555]">
                    No included games match &ldquo;{includedSearch}&rdquo;
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIncludedSearch("");
                      setActiveIncludedTier("ALL");
                    }}
                    className="mt-2.5 text-xs font-bold text-[#E00000] hover:underline"
                  >
                    Reset filter
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-5 max-h-[540px] overflow-y-auto pr-1 sm:pr-2 pb-1">
                  {filteredGroups.map((group) => (
                    <div key={group.tier} className="bg-[#F8F8F8] border border-[#E5E5E5] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E5E5]">
                        <h3 className="text-sm font-bold text-[#111111]">
                          {group.tier}
                        </h3>
                        <span className="text-xs font-semibold text-[#555555] bg-white border border-[#E5E5E5] px-3 py-1 rounded-full">
                          {group.games.length} Games
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                        {group.games.map((title, idx) => (
                          <div
                            key={`${group.tier}-${idx}`}
                            className="flex items-center gap-2.5 bg-white border border-[#E5E5E5] hover:border-[#D5D5D5] rounded-xl px-3.5 py-2.5 text-xs text-[#222222] transition"
                          >
                            <CheckCircle className="w-4 h-4 text-[#E00000] shrink-0" weight="fill" />
                            <span className="truncate font-semibold" title={title}>{title}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {needle && matchedCount > 0 && (
                <p className="text-xs text-[#555555] font-medium">
                  Showing {matchedCount} matching {matchedCount === 1 ? "title" : "titles"} out of {totalIncludedCount}.
                </p>
              )}
              </div>
            </section>
          );
        })()}

        {/* TIMELINE SETUP & INSTRUCTIONS */}
        <section className="grid md:grid-cols-12 gap-6 lg:gap-8 items-start border-t border-[#E5E5E5] pt-8 sm:pt-10">
          {/* How it Works Activation Timeline */}
          <div className="md:col-span-7 bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-7 shadow-xs flex flex-col gap-5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111] pb-4 border-b border-[#F0F0F0] select-none">
              {platformName} Setup &amp; Activation
            </h2>
            {(() => {
              const setupSteps = [
                {
                  num: 1,
                  title: `Download the ${launcherName} client`,
                  desc: `Install the official ${launcherName} desktop application on your PC.`
                },
                {
                  num: 2,
                  title: "Log in using provided credentials",
                  desc: `Enter the ${platformName} login credentials shared in your order delivery details.`
                },
                {
                  num: 3,
                  title: "Download and install your game",
                  desc: `Locate ${game.title} in your ${launcherName} library and download all game files.`
                },
                {
                  num: 4,
                  title: "Switch client to Offline Mode",
                  desc: `Enable Offline Mode in ${launcherName} to enjoy uninterrupted offline gameplay.`
                }
              ];

              return (
                <div className="flex flex-col">
                  {setupSteps.map((step, idx) => (
                    <div key={step.num} className="flex items-stretch gap-3.5">
                      <div className="flex flex-col items-center shrink-0">
                        <span className="w-6 h-6 rounded-full bg-[#F5F5F5] border border-[#D4D4D8] text-[#111111] flex items-center justify-center text-xs font-bold shrink-0">
                          {step.num}
                        </span>
                        {idx < setupSteps.length - 1 && (
                          <span className="w-px flex-1 bg-[#E5E5E5] my-1.5" aria-hidden="true" />
                        )}
                      </div>
                      <div className={`flex flex-col gap-1 min-w-0 ${idx < setupSteps.length - 1 ? "pb-5" : ""}`}>
                        <span className="text-sm font-bold text-[#111111] leading-6">
                          {step.title}
                        </span>
                        <span className="text-xs text-[#666666] leading-relaxed">
                          {step.desc}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* Product Disclaimers */}
          <div className="md:col-span-5 bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-7 shadow-xs flex flex-col gap-5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111] pb-4 border-b border-[#F0F0F0] select-none">
              Product Disclaimers
            </h2>
            <ul className="flex flex-col gap-3 text-xs sm:text-[13px] text-[#555555] leading-relaxed">
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF] shrink-0 mt-2" />
                <span>Account credentials are delivered after UPI payment verification.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF] shrink-0 mt-2" />
                <span>This is a digital delivery item — no physical discs or boxes are shipped.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9CA3AF] shrink-0 mt-2" />
                <span>Unrestricted offline play is supported permanently. Online multiplayer modes are disabled.</span>
              </li>
            </ul>
            
            <div className="border-t border-[#F0F0F0] pt-4 flex flex-col gap-1 select-none">
              <span className="text-xs font-bold text-[#111111]">System Requirements</span>
              <p className="text-xs text-[#666666] leading-relaxed">
                Please verify your PC meets the official hardware requirements on the {platformName} Store before purchasing.
              </p>
            </div>
          </div>
        </section>

        {/* VERIFIED CUSTOMER REVIEWS */}
        <section className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start border-t border-[#E5E5E5] pt-8 sm:pt-10">
          {/* Summary and review entry form */}
          <div className="lg:col-span-4 flex flex-col gap-5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111] select-none">
              Reviews Summary
            </h2>
            
            {reviewsStats.count > 0 ? (
              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 flex flex-col gap-4 shadow-xs select-none">
                <div className="flex items-center gap-4">
                  <span className="text-4xl sm:text-5xl font-extrabold text-[#E00000] tracking-tight">
                    {reviewsStats.avg}
                  </span>
                  <div>
                    <div className="flex gap-0.5 text-amber-500 mb-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          weight={i < Math.round(reviewsStats.avg) ? "fill" : "regular"}
                          className={`w-4 h-4 ${i < Math.round(reviewsStats.avg) ? "text-amber-500" : "text-[#D4D4D8]"}`}
                        />
                      ))}
                    </div>
                    <span className="text-xs text-[#666666] font-medium">
                      Based on {reviewsStats.count} {reviewsStats.count === 1 ? "review" : "reviews"}
                    </span>
                  </div>
                </div>

                {/* Rating bars distribution list */}
                <div className="flex flex-col gap-2 text-xs text-[#555555]">
                  {reviewsStats.dist.map((cnt, idx) => {
                    const stars = idx + 1;
                    const percent = Math.round((cnt / reviewsStats.count) * 100);
                    return (
                      <div key={idx} className="flex items-center gap-2.5">
                        <span className="w-6 text-right font-semibold text-[#333333]">{stars}★</span>
                        <div className="flex-1 bg-[#F0F0F0] rounded-full h-2 overflow-hidden">
                          <div className="bg-[#E00000] h-full rounded-full" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="w-9 text-right text-[#777777] font-medium">{percent}%</span>
                      </div>
                    );
                  }).reverse()}
                </div>
              </div>
            ) : (
              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 text-center text-xs text-[#666666] shadow-xs select-none">
                No reviews yet. Share your feedback after checking out.
              </div>
            )}

            {/* Submission Block */}
            <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 shadow-xs">
              {!user ? (
                <div className="text-center py-2 flex flex-col gap-3">
                  <p className="text-xs text-[#666666]">Please sign in to submit a verified review.</p>
                  <button
                    onClick={() => navigate("/login")}
                    className="bg-[#E00000] hover:bg-[#C80000] text-white text-sm font-bold px-4 py-2.5 rounded-xl transition min-h-[44px] w-full"
                    aria-label="Sign in to leave review"
                  >
                    Sign In
                  </button>
                </div>
              ) : eligibility.reviewStatus === "pending" ? (
                <div className="text-center select-none bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col items-center gap-1.5">
                  <Clock className="w-6 h-6 text-amber-600" />
                  <p className="text-xs text-amber-800 font-bold">Review Pending Approval</p>
                  <p className="text-xs text-amber-700 leading-relaxed">
                    Your review is currently pending moderation and will appear once approved.
                  </p>
                </div>
              ) : eligibility.reviewStatus === "approved" ? (
                <div className="text-center select-none bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col items-center gap-1.5">
                  <CheckCircle className="w-6 h-6 text-emerald-600" weight="fill" />
                  <p className="text-xs text-emerald-800 font-bold">Review Approved</p>
                  <p className="text-xs text-emerald-700 leading-relaxed">
                    Your review is approved and publicly visible on this game page. Thank you!
                  </p>
                </div>
              ) : !eligibility.hasPurchased ? (
                <div className="text-center py-2 select-none flex flex-col gap-1">
                  <p className="text-xs text-[#111111] font-bold">Verified Buyer Required</p>
                  <p className="text-xs text-[#666666] leading-relaxed max-w-xs mx-auto">
                    Only customers who have purchased this game can submit a review.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmitReview} className="flex flex-col gap-4 text-left">
                  {eligibility.reviewStatus === "rejected" && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 text-left text-xs">
                      <div className="flex gap-2 text-red-700 font-bold mb-1">
                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>Previous Review Rejected</span>
                      </div>
                      <p className="text-xs text-red-600 leading-relaxed">
                        Your previous review was rejected. You are welcome to submit a new review below.
                      </p>
                    </div>
                  )}
                  <span className="text-xs font-bold text-[#111111] block select-none">Write a Review</span>
                  
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#666666] font-medium select-none">Rating:</span>
                    <div className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRating(star)}
                          className="text-amber-500 transition"
                          aria-label={`Rate ${star} Stars`}
                        >
                          <Star
                            weight={star <= rating ? "fill" : "regular"}
                            className={`w-5 h-5 ${star <= rating ? "text-amber-500" : "text-[#D4D4D8]"}`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    required
                    maxLength={1000}
                    rows={4}
                    placeholder="Share your experience with delivery speed and game setup..."
                    className="w-full bg-[#F8F8F8] focus:bg-white border border-[#E5E5E5] rounded-xl p-3 text-sm text-[#111111] placeholder-[#888888] focus:border-[#E00000] outline-none transition"
                  />

                  <button
                    type="submit"
                    disabled={reviewLoading}
                    className="w-full bg-[#E00000] hover:bg-[#C80000] text-white py-2.5 rounded-xl font-bold text-sm disabled:opacity-50 transition min-h-[44px]"
                    aria-label="Submit Verified Review"
                  >
                    {reviewLoading ? "Submitting..." : "Submit Review"}
                  </button>
                </form>
              )}
            </div>
          </div>

          {/* Right: reviews list */}
          <div className="lg:col-span-8 flex flex-col gap-5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111] flex items-center gap-2.5 select-none">
              <span>Customer Reviews</span>
              <span className="text-xs font-semibold bg-white border border-[#E5E5E5] text-[#555555] px-2.5 py-0.5 rounded-full">
                {dbReviews.length}
              </span>
            </h2>

            {dbReviews.length > 0 ? (
              <div className="flex flex-col gap-4 max-h-[600px] overflow-y-auto pr-1">
                {dbReviews.map((rev) => {
                  const authorName = rev.profiles?.full_name || "Verified Buyer";
                  const authorInitial = authorName.trim().charAt(0).toUpperCase() || "V";
                  return (
                    <div key={rev.id} className="bg-white border border-[#E5E5E5] rounded-2xl p-5 shadow-xs flex flex-col gap-3 transition">
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-[#F2F2F2] border border-[#E5E5E5] flex items-center justify-center text-xs font-bold text-[#333333] shrink-0">
                            {authorInitial}
                          </div>
                          <div>
                            <h3 className="font-bold text-sm text-[#111111]">{authorName}</h3>
                            <div className="flex gap-0.5 mt-0.5 select-none">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  weight={i < rev.rating ? "fill" : "regular"}
                                  className={`w-3.5 h-3.5 ${i < rev.rating ? "text-amber-500" : "text-[#D4D4D8]"}`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        <span className="text-xs text-[#777777] shrink-0 select-none">
                          {new Date(rev.created_at).toLocaleDateString(undefined, {
                            year: "numeric", month: "short", day: "numeric"
                          })}
                        </span>
                      </div>

                      {(rev.is_verified || rev.status === "pending" || rev.status === "rejected") && (
                        <div className="flex flex-wrap gap-2">
                          {rev.is_verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full select-none">
                              <Check className="w-3 h-3" weight="bold" /> Verified Purchase
                            </span>
                          )}
                          {rev.status === "pending" && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-semibold bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full select-none">
                              <Clock className="w-3 h-3" /> Pending Approval
                            </span>
                          )}
                          {rev.status === "rejected" && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-red-700 font-semibold bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full select-none">
                              <XCircle className="w-3 h-3" /> Rejected
                            </span>
                          )}
                        </div>
                      )}

                      <p className="text-[#333333] text-sm leading-relaxed">
                        {rev.comment}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-8 text-center text-sm text-[#666666] shadow-xs select-none">
                No reviews yet. Share your experience with the community.
              </div>
            )}
          </div>
        </section>

        {/* RELATED PRODUCTS */}
        <section className="border-t border-[#E5E5E5] pt-8 sm:pt-10 flex flex-col gap-8 sm:gap-10">
          {/* YOU MAY ALSO LIKE */}
          {recommendedLike.length > 0 && (
            <div className="flex flex-col gap-4">
              <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111]">
                You <span className="text-[#E00000]">May Also Like</span>
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 animate-fade-in">
                {recommendedLike.map(g => (
                  <GameCard key={g.id} game={g} />
                ))}
              </div>
            </div>
          )}

          {/* MORE FROM THIS CATEGORY */}
          {recommendedCategory.length > 0 && (
            <div className="flex flex-col gap-4">
              <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111]">
                More From <span className="text-[#E00000]">This Category</span>
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 animate-fade-in">
                {recommendedCategory.map(g => (
                  <GameCard key={g.id} game={g} />
                ))}
              </div>
            </div>
          )}

          {/* PLAYERS ALSO VIEWED */}
          {recommendedViewed.length > 0 && (
            <div className="flex flex-col gap-4">
              <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111]">
                Players <span className="text-[#E00000]">Also Viewed</span>
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 animate-fade-in">
                {recommendedViewed.map(g => (
                  <GameCard key={g.id} game={g} />
                ))}
              </div>
            </div>
          )}

          {/* MORE GREAT DEALS */}
          {recommendedDeals.length > 0 && (
            <div className="flex flex-col gap-4">
              <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[#111111]">
                More Great <span className="text-[#E00000]">Deals</span>
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5 animate-fade-in">
                {recommendedDeals.map(g => (
                  <GameCard key={g.id} game={g} />
                ))}
              </div>
            </div>
          )}
        </section>

        </div>
      </div>

      {/* STICKY BOTTOM PURCHASE BAR (Always fixed on mobile above bottom nav; scroll-activated on desktop) */}
      <div
        role="region"
        aria-label="Quick purchase bar"
        className={`fixed left-0 right-0 z-40 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:bottom-0 bg-white/95 backdrop-blur-md border-t border-[#E5E5E5] shadow-[0_-6px_24px_rgba(0,0,0,0.08)] transition-all duration-200 select-none ${
          showDesktopStickyBar
            ? "lg:translate-y-0 lg:opacity-100"
            : "lg:translate-y-full lg:opacity-0 lg:pointer-events-none"
        }`}
      >
        <div className="max-w-[1320px] mx-auto px-3 sm:px-6 py-2.5 lg:py-3 flex items-center justify-between gap-2.5 sm:gap-4">
          {/* Left: Desktop game summary / Mobile price summary */}
          <div className="min-w-0 flex items-center gap-3 flex-1">
            {/* Desktop mini cover + title + savings */}
            <div className="hidden lg:flex items-center gap-3.5 min-w-0">
              {game.image_url && !heroImgFailed && (
                <img
                  src={game.image_url}
                  alt=""
                  className="w-14 h-9 rounded-lg object-cover border border-[#E5E5E5] shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#111111] truncate max-w-[300px] xl:max-w-[420px]">
                  {game.title}
                </p>
                <div className="flex items-center gap-2 text-xs text-[#666666]">
                  <span>{platformName}</span>
                  {hasDiscount && (
                    <>
                      <span>·</span>
                      <span className="text-emerald-700 font-semibold">
                        Save ₹{savings.toLocaleString()} vs Steam
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Mobile compact price & discount block */}
            <div className="flex flex-col lg:hidden min-w-0">
              <div className="flex items-baseline gap-1.5">
                <span className="text-lg sm:text-xl font-extrabold text-[#111111] tracking-tight leading-none">
                  ₹{salePrice.toLocaleString()}
                </span>
                {hasDiscount && (
                  <span className="text-[11px] text-[#888888] line-through leading-none">
                    ₹{steamPrice.toLocaleString()}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 mt-1 min-w-0">
                {hasDiscount ? (
                  <>
                    <span className="bg-[#E00000] text-white text-[10px] font-bold px-1.5 py-0.5 rounded leading-none shrink-0">
                      -{discountPercentage}%
                    </span>
                    <span className="hidden min-[340px]:inline text-[11px] text-emerald-700 font-semibold truncate">
                      Save ₹{savings.toLocaleString()}
                    </span>
                  </>
                ) : (
                  <span className="text-[11px] text-[#666666] font-medium truncate">
                    {platformName}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Desktop price + Action buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div className="hidden lg:flex items-baseline gap-2.5 mr-2">
              {hasDiscount && (
                <span className="bg-[#E00000] text-white text-xs font-bold px-2.5 py-0.5 rounded-md">
                  -{discountPercentage}% OFF
                </span>
              )}
              {hasDiscount && (
                <span className="text-sm text-[#888888] line-through font-medium">
                  ₹{steamPrice.toLocaleString()}
                </span>
              )}
              <span className="text-2xl font-extrabold text-[#111111] tracking-tight">
                ₹{salePrice.toLocaleString()}
              </span>
            </div>

            <button
              type="button"
              onClick={handleBuyNow}
              disabled={buyNowLoading}
              className="h-10 sm:h-11 px-3.5 sm:px-6 bg-[#E00000] hover:bg-[#C80000] text-white rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition active:scale-[0.98] disabled:opacity-50 whitespace-nowrap"
              aria-label={`Buy ${game.title} now`}
            >
              <span>{buyNowLoading ? "Processing..." : "Buy Now"}</span>
            </button>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={cartLoading}
              className="w-10 h-10 sm:w-11 sm:h-11 lg:w-auto lg:px-4 rounded-xl border border-[#E5E5E5] hover:border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] text-[#1A1A1A] text-sm font-semibold flex items-center justify-center gap-1.5 transition active:scale-[0.98] disabled:opacity-50 shrink-0"
              aria-label={isInCart ? "Added to Cart" : "Add to Cart"}
              title={isInCart ? "Added to Cart" : "Add to Cart"}
            >
              {isInCart ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" weight="bold" />
                  <span className="hidden lg:inline text-emerald-700">In Cart</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="w-4 h-4 text-[#333333]" />
                  <span className="hidden lg:inline">Add to Cart</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleWishlist}
              disabled={wishlistLoading}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[#E5E5E5] hover:border-[#D4D4D4] bg-white hover:bg-[#FAFAFA] flex items-center justify-center transition active:scale-[0.98] shrink-0"
              aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
              title={inWishlist ? "Saved to Wishlist" : "Save to Wishlist"}
            >
              <Heart
                weight={inWishlist ? "fill" : "regular"}
                className={`w-4 h-4 sm:w-5 sm:h-5 ${inWishlist ? "text-[#E00000]" : "text-[#555555]"}`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GameDetails;
