-- CG39 HIGH TRAFFIC OPTIMIZATION MIGRATION
-- Safe, idempotent SQL script to create performance indexes and enforce idempotency constraint.
-- Run this in Supabase Dashboard SQL Editor: https://supabase.com/dashboard/project/_/sql

-- 1. Create missing performance indexes for frequently filtered/sorted fields
CREATE INDEX IF NOT EXISTS idx_games_category_id ON games(category_id);
CREATE INDEX IF NOT EXISTS idx_games_display_order ON games(display_order);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_created_at_desc ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_game_id ON reviews(game_id);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON reviews(user_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_user_id ON wishlist(user_id);

-- 2. Add Unique Constraint on orders(idempotency_key) to prevent duplicate orders
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'unique_orders_idempotency_key' AND table_name = 'orders'
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT unique_orders_idempotency_key UNIQUE (idempotency_key);
  END IF;
END $$;
