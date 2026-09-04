-- Create platforms table
CREATE TABLE IF NOT EXISTS public.platforms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    logo_url VARCHAR(255) NOT NULL,
    status VARCHAR(50) DEFAULT 'locked' NOT NULL,
    is_active BOOLEAN DEFAULT true NOT NULL,
    is_locked BOOLEAN DEFAULT true NOT NULL,
    display_order INTEGER DEFAULT 0 NOT NULL,
    account_type_label VARCHAR(100) NOT NULL,
    launcher_name VARCHAR(100) NOT NULL,
    activation_instructions TEXT,
    delivery_instructions TEXT,
    requirements TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.platforms ENABLE ROW LEVEL SECURITY;

-- Setup policy: Anyone can read platforms
DROP POLICY IF EXISTS "Anyone can read platforms" ON public.platforms;
CREATE POLICY "Anyone can read platforms" ON public.platforms FOR SELECT USING (true);

-- Setup policy: Only admins can insert/update/delete platforms
DROP POLICY IF EXISTS "Admins can modify platforms" ON public.platforms;
CREATE POLICY "Admins can modify platforms" ON public.platforms 
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
        ) OR (
            auth.jwt() ->> 'email' = 'pandiyarajan007123@gmail.com'
        )
    );

-- Seed platforms data
INSERT INTO public.platforms (name, slug, logo_url, status, is_locked, display_order, account_type_label, launcher_name, activation_instructions, delivery_instructions) VALUES
('Steam', 'steam', 'steam.png', 'active', false, 1, 'Steam Account', 'Steam', 'Login to the provided Steam Account and download the game.', 'Steam account credentials (username and password) will be delivered.'),
('Epic Games', 'epic-games', 'epic.png', 'locked', true, 2, 'Epic Games Account', 'Epic Games Launcher', 'Login to the provided Epic Games Account and download the game.', 'Epic Games credentials will be delivered.'),
('Rockstar Games', 'rockstar-games', 'rockstar.png', 'locked', true, 3, 'Rockstar Account', 'Rockstar Games Launcher', 'Login to the Rockstar Games Launcher and download the game.', 'Rockstar Games account credentials will be delivered.'),
('EA', 'ea', 'ea.png', 'locked', true, 4, 'EA Account', 'EA App', 'Login to the EA App and download the game.', 'EA account credentials will be delivered.'),
('Ubisoft', 'ubisoft', 'ubisoft.png', 'locked', true, 5, 'Ubisoft Account', 'Ubisoft Connect', 'Login to Ubisoft Connect and download the game.', 'Ubisoft account credentials will be delivered.'),
('GOG', 'gog', 'gog.png', 'locked', true, 6, 'GOG Account', 'GOG Galaxy', 'Login to GOG Galaxy and download the game.', 'GOG account credentials will be delivered.'),
('Battle.net', 'battle-net', 'battlenet.png', 'locked', true, 7, 'Battle.net Account', 'Battle.net Desktop App', 'Login to the Battle.net Desktop App and download the game.', 'Battle.net credentials will be delivered.'),
('PlayStation', 'playstation', 'playstation.png', 'locked', true, 8, 'PlayStation Account', 'PlayStation Console', 'Add the provided PlayStation Account as a new user on your console.', 'PlayStation network credentials will be delivered.'),
('Xbox', 'xbox', 'xbox.png', 'locked', true, 9, 'Xbox Account', 'Xbox Console / Windows App', 'Login to the provided Xbox profile on your console or PC.', 'Xbox profile credentials will be delivered.'),
('Nintendo', 'nintendo', 'nintendo.png', 'locked', true, 10, 'Nintendo Account', 'Nintendo Switch Console', 'Link the Nintendo account to your console and download via the eShop.', 'Nintendo account credentials will be delivered.')
ON CONFLICT (slug) DO UPDATE SET
    logo_url = EXCLUDED.logo_url,
    account_type_label = EXCLUDED.account_type_label,
    launcher_name = EXCLUDED.launcher_name,
    activation_instructions = EXCLUDED.activation_instructions,
    delivery_instructions = EXCLUDED.delivery_instructions;

-- Add platform_id column to games table
ALTER TABLE public.games ADD COLUMN IF NOT EXISTS platform_id UUID REFERENCES public.platforms(id) ON DELETE SET NULL;

