const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY
);

// Standard 10 platforms preserved in database without duplicates
const PLATFORMS_DATA = [
  { name: 'Steam', slug: 'steam', logo_url: 'steam.png', status: 'active', is_active: true, is_locked: false, display_order: 1, account_type_label: 'Steam Account', launcher_name: 'Steam', activation_instructions: 'Login to the provided Steam Account and download the game.', delivery_instructions: 'Steam account credentials (username and password) will be delivered.' },
  { name: 'Rockstar Games', slug: 'rockstar-games', logo_url: 'rockstar.png', status: 'locked', is_active: true, is_locked: true, display_order: 2, account_type_label: 'Rockstar Account', launcher_name: 'Rockstar Games Launcher', activation_instructions: 'Login to the Rockstar Games Launcher and download the game.', delivery_instructions: 'Rockstar Games account credentials will be delivered.' },
  { name: 'EA', slug: 'ea', logo_url: 'ea.png', status: 'locked', is_active: true, is_locked: true, display_order: 3, account_type_label: 'EA Account', launcher_name: 'EA App', activation_instructions: 'Login to the EA App and download the game.', delivery_instructions: 'EA account credentials will be delivered.' },
  { name: 'Ubisoft', slug: 'ubisoft', logo_url: 'ubisoft.png', status: 'locked', is_active: true, is_locked: true, display_order: 4, account_type_label: 'Ubisoft Account', launcher_name: 'Ubisoft Connect', activation_instructions: 'Login to Ubisoft Connect and download the game.', delivery_instructions: 'Ubisoft account credentials will be delivered.' },
  { name: 'Epic Games', slug: 'epic-games', logo_url: 'epic.png', status: 'locked', is_active: true, is_locked: true, display_order: 5, account_type_label: 'Epic Games Account', launcher_name: 'Epic Games Launcher', activation_instructions: 'Login to the provided Epic Games Account and download the game.', delivery_instructions: 'Epic Games credentials will be delivered.' },
  { name: 'GOG', slug: 'gog', logo_url: 'gog.png', status: 'locked', is_active: true, is_locked: true, display_order: 6, account_type_label: 'GOG Account', launcher_name: 'GOG Galaxy', activation_instructions: 'Login to GOG Galaxy and download the game.', delivery_instructions: 'GOG account credentials will be delivered.' },
  { name: 'Battle.net', slug: 'battle-net', logo_url: 'battlenet.png', status: 'locked', is_active: true, is_locked: true, display_order: 7, account_type_label: 'Battle.net Account', launcher_name: 'Battle.net Desktop App', activation_instructions: 'Login to the Battle.net Desktop App and download the game.', delivery_instructions: 'Battle.net credentials will be delivered.' },
  { name: 'PlayStation', slug: 'playstation', logo_url: 'playstation.png', status: 'locked', is_active: true, is_locked: true, display_order: 8, account_type_label: 'PlayStation Account', launcher_name: 'PlayStation Network', activation_instructions: 'Add the provided PlayStation Account as a new user on your console or PC app.', delivery_instructions: 'PlayStation network credentials will be delivered.' },
  { name: 'Xbox', slug: 'xbox', logo_url: 'xbox.png', status: 'locked', is_active: true, is_locked: true, display_order: 9, account_type_label: 'Xbox Account', launcher_name: 'Xbox Console / App', activation_instructions: 'Login to the provided Xbox profile on your console or PC.', delivery_instructions: 'Xbox profile credentials will be delivered.' },
  { name: 'Nintendo', slug: 'nintendo', logo_url: 'nintendo.png', status: 'locked', is_active: true, is_locked: true, display_order: 10, account_type_label: 'Nintendo Account', launcher_name: 'Nintendo eShop', activation_instructions: 'Link the Nintendo account to your console and download via the eShop.', delivery_instructions: 'Nintendo account credentials will be delivered.' },
];

const UBISOFT_IDENTIFIERS = [
  "assassin's creed",
  "assassins creed",
  "far cry",
  "watch dogs",
  "division",
  "rainbow six",
  "ghost recon",
  "splinter cell",
  "the crew",
  "for honor",
  "prince of persia",
  "rayman",
  "beyond good",
  "immortals fenyx rising",
  "skull and bones",
  "skull & bones",
  "avatar: frontiers of pandora",
  "avatar frontiers of pandora",
  "riders republic",
  "steep",
  "trackmania",
  "trials rising",
  "trials fusion",
  "anno ",
  "the settlers",
  "child of light",
  "valiant hearts",
  "star wars outlaws",
  "south park: the stick of truth",
  "south park the stick of truth",
  "south park: the fractured but whole",
  "south park the fractured but whole",
  "ubisoft"
];

function isUbisoftGame(game) {
  const title = (game.title || '').toLowerCase();
  const desc = (game.description || '').toLowerCase();

  return UBISOFT_IDENTIFIERS.some(id => title.includes(id) || desc.includes('ubisoft connect') || desc.includes('publisher: ubisoft'));
}

