const { createClient } = require("@supabase/supabase-js");
require("dotenv").config();

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function runTests() {
  console.log("=== RUNNING PLATFORM-WISE GAME CATALOG & DATA INTEGRITY TESTS ===");
  let passedCount = 0;
  let failedCount = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`[PASS] ${message}`);
      passedCount++;
    } else {
      console.error(`[FAIL] ${message}`);
      failedCount++;
    }
  }

  try {
    // Fetch platforms
    const { data: platforms, error: platErr } = await supabase
      .from("platforms")
      .select("*")
      .order("display_order");

    if (platErr) throw platErr;

    const steam = platforms.find(p => p.slug === "steam");
    const rockstar = platforms.find(p => p.slug === "rockstar-games");
    const ea = platforms.find(p => p.slug === "ea");

    assert(!!steam, "TEST 18: Existing Steam platform exists");
    assert(!!rockstar, "Rockstar platform exists");
    assert(!!ea, "EA platform exists");

    // Fetch category
    const { data: categories } = await supabase.from("categories").select("id").limit(1);
    const catId = categories[0]?.id;

    // TEST 1: Create Steam game
    let testSteamGameId;
    if (steam && catId) {
      const { data: newGame, error } = await supabase
        .from("games")
        .insert([{
          title: "Test Steam Game 999",
          price: 59.00,
          steam_price: 99.00,
          category_id: catId,
          platform_id: steam.id,
          platform: "Steam"
        }])
        .select()
        .single();

      if (error) {
        console.error("Create Steam game error:", error.message);
      } else {
        testSteamGameId = newGame.id;
        assert(newGame.platform_id === steam.id, "TEST 1: Create Steam game -> links to Steam platform_id");
      }
    }

    // TEST 2: Create Rockstar game
    let testRockstarGameId;
    if (rockstar && catId) {
      const { data: newGame, error } = await supabase
        .from("games")
        .insert([{
          title: "Test Rockstar Game 999",
          price: 69.00,
          steam_price: 119.00,
          category_id: catId,
          platform_id: rockstar.id,
          platform: "Rockstar Games"
        }])
        .select()
        .single();

      if (error) {
        console.error("Create Rockstar game error:", error.message);
      } else {
        testRockstarGameId = newGame.id;
        assert(newGame.platform_id === rockstar.id, "TEST 2: Create Rockstar game -> links to Rockstar platform_id");
      }
    }

    // TEST 4: Edit Rockstar game
    if (testRockstarGameId && rockstar) {
      const { data: updatedGame, error } = await supabase
        .from("games")
        .update({ title: "Test Rockstar Game 999 (Edited)" })
        .eq("id", testRockstarGameId)
        .select()
        .single();

      if (error) {
        console.error("Edit game error:", error.message);
      } else {
        assert(updatedGame.platform_id === rockstar.id, "TEST 4: Edit Rockstar game -> platform remains Rockstar");
      }
    }

    // TEST 14: Platform product count
    const { data: countData, error: countErr } = await supabase
      .from("games")
      .select("id")
      .eq("platform_id", steam.id);
    if (!countErr) {
      assert(countData.length > 0, `TEST 14: Platform product count is active and matches ${countData.length} records`);
    }

    // TEST 15: Invalid platform ID constraint
    const { error: invalidPlatErr } = await supabase
      .from("games")
      .insert([{
        title: "Test Invalid Platform Game",
        price: 59.00,
        steam_price: 99.00,
        category_id: catId,
        platform_id: "00000000-0000-0000-0000-000000000000" // Non-existent foreign key
      }]);
    assert(!!invalidPlatErr, "TEST 15: Invalid platform ID -> rejected by database foreign key constraint");

    // Clean up test records
    if (testSteamGameId) {
      await supabase.from("games").delete().eq("id", testSteamGameId);
    }
    if (testRockstarGameId) {
      await supabase.from("games").delete().eq("id", testRockstarGameId);
    }

    console.log(`\n=== RESULTS: ${passedCount} PASSED, ${failedCount} FAILED ===`);
  } catch (err) {
    console.error("Test execution failed:", err);
  }
}

runTests();
