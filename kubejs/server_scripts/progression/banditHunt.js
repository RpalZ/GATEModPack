// The first story quest ("First Quest", Main > Chapter I) asks for 10 road bandits (Raya, 12 Dec 2026: "change the
// first quest to kill bandits instead of pillagers"). Pillagers lived in camps that could be 1,000+ blocks away (Raya,
// 11 Dec 2026: "pillagers are hard and far away to find"); bandits wait on the roads between villages.
// A Village Compass (given with the quest book, see the tick below) points to the next village (players start in one;
// Raya, 12 Dec 2026: "players alredy spawn in a village"), so following it walks the road between the two, where bandits
// wait. Right-click to search again. While the quest is open, road ambushes come sooner (progression/roadBandits.js asks global.gateBanditHunting).
// The quest's custom task counts the player's bandit kills (persistentData gateBanditKills, kept by roadBandits.js).
(function initializeBanditHunt() {
  let INTRO_QUEST = "46B96E1D0D8B7BCA"; // "The Great War"
  let HUNT_QUEST = "79F4974E23BC93AA"; // "First Quest": kill 10 bandits
  let HUNT_TASK = "6083DDE285B4E762";
  let KILLS_NEEDED = 10;
  let OWN_VILLAGE = 160; // blocks: a village closer than this is the one the player is in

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

  function distanceTo(player, pos) {
    let dx = pos.x - player.x, dz = pos.z - player.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  // The next village along a road. RoadWeaver keeps every road it built as a connection between two structures
  // (mostly villages): take the end nearest to the player as "here" and point to the nearest village a finished road
  // leads to from it; with no such road, the nearest road end that is not "here". Reading RoadWeaver's list is instant
  // (a /locate-style search from 8 points froze the server for 9 s in the test). null when RoadWeaver has no roads yet.
  let $RoadData = null;
  try {
    $RoadData = Java.loadClass("net.shiroha233.roadweaver.persistence.WorldDataProvider");
  } catch (error) {
    console.error(`[BanditHunt] RoadWeaver not found: ${error}`);
  }

  function findVillage(player) {
    if (!$RoadData) return null;
    let connections = [];
    $RoadData.getInstance().getStructureConnections(player.level).forEach((c) => connections.push(c));
    if (!connections.length) return null;
    let here = null, hereDistance = 1e9;
    connections.forEach((c) => {
      [c.from(), c.to()].forEach((pos) => {
        let d = distanceTo(player, pos);
        if (d < hereDistance) {
          here = pos;
          hereDistance = d;
        }
      });
    });
    let roadNext = null, roadDistance = 1e9, anyNext = null, anyDistance = 1e9;
    connections.forEach((c) => {
      let ends = [c.from(), c.to()];
      ends.forEach((pos, i) => {
        let d = distanceTo(player, pos);
        if (d < OWN_VILLAGE || pos.equals(here)) return;
        if (d < anyDistance) {
          anyNext = pos;
          anyDistance = d;
        }
        if (here && ends[1 - i].equals(here) && String(c.status()) == "COMPLETED" && d < roadDistance) {
          roadNext = pos;
          roadDistance = d;
        }
      });
    });
    return roadNext || anyNext;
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
          '{"text":"Points to the next village.","color":"gray"}',
          '{"text":"Follow the road there: bandits wait on the way.","color":"gray"}',
          '{"text":"Right-click to search again.","color":"gray"}',
        ],
      },
    });
  }

  function tellVillage(player, village) {
    let distance = Math.round(distanceTo(player, village));
    player.tell(Text.gold(`The next village is about ${distance} blocks away. Follow the road there: bandits wait on the way.`));
  }

  function giveCompass(player, quiet) {
    let village = findVillage(player);
    if (!village) {
      if (!quiet) player.tell(Text.gray("No other village nearby. Any road will do: bandits wait on them."));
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
      player.tell(Text.gray("No other village nearby."));
      return;
    }
    item.nbt.put("LodestonePos", { X: village.x, Y: village.y, Z: village.z });
    tellVillage(player, village);
    player.addItemCooldown(item.item, 100);
  });

  // The compass comes with the quest book, once the race is picked (player/firstSteps.js sets gateQuestBookGiven;
  // Raya, 12 Dec 2026: "where is the village compass"), or when the bandit quest opens for older players. Until
  // RoadWeaver has built a road from the player's village, it tries again every 30 s.
  ServerEvents.tick((event) => {
    if (event.server.tickCount % 600 != 0) return;
    event.server.players.forEach((player) => {
      if (!inOverworld(player) || player.isSpectator()) return;
      let data = player.persistentData;
      if (data.getBoolean("gateVillageCompassGiven")) return;
      if (!data.getBoolean("gateQuestBookGiven") && !hunting(player)) return;
      if (!giveCompass(player, true)) return;
      data.putBoolean("gateVillageCompassGiven", true);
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
