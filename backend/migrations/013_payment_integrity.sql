-- CG39 PAYMENT INTEGRITY & DUPLICATE TRANSACTION PREVENTION
-- Safe, idempotent SQL script to resolve existing duplicate transaction IDs and enforce uniqueness.
-- Run this in Supabase Dashboard SQL Editor: https://supabase.com/dashboard/project/_/sql

-- 1. Safely resolve existing duplicate transaction_ids by suffixing them with a short portion of their order UUID,
-- leaving only the earliest created order with the original UTR.
DO $$
BEGIN
  -- Run update only if duplicates exist to prevent unnecessary writes
  IF EXISTS (
    SELECT 1 FROM orders 
    WHERE transaction_id IS NOT NULL 
    GROUP BY LOWER(TRIM(transaction_id)) 
    HAVING COUNT(*) > 1
  ) THEN
    WITH duplicate_orders AS (
      SELECT id, transaction_id,
             ROW_NUMBER() OVER (PARTITION BY LOWER(TRIM(transaction_id)) ORDER BY created_at ASC) as rn
      FROM orders
      WHERE transaction_id IS NOT NULL
    )
    UPDATE orders
    SET transaction_id = orders.transaction_id || '_dup_' || substring(orders.id::text, 1, 8)
    FROM duplicate_orders
    WHERE orders.id = duplicate_orders.id AND duplicate_orders.rn > 1;
  END IF;
END $$;

-- 2. Create unique constraint/index on transaction_id (case-insensitive, trimmed)
-- to prevent duplicate submissions on other orders.
CREATE UNIQUE INDEX IF NOT EXISTS unique_orders_transaction_id 
ON orders (LOWER(TRIM(transaction_id))) 
WHERE transaction_id IS NOT NULL;
