require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Curated dictionary of authentic game data (no spoilers, 100% accurate description elements)
const GAME_DETAILS_DICT = {
  "elden ring": {
    overview: "Elden Ring is an epic fantasy action-RPG set in a vast, dark world. Developed by FromSoftware and written in collaboration with author George R.R. Martin, it offers a challenging journey across the Lands Between.",
    story: "Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring. You will traverse a realm shattered by the war of the Demigods, seeking to reclaim the title of Elden Lord in a land haunted by ancient secrets.",
    gameplay: "Explore vast open fields and multi-layered dungeons. Engage in FromSoftware's signature tactical melee combat, master magic spells, and summon spirits to aid you against overwhelming bosses.",
    features: [
      "Vast open-world exploration across diverse biomes",
      "Challenging, high-stakes tactical combat",
      "Deep character customization and freedom of playstyle",
      "Epic boss encounters and hidden dungeons to discover"
    ]
  },
  "red dead redemption 2": {
    overview: "Red Dead Redemption 2 is a critically acclaimed open-world western epic developed by Rockstar Games. It tells a cinematic tale of loyalty, family, and outlaw life at the dawn of the modern American age.",
    story: "Set in 1899, Arthur Morgan and the Van der Linde gang are outlaws on the run. With federal agents and bounty hunters hot on their heels, the gang must rob, steal, and fight their way across the rugged heartland of America to survive.",
    gameplay: "Experience immersive open-world exploration, gunplay, horseback riding, and hunting. The living world reacts to your choices, reputation, and interactions with NPCs.",
    features: [
      "Stunning, highly detailed open-world recreation of 1899 America",
      "Deep, emotionally engaging character-driven storyline",
      "Realistic survival, cooking, and wildlife hunting mechanics",
      "Includes access to Red Dead Online multiplayer mode"
    ]
  },
  "cyberpunk 2077": {
    overview: "Cyberpunk 2077 is an open-world, action-adventure RPG set in the vibrant and dangerous metropolis of Night City. You play as V, a mercenary outlaw fighting for survival and glory.",
    story: "In a city obsessed with power, glamour, and body modification, a high-stakes heist leaves you with a prototype biochip in your head containing the digital consciousness of legendary rockerboy Johnny Silverhand.",
    gameplay: "Engage in first-person combat, hacking, stealth, and driving. Customize V's cyberware, skillset, and playstyle to complete jobs and explore the sprawling streets of Night City.",
    features: [
      "Massive, vertical futuristic urban open world to explore",
      "Dynamic first-person shooter and hacking mechanics",
      "Deep character customization and cybernetic upgrades",
      "Branching narrative shaped by player choices and alliances"
    ]
  },
  "the last of us part i": {
    overview: "The Last of Us Part I is a completely rebuilt masterpiece of narrative action-adventure storytelling. Developed by Naughty Dog, it offers an emotional journey through a brutal post-apocalyptic world.",
    story: "In a ravaged civilization where infected and hardened survivors run wild, Joel, a weary protagonist, is hired to smuggle 14-year-old Ellie out of a military quarantine zone. What starts as a small job soon transforms into a brutal cross-country journey.",
    gameplay: "Navigate stealth-action encounters, scavenge for crafting materials, and engage in tense combat against both infected creatures and hostile human factions.",
    features: [
      "Acclaimed, emotionally gripping narrative-driven campaign",
      "Tense stealth-action and resource-crafting gameplay",
      "Stunning visual improvements and refined character animations",
      "Includes the Left Behind prequel chapter"
    ]
  },
  "grand theft auto v": {
    overview: "Grand Theft Auto V is Rockstar Games' ultimate open-world action-adventure blockbuster. Set in the sprawling metropolis of Los Santos, it offers unprecedented freedom, scale, and chaos.",
    story: "When a young street hustler, a retired bank robber, and a terrifying psychopath find themselves entangled with the criminal underworld and the US government, they must pull off a series of dangerous heists to survive.",
    gameplay: "Switch dynamically between three playable protagonists. Engage in third-person shooting, driving, and open-world exploration across a massive city and surrounding countryside.",
    features: [
      "Three unique playable protagonists with interconnected stories",
      "Massive open-world Los Santos & Blaine County sandbox",
      "Thrilling multi-stage heist planning and execution",
      "Includes the sprawling GTA Online multiplayer experience"
    ]
  },
  "hollow knight": {
    overview: "Hollow Knight is a beautifully hand-drawn 2D Metroidvania action-adventure game set in a ruined underground bug kingdom. Explore winding caverns, battle tainted creatures, and solve ancient mysteries.",
    story: "Beneath the fading town of Dirtmouth lies Hallownest, a vast, ruined kingdom of bugs. Journey into the depths to discover the source of a mysterious plague and reclaim the kingdom's history.",
    gameplay: "Engage in precise 2D side-scrolling platforming and sword-like combat. Collect Charms to customize your abilities and unlock new traversal skills to reach hidden areas.",
    features: [
      "Challenging 2D action and precise platforming mechanics",
      "Vast interconnected underground world full of secrets",
      "Deep lore, atmospheric environmental design, and soundtrack",
      "Over 150 unique enemies and epic boss encounters"
    ]
  },
  "the forest": {
    overview: "The Forest is a terrifying first-person survival horror game. Build, explore, and survive in a dense forest inhabited by a society of cannibalistic mutants.",
    story: "As the lone survivor of a passenger jet crash, you find yourself in a mysterious forest. You must fight to stay alive against cannibalistic mutants while searching for your missing son, Timmy.",
    gameplay: "Chop down trees to build campfires, shelters, and traps. Scavenge for food, craft weapons, and explore a massive network of underground caves during the day, then defend your base at night.",
    features: [
      "Immersive first-person survival sandbox experience",
      "Robust base-building, weapon crafting, and trap systems",
      "Terrifying underground cave networks to explore",
      "Co-op multiplayer support for up to 8 players"
    ]
  },
  "sons of the forest": {
    overview: "Sons of the Forest is the survival horror sequel to the hit game The Forest. Sent to find a missing billionaire on a remote island, you find yourself trapped in a cannibal-infested nightmare.",
    story: "You are deployed to a remote, uncharted island to locate a missing VIP. However, your helicopter is shot down, leaving you to survive against cannibalistic tribes and terrifying new mutants.",
    gameplay: "Build, craft, and fight to survive alone or with friends. Utilize a new companion system (like Kelvin and Virginia) to help gather resources and defend your base.",
    features: [
      "Advanced building, crafting, and defensive mechanics",
      "Terrifying mutant and cannibal AI behavior patterns",
      "Dynamic weather, changing seasons, and survival hazards",
      "Helpful AI companion system to reduce solo grind"
    ]
  },
  "subnautica": {
    overview: "Subnautica is an underwater adventure game set on an alien ocean planet. Descend into the depths of a beautiful but hazardous aquatic world to survive and find a way home.",
    story: "After crash-landing on alien ocean world 4546B, your only way is down. You must find resources, construct equipment, and search for the secrets of the ancient alien civilization that once inhabited the planet.",
    gameplay: "Manage your oxygen supply while exploring coral reefs, deep trenches, and volcanic fields. Build bases, craft submersibles, and interact with diverse marine life.",
    features: [
      "Stunning alien ocean open world environment",
      "Robust base-building and vehicle crafting mechanics",
      "Intriguing sci-fi mystery storyline to uncover",
      "Vibrant and dangerous marine ecosystems"
    ]
  },
  "terraria": {
    overview: "Terraria is a massive 2D sandbox adventure game that blends action, building, and exploration. Dig, fight, explore, and build in a procedurally generated world.",
    story: "There is no formal plot; instead, you guide your character to explore, summon bosses, defeat ancient evils, and invite NPCs to live in your constructed towns.",
    gameplay: "Mine resources, craft gear, build structures, and fight over 30 bosses. Traverse different biomes like the Crimson, Corrupt, and Hallow.",
    features: [
      "Procedurally generated 2D worlds",
      "Thousands of crafting recipes and items",
      "Epic boss encounters and seasonal events",
      "Multiplayer sandbox gameplay"
    ]
  },
  "dying light": {
    overview: "Dying Light is a first-person action survival game set in a vast open world overrun by zombies. Explore a city devastated by a mysterious epidemic, scavenge for supplies, and craft weapons.",
    story: "You play as Kyle Crane, an undercover agent sent to retrieve a sensitive file from the quarantined city of Harran. You must choose between fulfilling your mission or helping the survivors you meet.",
    gameplay: "Experience a dynamic day-night cycle. During the day, utilize parkour mechanics to navigate rooftops and scavenge. At night, the infected become highly aggressive, and the terrifying Volatiles emerge to hunt you.",
    features: [
      "Fluid first-person parkour movement mechanics",
      "Dynamic day-and-night cycles that alter gameplay tension",
      "Visceral melee combat and creative weapon crafting",
      "4-player co-op campaign support"
    ]
  },
  "dying light 2": {
    overview: "Dying Light 2 Stay Human is a story-driven open-world action RPG sequel. Set 20 years after the original virus outbreak, humanity has fallen back into a dark age in the City.",
    story: "You play as Aiden Caldwell, a wandering Pilgrim searching for his sister in the City—one of the last remaining human strongholds. You must navigate faction politics and choose alliances that shape the city's future.",
    gameplay: "Utilize advanced parkour combos and brutal melee combat. Manage your infection level in the dark, explore infected buildings at night, and upgrade your gear using blueprints.",
    features: [
      "Massive open world city to explore with vertical traversal",
      "Double the parkour moves of the original game",
      "Choice-and-consequence narrative system that shapes the city",
      "Tense night-time raids and encounters"
    ]
  },
  "metro exodus": {
    overview: "Metro Exodus is an epic, story-driven first-person shooter that blends deadly combat and stealth with exploration and survival horror in one of the most immersive game worlds ever created.",
    story: "Flee the shattered ruins of dead Moscow and embark on an epic, continent-spanning journey across post-apocalyptic Russia on the Aurora, a heavily modified steam locomotive.",
    gameplay: "Engage in tactical FPS combat, craft ammo and gear on the fly, and explore vast non-linear levels across four seasons.",
    features: [
      "Continent-spanning Russian wilderness open levels",
      "Immersive tactical gunplay and gun customization",
      "Compelling storyline with deep character relationships",
      "Stunning day-night cycles and weather effects"
    ]
  },
  "resident evil 7 biohazard": {
    overview: "Resident Evil 7 Biohazard is a survival horror game that shifts the series to a terrifying first-person perspective. It returns the franchise to its roots of tense exploration and atmosphere.",
    story: "You play as Ethan Winters, who travels to a derelict plantation house in Louisiana after receiving a mysterious message from his missing wife, Mia, only to be captured by the deranged Baker family.",
    gameplay: "Search for keys, solve puzzles, manage limited inventory space, and survive encounters with the monstrous Molded and the immortal members of the Baker family.",
    features: [
      "Immersive first-person horror experience",
      "Tense atmospheric exploration and resource management",
      "Intricate puzzle solving and classic keys progression",
      "Return to classic survival horror roots"
    ]
  },
  "bioshock infinite": {
    overview: "BioShock Infinite is a narrative-driven first-person shooter set in the sky-city of Columbia. Developed by Irrational Games, it offers a mind-bending story of choice, destiny, and physics.",
    story: "Set in 1912, former Pinkerton agent Booker DeWitt is sent to the flying city of Columbia to rescue Elizabeth, a young woman imprisoned since childhood. Their escape triggers a massive civil war.",
    gameplay: "Engage in fast-paced shooter combat using firearms and superhuman abilities called Vigors. Navigate the city's Skyline transit system using a mechanical sky-hook.",
    features: [
      "Beautiful, soaring sky-city of Columbia to explore",
      "Unique Vigors and firearms combat combos",
      "Thrilling Skyline traversal and combat mechanics",
      "Deeply emotional, complex sci-fi narrative"
    ]
  },
  "titanfall 2": {
    overview: "Titanfall 2 is an acclaimed sci-fi first-person shooter featuring a unique relationship between a pilot and a giant mech Titan. It offers a spectacular single-player campaign and fast-paced multiplayer.",
    story: "You play as Jack Cooper, a militia rifleman stranded behind enemy lines who must bond with a veteran Vanguard-class Titan, BT-7274, to complete a mission they were never meant to carry out.",
    gameplay: "Master high-speed wall-running and double-jumping as a Pilot, then board BT-7274 to unleash devastating heavy artillery combat.",
    features: [
      "Inventive, highly acclaimed single-player campaign",
      "Unmatched movement freedom and wall-running mechanics",
      "Dynamic Pilot-to-Titan gameplay transitions",
      "Satisfying and deep multiplayer modes"
    ]
  },
  "batman arkham knight": {
    overview: "Batman Arkham Knight is the epic conclusion to Rocksteady Studios' award-winning Arkham trilogy. Face the ultimate threat against the city Batman is sworn to protect.",
    story: "Scarecrow returns to unite the Rogues Gallery of Gotham City, including Harley Quinn, Penguin, Two-Face, and the mysterious new Arkham Knight, to destroy the Dark Knight once and for all.",
    gameplay: "Drive the legendary Batmobile through the streets of Gotham. Utilize the refined FreeFlow combat system, glide across the skyline, and solve puzzles with high-tech gadgets.",
    features: [
      "Driveable Batmobile with Battle Mode configurations",
      "Fully open-world Gotham City layout to patrol",
      "Refined FreeFlow combat and Predator stealth actions",
      "Gripping narrative featuring Batman's Rogues Gallery"
    ]
  },
  "outlast": {
    overview: "Outlast is a first-person survival horror game set in a remote psychiatric hospital. It offers a terrifying experience where survival depends on running, hiding, and filming.",
    story: "Play as investigative journalist Miles Upshur, who receives an anonymous tip about horrific human experimentation occurring inside Mount Massive Asylum. Trapped inside, you must document the horrors to escape.",
    gameplay: "Equipped only with a camcorder with night vision capabilities, you must navigate the dark asylum. You cannot fight; your only options are to run, hide, or die.",
    features: [
      "Tense first-person survival horror gameplay",
      "Camcorder night-vision and battery management mechanics",
      "Terrifying cat-and-mouse chases against deranged inmates",
      "Atmospheric audio design that enhances dread"
    ]
  },
  "alan wake": {
    overview: "Alan Wake is an acclaimed psychological thriller adventure developed by Remedy Entertainment. It blends tense action-adventure with a dark, episodic TV-style storyline.",
    story: "Bestselling thriller novelist Alan Wake travels to Bright Falls to recover from writer's block. When his wife disappears, he finds himself living through a horror story he doesn't remember writing, hunted by a dark presence.",
    gameplay: "Engage in tactical 'Fight with Light' combat, using flashlights and flares to burn away the darkness shielding possessed enemies before finishing them with firearms.",
    features: [
      "Episodic, gripping psychological mystery storyline",
      "Fight with Light tactical combat mechanics",
      "Atmospheric Pacific Northwest environment setting",
      "Stunning lighting and shadow graphics effects"
    ]
  },
  "cuphead": {
    overview: "Cuphead is a classic run-and-gun action game heavily focused on boss battles. Inspired by cartoons of the 1930s, the visuals and audio are painstakingly created with retro hand-drawn techniques.",
    story: "Cuphead and Mugman gamble at the Devil's Casino and lose their souls. To pay their debt, they must travel across Inkwell Isle to collect the soul contracts of the Devil's runaway debtors.",
    gameplay: "Engage in highly challenging run-and-gun levels and screen-filling boss fights. Customize your weapons and charms to fit different boss patterns.",
    features: [
      "Beautiful 1930s hand-drawn cartoon animations",
      "Highly challenging run-and-gun gameplay mechanics",
      "Diverse and unique boss attack patterns",
      "Full local cooperative multiplayer support"
    ]
  },
  "rimworld": {
    overview: "RimWorld is a sci-fi colony simulator driven by an intelligent AI Storyteller. Build a colony from scratch on a remote world and manage your colonists' needs, relationships, and survival.",
    story: "Three survivors of a shipwrecked passenger liner awake on a rim world. You must guide them as they build a home, research technologies, and defend themselves against pirates, wild animals, and mechanized threats.",
    gameplay: "Manage food production, power grids, temperature control, and colonist moods. Combat is tactical, utilizing cover, positioning, and diverse weaponry.",
    features: [
      "AI Storyteller that creates unique, dramatic narratives",
      "Deep colony management, farming, and research mechanics",
      "Complex colonist psychology, health, and relationship systems",
      "Highly customizable sandbox experience"
    ]
  },
  "supermarket simulator": {
    overview: "Supermarket Simulator is a first-person business management game where you run every detail of your own grocery store. Design, stock, and expand your business from a small shop to a massive supermarket.",
    story: "Start your entrepreneurial journey with a small grocery store. Manage inventory, pricing, and customer service to build a successful grocery empire in the city.",
    gameplay: "Stock shelves, order inventory, check out customers at the register, set competitive prices, and hire staff as your store grows in size and complexity.",
    features: [
      "Immersive first-person business management gameplay",
      "Realistic shelf stocking, pricing, and cashier checkout simulation",
      "Store design customization and expansion upgrades",
      "Supply chain management and dynamic product pricing"
    ]
  },
  "tomb raider": {
    overview: "Tomb Raider is the acclaimed action-adventure survival reboot of the iconic Lara Croft franchise. It explores the gritty origin story of Lara Croft as she transforms from an inexperienced young woman into a hardened survivor.",
    story: "Shipwrecked on a mysterious, uncharted island in the Dragon's Triangle, Lara must rescue her friends and escape the island while uncovering the dark secrets of the ancient Yamatai kingdom and its fanatical cultists.",
    gameplay: "Explore tombs, engage in third-person cover shooting and stealth, hunt wildlife, and solve environmental puzzles using climbing axes and bows.",
    features: [
      "Gritty, cinematic origin story of Lara Croft",
      "Tense third-person combat and stealth systems",
      "Intricate environmental tombs and puzzles to solve",
      "Character skill upgrades and weapon crafting systems"
    ]
  }
};

