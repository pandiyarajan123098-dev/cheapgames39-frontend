import { buildHomeSections, isBannerGame } from './storefrontSections';

describe('buildHomeSections (customer-purchase driven ranking)', () => {
  const sampleGames = [
    {
      id: 'g1',
      title: 'Action Hit A',
      price: 199,
      steam_price: 999,
      in_stock: true,
      is_new: false,
      is_bundle: false,
      sales_count: 15,
      recent_sales_count: 2,
      sales_revenue: 2985,
      display_order: 3,
      image_url: 'https://example.com/a.jpg',
      categories: { name: 'Action' },
    },
    {
      id: 'g2',
      title: 'Trending Hit B',
      price: 299,
      steam_price: 599,
      in_stock: true,
      is_new: true,
      is_bundle: false,
      sales_count: 8,
      recent_sales_count: 8,
      sales_revenue: 2392,
      display_order: 2,
      image_url: 'https://example.com/b.jpg',
      categories: { name: 'RPG' },
    },
    {
      id: 'g3',
      title: 'New Release Low Sales C',
      price: 499,
      steam_price: 499,
      in_stock: true,
      is_new: true,
      is_bundle: false,
      sales_count: 1,
      recent_sales_count: 1,
      sales_revenue: 499,
      display_order: 1,
      image_url: 'https://example.com/c.jpg',
      categories: { name: 'Action' },
    },
    {
      id: 'g4',
      title: 'Mega Combo Pack',
      price: 799,
      steam_price: 4999,
      in_stock: true,
      is_new: false,
      is_bundle: true,
      sales_count: 20,
      recent_sales_count: 10,
      sales_revenue: 15980,
      display_order: 1,
      image_url: 'https://example.com/combo.jpg',
      categories: { name: 'Bundle Games' },
    },
    {
      id: 'g5',
      title: 'Legacy Banner',
      price: 0,
      in_stock: true,
      is_new: true,
      is_bundle: false,
      sales_count: 99,
      recent_sales_count: 99,
      image_url: 'https://example.com/banner.jpg',
      categories: { name: 'Banners' },
    },
    {
      id: 'g6',
      title: 'Out Of Stock Hit',
      price: 99,
      steam_price: 999,
      in_stock: false,
      is_new: true,
      is_bundle: false,
      sales_count: 50,
      recent_sales_count: 50,
      image_url: 'https://example.com/oos.jpg',
      categories: { name: 'Action' },
    },
  ];

  test('excludes legacy banners and out-of-stock games from all sections', () => {
    expect(isBannerGame(sampleGames[4])).toBe(true);
    const sections = buildHomeSections(sampleGames);
    const allReturnedIds = new Set([
      ...sections.heroGames.map((g) => g.id),
      ...sections.latestGames.map((g) => g.id),
      ...sections.comboGames.map((g) => g.id),
      ...sections.bestSellingGames.map((g) => g.id),
      ...sections.todayDealsGames.map((g) => g.id),
      ...sections.trendingNowGames.map((g) => g.id),
    ]);
    expect(allReturnedIds.has('g5')).toBe(false);
    expect(allReturnedIds.has('g6')).toBe(false);
  });

  test('orders Best Selling and Today Deals by all-time customer purchases', () => {
    const sections = buildHomeSections(sampleGames);
    expect(sections.bestSellingGames.map((g) => g.id)).toEqual(['g4', 'g1', 'g2', 'g3']);
    // g3 has no discount (499 == 499), so excluded from Today's Deals
    expect(sections.todayDealsGames.map((g) => g.id)).toEqual(['g4', 'g1', 'g2']);
  });

  test('orders Trending Now by recent 30-day purchases', () => {
    const sections = buildHomeSections(sampleGames);
    expect(sections.trendingNowGames.map((g) => g.id)).toEqual(['g4', 'g2', 'g1', 'g3']);
  });

  test('orders Hero Section by customer purchases excluding bundles', () => {
    const sections = buildHomeSections(sampleGames);
    expect(sections.heroGames.map((g) => g.id)).toEqual(['g1', 'g2', 'g3']);
  });

  test('orders Latest Games and Combo Packs by customer purchases', () => {
    const sections = buildHomeSections(sampleGames);
    expect(sections.latestGames.map((g) => g.id)).toEqual(['g2', 'g3']);
    expect(sections.comboGames.map((g) => g.id)).toEqual(['g4']);
  });
});
