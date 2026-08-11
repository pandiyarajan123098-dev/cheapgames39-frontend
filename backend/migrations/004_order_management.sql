-- CG38 ORDER MANAGEMENT & DIGITAL DELIVERY MIGRATION
-- Part 8: Extend orders table with digital delivery and tracking fields
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard

ALTER TABLE orders ADD COLUMN IF NOT EXISTS billing_phone VARCHAR(50);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status VARCHAR(50) DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_method VARCHAR(100) DEFAULT 'WhatsApp';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_details TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS admin_notes TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMP WITH TIME ZONE;

-- Add indexes for sorting and filtering speed
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