async function runMigration() {
  console.log('======================================================');
  console.log('STARTING SIMPLE PLATFORM MIGRATION (UBISOFT + STEAM)');
  console.log('======================================================\n');

  console.log('--- Step 1: Ensuring standard platforms in DB ---');
  for (const plat of PLATFORMS_DATA) {
    const { data: existing } = await supabase
      .from('platforms')
      .select('id, slug')
      .eq('slug', plat.slug)
      .maybeSingle();

    if (existing) {
      await supabase
        .from('platforms')
        .update({
          name: plat.name,
          logo_url: plat.logo_url,
          display_order: plat.display_order,
          account_type_label: plat.account_type_label,
          launcher_name: plat.launcher_name,
          activation_instructions: plat.activation_instructions,
          delivery_instructions: plat.delivery_instructions
        })
        .eq('id', existing.id);
    } else {
      await supabase.from('platforms').insert([plat]);
    }
  }

  // Fetch refreshed platforms map
  const { data: platforms, error: platErr } = await supabase.from('platforms').select('*');
  if (platErr || !platforms) {
    console.error('Error fetching platforms:', platErr);
    process.exit(1);
  }

  const steamPlatform = platforms.find(p => p.slug === 'steam');
  const ubisoftPlatform = platforms.find(p => p.slug === 'ubisoft');

  if (!steamPlatform || !ubisoftPlatform) {
    console.error('Fatal: Could not find Steam or Ubisoft platform in DB.');
    process.exit(1);
  }

  console.log(`Steam Platform ID: ${steamPlatform.id}`);
  console.log(`Ubisoft Platform ID: ${ubisoftPlatform.id}`);

  console.log('\n--- Step 2: Fetching all existing games ---');
  const { data: games, error: gamesErr } = await supabase.from('games').select('*');
  if (gamesErr) {
    console.error('Error fetching games:', gamesErr);
    process.exit(1);
  }
  console.log(`Found total ${games.length} games in database.\n`);

  const ubisoftIdentified = [];
  const steamIdentified = [];
  let updatedCount = 0;

  console.log('--- Step 3: Applying simple migration rule ---');
  for (const game of games) {
    const isUbi = isUbisoftGame(game);
    const targetPlatform = isUbi ? ubisoftPlatform : steamPlatform;

    if (isUbi) {
      ubisoftIdentified.push({ id: game.id, title: game.title, oldPlatform: game.platform });
    } else {
      steamIdentified.push({ id: game.id, title: game.title, oldPlatform: game.platform });
    }

    // ONLY update platform_id and platform (name string)
    const { error: updateErr } = await supabase
      .from('games')
      .update({
        platform_id: targetPlatform.id,
        platform: targetPlatform.name
      })
      .eq('id', game.id);

    if (updateErr) {
      console.error(`Failed to update game [${game.id}] ${game.title}:`, updateErr.message);
    } else {
      updatedCount++;
    }
  }

  console.log(`\nUpdated ${updatedCount} game records in database.`);

  console.log('\n--- Step 4: Verifying database counts ---');
  const { data: verifyGames, error: verifyErr } = await supabase
    .from('games')
    .select('id, title, platform, platform_id');

  if (verifyErr) {
    console.error('Verification query failed:', verifyErr);
    process.exit(1);
  }

  const countsByPlatform = {};
  const countsByPlatformId = {};

  verifyGames.forEach(g => {
    countsByPlatform[g.platform] = (countsByPlatform[g.platform] || 0) + 1;
    countsByPlatformId[g.platform_id] = (countsByPlatformId[g.platform_id] || 0) + 1;
  });

  console.log('\n=== MIGRATION VERIFICATION REPORT ===');
  console.log(`Total games in database: ${verifyGames.length}`);
  console.log(`Total Steam games: ${countsByPlatform['Steam'] || 0} (Expected: ${steamIdentified.length})`);
  console.log(`Total Ubisoft games: ${countsByPlatform['Ubisoft'] || 0} (Expected: ${ubisoftIdentified.length})`);

  const otherPlatformCount = Object.keys(countsByPlatform)
    .filter(k => k !== 'Steam' && k !== 'Ubisoft')
    .reduce((sum, k) => sum + countsByPlatform[k], 0);

  console.log(`Other platform games count: ${otherPlatformCount} (Expected: 0)`);

  console.log('\nUbisoft Games Identified:');
  ubisoftIdentified.forEach((g, i) => {
    console.log(` ${i + 1}. [${g.id}] "${g.title}" (Previous: ${g.oldPlatform})`);
  });

  if (otherPlatformCount === 0 && countsByPlatform['Steam'] === steamIdentified.length && countsByPlatform['Ubisoft'] === ubisoftIdentified.length) {
    console.log('\n✅ ALL VERIFICATION CHECKS PASSED PERFECTLY!');
  } else {
    console.error('\n❌ VERIFICATION FAILED: Counts mismatch or non-Steam/Ubisoft games found.');
    process.exit(1);
  }
}

runMigration().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
