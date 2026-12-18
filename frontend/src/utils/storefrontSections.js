/** Checks whether a catalog record belongs to legacy banner categories. */
export const isBannerGame = (game) => {
  const name = game?.categories?.name?.toLowerCase();
  return name === "banners" || name === "promo banners";
};

const getSalesCount = (g) => Number(g?.sales_count) || 0;
const getRecentSalesCount = (g) => Number(g?.recent_sales_count) || 0;
const getSalesRevenue = (g) => Number(g?.sales_revenue) || 0;
const getDisplayOrder = (g) => {
  const order = Number(g?.display_order);
  return Number.isFinite(order) && order > 0 ? order : 9999;
};
const getDiscountRatio = (g) => {
  const price = Number(g?.price) || 0;
  const steam = Number(g?.steam_price) || 0;
  return steam > price && steam > 0 ? (steam - price) / steam : 0;
};

/**
 * Ranks all 6 storefront homepage sections using verified customer purchases,
 * with deterministic tie-breakers (recent velocity, revenue, display order).
 */
export const buildHomeSections = (games = []) => {
  const catalogGames = (Array.isArray(games) ? games : []).filter(
    (g) => g && g.in_stock !== false && !isBannerGame(g)
  );

  // 1. Best Selling Games: total customer purchases desc -> revenue desc -> display order asc
  const bestSellingGames = [...catalogGames].sort((a, b) => {
    const diff = getSalesCount(b) - getSalesCount(a);
    if (diff !== 0) return diff;
    const revDiff = getSalesRevenue(b) - getSalesRevenue(a);
    if (revDiff !== 0) return revDiff;
    return getDisplayOrder(a) - getDisplayOrder(b);
  });

  // 2. Trending Now: recent 30-day customer purchases desc -> total sales desc -> display order asc
  const trendingNowGames = [...catalogGames].sort((a, b) => {
    const recentDiff = getRecentSalesCount(b) - getRecentSalesCount(a);
    if (recentDiff !== 0) return recentDiff;
    const salesDiff = getSalesCount(b) - getSalesCount(a);
    if (salesDiff !== 0) return salesDiff;
    return getDisplayOrder(a) - getDisplayOrder(b);
  });

  // 3. Today's Deals: discounted games ranked by customer purchases desc -> discount % desc -> price desc
  const todayDealsGames = catalogGames
    .filter((g) => Number(g.steam_price) > Number(g.price))
    .sort((a, b) => {
      const salesDiff = getSalesCount(b) - getSalesCount(a);
      if (salesDiff !== 0) return salesDiff;
      const discDiff = getDiscountRatio(b) - getDiscountRatio(a);
      if (Math.abs(discDiff) > 0.001) return discDiff;
      return (Number(b.price) || 0) - (Number(a.price) || 0);
    });

  // 4. Latest Games: admin-curated new releases ranked by customer purchases desc -> newest created_at
  const latestGames = catalogGames
    .filter((g) => g.is_new === true)
    .sort((a, b) => {
      const salesDiff = getSalesCount(b) - getSalesCount(a);
      if (salesDiff !== 0) return salesDiff;
      const orderDiff = getDisplayOrder(a) - getDisplayOrder(b);
      if (orderDiff !== 0) return orderDiff;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });

  // 5. Combo Pack: multi-game bundles ranked by customer purchases desc -> display order asc
  const comboGames = catalogGames
    .filter(
      (g) =>
        g.is_bundle === true ||
        g.categories?.name?.toLowerCase() === "bundle games"
    )
    .sort((a, b) => {
      const salesDiff = getSalesCount(b) - getSalesCount(a);
      if (salesDiff !== 0) return salesDiff;
      return getDisplayOrder(a) - getDisplayOrder(b);
    });

  // 6. Hero Section: top-purchased single games with artwork (non-bundle)
  const heroGames = [...catalogGames]
    .filter((g) => !g.is_bundle && Boolean(g.image_url))
    .sort((a, b) => {
      const salesDiff = getSalesCount(b) - getSalesCount(a);
      if (salesDiff !== 0) return salesDiff;
      const recentDiff = getRecentSalesCount(b) - getRecentSalesCount(a);
      if (recentDiff !== 0) return recentDiff;
      return getDisplayOrder(a) - getDisplayOrder(b);
    });

  return {
    heroGames,
    latestGames,
    comboGames,
    bestSellingGames,
    todayDealsGames,
    trendingNowGames,
  };
};
