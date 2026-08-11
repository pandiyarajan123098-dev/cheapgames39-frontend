-- CG39 REVIEWS MODERATION & UNIQUE CONSTRAINT MIGRATION
-- Part 7: Reviews moderation status + unique constraint
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard

-- 1. Add status column with default 'approved' to existing reviews
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'approved';

-- 2. Clean up any existing duplicate reviews (keeping the latest one)
DELETE FROM reviews a USING reviews b
WHERE a.id < b.id
AND a.user_id = b.user_id
AND a.game_id = b.game_id;

-- 3. Add unique constraint on (user_id, game_id)
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_user_game_unique;
ALTER TABLE reviews ADD CONSTRAINT reviews_user_game_unique UNIQUE (user_id, game_id);

-- Verify status column
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'reviews' AND column_name = 'status';
