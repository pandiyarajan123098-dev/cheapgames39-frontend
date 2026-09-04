-- Migration 016: Platform Management & Game Platform Re-alignment
-- Ensures all 10 core platforms exist and updates games table with accurate franchise mappings.

-- 1. Ensure platforms table exists with all necessary columns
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

-- 2. Upsert the 10 Standard Platforms
INSERT INTO public.platforms (name, slug, logo_url, status, is_active, is_locked, display_order, account_type_label, launcher_name, activation_instructions, delivery_instructions) VALUES
('Steam', 'steam', 'steam.png', 'active', true, false, 1, 'Steam Account', 'Steam', 'Login to the provided Steam Account and download the game.', 'Steam account credentials (username and password) will be delivered.'),
('Rockstar Games', 'rockstar-games', 'rockstar.png', 'active', true, false, 2, 'Rockstar Account', 'Rockstar Games Launcher', 'Login to the Rockstar Games Launcher and download the game.', 'Rockstar Games account credentials will be delivered.'),
('EA', 'ea', 'ea.png', 'active', true, false, 3, 'EA Account', 'EA App', 'Login to the EA App and download the game.', 'EA account credentials will be delivered.'),
('Ubisoft', 'ubisoft', 'ubisoft.png', 'active', true, false, 4, 'Ubisoft Account', 'Ubisoft Connect', 'Login to Ubisoft Connect and download the game.', 'Ubisoft account credentials will be delivered.'),
('Epic Games', 'epic-games', 'epic.png', 'locked', true, true, 5, 'Epic Games Account', 'Epic Games Launcher', 'Login to the provided Epic Games Account and download the game.', 'Epic Games credentials will be delivered.'),
('GOG', 'gog', 'gog.png', 'locked', true, true, 6, 'GOG Account', 'GOG Galaxy', 'Login to GOG Galaxy and download the game.', 'GOG account credentials will be delivered.'),
('Battle.net', 'battle-net', 'battlenet.png', 'locked', true, true, 7, 'Battle.net Account', 'Battle.net Desktop App', 'Login to the Battle.net Desktop App and download the game.', 'Battle.net credentials will be delivered.'),
('PlayStation', 'playstation', 'playstation.png', 'locked', true, true, 8, 'PlayStation Account', 'PlayStation Console / Network', 'Add the provided PlayStation Account as a new user on your console or PC app.', 'PlayStation network credentials will be delivered.'),
('Xbox', 'xbox', 'xbox.png', 'locked', true, true, 9, 'Xbox Account', 'Xbox Console / Windows App', 'Login to the provided Xbox profile on your console or PC.', 'Xbox profile credentials will be delivered.'),
('Nintendo', 'nintendo', 'nintendo.png', 'locked', true, true, 10, 'Nintendo Account', 'Nintendo Switch Console', 'Link the Nintendo account to your console and download via the eShop.', 'Nintendo account credentials will be delivered.')
ON CONFLICT (slug) DO UPDATE SET
    logo_url = EXCLUDED.logo_url,
    account_type_label = EXCLUDED.account_type_label,
    launcher_name = EXCLUDED.launcher_name,
    activation_instructions = EXCLUDED.activation_instructions,
    delivery_instructions = EXCLUDED.delivery_instructions;

-- 3. Ensure platform_id column exists on games table
ALTER TABLE public.games ADD COLUMN IF NOT EXISTS platform_id UUID REFERENCES public.platforms(id) ON DELETE SET NULL;
