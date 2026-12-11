// The first story quest ("First Quest", Main > Chapter I) asks for 10 road bandits (Raya, 12 Dec 2026: "change the
// first quest to kill bandits instead of pillagers"). Pillagers lived in camps that could be 1,000+ blocks away (Raya,
// 11 Dec 2026: "pillagers are hard and far away to find"); bandits wait on the roads between villages.
// While the quest is open:
// - a Village Compass points to the nearest village, where the roads start (right-click to search again);
// - road ambushes come sooner (progression/roadBandits.js asks global.gateBanditHunting).
// The quest's custom task counts the player's bandit kills (persistentData gateBanditKills, kept by roadBandits.js).
(function initializeBanditHunt() {
  let INTRO_QUEST = "46B96E1D0D8B7BCA"; // "The Great War"
  let HUNT_QUEST = "79F4974E23BC93AA"; // "First Quest": kill 10 bandits
  let HUNT_TASK = "6083DDE285B4E762";
  let KILLS_NEEDED = 10;
  let SEARCH_CHUNKS = 100;

  let $TagKey = Java.loadClass("net.minecraft.tags.TagKey");
  let $Registries = Java.loadClass("net.minecraft.core.registries.Registries");
  let $ResourceLocation = Java.loadClass("net.minecraft.resources.ResourceLocation");
  let VILLAGES = $TagKey.create($Registries.STRUCTURE, new $ResourceLocation("minecraft", "village"));

  function completed(player, id) {
    try {
      return FTBQuests.getServerDataFromPlayer(player).isCompleted(id);
    } catch (error) {
      return false;
    }
  }

  function hunting(player) {
    return completed(player, INTRO_QUEST) && !completed(player, HUNT_QUEST);
  }

  global.gateBanditHunting = hunting;

  function inOverworld(player) {
    return String(player.level.dimension) == "minecraft:overworld";
  }

  // Nearest village from the player, or null. Same search as /locate.
  function findVillage(player) {
    return player.level.findNearestMapStructure(VILLAGES, player.blockPosition(), SEARCH_CHUNKS, false) || null;
  }

  function compassFor(village) {
    return Item.of("minecraft:compass", {
      gateVillageCompass: 1,
      LodestoneTracked: 0,
      LodestoneDimension: "minecraft:overworld",
      LodestonePos: { X: village.x, Y: village.y, Z: village.z },
      display: {
        Name: '{"text":"Village Compass","italic":false,"color":"gold"}',
        Lore: [
          '{"text":"Points to the nearest village.","color":"gray"}',
          '{"text":"Bandits wait on the roads out of it.","color":"gray"}',
          '{"text":"Right-click to search again.","color":"gray"}',
        ],
      },
    });
  }

  function tellVillage(player, village) {
    let dx = village.x - player.x;
    let dz = village.z - player.z;
    let distance = Math.round(Math.sqrt(dx * dx + dz * dz));
    if (distance < 64) player.tell(Text.gold("You are at a village. Follow a road out of it: bandits wait on the roads."));
    else player.tell(Text.gold(`A village is about ${distance} blocks away. Its roads are where bandits wait.`));
  }

  function giveCompass(player) {
    let village = findVillage(player);
    if (!village) {
      player.tell(Text.gray("No village nearby. Any road will do: bandits wait on them."));
      return false;
    }
    player.give(compassFor(village));
    tellVillage(player, village);
    return true;
  }

  global.gateGiveVillageCompass = giveCompass;

  ItemEvents.rightClicked("minecraft:compass", (event) => {
    let item = event.item;
    if (!item.nbt || !item.nbt.getBoolean("gateVillageCompass")) return;
    let player = event.player;
    if (!inOverworld(player)) {
      player.tell(Text.gray("The Village Compass only works in the Overworld."));
      return;
    }
    let village = findVillage(player);
    if (!village) {
      player.tell(Text.gray("No village nearby."));
      return;
    }
    item.nbt.put("LodestonePos", { X: village.x, Y: village.y, Z: village.z });
    tellVillage(player, village);
    player.addItemCooldown(item.item, 100);
  });

  ServerEvents.tick((event) => {
    if (event.server.tickCount % 40 != 0) return;
    event.server.players.forEach((player) => {
      if (!inOverworld(player) || player.isSpectator()) return;
      let data = player.persistentData;
      if (data.getBoolean("gateVillageCompassGiven") || !hunting(player)) return;
      data.putBoolean("gateVillageCompassGiven", true);
      player.tell(Text.red("Bandits hold the roads. Kill ten of them."));
      giveCompass(player);
    });
  });

  FTBQuestsEvents.customTask(HUNT_TASK, (event) => {
    event.setCheckTimer(20);
    event.setMaxProgress(KILLS_NEEDED);
    event.setCheck((task, player) => {
      let kills = Math.min(KILLS_NEEDED, player.persistentData.getInt("gateBanditKills"));
      if (kills > task.getProgress()) task.setProgress(kills);
    });
  });
})();
