-- Clean up duplicate cart records, keeping the oldest one
DELETE FROM cart c1
USING cart c2
WHERE c1.id > c2.id
  AND c1.user_id = c2.user_id
  AND c1.game_id = c2.game_id;

-- Add unique constraint on (user_id, game_id) if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'unique_cart_user_game'
    ) THEN
        ALTER TABLE cart ADD CONSTRAINT unique_cart_user_game UNIQUE (user_id, game_id);
    END IF;
END $$;