-- Migrate existing game mappings dynamically
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'rockstar-games') WHERE title ILIKE '%Grand Theft Auto%' OR title ILIKE '%GTA%' OR title ILIKE '%Red Dead%' OR title ILIKE '%RDR%';
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'ea') WHERE title ILIKE '%FIFA%' OR title ILIKE '%Battlefield%' OR title ILIKE '%Sims%' OR title ILIKE '%Need for Speed%' OR title ILIKE '%NFS%' OR title ILIKE '%EA Play%' OR title ILIKE '%Jedi%';
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'ubisoft') WHERE title ILIKE '%Assassin''s Creed%' OR title ILIKE '%Far Cry%' OR title ILIKE '%Ubisoft%' OR title ILIKE '%Watch Dogs%' OR title ILIKE '%Division%' OR title ILIKE '%Rainbow Six%' OR title ILIKE '%Crew%';
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'battle-net') WHERE title ILIKE '%Call of Duty%' OR title ILIKE '%Diablo%' OR title ILIKE '%Overwatch%' OR title ILIKE '%Starcraft%' OR title ILIKE '%Warcraft%';
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'nintendo') WHERE title ILIKE '%Nintendo%' OR title ILIKE '%Switch%' OR title ILIKE '%Mario%' OR title ILIKE '%Zelda%';
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'playstation') WHERE title ILIKE '%PlayStation Widescreen%' OR title ILIKE '%PlayStation Deals%';
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'xbox') WHERE title ILIKE '%Xbox Widescreen%' OR title ILIKE '%Xbox Deals%';

-- Set defaults for remaining games to Steam
UPDATE public.games SET platform_id = (SELECT id FROM public.platforms WHERE slug = 'steam') WHERE platform_id IS NULL;

-- Make platform_id column NOT NULL after populating default data
ALTER TABLE public.games ALTER COLUMN platform_id SET NOT NULL;

-- Update legacy platform text column on games table to match the linked platform's name
UPDATE public.games g SET platform = (SELECT name FROM public.platforms p WHERE p.id = g.platform_id);

-- Alter order_items table for snapshotting
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS platform_name VARCHAR(100);
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS product_type VARCHAR(100) DEFAULT 'Account';

-- Backfill order items snapshot data
UPDATE public.order_items oi SET 
    platform_name = COALESCE((SELECT name FROM public.platforms p JOIN public.games g ON g.platform_id = p.id WHERE g.id = oi.game_id), 'Steam'),
    product_type = 'Account';

-- Re-create high concurrency atomic order creation function
CREATE OR REPLACE FUNCTION create_order_atomic(
  p_user_id UUID,
  p_billing_name TEXT,
  p_billing_email TEXT,
  p_billing_phone TEXT,
  p_billing_address TEXT,
  p_billing_city TEXT,
  p_billing_zip TEXT,
  p_idempotency_key UUID,
  p_items JSONB
) RETURNS JSONB AS $$
DECLARE
  v_order_id UUID;
  v_total_price NUMERIC(10, 2) := 0;
  v_game_id UUID;
  v_qty INT;
  v_game_price NUMERIC(10, 2);
  v_in_stock BOOLEAN;
  v_game_title VARCHAR(255);
  v_platform_name VARCHAR(100);
  v_item RECORD;
  v_result JSONB;
