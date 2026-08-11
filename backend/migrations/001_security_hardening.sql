-- CG39 SECURITY HARDENING MIGRATION
-- Part 2: Cart RLS + Order Idempotency
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard

-- P9: CART TABLE ROW-LEVEL SECURITY
ALTER TABLE cart ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "cart_select_own" ON cart;
DROP POLICY IF EXISTS "cart_insert_own" ON cart;
DROP POLICY IF EXISTS "cart_update_own" ON cart;
DROP POLICY IF EXISTS "cart_delete_own" ON cart;
CREATE POLICY "cart_select_own" ON cart FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "cart_insert_own" ON cart FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cart_update_own" ON cart FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "cart_delete_own" ON cart FOR DELETE USING (auth.uid() = user_id);

-- P10: ORDERS TABLE — ADD IDEMPOTENCY KEY COLUMN
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'orders' AND column_name = 'idempotency_key') THEN
    ALTER TABLE orders ADD COLUMN idempotency_key UUID;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'orders_user_idempotency_key_unique' AND table_name = 'orders') THEN
    ALTER TABLE orders ADD CONSTRAINT orders_user_idempotency_key_unique UNIQUE (user_id, idempotency_key);
  END IF;
END $$;

-- ORDERS TABLE RLS
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "orders_select_own" ON orders;
DROP POLICY IF EXISTS "orders_insert_own" ON orders;
CREATE POLICY "orders_select_own" ON orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "orders_insert_own" ON orders FOR INSERT WITH CHECK (auth.uid() = user_id);

-- VERIFY
SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public' AND tablename IN ('cart', 'orders', 'order_items', 'reviews', 'wishlist', 'profiles');
