import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

// Virtual mock avoids Jest's package.json exports resolution issues with React Router v7
jest.mock(
  "react-router-dom",
  () => ({
    useNavigate: () => jest.fn(),
    Link: ({ children, to, ...props }) => <a href={to} {...props}>{children}</a>,
  }),
  { virtual: true }
);

// Mock contexts
jest.mock("../context/CartContext", () => ({
  useCart: () => ({ addToCart: jest.fn() }),
}));

jest.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { id: "test-user-id" } }),
}));

jest.mock("../context/WishlistContext", () => ({
  useWishlist: () => ({
    toggleWishlist: jest.fn(),
    isGameInWishlist: (id) => id === "wishlisted-game-id",
  }),
}));

import { GameCard } from "./GameCard";

// Helper to strip HTML tags for text assertions
const getText = (jsx) => renderToStaticMarkup(jsx).replace(/<[^>]+>/g, "");

describe("GameCard Component", () => {
  const sampleGame = {
    id: "game-123",
    title: "Elden Ring",
    price: 999,
    steam_price: 3999,
    image_url: "https://example.com/eldenring.jpg",
    platform: "Steam",
    in_stock: true,
    categories: { name: "Soulslike" },
    platforms: { name: "Steam", slug: "steam" }
  };

  test("renders game card title and price correctly", () => {
    const text = getText(<GameCard game={sampleGame} />);

    expect(text).toContain("Elden Ring");
    expect(text).toContain("₹999");
    expect(text).toContain("₹3,999");
    expect(text).toContain("Soulslike");
    expect(text).toContain("Steam Account");
  });

  test("calculates and displays discount percentage", () => {
    const text = getText(<GameCard game={sampleGame} />);

    // (3999 - 999) / 3999 = 75%
    expect(text).toContain("-75%");
    expect(text).toContain("Save ₹3,000");
  });

  test("resolves category correctly when categories is an array", () => {
    const gameWithArrayCategory = {
      ...sampleGame,
      categories: [{ name: "Action RPG" }]
    };

    const text = getText(<GameCard game={gameWithArrayCategory} />);
    expect(text).toContain("Action RPG");
  });

  test("resolves category correctly when category is a string", () => {
    const gameWithStringCategory = {
      ...sampleGame,
      categories: null,
      category: "Racing"
    };

    const text = getText(<GameCard game={gameWithStringCategory} />);
    expect(text).toContain("Racing");
  });

  test("renders out of stock badge when game is not in stock", () => {
    const outOfStockGame = {
      ...sampleGame,
      in_stock: false
    };

    const text = getText(<GameCard game={outOfStockGame} />);
    expect(text).toContain("OUT OF STOCK");
  });
});