BEGIN
  -- 1. Check idempotency first
  IF p_idempotency_key IS NOT NULL THEN
    SELECT jsonb_build_object(
      'id', o.id,
      'user_id', o.user_id,
      'billing_name', o.billing_name,
      'billing_email', o.billing_email,
      'billing_phone', o.billing_phone,
      'billing_address', o.billing_address,
      'billing_city', o.billing_city,
      'billing_zip', o.billing_zip,
      'total_price', o.total_price,
      'status', o.status,
      'idempotency_key', o.idempotency_key,
      'created_at', o.created_at,
      'order_items', (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', oi.id,
            'order_id', oi.order_id,
            'game_id', oi.game_id,
            'quantity', oi.quantity,
            'price', oi.price,
            'platform_name', oi.platform_name,
            'product_type', oi.product_type,
            'games', jsonb_build_object(
              'id', g.id,
              'title', g.title,
              'price', g.price,
              'image_url', g.image_url
            )
          )
        )
        FROM order_items oi
        JOIN games g ON g.id = oi.game_id
        WHERE oi.order_id = o.id
      )
    ) INTO v_result
    FROM orders o
    WHERE o.idempotency_key = p_idempotency_key;

    IF v_result IS NOT NULL THEN
      RETURN v_result;
    END IF;
  END IF;

  -- 2. Validate input variables
  IF p_billing_name IS NULL OR length(trim(p_billing_name)) < 2 THEN
    RAISE EXCEPTION 'Invalid billing name';
  END IF;
  IF p_billing_email IS NULL OR p_billing_email NOT LIKE '%@%' THEN
    RAISE EXCEPTION 'Invalid billing email';
  END IF;
  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Order must contain at least one item';
  END IF;

  -- 3. Calculate total and check validity of items
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(game_id UUID, quantity INT) LOOP
    IF v_item.game_id IS NULL THEN
      RAISE EXCEPTION 'Invalid game ID in order';
    END IF;
    IF v_item.quantity IS NULL OR v_item.quantity < 1 OR v_item.quantity > 5 THEN
      RAISE EXCEPTION 'Quantity must be between 1 and 5';
    END IF;

    -- Fetch price & stock status from database with locking to prevent concurrency changes during transaction
    SELECT price, in_stock, title INTO v_game_price, v_in_stock, v_game_title
    FROM games
    WHERE id = v_item.game_id
    FOR SHARE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Game not found: %', v_item.game_id;
    END IF;
    IF v_in_stock = FALSE THEN
      RAISE EXCEPTION 'Game is out of stock: %', v_game_title;
    END IF;
    IF v_game_price IS NULL OR v_game_price <= 0 THEN
      RAISE EXCEPTION 'Invalid price for game: %', v_game_title;
    END IF;

    v_total_price := v_total_price + (v_game_price * v_item.quantity);
  END LOOP;

  -- Round total price to 2 decimal places
  v_total_price := round(v_total_price, 2);

  -- 4. Create Order Record
  INSERT INTO orders (
    user_id,
    billing_name,
    billing_email,
    billing_phone,
    billing_address,
    billing_city,
    billing_zip,
    total_price,
    status,
    idempotency_key
  ) VALUES (
    p_user_id,
    trim(p_billing_name),
    trim(lower(p_billing_email)),
    trim(p_billing_phone),
    trim(p_billing_address),
    trim(p_billing_city),
    trim(p_billing_zip),
    v_total_price,
    'created',
    p_idempotency_key
  ) RETURNING id INTO v_order_id;

  -- 5. Insert order items with platform snapshots
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(game_id UUID, quantity INT) LOOP
    SELECT g.price, COALESCE(p.name, 'Steam') 
    INTO v_game_price, v_platform_name 
    FROM games g
    LEFT JOIN platforms p ON g.platform_id = p.id
    WHERE g.id = v_item.game_id;

    INSERT INTO order_items (
      order_id,
      game_id,
      quantity,
      price,
      platform_name,
      product_type
    ) VALUES (
      v_order_id,
      v_item.game_id,
      v_item.quantity,
      v_game_price,
      v_platform_name,
      'Account'
    );
  END LOOP;

  -- 6. Fetch full created order structure to return
  SELECT jsonb_build_object(
    'id', o.id,
    'user_id', o.user_id,
    'billing_name', o.billing_name,
    'billing_email', o.billing_email,
    'billing_phone', o.billing_phone,
    'billing_address', o.billing_address,
    'billing_city', o.billing_city,
    'billing_zip', o.billing_zip,
    'total_price', o.total_price,
    'status', o.status,
    'idempotency_key', o.idempotency_key,
    'created_at', o.created_at,
    'order_items', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', oi.id,
          'order_id', oi.order_id,
          'game_id', oi.game_id,
          'quantity', oi.quantity,
          'price', oi.price,
          'platform_name', oi.platform_name,
          'product_type', oi.product_type,
          'games', jsonb_build_object(
            'id', g.id,
            'title', g.title,
            'price', g.price,
            'image_url', g.image_url
          )
        )
      )
      FROM order_items oi
      JOIN games g ON g.id = oi.game_id
      WHERE oi.order_id = o.id
    )
  ) INTO v_result
  FROM orders o
  WHERE o.id = v_order_id;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
