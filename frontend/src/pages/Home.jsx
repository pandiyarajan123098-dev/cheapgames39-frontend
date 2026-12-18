import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Star,
  ArrowRight,
  ArrowLeft,
} from "@phosphor-icons/react";
import RecentlyViewed from "../components/RecentlyViewed";
import { GameCard } from "../components/GameCard";
import { useWishlist } from "../context/WishlistContext";
import { useAuth } from "../context/AuthContext";
import { PlatformIcon } from "../components/PlatformIcon";
import { StoreLoader } from "../components/StoreLoader";
import { cachedGet, invalidateApiCache } from "../utils/apiCache";
import { SAMPLE_REVIEWS, summarizeReviews } from "../data/sampleReviews";

const API = `${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api`;

const SectionHeader = ({ eyebrow, title, accent, action, onAction }) => (
  <div className="flex items-end justify-between mb-6 pb-2 border-b border-[#E5E5E5] select-none relative">
    <div>
      {eyebrow && <span className="text-[#E10600] text-[10px] uppercase font-black tracking-widest block mb-0.5">{eyebrow}</span>}
      <div className="relative inline-block">
        <h2 className="text-base md:text-lg font-black uppercase tracking-tight text-[#1A1A1A]">
          {title} {accent && <span className="text-[#E10600]">{accent}</span>}
        </h2>
        <div className="absolute -bottom-[9px] left-0 w-12 h-[2px] bg-[#E10600]" />
      </div>
    </div>
    {action && (
      <button
        onClick={onAction}
        className="flex items-center gap-1.5 text-[11px] font-black text-[#555555] hover:text-[#E10600] uppercase tracking-wider transition shrink-0"
      >
        <span>{action}</span>
        <ArrowRight className="w-3.5 h-3.5 text-[#E10600]" />
      </button>
    )}
  </div>
);

const proofImages = [
  "/proofs/proof1.jpg",
  "/proofs/proof2.jpg",
  "/proofs/proof3.jpg",
  "/proofs/proof4.jpg",
  "/proofs/proof5.jpg",
  "/proofs/proof6.jpg",
  "/proofs/proof7.jpg",
  "/proofs/proof8.jpg",
  "/proofs/proof9.jpg",
  "/proofs/proof10.jpg"
];

