const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY
);

async function runComprehensiveVerification() {
  console.log('================================================================');
  console.log('COMPREHENSIVE VERIFICATION SUITE — SIMPLE PLATFORM MIGRATION');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`✅ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${message}`);
      failed++;
    }
  }

  // 1. Fetch Platforms
  const { data: platforms, error: platErr } = await supabase
    .from('platforms')
    .select('*')
    .order('display_order');

  assert(!platErr && platforms, 'Platforms table query succeeded');
  assert(platforms.length === 10, `Platforms count is exactly 10 (Found: ${platforms?.length})`);

  // Check no duplicate platform slugs or names
  const slugs = new Set(platforms.map(p => p.slug));
  const names = new Set(platforms.map(p => p.name));
  assert(slugs.size === 10 && names.size === 10, 'No duplicate platforms exist');

  const steam = platforms.find(p => p.slug === 'steam');
  const ubisoft = platforms.find(p => p.slug === 'ubisoft');

  assert(steam && steam.account_type_label === 'Steam Account', 'Steam platform has account_type_label = "Steam Account"');
  assert(ubisoft && ubisoft.account_type_label === 'Ubisoft Account', 'Ubisoft platform has account_type_label = "Ubisoft Account"');

  // 2. Fetch All Games with Joined Platforms
  const { data: games, error: gamesErr } = await supabase
    .from('games')
    .select('*, platforms(*)');

  assert(!gamesErr && games, `Games query succeeded (Found: ${games?.length} games)`);
  assert(games.length === 255, `Total game count is exactly 255 (Found: ${games.length})`);

  const steamGames = games.filter(g => g.platform_id === steam.id);
  const ubisoftGames = games.filter(g => g.platform_id === ubisoft.id);
  const otherGames = games.filter(g => g.platform_id !== steam.id && g.platform_id !== ubisoft.id);

  assert(steamGames.length === 249, `Steam games count is exactly 249 (Found: ${steamGames.length})`);
  assert(ubisoftGames.length === 6, `Ubisoft games count is exactly 6 (Found: ${ubisoftGames.length})`);
  assert(otherGames.length === 0, `No games assigned to any other platform (Found: ${otherGames.length})`);

  // 3. Verify Ubisoft games are correct
  const expectedUbisoftTitles = [
    "Assassin's Creed Black Flag",
    "Far Cry 5",
    "Assassin's Creed Origins",
    "Far Cry 6",
    "Assassin's Creed Valhalla",
    "Assassin's Creed Odyssey"
  ];

  const actualUbisoftTitles = ubisoftGames.map(g => g.title);
  const allUbiMatch = expectedUbisoftTitles.every(t => actualUbisoftTitles.includes(t));
  assert(allUbiMatch, `All 6 expected Ubisoft games matched: ${actualUbisoftTitles.join(', ')}`);

  // Verify each Ubisoft game has platform="Ubisoft" and joined platform account_type_label="Ubisoft Account"
  const allUbiFieldsValid = ubisoftGames.every(g => 
    g.platform === 'Ubisoft' && 
    g.platforms?.name === 'Ubisoft' && 
    g.platforms?.account_type_label === 'Ubisoft Account'
  );
  assert(allUbiFieldsValid, 'All Ubisoft games have correct platform name & account_type_label');

  // 4. Verify each Steam game has platform="Steam" and joined platform account_type_label="Steam Account"
  const allSteamFieldsValid = steamGames.every(g => 
    g.platform === 'Steam' && 
    g.platforms?.name === 'Steam' && 
    g.platforms?.account_type_label === 'Steam Account'
  );
  assert(allSteamFieldsValid, 'All Steam games have correct platform name & account_type_label');

  // 5. Compare with initial dump to verify NO other game fields were modified
  if (fs.existsSync('games_dump.json')) {
    const originalDump = JSON.parse(fs.readFileSync('games_dump.json', 'utf8'));
    let unmodifiedCount = 0;
    let modifiedNonPlatform = 0;

    for (const original of originalDump) {
      const current = games.find(g => g.id === original.id);
      if (!current) {
        modifiedNonPlatform++;
        continue;
      }

      // Check title, image_url, description
      if (
        current.title === original.title &&
        current.image_url === original.image_url &&
        current.description === original.description
      ) {
        unmodifiedCount++;
      } else {
        console.error(`Unintended modification detected on game ${original.id} (${original.title})`);
        modifiedNonPlatform++;
      }
    }

    assert(modifiedNonPlatform === 0, `0 unintended data modifications (Verified all ${unmodifiedCount}/${originalDump.length} games preserve title, description, and image)`);
  }

  // 6. Test API endpoints if server is running
  try {
    const apiPlatRes = await fetch('http://localhost:5000/api/platforms');
    if (apiPlatRes.ok) {
      const apiPlats = await apiPlatRes.json();
      assert(Array.isArray(apiPlats), `GET /api/platforms returned valid array of ${apiPlats.length} platforms`);
    }

    const apiGamesRes = await fetch('http://localhost:5000/api/games');
    if (apiGamesRes.ok) {
      const apiGames = await apiGamesRes.json();
      const list = Array.isArray(apiGames) ? apiGames : apiGames.games;
      assert(Array.isArray(list) && list.length > 0, `GET /api/games returned ${list.length} storefront games`);
      
      const sampleGame = list[0];
      assert(sampleGame.platforms && sampleGame.platforms.account_type_label, `Game payload includes platforms metadata with account_type_label: "${sampleGame.platforms?.account_type_label}"`);
    }
  } catch (err) {
    console.log('Note: Backend server fetch check skipped.');
  }

  console.log(`\n================================================================`);
  console.log(`FINAL RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) process.exit(1);
}

runComprehensiveVerification();
