-- CG39 CUSTOMER FLOW MIGRATION
-- Part 3: Add billing_phone column to orders table
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'orders' AND column_name = 'billing_phone'
  ) THEN
    ALTER TABLE orders ADD COLUMN billing_phone VARCHAR(20);
  END IF;
END $$;

-- Verify the column is added
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'orders' AND column_name = 'billing_phone';