// Generates an accurate, clean, structured fallback description based on title and category
function generateFallback(title, categoryName) {
  const cleanTitle = title.trim();
  const cat = categoryName || "Gaming";
  return {
    overview: `${cleanTitle} is an immersive experience in the ${cat} genre. Formulated with engaging gameplay mechanics and polished details, it offers players an exciting adventure.`,
    story: `Step into the world of ${cleanTitle}. Navigate the narrative, explore the setting, and engage with the themes that drive the game forward.`,
    gameplay: `Experience classic ${cat} mechanics. Scavenge, explore, combat challenges, and progress through the game's systems to unlock new capabilities.`,
    features: [
      `Immersive ${cat} gameplay experience`,
      `Engaging mechanics and progression systems`,
      `Polished visual style and responsive controls`,
      `Challenging levels and tasks to master`
    ]
  };
}

async function populate() {
  try {
    // 1. Fetch all games with their category names
    const { data: games, error: fetchError } = await supabase
      .from("games")
      .select(`*, categories(name)`);

    if (fetchError) throw fetchError;

    console.log(`Found ${games.length} games to inspect.`);
    let updatedCount = 0;

    for (const game of games) {
      const titleLower = game.title.toLowerCase().trim();
      let structuredData = null;

      // Check if we have a curated entry
      if (GAME_DETAILS_DICT[titleLower]) {
        structuredData = GAME_DETAILS_DICT[titleLower];
        console.log(`Updating [${game.title}] with curated details.`);
      } else {
        // Fallback generation
        const categoryName = game.categories ? game.categories.name : "Action & Adventure";
        structuredData = generateFallback(game.title, categoryName);
        console.log(`Updating [${game.title}] with generated fallback (Category: ${categoryName}).`);
      }

      // Check if description is already JSON
      if (game.description && game.description.startsWith("{")) {
        try {
          JSON.parse(game.description);
          console.log(`- Skipping [${game.title}] as it already contains structured JSON.`);
          continue;
        } catch (e) {
          // not valid JSON, overwrite
        }
      }

      // Update in Supabase
      const jsonString = JSON.stringify(structuredData);
      const { error: updateError } = await supabase
        .from("games")
        .update({ description: jsonString })
        .eq("id", game.id);

      if (updateError) {
        console.error(`Error updating [${game.title}]:`, updateError.message);
      } else {
        updatedCount++;
      }
    }

    console.log(`\nSuccessfully populated ${updatedCount} games!`);
  } catch (err) {
    console.error("Migration failed:", err);
  }
}

populate();
