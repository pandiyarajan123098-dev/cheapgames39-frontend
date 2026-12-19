-- CheapGames39 — Justified Performance Indexes (Non-destructive)
-- Run in Supabase SQL Editor after review.

CREATE INDEX IF NOT EXISTS idx_games_platform_category_order
  ON games (platform_id, category_id, display_order, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reviews_game_status_created
  ON reviews (game_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_user_created
  ON orders (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_status_payment
  ON orders (status, payment_status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_items_order_game
  ON order_items (order_id, game_id);

CREATE INDEX IF NOT EXISTS idx_wishlist_user_game
  ON wishlist (user_id, game_id);
