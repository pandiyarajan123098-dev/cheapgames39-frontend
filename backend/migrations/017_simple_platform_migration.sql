-- Migration 017: Simple Platform Migration (Ubisoft vs Steam)
-- Rule:
-- 1. ALL UBISOFT GAMES -> Platform = Ubisoft (Account Type = Ubisoft Account)
-- 2. ALL OTHER EXISTING GAMES -> Platform = Steam (Account Type = Steam Account)
-- 3. No existing games assigned to Rockstar, EA, Epic, GOG, Battle.net, PlayStation, Xbox, Nintendo.

-- Step 1: Assign Ubisoft games
UPDATE public.games
SET 
  platform_id = (SELECT id FROM public.platforms WHERE slug = 'ubisoft'),
  platform = 'Ubisoft'
WHERE 
  title ILIKE '%Assassin''s Creed%' OR
  title ILIKE '%Assassins Creed%' OR
  title ILIKE '%Far Cry%' OR
  title ILIKE '%Watch Dogs%' OR
  title ILIKE '%Division%' OR
  title ILIKE '%Rainbow Six%' OR
  title ILIKE '%Ghost Recon%' OR
  title ILIKE '%Splinter Cell%' OR
  title ILIKE '%The Crew%' OR
  title ILIKE '%For Honor%' OR
  title ILIKE '%Prince of Persia%' OR
  title ILIKE '%Rayman%' OR
  title ILIKE '%Beyond Good%' OR
  title ILIKE '%Immortals Fenyx Rising%' OR
  title ILIKE '%Skull and Bones%' OR
  title ILIKE '%Skull & Bones%' OR
  title ILIKE '%Avatar%Frontiers of Pandora%' OR
  title ILIKE '%Riders Republic%' OR
  title ILIKE '%Steep%' OR
  title ILIKE '%Trackmania%' OR
  title ILIKE '%Anno %' OR
  title ILIKE '%The Settlers%' OR
  title ILIKE '%Child of Light%' OR
  title ILIKE '%Valiant Hearts%' OR
  title ILIKE '%Star Wars Outlaws%' OR
  title ILIKE '%Ubisoft%';

-- Step 2: Assign ALL other existing games to Steam
UPDATE public.games
SET 
  platform_id = (SELECT id FROM public.platforms WHERE slug = 'steam'),
  platform = 'Steam'
WHERE 
  platform_id != (SELECT id FROM public.platforms WHERE slug = 'ubisoft') OR
  platform_id IS NULL;
