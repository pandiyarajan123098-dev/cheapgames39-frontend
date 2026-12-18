import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CaretLeft as ChevronLeft,
  CaretRight as ChevronRight,
  Percent as BadgePercent,
  SlidersHorizontal,
  Package as PackageOpen,
  Warning as AlertCircle,
} from "@phosphor-icons/react";
import { GameIcon as Gamepad2 } from "../components/PlatformBadge";
import { GameCard } from "../components/GameCard";
import { Breadcrumbs } from "../components/Breadcrumbs";
import { cachedGet } from "../utils/apiCache";

const API = `${process.env.REACT_APP_BACKEND_URL || "http://localhost:5000"}/api`;
const DEALS_PER_PAGE = 12;

/* ─── Skeleton ───────────────────────────────────────────────────── */
const Skeleton = ({ className = "" }) => (
  <div className={`animate-pulse bg-[#EAEAEA] rounded-2xl ${className}`} />
);

const CardSkeleton = () => (
  <div className="bg-white border border-[#E5E5E5] rounded-2xl overflow-hidden animate-pulse shadow-xs">
    <div className="aspect-[16/10] bg-[#EFEFEF]" />
    <div className="p-4 flex flex-col gap-2.5">
      <div className="h-3 bg-[#EFEFEF] rounded w-1/3" />
      <div className="h-4 bg-[#EFEFEF] rounded w-3/4" />
      <div className="h-4 bg-[#EFEFEF] rounded w-1/2" />
      <div className="h-10 bg-[#EFEFEF] rounded-xl mt-1" />
    </div>
  </div>
);