const Home = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isGameInWishlist } = useWishlist();

  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const [carouselIndex, setCarouselIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [failedSlideIds, setFailedSlideIds] = useState(() => new Set());

  // Reduced motion media query listener
  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mediaQuery.matches);
    const listener = (e) => setPrefersReducedMotion(e.matches);
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }, []);

  // Reviews state (uses 20 sample preview reviews until 20+ live DB reviews exist)
  const [reviews, setReviews] = useState(SAMPLE_REVIEWS);
  const [reviewSummary, setReviewSummary] = useState(() => summarizeReviews(SAMPLE_REVIEWS));

  // Fetch games using shared deduplicated cache
  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        setLoading(true);
        setLoadError(false);
        const gamesData = await cachedGet(`${API}/games?include_banners=true&fields=summary`);
        if (!active) return;
        const safeGames = Array.isArray(gamesData) ? gamesData : (Array.isArray(gamesData?.games) ? gamesData.games : []);
        setGames(safeGames);
        if (safeGames.length === 0) {
          invalidateApiCache("/games");
          setLoadError(true);
        }
      } catch (err) {
        console.error("Home loading error:", err);
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [retryKey]);

  // Helper to check if item is a home slide or promo card banner
  const isBannerGame = (g) => {
    const name = g.categories?.name?.toLowerCase();
    return name === "banners" || name === "promo banners";
  };

  // Compute game sections based on actual data
  // 1. TODAY'S DEALS: High price deals listed first
  const bestDealsGames = useMemo(() => {
    return [...games]
      .filter(g => g.in_stock !== false && g.steam_price > g.price && !isBannerGame(g))
      .sort((a, b) => {
        const priceA = parseFloat(a.price) || 0;
        const priceB = parseFloat(b.price) || 0;
        if (priceB !== priceA) {
          return priceB - priceA; // High sale price first
        }
        const steamA = parseFloat(a.steam_price) || 0;
        const steamB = parseFloat(b.steam_price) || 0;
        return steamB - steamA; // Higher MRP / Steam price secondary
      })
      .slice(0, 5);
  }, [games]);

  // 2. TRENDING NOW: Most Played games listed
  const featuredGames = useMemo(() => {
    const mostPlayedKeywords = [
      "grand theft auto v",
      "red dead redemption 2",
      "black myth wukong",
      "cyberpunk 2077",
      "elden ring",
      "ghost of tsushima",
      "god of war",
      "witcher 3",
      "spider-man",
      "sekiro",
      "call of duty",
      "battlefield"
    ];

    const getMostPlayedRank = (game) => {
      const title = (game.title || "").toLowerCase();
      for (let i = 0; i < mostPlayedKeywords.length; i++) {
        if (title.includes(mostPlayedKeywords[i])) {
          return i;
        }
      }
      return (game.display_order || 999) + 50;
    };

    return [...games]
      .filter(g => g.in_stock !== false && !isBannerGame(g))
      .sort((a, b) => getMostPlayedRank(a) - getMostPlayedRank(b))
      .slice(0, 5);
  }, [games]);

  // 3. BEST SELLING GAMES: Order by display_order (GTA 5 #1, RDR 2 #2, etc.)
  const trendingGames = useMemo(() => {
    return [...games]
      .filter(g => g.in_stock !== false && !isBannerGame(g))
      .sort((a, b) => (a.display_order || 999) - (b.display_order || 999))
      .slice(0, 5);
  }, [games]);

  // 4. LATEST GAMES: Admin-curated new releases (is_new === true)
  const latestGames = useMemo(() => {
    const priorityTitles = ["phantom blade zero", "forza horizon 6", "resident evil 9", "crimson desert"];
    const getPriority = (g) => {
      const idx = priorityTitles.indexOf((g.title || "").toLowerCase());
      return idx !== -1 ? idx : 100;
    };
    return [...games]
      .filter(g => g.in_stock !== false && g.is_new === true && !isBannerGame(g))
      .sort((a, b) => {
        const pa = getPriority(a);
        const pb = getPriority(b);
        if (pa !== pb) return pa - pb;
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      })
      .slice(0, 10);
  }, [games]);

  // 5. COMBO GAMES: Multi-game bundles / combos (is_bundle === true or Bundle games category)
  const comboGames = useMemo(() => {
    return [...games]
      .filter(g =>
        g.in_stock !== false &&
        !isBannerGame(g) &&
        (g.is_bundle === true || g.categories?.name?.toLowerCase() === "bundle games")
      )
      .sort((a, b) => (a.display_order || 999) - (b.display_order || 999))
      .slice(0, 10);
  }, [games]);

  // Clean full-bleed game artwork slides for hero carousel
  const carouselSlides = useMemo(() => {
    const candidates = [...featuredGames, ...trendingGames, ...latestGames, ...games].filter(
      (g) =>
        g &&
        g.in_stock !== false &&
        !isBannerGame(g) &&
        !g.is_bundle &&
        g.image_url &&
        !failedSlideIds.has(g.id)
    );
    const seen = new Set();
    const slides = [];
    for (const game of candidates) {
      if (seen.has(game.id) || seen.has(game.image_url)) continue;
      seen.add(game.id);
      seen.add(game.image_url);
      slides.push({
        id: game.id,
        title: game.title,
        image: game.image_url,
        link: `/games/${game.id}`,
      });
      if (slides.length === 5) break;
    }
    return slides;
  }, [games, featuredGames, trendingGames, latestGames, failedSlideIds]);

  // Autoplay
  useEffect(() => {
    if (isHovered || carouselSlides.length <= 1) return;
    const interval = setInterval(() => {
      setCarouselIndex((prev) => (prev + 1) % carouselSlides.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [isHovered, carouselSlides.length]);

  // Fetch overall store rating summary and recent verified reviews
  useEffect(() => {
    let active = true;
    const fetchReviewsSummary = async () => {
      try {
        const data = await cachedGet(`${API}/reviews/summary`);
        if (!active || !data) return;
        const recent = Array.isArray(data.recentReviews) ? data.recentReviews : [];
        const total = Number(data.totalReviews) || recent.length;
        if (total >= 20 && recent.length > 0) {
          setReviews(recent);
          setReviewSummary({
            averageRating: Number(data.averageRating) || 0,
            totalReviews: total,
            distribution: Array.isArray(data.distribution) && data.distribution.length === 5
              ? data.distribution
              : [0, 0, 0, 0, 0],
          });
        }
      } catch (err) {
        console.error("Error fetching reviews summary:", err);
      }
    };
    fetchReviewsSummary();
    return () => { active = false; };
  }, [retryKey]);

  // Calculate dynamic recommendations
  const wishlistIds = useMemo(
    () => new Set(games.filter(g => isGameInWishlist(g.id)).map(g => String(g.id))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [games]
  );

  const recommendedGames = useMemo(() => {
    if (games.length === 0) return [];
    const storageKey = user ? `cg39_recent_${user.id}` : "cg39_guest_recent";
    let recent = [];
    try {
      const raw = localStorage.getItem(storageKey);
      recent = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(recent)) recent = [];
    } catch (e) {
      console.warn("[Home] localStorage parse error:", e);
    }
    const recentIds = recent.map(r => String(r.id));
    const recentCatIds = recent.map(r => {
      const match = games.find(g => String(g.id) === String(r.id));
      return match ? match.category_id : null;
    }).filter(Boolean);
    const scored = games
      .filter(g => g.in_stock !== false && !recentIds.includes(String(g.id)) && !isBannerGame(g))
      .map(g => {
        let score = 0;
        if (recentCatIds.includes(g.category_id)) score += 5;
        if (g.is_new) score += 1;
        if (g.is_bundle) score += 1;
        if (wishlistIds.has(String(g.id))) score += 3;
        return { game: g, score };
      })
      .filter(item => item.score > 0);
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 5).map(item => item.game);
  }, [games, user, wishlistIds]);

  const hasHistory = useMemo(() => {
    const storageKey = user ? `cg39_recent_${user.id}` : "cg39_guest_recent";
    try {
      const raw = localStorage.getItem(storageKey);
      const recent = raw ? JSON.parse(raw) : [];
      return Array.isArray(recent) && recent.length > 0;
    } catch (e) {
      return false;
    }
  }, [user]);

  const handlePrev = () => {
    setCarouselIndex(prev => (prev - 1 + carouselSlides.length) % carouselSlides.length);
  };

  const handleNext = () => {
    setCarouselIndex(prev => (prev + 1) % carouselSlides.length);
  };

  const handleTouchStart = (e) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;
    const isRightSwipe = distance < -50;

    if (isLeftSwipe) {
      handleNext();
    } else if (isRightSwipe) {
      handlePrev();
    }
    setTouchStart(0);
    setTouchEnd(0);
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowLeft") {
      handlePrev();
    } else if (e.key === "ArrowRight") {
      handleNext();
    }
  };

  // Clean Full-Bleed Hero Banner Carousel
  const renderPromoBanner = () => {
    if (carouselSlides.length === 0) return null;
    const activeIndex = carouselIndex % carouselSlides.length;
    const transitionCls = prefersReducedMotion ? "" : "transition-opacity duration-500 ease-in-out";

    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-7 sm:pt-9 select-none">
        <div
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="relative rounded-2xl overflow-hidden bg-[#111111] w-full aspect-[16/9] sm:aspect-[2.15/1] max-h-[420px] shadow-md outline-none focus-visible:ring-2 focus-visible:ring-[#E50909]"
          aria-label="Featured Games Carousel"
        >
          {carouselSlides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <Link
                key={slide.id}
                to={slide.link}
                aria-label={`View ${slide.title}`}
                className={`absolute inset-0 block w-full h-full ${transitionCls} ${
                  isActive ? "opacity-100 z-10" : "opacity-0 z-0 pointer-events-none"
                }`}
              >
                <img
                  src={slide.image}
                  alt={slide.title}
                  loading={idx === 0 ? "eager" : "lazy"}
                  decoding="async"
                  onError={() =>
                    setFailedSlideIds((prev) => {
                      const next = new Set(prev);
                      next.add(slide.id);
                      return next;
                    })
                  }
                  className="w-full h-full object-cover object-center"
                />
              </Link>
            );
          })}

          {/* Left / Right Arrow Controls */}
          {carouselSlides.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full transition hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: "rgba(0, 0, 0, 0.45)",
                  color: "#FFFFFF",
                }}
                aria-label="Previous slide"
              >
                <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" weight="bold" style={{ color: "#FFFFFF" }} />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 rounded-full transition hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: "rgba(0, 0, 0, 0.45)",
                  color: "#FFFFFF",
                }}
                aria-label="Next slide"
              >
                <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" weight="bold" style={{ color: "#FFFFFF" }} />
              </button>
            </>
          )}

          {/* Bottom Circular Dot Indicators */}
          {carouselSlides.length > 1 && (
            <div className="absolute bottom-3 sm:bottom-4 left-0 right-0 z-20 flex justify-center items-center gap-2">
              {carouselSlides.map((slide, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setCarouselIndex(idx)}
                    className="rounded-full transition-all duration-300 cursor-pointer"
                    style={{
                      width: isActive ? 12 : 9,
                      height: isActive ? 12 : 9,
                      backgroundColor: isActive ? "#FFFFFF" : "rgba(255, 255, 255, 0.45)",
                    }}
                    aria-label={`Go to slide ${idx + 1}`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  // Discover Games by Platforms (Gradient Platform Cards)
  const renderDiscoverPlatforms = () => {
    const platformCards = [
      {
        platform: "Steam",
        label: "STEAM",
        path: "/games?platform=Steam",
        gradient: "linear-gradient(135deg, #171D25 0%, #2A475E 100%)",
        iconSize: 32,
      },
      {
        platform: "Epic Games",
        label: "Epic Games",
        path: "/games?platform=Epic Games",
        gradient: "linear-gradient(135deg, #2D0859 0%, #5B00FF 100%)",
        iconSize: 36,
        hideLabel: true,
      },
      {
        platform: "PlayStation",
        label: "PlayStation",
        path: "/games?platform=PlayStation",
        gradient: "linear-gradient(135deg, #003791 0%, #0070D1 100%)",
        iconSize: 28,
      },
      {
        platform: "Xbox",
        label: "XBOX",
        path: "/games?platform=Xbox",
        gradient: "linear-gradient(135deg, #0B4619 0%, #107C10 100%)",
        iconSize: 26,
      },
      {
        platform: "Nintendo",
        label: "Nintendo",
        path: "/games?platform=Nintendo",
        gradient: "linear-gradient(135deg, #8B0000 0%, #E60012 100%)",
        iconSize: 26,
      },
      {
        platform: "EA",
        label: "EA",
        path: "/games?platform=EA",
        gradient: "linear-gradient(135deg, #18181B 0%, #DC2626 100%)",
        iconSize: 32,
        hideLabel: true,
      },
      {
        platform: "Ubisoft",
        label: "Ubisoft",
        path: "/games?platform=Ubisoft",
        gradient: "linear-gradient(135deg, #172554 0%, #2563EB 100%)",
        iconSize: 26,
      },
      {
        platform: "Battle.net",
        label: "Battle.net",
        path: "/games?platform=Battle.net",
        gradient: "linear-gradient(135deg, #0C2340 0%, #0074E0 100%)",
        iconSize: 26,
      },
      {
        platform: "Rockstar Games",
        label: "Rockstar",
        path: "/games?platform=Rockstar Games",
        gradient: "linear-gradient(135deg, #1C1917 0%, #D97706 100%)",
        iconSize: 26,
      },
      {
        platform: "GOG",
        label: "GOG",
        path: "/games?platform=GOG",
        gradient: "linear-gradient(135deg, #2E1065 0%, #7E22CE 100%)",
        iconSize: 32,
        hideLabel: true,
      },
    ];

    return (
      <section className="w-full bg-[#F8F8F8] py-8 px-4 sm:px-6 select-none">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Browse Platforms"
            title="Discover Games by"
            accent="Platforms"
          />
          <div className="overflow-x-auto scrollbar-none flex items-center gap-3.5 sm:gap-4 snap-x snap-mandatory">
            {platformCards.map((item) => (
              <Link
                key={item.platform}
                to={item.path}
                aria-label={`Browse ${item.platform} games`}
                className="shrink-0 snap-start w-[165px] sm:w-[205px] h-[86px] sm:h-[104px] rounded-xl flex items-center justify-center gap-2.5 px-4 shadow-md transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98]"
                style={{ background: item.gradient, color: "#FFFFFF" }}
              >
                <PlatformIcon
                  platform={item.platform}
                  size={item.iconSize}
                  style={{ color: "#FFFFFF" }}
                />
                {!item.hideLabel && (
                  <span
                    className="text-sm sm:text-base font-extrabold tracking-wide whitespace-nowrap"
                    style={{ color: "#FFFFFF" }}
                  >
                    {item.label}
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Latest Games
  const renderLatestGames = () => {
    if (latestGames.length === 0) return null;
    return (
      <section className="py-8 px-4 sm:px-6 bg-[#F8F8F8] border-y border-[#E5E5E5]">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="New Arrivals"
            title="Latest"
            accent="Games"
            action="View All"
            onAction={() => navigate("/games?is_new=true")}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {latestGames.map(game => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Combo Games
  const renderComboGames = () => {
    if (comboGames.length === 0) return null;
    return (
      <section className="py-8 px-4 sm:px-6 bg-[#F8F8F8] border-b border-[#E5E5E5]">
        <div className="max-w-7xl mx-auto">
          <SectionHeader
            eyebrow="Multi-Game Packs"
            title="Combo"
            accent="Games"
            action="View All"
            onAction={() => navigate("/games?is_bundle=true")}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {comboGames.map(game => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Best Selling Games
  const renderBestSellingGames = () => {
    if (trendingGames.length === 0) return null;
    return (
      <section className="py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHeader 
            eyebrow="Best Selling" 
            title="Best Selling" 
            accent="Games" 
            action="View All"
            onAction={() => navigate("/games")} 
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {trendingGames.slice(0, 5).map(game => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Best Selling Deals (TODAY'S DEALS)
  const renderBestSellingDeals = () => {
    if (bestDealsGames.length === 0) return null;
    return (
      <section className="py-8 px-4 sm:px-6 bg-[#F8F8F8] border-y border-[#E5E5E5]">
        <div className="max-w-7xl mx-auto">
          <SectionHeader 
            eyebrow="Value Deals" 
            title="Today's" 
            accent="Deals" 
            action="View All Deals" 
            onAction={() => navigate("/games?sortBy=discount")} 
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {bestDealsGames.slice(0, 5).map(game => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Trending Now
  const renderTrendingNow = () => {
    if (featuredGames.length === 0) return null;
    return (
      <section className="py-8 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <SectionHeader 
            eyebrow="Most Played" 
            title="Trending" 
            accent="Now" 
            action="Browse Catalog" 
            onAction={() => navigate("/games")} 
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {featuredGames.slice(0, 5).map(game => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Curated Picks Recommendations
  const renderRecommendations = () => {
    if (recommendedGames.length === 0 || !hasHistory) return null;
    return (
      <section className="py-8 px-4 sm:px-6 bg-[#F8F8F8] border-t border-[#E5E5E5]">
        <div className="max-w-7xl mx-auto">
          <SectionHeader 
            eyebrow="Curated Picks" 
            title="Recommended" 
            accent="For You" 
            action="Browse Catalog"
            onAction={() => navigate("/games")}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 md:gap-5">
            {recommendedGames.map(game => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </div>
      </section>
    );
  };

  // Customer reviews with overall rating summary and two-row moving marquee
  const renderReviews = () => {
    if (reviews.length === 0 && reviewSummary.totalReviews === 0) return null;

    const totalCount = reviewSummary.totalReviews || reviews.length;
    const avgScore = reviewSummary.averageRating > 0
      ? reviewSummary.averageRating
      : Number((reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / Math.max(1, reviews.length)).toFixed(1));
    const roundedStars = Math.round(avgScore);

    const buildRowLoop = (items) => {
      if (!items || items.length === 0) return [];
      const base = [...items];
      while (base.length < 6) {
        base.push(...items);
      }
      return [...base, ...base];
    };

    const row1Source = reviews.filter((_, i) => i % 2 === 0);
    const row2Source = reviews.filter((_, i) => i % 2 === 1);
    const row1Loop = buildRowLoop(row1Source.length > 0 ? row1Source : reviews);
    const row2Loop = buildRowLoop(row2Source.length > 0 ? row2Source : [...reviews].reverse());

    const renderReviewCard = (rev, key) => (
      <div
        key={key}
        className="w-[270px] sm:w-[310px] mr-4 shrink-0 bg-white border border-[#E5E5E5] rounded-xl p-4 flex flex-col justify-between shadow-sm"
      >
        <div>
          <div className="flex justify-between items-center mb-2 gap-2">
            <span className="font-bold text-xs uppercase text-[#111111] tracking-wide truncate max-w-[150px]">
              {rev.profiles?.full_name || rev.profiles?.username || "Verified Gamer"}
            </span>
            <div className="flex gap-0.5 text-right shrink-0">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  weight="fill"
                  className={`w-3 h-3 ${i < (rev.rating || 0) ? "text-amber-400" : "text-zinc-200"}`}
                />
              ))}
            </div>
          </div>
          <p className="text-[#666666] text-xs leading-relaxed italic line-clamp-2 m-0">"{rev.comment}"</p>
        </div>
        <div className="mt-3 pt-2.5 border-t border-[#E5E5E5] flex items-center justify-between gap-2">
          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-wider truncate max-w-[150px]">
            {rev.game_title || rev.verifiedGame}
          </span>
          {rev.is_verified ? (
            <span className="text-[9px] bg-green-100 text-green-700 px-2 py-0.5 rounded font-bold uppercase tracking-wider shrink-0">
              Verified Buyer
            </span>
          ) : (
            <span className="text-[9px] bg-[#F3F3F3] text-[#666666] px-2 py-0.5 rounded font-bold uppercase tracking-wider shrink-0">
              Store Review
            </span>
          )}
        </div>
      </div>
    );

    return (
      <section className="py-10 border-b border-[#E5E5E5] overflow-hidden select-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <SectionHeader eyebrow="Customer Feedback" title="What Customers" accent="Say" />

          {/* Overall Rating Summary Card */}
          <div className="bg-white border border-[#E5E5E5] rounded-2xl p-5 sm:p-6 shadow-sm mb-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-5 flex items-center gap-5">
              <div className="flex items-baseline gap-1 shrink-0">
                <span className="text-4xl sm:text-5xl font-black tracking-tight text-[#111111]">
                  {avgScore.toFixed(1)}
                </span>
                <span className="text-sm font-bold text-[#888888]">/ 5</span>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-1">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      weight="fill"
                      className={`w-4 h-4 ${i < roundedStars ? "text-amber-400" : "text-zinc-200"}`}
                    />
                  ))}
                </div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#111111] m-0">
                  Overall Store Rating
                </p>
                <p className="text-xs text-[#666666] mt-0.5 m-0">
                  Based on {totalCount} {totalCount === 1 ? "review" : "reviews"}
                </p>
              </div>
            </div>

            <div className="md:col-span-7 grid grid-cols-1 gap-1.5">
              {[5, 4, 3, 2, 1].map((stars) => {
                const count = reviewSummary.distribution[stars - 1] || 0;
                const percent = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
                return (
                  <div key={stars} className="flex items-center gap-2.5 text-xs">
                    <span className="w-7 text-right font-bold text-[#444444] shrink-0">
                      {stars} ★
                    </span>
                    <div className="flex-1 h-2 bg-[#F2F2F2] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#E10600] rounded-full transition-all duration-300"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="w-9 text-right text-[11px] font-semibold text-[#777777] shrink-0">
                      {percent}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Two-Row Infinite Moving Reviews Marquee */}
        <div className="relative w-full overflow-hidden flex flex-col gap-4">
          <div className="absolute left-0 top-0 bottom-0 w-10 sm:w-20 bg-gradient-to-r from-[#F8F8F8] to-transparent z-10 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-10 sm:w-20 bg-gradient-to-l from-[#F8F8F8] to-transparent z-10 pointer-events-none" />

          <div className="proof-marquee-container py-0.5">
            <div className="reviews-marquee-track">
              {row1Loop.map((rev, idx) => renderReviewCard(rev, `r1-${rev.id || idx}-${idx}`))}
            </div>
          </div>

          <div className="proof-marquee-container py-0.5">
            <div className="reviews-marquee-track-reverse">
              {row2Loop.map((rev, idx) => renderReviewCard(rev, `r2-${rev.id || idx}-${idx}`))}
            </div>
          </div>
        </div>
      </section>
    );
  };

  // Infinite scroll proof images slider
  const renderProofSlider = () => {
    // Duplicate the array to create a seamless infinite loop
    const doubleProofs = [...proofImages, ...proofImages];
    return (
      <section className="py-10 bg-[#F8F8F8] select-none overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-6">
          <SectionHeader 
            eyebrow="Success Proofs" 
            title="Delivered &" 
            accent="Verified" 
          />
        </div>
        
        <div className="relative w-full overflow-hidden">
          {/* Left/Right fading gradients for premium aesthetic */}
          <div className="absolute left-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-r from-[#F8F8F8] to-transparent z-10 pointer-events-none" />
          <div className="absolute right-0 top-0 bottom-0 w-12 sm:w-24 bg-gradient-to-l from-[#F8F8F8] to-transparent z-10 pointer-events-none" />
          
          <div className="proof-marquee-container py-2">
            <div className="proof-marquee-track">
              {doubleProofs.map((src, idx) => (
                <div 
                  key={idx} 
                  className="w-[140px] sm:w-[170px] h-[250px] sm:h-[300px] mx-2 sm:mx-3 shrink-0 rounded-2xl overflow-hidden border border-[#E5E5E5] bg-white shadow-sm hover:border-[#E10600] hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 cursor-pointer"
                >
                  <img 
                    src={src} 
                    alt={`Delivered order proof ${idx + 1}`} 
                    className="w-full h-full object-cover select-none pointer-events-none"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    );
  };

  if (loading) {
    return <StoreLoader label="Loading Store" />;
  }

  if (loadError) {
    return (
      <div className="min-h-[75vh] bg-[#F8F8F8] text-[#111111] flex flex-col items-center justify-center px-6 py-16 text-center select-none">
        <div className="max-w-md w-full bg-white border border-[#E5E5E5] rounded-3xl p-8 space-y-4">
          <h2 className="text-xl font-extrabold uppercase tracking-tight text-[#111111]">
            Unable to Load Games
          </h2>
          <p className="text-xs text-[#555555] leading-relaxed">
            The store could not load games right now. Please try again.
          </p>
          <button
            type="button"
            onClick={() => {
              invalidateApiCache("/games");
              setRetryKey(prev => prev + 1);
            }}
            className="bg-[#E10600] hover:bg-[#C80500] text-white px-6 py-3 rounded-xl text-xs font-extrabold uppercase tracking-wider transition cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F8F8] text-[#111111] overflow-x-hidden min-h-screen animate-page-section">
      
      {/* 01. HEADER (Handled in App.js layout) */}

      {/* 02. HERO */}
      {renderPromoBanner()}
 
      {/* 03. DISCOVER GAMES BY PLATFORMS */}
      {renderDiscoverPlatforms()}

      {/* 04. DELIVERED & VERIFIED PROOFS */}
      {renderProofSlider()}

      {/* 04B. LATEST GAMES */}
      {renderLatestGames()}

      {/* 04C. COMBO GAMES */}
      {renderComboGames()}
 
      {/* 05. BEST SELLING GAMES */}
      {renderBestSellingGames()}
 
      {/* 07. TODAY'S DEALS */}
      {renderBestSellingDeals()}

      {/* 08. TRENDING NOW */}
      {renderTrendingNow()}

      {/* 11. RECENTLY VIEWED */}
      {hasHistory && <RecentlyViewed />}
      {hasHistory && renderRecommendations()}

      {/* CUSTOMER REVIEWS */}
      {renderReviews()}

      {/* 13. FOOTER (Handled in App.js layout) */}

    </div>
  );
};

export default Home;