/* ─── Section heading ────────────────────────────────────────────── */
const SectionHeading = ({ eyebrow, title, accent, sub, action, onAction }) => (
  <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
    <div className="flex flex-col gap-1">
      {eyebrow && (
        <span className="text-[#E00000] text-xs font-semibold block">
          {eyebrow}
        </span>
      )}
      <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
        {title}
        {accent && <span className="text-[#E00000]"> {accent}</span>}
      </h2>
      {sub && <p className="text-xs sm:text-sm text-[#666666] leading-relaxed">{sub}</p>}
    </div>
    {action && (
      <button
        type="button"
        onClick={onAction}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#555555] hover:text-[#E00000] transition shrink-0 self-start sm:self-auto"
      >
        <span>{action}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

/* ─── Sort options ───────────────────────────────────────────────── */
const SORT_OPTIONS = [
  { id: "discount", label: "Highest Discount" },
  { id: "price_asc", label: "Price: Low to High" },
  { id: "price_desc", label: "Price: High to Low" },
];

const sortGames = (games, sort) => {
  const g = [...games];
  if (sort === "discount") {
    return g.sort((a, b) => {
      const da = a.steam_price > 0 ? (a.steam_price - a.price) / a.steam_price : 0;
      const db = b.steam_price > 0 ? (b.steam_price - b.price) / b.steam_price : 0;
      return db - da;
    });
  }
  if (sort === "price_asc") return g.sort((a, b) => a.price - b.price);
  if (sort === "price_desc") return g.sort((a, b) => b.price - a.price);
  return g;
};

/* ─── Main component ─────────────────────────────────────────────── */
const Offers = () => {
  const navigate = useNavigate();

  const [games, setGames] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [sort, setSort] = useState("discount");
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    document.title = "Offers & Game Deals | CheapGames39";
    return () => {
      document.title = "CheapGames39 — Affordable PC Games & Digital Game Deals";
    };
  }, []);

  /* ── Fetch ── */
  const fetchData = useCallback(async () => {
    try {
      setError(false);
      setLoading(true);
      const [gamesData, catsData] = await Promise.all([
        cachedGet(`${API}/games`),
        cachedGet(`${API}/categories`),
      ]);
      setGames(gamesData || []);
      setCategories(catsData || []);
    } catch (err) {
      console.error("Offers load error:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  /* ── Derived data ── */
  const inStock = useMemo(
    () => games.filter((g) => g.in_stock !== false),
    [games]
  );

  // Games with real discount only
  const discountedGames = useMemo(
    () => inStock.filter((g) => g.steam_price > 0 && g.steam_price > g.price),
    [inStock]
  );

  // Best discounts: top 4 by % off
  const bestDiscounts = useMemo(() => {
    return [...discountedGames]
      .sort((a, b) => {
        const da = (a.steam_price - a.price) / a.steam_price;
        const db = (b.steam_price - b.price) / b.steam_price;
        return db - da;
      })
      .slice(0, 4);
  }, [discountedGames]);

  // AAA Deals: steam_price >= 1500 with a real discount
  const allAaaDeals = useMemo(
    () =>
      discountedGames
        .filter((g) => g.steam_price >= 1500)
        .sort((a, b) => b.steam_price - a.steam_price),
    [discountedGames]
  );
  const aaaDeals = useMemo(() => allAaaDeals.slice(0, 4), [allAaaDeals]);

  // Budget picks: price <= 99 (discounted or not)
  const allBudgetPicks = useMemo(
    () =>
      inStock
        .filter((g) => g.price <= 99)
        .sort((a, b) => a.price - b.price),
    [inStock]
  );
  const budgetPicks = useMemo(() => allBudgetPicks.slice(0, 4), [allBudgetPicks]);

  // All deals sorted & paginated
  const allDeals = useMemo(
    () => sortGames(discountedGames, sort),
    [discountedGames, sort]
  );

  const totalPages = Math.max(1, Math.ceil(allDeals.length / DEALS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedDeals = useMemo(() => {
    const start = (safePage - 1) * DEALS_PER_PAGE;
    return allDeals.slice(start, start + DEALS_PER_PAGE);
  }, [allDeals, safePage]);

  const pageNumbers = useMemo(() => {
    const maxVisible = 5;
    let start = Math.max(1, safePage - 2);
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    const nums = [];
    for (let i = start; i <= end; i++) nums.push(i);
    return nums;
  }, [safePage, totalPages]);

  const handleSortChange = (nextSort) => {
    setSort(nextSort);
    setCurrentPage(1);
  };

  const handlePageChange = (nextPage) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    setCurrentPage(clamped);
    const el = document.getElementById("all-deals-section");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Price buckets (only show if games exist)
  const priceBuckets = useMemo(() => {
    const buckets = [];
    if (inStock.some((g) => g.price <= 49))
      buckets.push({ label: "Under ₹49", max: 49, desc: "Budget-friendly picks" });
    if (inStock.some((g) => g.price <= 99))
      buckets.push({ label: "Under ₹99", max: 99, desc: "Popular daily value" });
    if (inStock.some((g) => g.price <= 199))
      buckets.push({ label: "Under ₹199", max: 199, desc: "Top-rated titles" });
    if (inStock.some((g) => g.steam_price >= 1500))
      buckets.push({ label: "AAA Deals", max: "aaa", desc: "Blockbuster PC games" });
    return buckets;
  }, [inStock]);

  // Categories with at least 1 in-stock game
  const activeCategories = useMemo(
    () =>
      categories
        .filter((cat) => inStock.some((g) => g.category_id === cat.id))
        .slice(0, 8),
    [categories, inStock]
  );

  const scrollToAllDeals = () => {
    const el = document.getElementById("all-deals-section");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /* ── Error state ── */
  if (error) {
    return (
      <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] flex flex-col items-center justify-center px-4 py-16 font-sans">
        <div className="bg-white border border-[#E5E5E5] rounded-2xl p-8 sm:p-10 text-center max-w-md w-full flex flex-col items-center gap-4 shadow-xs">
          <div className="w-14 h-14 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-[#E00000]">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="text-xl font-bold tracking-tight text-[#111111]">
              Deals Are Currently Unavailable
            </h2>
            <p className="text-sm text-[#666666] leading-relaxed">
              Unable to load current offers. Please check your connection and try again.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchData}
            className="bg-[#E00000] hover:bg-[#C80000] text-white px-6 py-3 rounded-xl font-bold text-sm transition min-h-[44px]"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F8] text-[#1A1A1A] font-sans pt-5 sm:pt-7 pb-28 lg:pb-20 px-4 sm:px-6 animate-page-section">
      <div className="max-w-[1320px] mx-auto">
        <Breadcrumbs paths={[{ label: "Offers & Deals" }]} />

        <div className="flex flex-col gap-10 sm:gap-12">
          {/* ── HERO ── */}
          <section className="bg-white border border-[#E5E5E5] rounded-2xl sm:rounded-3xl p-6 sm:p-10 lg:p-12 shadow-xs flex flex-col gap-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-2xl flex flex-col gap-3">
                <span className="inline-flex items-center gap-1.5 w-fit bg-[#F5F5F5] border border-[#E5E5E5] text-[#111111] text-xs font-semibold px-3 py-1 rounded-full select-none">
                  <BadgePercent className="w-3.5 h-3.5 text-[#E00000]" />
                  <span>Verified Steam Price Savings</span>
                </span>

                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#111111] leading-[1.12]">
                  Offers &amp; <span className="text-[#E00000]">Deals</span>
                </h1>
                <p className="text-sm sm:text-base text-[#555555] leading-relaxed max-w-xl">
                  Discover discounted PC games across every genre. Every discount is calculated directly against standard Steam store prices.
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => navigate("/games")}
                    className="inline-flex items-center justify-center gap-2 bg-[#E00000] hover:bg-[#C80000] text-white font-bold px-5 py-3 rounded-xl text-sm transition active:scale-[0.98] min-h-[44px]"
                  >
                    <Gamepad2 className="w-4 h-4 shrink-0" />
                    <span>Browse All Games</span>
                  </button>
                  <button
                    type="button"
                    onClick={scrollToAllDeals}
                    className="inline-flex items-center justify-center gap-2 bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#F7F7F7] text-[#111111] font-semibold px-5 py-3 rounded-xl text-sm transition active:scale-[0.98] min-h-[44px]"
                  >
                    <span>Jump to All Deals</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </div>
              </div>

              {/* Compact Summary Stats */}
              {!loading && discountedGames.length > 0 && (
                <div className="grid grid-cols-3 lg:grid-cols-1 gap-2.5 sm:gap-3 lg:w-56 shrink-0 select-none">
                  {[
                    { label: "On Sale", value: discountedGames.length },
                    { label: "Under ₹99", value: allBudgetPicks.length },
                    { label: "AAA Deals", value: allAaaDeals.length },
                  ].map(({ label, value }) => (
                    <div
                      key={label}
                      className="bg-[#F8F8F8] border border-[#EEEEEE] rounded-xl px-3 sm:px-4 py-3 flex flex-col justify-between lg:flex-row lg:items-center gap-1.5"
                    >
                      <span className="text-[11px] sm:text-xs font-medium text-[#666666] whitespace-nowrap">{label}</span>
                      <span className="text-lg sm:text-xl font-extrabold text-[#111111] leading-none">{value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* ── PRICE FILTER BUCKETS ── */}
          {!loading && priceBuckets.length > 0 && (
            <section className="flex flex-col gap-5">
              <SectionHeading
                eyebrow="Find Your Price"
                title="Shop by"
                accent="Budget"
              />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
                {priceBuckets.map((bucket) => (
                  <button
                    key={bucket.label}
                    type="button"
                    onClick={() => {
                      if (bucket.max === "aaa") navigate("/games?minSteamPrice=1500");
                      else navigate(`/games?maxPrice=${bucket.max}`);
                    }}
                    className="group bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] shadow-xs hover:shadow-sm transition-all duration-150 rounded-2xl p-4 sm:p-5 flex flex-col gap-1.5 text-left cursor-pointer"
                  >
                    <div className="text-base sm:text-lg font-extrabold text-[#111111] group-hover:text-[#E00000] transition-colors">
                      {bucket.label}
                    </div>
                    <p className="text-[#666666] text-xs leading-relaxed flex-1">
                      {bucket.desc}
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#E00000] mt-2 select-none">
                      <span>Browse</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {loading && (
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}
            </section>
          )}

          {/* ── BEST DISCOUNTS ── */}
          {loading && (
            <section className="border-t border-[#E5E5E5] pt-8 sm:pt-10 flex flex-col gap-6">
              <div className="h-7 bg-[#EAEAEA] rounded-lg w-48 animate-pulse" />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
                {[0, 1, 2, 3].map((i) => <CardSkeleton key={i} />)}
              </div>
            </section>
          )}

          {!loading && bestDiscounts.length > 0 && (
            <section className="border-t border-[#E5E5E5] pt-8 sm:pt-10 flex flex-col gap-6">
              <SectionHeading
                eyebrow="Best Value"
                title="Best"
                accent="Discounts"
                sub="The biggest price reductions currently available."
                action="View All"
                onAction={() => navigate("/games?sortBy=discount")}
              />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
                {bestDiscounts.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>
          )}

          {/* ── AAA DEALS ── */}
          {!loading && aaaDeals.length > 0 && (
            <section className="border-t border-[#E5E5E5] pt-8 sm:pt-10 flex flex-col gap-6">
              <SectionHeading
                eyebrow="Premium Titles"
                title="AAA"
                accent="Deals"
                sub="Top-tier blockbuster PC games at reduced prices."
                action="Explore AAA Deals"
                onAction={() => navigate("/games?minSteamPrice=1500")}
              />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
                {aaaDeals.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>
          )}

          {/* ── BUDGET PICKS ── */}
          {!loading && budgetPicks.length > 0 && (
            <section className="border-t border-[#E5E5E5] pt-8 sm:pt-10 flex flex-col gap-6">
              <SectionHeading
                eyebrow="Value Gaming"
                title="Play More,"
                accent="Spend Less"
                sub="Quality PC games available under ₹99."
                action="All Budget Games"
                onAction={() => navigate("/games?maxPrice=99")}
              />
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
                {budgetPicks.map((game) => (
                  <GameCard key={game.id} game={game} />
                ))}
              </div>
            </section>
          )}

          {/* ── CATEGORY DISCOVERY ── */}
          {!loading && activeCategories.length > 0 && (
            <section className="border-t border-[#E5E5E5] pt-8 sm:pt-10 flex flex-col gap-5">
              <SectionHeading
                eyebrow="Browse by Genre"
                title="Game"
                accent="Categories"
              />
              <div className="flex flex-wrap gap-2.5">
                {activeCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate(`/games?category=${cat.id}`)}
                    className="group inline-flex items-center gap-2 bg-white border border-[#E5E5E5] hover:border-[#E00000] text-[#333333] hover:text-[#111111] rounded-xl px-4 py-2.5 text-xs font-semibold shadow-xs transition min-h-[42px]"
                  >
                    <span>{cat.name}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#888888] group-hover:text-[#E00000] transition" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* ── ALL DEALS ── */}
          <section id="all-deals-section" className="border-t border-[#E5E5E5] pt-8 sm:pt-10 flex flex-col gap-6 scroll-mt-24">
            {/* Heading + Sort */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[#E00000] text-xs font-semibold block">
                  Complete List
                </span>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                  All <span className="text-[#E00000]">Deals</span>
                  {!loading && discountedGames.length > 0 && (
                    <span className="text-[#777777] text-base ml-2 font-semibold">
                      ({discountedGames.length})
                    </span>
                  )}
                </h2>
              </div>

              {!loading && allDeals.length > 0 && (
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <SlidersHorizontal className="w-4 h-4 text-[#777777] hidden sm:block shrink-0" />
                  <div className="w-full sm:w-auto grid grid-cols-3 sm:flex gap-1 bg-white border border-[#E5E5E5] rounded-xl p-1 shadow-xs">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSortChange(opt.id)}
                        className={`px-2.5 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-xs font-semibold transition text-center truncate ${
                          sort === opt.id
                            ? "bg-[#E00000] text-white"
                            : "text-[#555555] hover:text-[#111111] hover:bg-[#F5F5F5]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Loading */}
            {loading && (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <CardSkeleton key={i} />)}
              </div>
            )}

            {/* Games grid + Page Numbers */}
            {!loading && allDeals.length > 0 && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
                  {paginatedDeals.map((game) => (
                    <GameCard key={game.id} game={game} />
                  ))}
                </div>

                {totalPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#E5E5E5] select-none">
                    <span className="text-xs text-[#666666] font-medium">
                      Showing {(safePage - 1) * DEALS_PER_PAGE + 1}–{Math.min(safePage * DEALS_PER_PAGE, allDeals.length)} of {allDeals.length} deals (Page {safePage} of {totalPages})
                    </span>

                    <nav aria-label="All deals pagination" className="flex items-center gap-1.5 flex-wrap justify-center">
                      <button
                        type="button"
                        onClick={() => handlePageChange(safePage - 1)}
                        disabled={safePage === 1}
                        aria-label="Previous page"
                        className="w-9 h-9 rounded-xl bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#F5F5F5] text-[#333333] disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>

                      {pageNumbers[0] > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => handlePageChange(1)}
                            className="w-9 h-9 rounded-xl text-xs font-bold bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#F5F5F5] text-[#444444] flex items-center justify-center transition"
                          >
                            1
                          </button>
                          {pageNumbers[0] > 2 && (
                            <span className="px-1 text-xs text-[#888888]">...</span>
                          )}
                        </>
                      )}

                      {pageNumbers.map((pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => handlePageChange(pageNum)}
                          aria-label={`Page ${pageNum}`}
                          aria-current={safePage === pageNum ? "page" : undefined}
                          className={`w-9 h-9 rounded-xl text-xs font-bold border flex items-center justify-center transition ${
                            safePage === pageNum
                              ? "bg-[#E00000] border-[#E00000] text-white shadow-xs"
                              : "bg-white border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#F5F5F5] text-[#444444]"
                          }`}
                        >
                          {pageNum}
                        </button>
                      ))}

                      {pageNumbers[pageNumbers.length - 1] < totalPages && (
                        <>
                          {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
                            <span className="px-1 text-xs text-[#888888]">...</span>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePageChange(totalPages)}
                            className="w-9 h-9 rounded-xl text-xs font-bold bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#F5F5F5] text-[#444444] flex items-center justify-center transition"
                          >
                            {totalPages}
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handlePageChange(safePage + 1)}
                        disabled={safePage === totalPages}
                        aria-label="Next page"
                        className="w-9 h-9 rounded-xl bg-white border border-[#E5E5E5] hover:border-[#D4D4D4] hover:bg-[#F5F5F5] text-[#333333] disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center transition"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </nav>
                  </div>
                )}
              </>
            )}

            {/* Empty state */}
            {!loading && allDeals.length === 0 && (
              <div className="bg-white border border-[#E5E5E5] rounded-2xl p-10 sm:p-14 text-center flex flex-col items-center gap-4 shadow-xs">
                <div className="w-14 h-14 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center text-[#777777]">
                  <PackageOpen className="w-7 h-7" />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="text-lg font-bold text-[#111111]">
                    No Active Deals
                  </h3>
                  <p className="text-sm text-[#666666] max-w-xs mx-auto leading-relaxed">
                    Check back later for new offers, or browse the full catalog for available games.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/games")}
                  className="inline-flex items-center gap-2 bg-[#E00000] hover:bg-[#C80000] text-white px-6 py-3 rounded-xl font-bold text-sm transition min-h-[44px]"
                >
                  <span>Browse All Games</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </section>

          {/* ── FINAL CTA ── */}
          {!loading && (
            <section className="bg-white border border-[#E5E5E5] rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
              <div className="flex flex-col gap-1">
                <h3 className="text-lg font-bold tracking-tight text-[#111111]">
                  Didn&apos;t find what you&apos;re looking for?
                </h3>
                <p className="text-sm text-[#666666] leading-relaxed">
                  Explore our complete PC game collection or request a title on our Feedback page.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => navigate("/feedback")}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-white border border-[#E5E5E5] hover:bg-[#F7F7F7] text-[#111111] font-semibold px-5 py-3 rounded-xl text-sm transition min-h-[44px]"
                >
                  <span>Request a Game</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/games")}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-[#E00000] hover:bg-[#C80000] text-white font-bold px-6 py-3 rounded-xl text-sm transition active:scale-[0.98] min-h-[44px]"
                >
                  <span>Browse All Games</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

export default Offers;
